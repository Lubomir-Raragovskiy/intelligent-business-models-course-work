/**
 * Seed Firestore for clustering (K-Means) and Apriori (market basket).
 *
 * Targets ~200 orders, ~160 users (~40% без покупок, більшість покупців — 1–2 замовлення).
 *
 * Usage:
 *   node seed.js
 *   node seed.js --orders-only   (skip books/users; only orders + funnel)
 *
 * Requires: server/firebase-credentials.json and .env (FIRESTORE_DATABASE_ID).
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const admin = require('firebase-admin');
const serviceAccount = require('./server/firebase-credentials.json');

const ORDER_COUNT = 200;
const USER_COUNT = 160;
const BATCH_SIZE = 400;

/**
 * Реалістичний розподіл: багато зареєстрованих без покупок, довгий хвіст регулярних.
 * 63 dormant + 97 покупців = 200 замовлень (≈2.06 зам./покупець).
 */
const POPULATION_PLAN = {
  dormant: 63,
  tiers: [
    { segment: 'one_time', buyers: 50, ordersEach: 1 },
    { segment: 'casual', buyers: 28, ordersEach: 2 },
    { segment: 'returning', buyers: 10, ordersEach: 3 },
    { segment: 'regular', buyers: 5, ordersEach: 4 },
    { segment: 'loyal', buyers: 2, ordersEach: 5 },
    { segment: 'vip', buyers: 1, ordersEach: 12 },
    { segment: 'whale', buyers: 1, ordersEach: 22 },
  ],
};

const args = process.argv.slice(2);
const ordersOnly = args.includes('--orders-only');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();
const firestoreDatabaseId =
  process.env.FIRESTORE_DATABASE_ID || process.env.VITE_FIRESTORE_DATABASE_ID;
if (firestoreDatabaseId) {
  db.settings({ databaseId: firestoreDatabaseId });
}

const FieldValue = admin.firestore.FieldValue;
const Timestamp = admin.firestore.Timestamp;

/** Deterministic PRNG (mulberry32). */
function createRng(seed) {
  let t = seed >>> 0;
  return function rng() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(20260523);

function pick(arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function randInt(min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Genre labels map to Python pipeline buckets (fiction, educational, it, children). */
const BOOK_CATALOG = [
  { title: '1984', author: 'Джордж Оруелл', genre: 'Художня', price: 250 },
  { title: 'Кобзар', author: 'Тарас Шевченко', genre: 'Художня', price: 300 },
  { title: 'Тигролови', author: 'Іван Багряний', genre: 'Художня', price: 280 },
  { title: 'Земля', author: 'Ольга Кобилянська', genre: 'Художня', price: 320 },
  { title: 'Майстер і Маргарита', author: 'Михайло Булгаков', genre: 'Художня', price: 390 },
  { title: 'Дюна', author: 'Френк Герберт', genre: 'Художня', price: 450 },
  { title: 'Гаррі Поттер і філософський камінь', author: 'Дж. К. Роулінг', genre: 'Дитяча', price: 280 },
  { title: 'Маленький принц', author: 'Антуан де Сент-Екзюпері', genre: 'Дитяча', price: 220 },
  { title: 'Казки', author: 'Іван Франко', genre: 'Дитяча', price: 190 },
  { title: 'Пригоди Тома Сойєра', author: 'Марк Твен', genre: 'Дитяча', price: 240 },
  { title: 'Аліса в Країні Чудес', author: 'Льюїс Керрол', genre: 'Дитяча', price: 210 },
  { title: 'Clean Code', author: 'Robert C. Martin', genre: 'Програмування', price: 680 },
  { title: 'JavaScript: The Good Parts', author: 'Douglas Crockford', genre: 'Програмування', price: 520 },
  { title: 'Design Patterns', author: 'GoF', genre: 'Програмування', price: 750 },
  { title: 'Python Crash Course', author: 'Eric Matthes', genre: 'Програмування', price: 590 },
  { title: 'The Pragmatic Programmer', author: 'Hunt & Thomas', genre: 'Програмування', price: 640 },
  { title: 'Алгоритми', author: 'Cormen et al.', genre: 'Програмування', price: 890 },
  { title: 'Математика. 10 клас', author: 'Мерзляк', genre: 'Навчальна', price: 180 },
  { title: 'Фізика. Підручник', author: 'Сиротюк', genre: 'Навчальна', price: 210 },
  { title: 'Історія України', author: 'Підручник МОН', genre: 'Навчальна', price: 260 },
  { title: 'Англійська мова B2', author: 'Oxford', genre: 'Навчальна', price: 430 },
  { title: 'Атомні звички', author: 'Джеймс Клір', genre: 'Навчальна', price: 350 },
  { title: 'Sapiens', author: 'Юваль Ной Харарі', genre: 'Навчальна', price: 420 },
  { title: 'Філософія для початківців', author: 'Софія Сміт', genre: 'Навчальна', price: 310 },
  { title: 'Економіка', author: 'Greg Mankiw', genre: 'Навчальна', price: 550 },
  { title: 'Лісова пісня', author: 'Леся Українка', genre: 'Художня', price: 270 },
  { title: 'Кайдашева сімʼя', author: 'Іван Нечуй-Левицький', genre: 'Художня', price: 290 },
  { title: 'React у дії', author: 'Mark Tielens Thomas', genre: 'Програмування', price: 720 },
  { title: 'Node.js Design Patterns', author: 'Mario Casciaro', genre: 'Програмування', price: 660 },
  { title: 'Відьмак', author: 'Анджей Сапковський', genre: 'Художня', price: 380 },
  { title: 'Гра престолів', author: 'Джордж Мартін', genre: 'Художня', price: 410 },
  { title: 'Піратська пригода', author: 'Олександр Олесь', genre: 'Дитяча', price: 200 },
  { title: 'Зоопарк вдома', author: 'Наталка Мир', genre: 'Дитяча', price: 175 },
  { title: 'SQL для аналітиків', author: 'Ben Forta', genre: 'Програмування', price: 480 },
  { title: 'Docker на практиці', author: 'Ian Miell', genre: 'Програмування', price: 540 },
  { title: 'Біологія. 11 клас', author: 'Соболев', genre: 'Навчальна', price: 195 },
  { title: 'Хімія. Конспект', author: 'Бурда', genre: 'Навчальна', price: 205 },
  { title: 'Психологія впливу', author: 'Роберт Чалдіні', genre: 'Навчальна', price: 360 },
  { title: 'Кримінал і карма', author: 'Дарія Білоус', genre: 'Художня', price: 330 },
  { title: 'Космос', author: 'Карл Саган', genre: 'Навчальна', price: 400 },
];

/** Pairs bought together often — drives Apriori rules at default minSupport ~0.08. */
const ASSOCIATION_BUNDLES = [
  ['1984', 'Майстер і Маргарита'],
  ['Clean Code', 'Design Patterns'],
  ['Clean Code', 'The Pragmatic Programmer'],
  ['JavaScript: The Good Parts', 'React у дії'],
  ['Python Crash Course', 'Алгоритми'],
  ['Гаррі Поттер і філософський камінь', 'Маленький принц'],
  ['Казки', 'Пригоди Тома Сойєра'],
  ['Математика. 10 клас', 'Фізика. Підручник'],
  ['Історія України', 'Англійська мова B2'],
  ['Docker на практиці', 'Node.js Design Patterns'],
  ['Дюна', 'Гра престолів'],
  ['Відьмак', 'Гра престолів'],
];

function planRealisticPopulation() {
  const profiles = [];
  const { dormant, tiers } = POPULATION_PLAN;

  for (let i = 0; i < dormant; i++) {
    profiles.push({ segment: 'dormant', orderCount: 0, genreBias: null });
  }

  for (const tier of tiers) {
    for (let i = 0; i < tier.buyers; i++) {
      let segment = tier.segment;
      let genreBias = null;

      if (tier.ordersEach >= 2 && rng() < 0.12) {
        segment = 'educational_fan';
        genreBias = 'Навчальна';
      } else if (tier.ordersEach >= 2 && rng() < 0.1) {
        segment = 'children_fan';
        genreBias = 'Дитяча';
      } else if (tier.ordersEach >= 5) {
        genreBias = pick(['Художня', 'Навчальна', null]);
      }

      profiles.push({
        segment,
        orderCount: tier.ordersEach,
        genreBias,
      });
    }
  }

  while (profiles.length < USER_COUNT) {
    profiles.push({ segment: 'dormant', orderCount: 0, genreBias: null });
  }
  while (profiles.length > USER_COUNT) {
    const idx = profiles.findIndex((p) => p.orderCount === 0);
    if (idx >= 0) profiles.splice(idx, 1);
    else profiles.pop();
  }

  const totalOrders = profiles.reduce((s, p) => s + p.orderCount, 0);
  if (totalOrders !== ORDER_COUNT) {
    throw new Error(
      `POPULATION_PLAN: очікувалось ${ORDER_COUNT} замовлень, отримано ${totalOrders}. Оновіть tiers.`
    );
  }

  return profiles;
}

/** Дати замовлень одного клієнта: перше — давніше, останнє — ближче до «сьогодні». */
function orderDateForUser(profile, orderIndex, totalForUser, refDate) {
  const ref = new Date(refDate);
  if (totalForUser <= 1) {
    const daysAgo = profile.segment === 'one_time' ? randInt(3, 120) : randInt(14, 300);
    const d = new Date(ref);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(randInt(9, 20), randInt(0, 59), 0, 0);
    return d;
  }

  const spanDays =
    profile.segment === 'whale' || profile.segment === 'vip'
      ? randInt(280, 540)
      : profile.segment === 'loyal' || profile.segment === 'regular'
        ? randInt(120, 320)
        : randInt(45, 200);

  const progress = orderIndex / Math.max(1, totalForUser - 1);
  const daysAgo = Math.round(spanDays * (1 - progress) + randInt(0, 9));
  const d = new Date(ref);
  d.setDate(d.getDate() - Math.max(2, daysAgo));
  d.setHours(randInt(9, 20), randInt(0, 59), 0, 0);
  return d;
}

function booksByTitle(booksWithIds) {
  const m = new Map();
  for (const b of booksWithIds) m.set(b.title, b);
  return m;
}

function bookToOrderItem(book, quantity = 1) {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    price: book.price,
    quantity,
    genre: book.genre,
    coverUrl: '',
  };
}

function randomDateWithinDays(daysAgoMax, daysAgoMin = 1) {
  const daysAgo = randInt(daysAgoMin, daysAgoMax);
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(randInt(8, 21), randInt(0, 59), 0, 0);
  return d;
}

async function commitBatches(collectionName, docs) {
  let written = 0;
  for (let i = 0; i < docs.length; i += BATCH_SIZE) {
    const batch = db.batch();
    const chunk = docs.slice(i, i + BATCH_SIZE);
    for (const data of chunk) {
      const ref = data.__id
        ? db.collection(collectionName).doc(data.__id)
        : db.collection(collectionName).doc();
      const { __id, ...payload } = data;
      batch.set(ref, payload);
    }
    await batch.commit();
    written += chunk.length;
  }
  return written;
}

async function seedBooks() {
  const snap = await db.collection('books').get();
  const byTitle = new Map();
  for (const doc of snap.docs) {
    const data = doc.data();
    if (data.title) {
      byTitle.set(data.title, {
        id: doc.id,
        title: data.title,
        author: data.author || '',
        genre: data.genre || 'other',
        price: Number(data.price) || 100,
      });
    }
  }

  let added = 0;
  for (const b of BOOK_CATALOG) {
    if (byTitle.has(b.title)) continue;
    const ref = await db.collection('books').add({
      title: b.title,
      author: b.author,
      genre: b.genre,
      price: b.price,
      stock_quantity: randInt(15, 120),
      description: `Тестова позиція для аналітики: ${b.title}`,
      coverUrl: '',
      seededAt: FieldValue.serverTimestamp(),
    });
    byTitle.set(b.title, { id: ref.id, ...b });
    added += 1;
  }

  const books = BOOK_CATALOG.map((b) => byTitle.get(b.title)).filter(Boolean);
  console.log(
    `📚 Каталог: ${books.length} позицій (${added} нових, ${snap.size} було в Firestore).`
  );
  return books;
}

async function loadExistingBooks() {
  const snap = await db.collection('books').get();
  if (snap.empty) {
    throw new Error('Колекція books порожня. Запустіть seed без --orders-only.');
  }
  return snap.docs.map((d) => ({
    id: d.id,
    title: d.data().title,
    author: d.data().author || '',
    genre: d.data().genre || 'other',
    price: Number(d.data().price) || 100,
  }));
}

async function seedUsers() {
  const profiles = planRealisticPopulation();
  const users = [];

  for (let i = 0; i < profiles.length; i++) {
    const p = profiles[i];
    const uid = `seed_user_${String(i + 1).padStart(3, '0')}`;
    const loginDaysAgo =
      p.orderCount === 0 ? randInt(45, 320) : randInt(1, Math.min(60, 20 + p.orderCount * 8));
    const loginDate = randomDateWithinDays(loginDaysAgo, loginDaysAgo);

    users.push({
      __id: uid,
      email: `seed.customer${i + 1}@bookstore.test`,
      displayName: `Тестовий покупець ${i + 1}`,
      role: 'user',
      seedSegment: p.segment,
      seedOrderCount: p.orderCount,
      lastLoginAt: Timestamp.fromDate(loginDate),
      updatedAt: Timestamp.fromDate(loginDate),
      seededAt: FieldValue.serverTimestamp(),
    });
  }

  const n = await commitBatches('users', users);
  const buyers = profiles.filter((p) => p.orderCount > 0).length;
  console.log(
    `👤 ${n} користувачів (${buyers} з покупками, ${profiles.length - buyers} без замовлень).`
  );

  return users.map((u, i) => ({
    uid: u.__id,
    email: u.email,
    segment: profiles[i].segment,
    orderCount: profiles[i].orderCount,
    genreBias: profiles[i].genreBias,
  }));
}

function buildOrderItems(booksWithIds, profile, byTitle) {
  const items = [];
  const used = new Set();

  function addBook(book, qty = 1) {
    if (!book?.id || used.has(book.id)) return;
    used.add(book.id);
    items.push(bookToOrderItem(book, qty));
  }

  const bundleChance = profile.orderCount >= 3 ? 0.62 : profile.orderCount === 2 ? 0.48 : 0.35;
  if (rng() < bundleChance) {
    const bundle = pick(ASSOCIATION_BUNDLES);
    for (const title of bundle) {
      addBook(byTitle.get(title), randInt(1, 2));
    }
  }

  const genrePool =
    profile.genreBias != null
      ? booksWithIds.filter((b) => b.genre === profile.genreBias)
      : booksWithIds;

  const extraCount = randInt(0, 2);
  for (let i = 0; i < extraCount; i++) {
    const candidate = pick(genrePool.length ? genrePool : booksWithIds);
    addBook(candidate, randInt(1, 2));
  }

  if (items.length === 0) {
    addBook(pick(booksWithIds), 1);
  }

  return items;
}

function buildOrderDoc(user, items, createdAt) {
  const subtotal = items.reduce((s, it) => s + it.price * it.quantity, 0);
  const shippingCost = subtotal >= 500 ? 0 : 49;
  return {
    userId: user.uid,
    userEmail: user.email,
    customer: {
      fullName: user.displayName || `Покупець ${user.uid}`,
      phone: `+380${randInt(500000000, 999999999)}`,
      email: user.email,
    },
    delivery: {
      mode: 'warehouse',
      country: 'Україна',
      city: pick(['Київ', 'Львів', 'Одеса', 'Харків', 'Дніпро']),
      departmentLabel: 'Відділення №1',
      source: 'seed',
    },
    payment: { method: pick(['card', 'cash_on_delivery', 'bank_transfer']) },
    items,
    subtotal,
    shippingCost,
    total: subtotal + shippingCost,
    status: pick(['completed', 'completed', 'processing']),
    orderNotes: '',
    seededAt: FieldValue.serverTimestamp(),
    createdAt: Timestamp.fromDate(createdAt),
  };
}

function printOrderDistribution(users) {
  const hist = new Map();
  let orderSum = 0;
  for (const u of users) {
    const k = u.orderCount;
    hist.set(k, (hist.get(k) || 0) + 1);
    orderSum += k;
  }
  const buyers = users.filter((u) => u.orderCount > 0).length;
  const lines = [...hist.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([orders, count]) => `      ${orders} зам.: ${count} корист.`)
    .join('\n');
  console.log('   Розподіл замовлень на користувача:');
  console.log(lines);
  console.log(
    `      → ${orderSum} замовлень / ${buyers} покупців ≈ ${(orderSum / buyers).toFixed(2)} на покупця`
  );
}

async function seedOrdersAndFunnel(users, booksWithIds) {
  const byTitle = booksByTitle(booksWithIds);

  const orders = [];
  const funnelEvents = [];

  let ordersCreated = 0;
  const refDate = new Date();

  function appendOrderForUser(user, orderIndex, totalForUser) {
    const profile = {
      segment: user.segment,
      orderCount: user.orderCount,
      genreBias: user.genreBias,
    };
    const createdAt = orderDateForUser(profile, orderIndex, totalForUser, refDate);

    const items = buildOrderItems(booksWithIds, profile, byTitle);
    orders.push(buildOrderDoc(user, items, createdAt));
    ordersCreated += 1;

    const cartAdds = randInt(1, profile.orderCount >= 3 ? 5 : 4);
    const purchases = randInt(1, Math.min(cartAdds, items.length + 1));
    for (let c = 0; c < cartAdds; c++) {
      funnelEvents.push({
        eventName: c < purchases ? 'purchase' : 'add_to_cart',
        sessionId: `seed_sess_${user.uid}_${ordersCreated}`,
        userId: user.uid,
        userEmail: user.email,
        params: { source: 'seed' },
        createdAt: Timestamp.fromDate(
          new Date(createdAt.getTime() - randInt(1, 48) * 3600000)
        ),
      });
    }
    if (rng() < 0.35) {
      funnelEvents.push({
        eventName: 'view_cart',
        sessionId: `seed_sess_${user.uid}_${ordersCreated}`,
        userId: user.uid,
        userEmail: user.email,
        params: {},
        createdAt: Timestamp.fromDate(createdAt),
      });
    }
  }

  for (const user of users) {
    if (user.orderCount <= 0) continue;
    for (let o = 0; o < user.orderCount; o++) {
      appendOrderForUser(user, o, user.orderCount);
    }
  }

  for (const user of users) {
    if (user.orderCount !== 0) continue;
    const abandoned = randInt(3, 8);
    const eventDate = randomDateWithinDays(120, 20);
    for (let i = 0; i < abandoned; i++) {
      funnelEvents.push({
        eventName: 'add_to_cart',
        sessionId: `seed_abandon_${user.uid}_${i}`,
        userId: user.uid,
        userEmail: user.email,
        params: { abandoned: true },
        createdAt: Timestamp.fromDate(eventDate),
      });
    }
  }

  const orderN = await commitBatches('orders', orders);
  const funnelN = await commitBatches('funnel_events', funnelEvents);

  console.log(`🛒 Додано ${orderN} замовлень.`);
  console.log(`📊 Додано ${funnelN} подій воронки (funnel_events).`);
  printOrderDistribution(users);

  return { orderN, funnelN };
}

async function seedDatabase() {
  try {
    console.log('⏳ Seed для кластеризації та Apriori...\n');

    let booksWithIds;
    let users;

    if (ordersOnly) {
      booksWithIds = await loadExistingBooks();
      const profiles = planRealisticPopulation();
      users = profiles.map((p, i) => ({
        uid: `seed_user_${String(i + 1).padStart(3, '0')}`,
        email: `seed.customer${i + 1}@bookstore.test`,
        segment: p.segment,
        orderCount: p.orderCount,
        genreBias: p.genreBias,
      }));
      console.log(`📚 Завантажено ${booksWithIds.length} книг з Firestore.`);
    } else {
      booksWithIds = await seedBooks();
      users = await seedUsers();
    }

    const { orderN, funnelN } = await seedOrdersAndFunnel(users, booksWithIds);

    console.log('\n🎉 Готово.');
    console.log(`   Книг у каталозі: ${booksWithIds.length}`);
    console.log(`   Користувачів seed: ${users.length}`);
    console.log(`   Замовлень: ${orderN} (ціль: ${ORDER_COUNT})`);
    console.log(`   Подій воронки: ${funnelN}`);
    console.log(`   Бандлів для Apriori: ${ASSOCIATION_BUNDLES.length} пар`);
    console.log('\n   Адмінка: аналітика → кластеризація / асоціативні правила.');
    console.log('   Рекомендовані пороги Apriori: minSupport=0.06, minConfidence=0.25\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Помилка seed:', error);
    process.exit(1);
  }
}

seedDatabase();
