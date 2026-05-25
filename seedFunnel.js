/**
 * Seed-скрипт виключно для генерації даних воронки продажів (Funnel Analytics).
 * Генерує реалістичний трафік за останні 30 днів із відсівом на кожному етапі.
 * 
 * Запуск:
 *   node seedFunnel.js
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const admin = require('firebase-admin');
const serviceAccount = require('./server/firebase-credentials.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();
const firestoreDatabaseId =
  process.env.FIRESTORE_DATABASE_ID || process.env.VITE_FIRESTORE_DATABASE_ID;
if (firestoreDatabaseId) {
  db.settings({ databaseId: firestoreDatabaseId });
}

const BATCH_SIZE = 400;
const SESSIONS_TO_GENERATE = 800; // Кількість унікальних сесій (відвідувачів)

// Етапи воронки з імовірністю переходу на наступний етап
const FUNNEL_STAGES = [
  { event: 'view_item_list', probabilityToNext: 0.70 }, // 70% переходять до перегляду книги
  { event: 'view_item', probabilityToNext: 0.45 },      // 45% додають у кошик
  { event: 'add_to_cart', probabilityToNext: 0.80 },    // 80% переходять у кошик
  { event: 'view_cart', probabilityToNext: 0.60 },      // 60% починають оформлення
  { event: 'begin_checkout', probabilityToNext: 0.75 }, // 75% завершують покупку
  { event: 'purchase', probabilityToNext: 0.00 }        // Фінал
];

/** Генератор випадкових чисел */
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** Випадкова дата за останні N днів */
function getRandomDate(daysAgoMax = 30) {
  const now = new Date();
  const daysAgo = Math.random() * daysAgoMax;
  now.setTime(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
  return now;
}

/** Груповий запис у Firestore */
async function commitBatches(collectionName, docs) {
  let written = 0;
  for (let i = 0; i < docs.length; i += BATCH_SIZE) {
    const batch = db.batch();
    const chunk = docs.slice(i, i + BATCH_SIZE);
    for (const data of chunk) {
      const ref = db.collection(collectionName).doc();
      batch.set(ref, data);
    }
    await batch.commit();
    written += chunk.length;
  }
  return written;
}

async function seedFunnel() {
  console.log('⏳ Генерація подій воронки продажів...\n');

  const events = [];
  let totals = {
    view_item_list: 0,
    view_item: 0,
    add_to_cart: 0,
    view_cart: 0,
    begin_checkout: 0,
    purchase: 0
  };

  for (let i = 0; i < SESSIONS_TO_GENERATE; i++) {
    const sessionId = `funnel_seed_${Date.now()}_${i}`;
    
    // Імітація користувача: 20% авторизовані
    const isAuth = Math.random() < 0.2;
    const userId = isAuth ? `seed_user_${randInt(1, 100)}` : null;
    const userEmail = isAuth ? `${userId}@bookstore.test` : null;
    
    let currentStageIndex = 0;
    let sessionDate = getRandomDate(30);

    while (currentStageIndex < FUNNEL_STAGES.length) {
      const stage = FUNNEL_STAGES[currentStageIndex];
      const eventName = stage.event;

      // Додаємо подію поточного етапу
      events.push({
        eventName,
        sessionId,
        userId,
        userEmail,
        params: { source: 'seed_script' },
        createdAt: admin.firestore.Timestamp.fromDate(sessionDate),
      });

      totals[eventName]++;

      // Вирішуємо, чи йде користувач далі
      if (Math.random() > stage.probabilityToNext) {
        break; // Користувач відсіявся (drop-off)
      }

      // Перехід на наступний етап з імітацією затримки (1-5 хвилин)
      sessionDate = new Date(sessionDate.getTime() + randInt(60000, 300000));
      currentStageIndex++;
    }
  }

  console.log(`📊 Згенеровано ${events.length} подій. Збереження у Firestore...`);

  try {
    const written = await commitBatches('funnel_events', events);
    
    console.log('\n🎉 Готово!');
    console.log(`   Записано документів: ${written}`);
    console.log('\n📈 Очікувана воронка у дашборді:');
    console.log(`   1. Каталог (view_item_list):   ${totals.view_item_list}`);
    console.log(`   2. Перегляд книги (view_item): ${totals.view_item}`);
    console.log(`   3. В кошик (add_to_cart):      ${totals.add_to_cart}`);
    console.log(`   4. Кошик (view_cart):          ${totals.view_cart}`);
    console.log(`   5. Оформлення (begin_checkout):${totals.begin_checkout}`);
    console.log(`   6. Покупка (purchase):         ${totals.purchase}`);
    
    console.log('\nℹ️ Примітка: Логіка сервера перевіряє колекцію "orders" для етапу "purchase",');
    console.log('   тому реальна кількість покупок у дашборді може бути адаптована під існуючі замовлення.');

    process.exit(0);
  } catch (err) {
    console.error('❌ Помилка під час запису:', err);
    process.exit(1);
  }
}

seedFunnel();