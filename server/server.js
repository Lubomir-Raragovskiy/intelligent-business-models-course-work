const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const admin = require('firebase-admin');
const supabaseStorage = require('./supabaseStorage');
const { setUserRoleClaim, isAdminFromToken, setExplicitUserRole } = require('./authClaims');
const marketBasketAnalytics = require('./marketBasketAnalytics');
const funnelAnalytics = require('./funnelAnalytics');
const ga4Data = require('./googleAnalyticsData');
const googleTrends = require('./googleTrends');
const delengine = require('./delengine');
const customerSegmentation = require('./customerSegmentation');

const serviceAccount = require('./firebase-credentials.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const firestoreDatabaseId =
  process.env.FIRESTORE_DATABASE_ID || process.env.VITE_FIRESTORE_DATABASE_ID;

const db = admin.firestore();
if (firestoreDatabaseId) {
  db.settings({ databaseId: firestoreDatabaseId });
}

const app = express();
const PORT = process.env.PORT || 8000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Дозволені лише файли зображень'));
    }
  },
});

async function verifyFirebaseToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Потрібна авторизація Firebase' });
  }

  try {
    const token = authHeader.split('Bearer ')[1];
    req.user = await admin.auth().verifyIdToken(token);
    next();
  } catch {
    return res.status(401).json({ error: 'Невалідний або прострочений токен' });
  }
}

app.post('/api/auth/claims', verifyFirebaseToken, async (req, res) => {
  try {
    const role = await setUserRoleClaim(req.user.uid, req.user.email);

    try {
      await db.collection('users').doc(req.user.uid).set(
        {
          email: req.user.email,
          role,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    } catch (dbErr) {
      console.warn('Не вдалося зберегти users doc (claims встановлено):', dbErr.message);
    }

    res.json({
      role,
      email: req.user.email,
      message: 'Custom claims оновлено. Оновіть токен на клієнті (getIdToken(true)).',
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Не вдалося встановити custom claims' });
  }
});

function verifyAdmin(req, res, next) {
  if (!isAdminFromToken(req.user)) {
    return res.status(403).json({ error: 'Доступ лише для адміністратора' });
  }
  next();
}

async function countAdminsExcluding(excludeUid) {
  let n = 0;
  let nextPageToken;
  do {
    const result = await admin.auth().listUsers(1000, nextPageToken);
    for (const u of result.users) {
      if (u.uid === excludeUid) continue;
      if (u.customClaims?.role === 'admin') n += 1;
    }
    nextPageToken = result.pageToken;
  } while (nextPageToken);
  return n;
}

async function syncUserFirestoreDoc(uid, partial) {
  await db
    .collection('users')
    .doc(uid)
    .set(
      {
        ...partial,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
}

app.get('/api/admin/users', verifyFirebaseToken, verifyAdmin, async (req, res) => {
  try {
    const users = [];
    let nextPageToken;
    do {
      const result = await admin.auth().listUsers(1000, nextPageToken);
      for (const record of result.users) {
        let fd = {};
        try {
          const doc = await db.collection('users').doc(record.uid).get();
          if (doc.exists) fd = doc.data();
        } catch {
          fd = {};
        }
        users.push({
          uid: record.uid,
          email: record.email || '',
          displayName: fd.displayName || record.displayName || '',
          role: record.customClaims?.role || fd.role || 'user',
          disabled: record.disabled,
          emailVerified: record.emailVerified,
          createdAt: record.metadata.creationTime,
          lastSignIn: record.metadata.lastSignInTime,
        });
      }
      nextPageToken = result.pageToken;
    } while (nextPageToken);

    res.json({ users });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Не вдалося отримати список користувачів' });
  }
});

app.get('/api/admin/users/:uid', verifyFirebaseToken, verifyAdmin, async (req, res) => {
  try {
    const { uid } = req.params;
    const record = await admin.auth().getUser(uid);
    let fd = {};
    const doc = await db.collection('users').doc(uid).get();
    if (doc.exists) fd = doc.data();

    res.json({
      uid: record.uid,
      email: record.email || '',
      displayName: fd.displayName || record.displayName || '',
      role: record.customClaims?.role || fd.role || 'user',
      disabled: record.disabled,
      emailVerified: record.emailVerified,
      createdAt: record.metadata.creationTime,
      lastSignIn: record.metadata.lastSignInTime,
    });
  } catch (error) {
    if (error.code === 'auth/user-not-found') {
      return res.status(404).json({ error: 'Користувача не знайдено' });
    }
    res.status(500).json({ error: error.message || 'Помилка' });
  }
});

app.post('/api/admin/users', verifyFirebaseToken, verifyAdmin, async (req, res) => {
  try {
    const { email, password, displayName, role } = req.body || {};
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Вкажіть email' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Пароль має містити щонайменше 6 символів' });
    }

    const roleNorm = role === 'admin' ? 'admin' : 'user';

    const userRecord = await admin.auth().createUser({
      email: email.trim(),
      password: String(password),
      displayName: displayName && String(displayName).trim() ? String(displayName).trim() : undefined,
      emailVerified: false,
    });

    await setExplicitUserRole(userRecord.uid, roleNorm);
    await syncUserFirestoreDoc(userRecord.uid, {
      email: email.trim(),
      displayName: displayName && String(displayName).trim() ? String(displayName).trim() : '',
      role: roleNorm,
    });

    res.status(201).json({
      uid: userRecord.uid,
      email: userRecord.email,
      role: roleNorm,
      message: 'Користувача створено',
    });
  } catch (error) {
    if (error.code === 'auth/email-already-exists') {
      return res.status(409).json({ error: 'Цей email уже зареєстровано' });
    }
    res.status(500).json({ error: error.message || 'Не вдалося створити користувача' });
  }
});

app.patch('/api/admin/users/:uid', verifyFirebaseToken, verifyAdmin, async (req, res) => {
  try {
    const { uid } = req.params;
    const { displayName, role, email, password } = req.body || {};

    const record = await admin.auth().getUser(uid);
    const currentRole = record.customClaims?.role || 'user';

    if (role === 'user' && currentRole === 'admin') {
      const others = await countAdminsExcluding(uid);
      if (others < 1) {
        return res.status(400).json({ error: 'Не можна зняти останнього адміністратора' });
      }
    }

    const authUpdate = {};
    if (email !== undefined && email !== null && String(email).trim()) {
      authUpdate.email = String(email).trim();
    }
    if (password !== undefined && password !== null && String(password).length > 0) {
      if (String(password).length < 6) {
        return res.status(400).json({ error: 'Пароль має містити щонайменше 6 символів' });
      }
      authUpdate.password = String(password);
    }
    if (displayName !== undefined && displayName !== null) {
      authUpdate.displayName = String(displayName).trim();
    }

    if (Object.keys(authUpdate).length > 0) {
      await admin.auth().updateUser(uid, authUpdate);
    }

    if (role === 'admin' || role === 'user') {
      await setExplicitUserRole(uid, role);
    }

    const after = await admin.auth().getUser(uid);
    const effectiveRole = after.customClaims?.role || 'user';
    const firePartial = {
      email: after.email || '',
      role: effectiveRole,
    };
    if (displayName !== undefined && displayName !== null) {
      firePartial.displayName = String(displayName).trim();
    }
    await syncUserFirestoreDoc(uid, firePartial);

    res.json({
      uid,
      email: after.email,
      role: effectiveRole,
      message: 'Користувача оновлено',
    });
  } catch (error) {
    if (error.code === 'auth/user-not-found') {
      return res.status(404).json({ error: 'Користувача не знайдено' });
    }
    res.status(500).json({ error: error.message || 'Не вдалося оновити користувача' });
  }
});

app.delete('/api/admin/users/:uid', verifyFirebaseToken, verifyAdmin, async (req, res) => {
  try {
    const { uid } = req.params;
    if (uid === req.user.uid) {
      return res.status(400).json({ error: 'Не можна видалити власний обліковий запис' });
    }

    let record;
    try {
      record = await admin.auth().getUser(uid);
    } catch (e) {
      if (e.code === 'auth/user-not-found') {
        await db.collection('users').doc(uid).delete().catch(() => {});
        return res.json({ ok: true, message: 'Документ очищено (користувач Auth уже відсутній)' });
      }
      throw e;
    }

    if (record.customClaims?.role === 'admin') {
      const others = await countAdminsExcluding(uid);
      if (others < 1) {
        return res.status(400).json({ error: 'Не можна видалити останнього адміністратора' });
      }
    }

    await admin.auth().deleteUser(uid);
    await db.collection('users').doc(uid).delete().catch(() => {});

    res.json({ ok: true, message: 'Користувача видалено' });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Не вдалося видалити користувача' });
  }
});

app.get('/api/admin/analytics/clustering', verifyFirebaseToken, verifyAdmin, async (req, res) => {
  try {
    const autoK = req.query.autoK !== '0' && req.query.autoK !== 'false';
    let k = parseInt(req.query.k, 10);
    if (Number.isNaN(k) || k < 1) k = null;
    if (k != null && k > 12) k = 12;

    let periodDays = parseInt(req.query.periodDays, 10);
    if (Number.isNaN(periodDays) || periodDays < 30) periodDays = 365;

    const plotElbow = req.query.plotElbow === '1' || req.query.plotElbow === 'true';

    const snap = await db.collection('orders').get();
    const orders = marketBasketAnalytics.normalizeOrdersFromSnapshot(snap);

    if (orders.length === 0) {
      return res.json({
        engine: 'python',
        message: 'Немає замовлень для аналізу. Додайте тестові або реальні покупки в магазині.',
        featureNames: [],
        k: 0,
        customers: [],
        centroids: [],
        orderCount: 0,
      });
    }

    const result = await customerSegmentation.runCustomerSegmentation(db, marketBasketAnalytics, {
      k: autoK ? null : k,
      autoK,
      periodDays,
      plotElbow,
    });

    res.json(result);
  } catch (error) {
    console.error('Clustering error:', error.message);
    res.status(500).json({ error: error.message || 'Помилка кластеризації' });
  }
});

app.get('/api/admin/analytics/association-rules', verifyFirebaseToken, verifyAdmin, async (req, res) => {
  try {
    let minSupport = parseFloat(req.query.minSupport);
    let minConfidence = parseFloat(req.query.minConfidence);
    if (Number.isNaN(minSupport)) minSupport = 0.08;
    if (Number.isNaN(minConfidence)) minConfidence = 0.25;
    minSupport = Math.min(1, Math.max(0.01, minSupport));
    minConfidence = Math.min(1, Math.max(0.05, minConfidence));

    const snap = await db.collection('orders').get();
    const orders = marketBasketAnalytics.normalizeOrdersFromSnapshot(snap);
    const { transactions, idToMeta } = marketBasketAnalytics.buildBookIdTransactions(orders);
    const { rules, frequentItemsets, transactionCount } = marketBasketAnalytics.mineAssociationRules(
      transactions,
      minSupport,
      minConfidence
    );

    const enrichRule = (r) => ({
      antecedent: r.antecedent,
      consequent: r.consequent,
      antecedentLabels: r.antecedent.map((id) => idToMeta.get(id)?.title || id),
      consequentLabels: r.consequent.map((id) => idToMeta.get(id)?.title || id),
      support: r.support,
      confidence: r.confidence,
      lift: r.lift,
    });

    res.json({
      minSupport,
      minConfidence,
      orderCount: orders.length,
      transactionCount,
      basketTransactionCount: transactionCount,
      rules: rules.map(enrichRule),
      uniqueBooksInOrders: idToMeta.size,
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Помилка пошуку асоціативних правил' });
  }
});

app.post('/api/analytics/funnel-event', async (req, res) => {
  try {
    const { eventName, sessionId, params } = req.body || {};
    let userId = null;
    let userEmail = null;
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1]);
        userId = decoded.uid;
        userEmail = decoded.email || null;
      } catch {
        /* anonymous funnel events allowed */
      }
    }

    await funnelAnalytics.recordFunnelEvent(db, {
      eventName,
      sessionId,
      params,
      userId,
      userEmail,
    });

    res.status(201).json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error.message || 'Невалідна подія воронки' });
  }
});

app.get('/api/admin/analytics/purchase-funnel', verifyFirebaseToken, verifyAdmin, async (req, res) => {
  try {
    let days = parseInt(req.query.days, 10);
    if (Number.isNaN(days) || days < 1) days = 30;
    if (days > 90) days = 90;

    const local = await funnelAnalytics.aggregateFunnelFromFirestore(db, days);
    res.json(local);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Помилка воронки покупок' });
  }
});

app.get('/api/admin/analytics/ga-data', verifyFirebaseToken, verifyAdmin, async (req, res) => {
  try {
    let days = parseInt(req.query.days, 10);
    if (Number.isNaN(days) || days < 1) days = 30;
    if (days > 90) days = 90;

    if (!ga4Data.isConfigured()) {
      return res.json({
        configured: false,
        periodDays: days,
        ga4: null,
        error: null,
      });
    }

    let ga4 = null;
    let ga4Error = null;
    try {
      ga4 = await ga4Data.fetchGa4Overview(days);
    } catch (err) {
      ga4Error = err.message;
    }

    res.json({
      configured: true,
      periodDays: days,
      ga4,
      error: ga4Error,
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Помилка даних GA4' });
  }
});

app.get('/api/admin/analytics/trends', verifyFirebaseToken, verifyAdmin, async (req, res) => {
  try {
    const keywords = (req.query.keywords || 'книги,книжковий магазин')
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean)
      .slice(0, 5);
    const geo = (req.query.geo || process.env.GOOGLE_TRENDS_GEO || 'UA').trim();
    
    let months = parseInt(req.query.months, 10);
    if (Number.isNaN(months) || months < 1) months = 3;

    const trends = await googleTrends.fetchInterestOverTime(keywords, geo, months);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.json(trends);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Помилка Google Trends' });
  }
});

function handleDelengineError(res, error) {
  const status = error.statusCode && error.statusCode >= 400 && error.statusCode < 600
    ? error.statusCode
    : 500;
  res.status(status).json({ error: error.message || 'Помилка Delengine API' });
}

app.get('/api/delivery/settlements', verifyFirebaseToken, async (req, res) => {
  try {
    const name = String(req.query.name || '').trim();
    if (name.length < 2) {
      return res.status(400).json({ error: 'Параметр name має містити щонайменше 2 символи' });
    }
    const result = await delengine.searchSettlements(name, req.query.page || '1');
    res.json(result);
  } catch (error) {
    handleDelengineError(res, error);
  }
});

app.get('/api/delivery/streets', verifyFirebaseToken, async (req, res) => {
  try {
    const name = String(req.query.name || '').trim();
    const settlementUuid = String(req.query.settlementUuid || '').trim();
    if (!settlementUuid) {
      return res.status(400).json({ error: 'Потрібен settlementUuid' });
    }
    if (name.length < 2) {
      return res.status(400).json({ error: 'Параметр name має містити щонайменше 2 символи' });
    }
    const result = await delengine.searchStreets({
      name,
      settlementUuid,
      page: req.query.page || '1',
    });
    res.json(result);
  } catch (error) {
    handleDelengineError(res, error);
  }
});

app.get('/api/delivery/companies', verifyFirebaseToken, async (req, res) => {
  try {
    const result = await delengine.listCompanies();
    res.json(result);
  } catch (error) {
    handleDelengineError(res, error);
  }
});

app.get('/api/delivery/departments', verifyFirebaseToken, async (req, res) => {
  try {
    const settlementUuid = String(req.query.settlementUuid || '').trim();
    if (!settlementUuid) {
      return res.status(400).json({ error: 'Потрібен settlementUuid' });
    }
    const name = String(req.query.name || '').trim();
    const result = await delengine.searchDepartments({
      settlementUuid,
      companyUuid: String(req.query.companyUuid || '').trim(),
      name: name.length >= 2 ? name : undefined,
      page: req.query.page || '1',
    });
    res.json(result);
  } catch (error) {
    handleDelengineError(res, error);
  }
});

app.get('/api/health', async (req, res) => {
  const storageStatus = await supabaseStorage.checkConnection();
  res.json({
    ok: true,
    storage: 'supabase',
    firebase: { auth: true, firestore: true },
    supabaseStorage: storageStatus,
    delengine: delengine.isConfigured(),
    pythonSegmentation: process.env.PYTHON_BIN || process.env.PYTHON_PATH || 'python',
  });
});

app.get('/api/avatars/signed-url', verifyFirebaseToken, async (req, res) => {
  try {
    if (!supabaseStorage.isConfigured()) {
      return res.status(503).json({ error: 'Supabase Storage не налаштовано.' });
    }

    const userDoc = await db.collection('users').doc(req.user.uid).get();
    const storagePath = userDoc.exists ? userDoc.data().avatarStoragePath : null;

    let photoURL = null;
    if (storagePath) {
      try {
        photoURL = await supabaseStorage.createSignedStorageUrl(storagePath);
      } catch {
        photoURL = await supabaseStorage.getAvatarSignedUrlForUser(req.user.uid);
      }
    } else {
      photoURL = await supabaseStorage.getAvatarSignedUrlForUser(req.user.uid);
    }

    if (!photoURL) {
      return res.status(404).json({ error: 'Аватар не знайдено' });
    }

    res.json({ photoURL });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Не вдалося отримати посилання на аватар' });
  }
});

app.post(
  '/api/avatars/upload',
  verifyFirebaseToken,
  upload.single('avatar'),
  async (req, res) => {
    try {
      if (!supabaseStorage.isConfigured()) {
        return res.status(503).json({
          error:
            'Supabase Storage не налаштовано. Додайте SUPABASE_URL та SUPABASE_SERVICE_ROLE_KEY у .env.',
        });
      }

      if (!req.file) {
        return res.status(400).json({ error: 'Файл аватара не передано' });
      }

      const { photoURL, storagePath } = await supabaseStorage.uploadAvatar(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype,
        req.user.uid
      );

      res.status(201).json({
        photoURL,
        storagePath,
        storageProvider: 'supabase',
        message: 'Аватар завантажено в Supabase Storage',
      });
    } catch (error) {
      res.status(500).json({
        error: error.message || 'Не вдалося завантажити аватар',
      });
    }
  }
);

app.post('/api/covers/resolve', async (req, res) => {
  try {
    if (!supabaseStorage.isConfigured()) {
      return res.status(503).json({ error: 'Сховище обкладинок не налаштовано.' });
    }

    const items = req.body?.items;
    if (!Array.isArray(items) || items.length === 0) {
      return res.json({ urlsById: {} });
    }

    if (items.length > 200) {
      return res.status(400).json({ error: 'Занадто багато обкладинок за один запит (макс. 200).' });
    }

    const pathById = {};
    for (const item of items) {
      if (!item?.id || !item?.storagePath) continue;
      try {
        pathById[item.id] = supabaseStorage.assertValidCoverStoragePath(item.storagePath);
      } catch {
        /* skip invalid */
      }
    }

    const urlsByPath = await supabaseStorage.resolveCoverDisplayUrls(Object.values(pathById));
    const urlsById = {};
    for (const [id, path] of Object.entries(pathById)) {
      if (urlsByPath[path]) urlsById[id] = urlsByPath[path];
    }

    res.json({ urlsById });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Не вдалося отримати посилання на обкладинки' });
  }
});

app.get('/api/covers/url', async (req, res) => {
  try {
    if (!supabaseStorage.isConfigured()) {
      return res.status(503).json({ error: 'Сховище обкладинок не налаштовано.' });
    }

    const storagePath = req.query.storagePath;
    if (!storagePath) {
      return res.status(400).json({ error: 'Потрібен параметр storagePath' });
    }

    const coverUrl = await supabaseStorage.getCoverDisplayUrl(storagePath);
    res.json({ coverUrl });
  } catch (error) {
    res.status(400).json({ error: error.message || 'Не вдалося отримати посилання' });
  }
});

app.post(
  '/api/covers/upload',
  verifyFirebaseToken,
  verifyAdmin,
  upload.single('cover'),
  async (req, res) => {
  try {
    if (!supabaseStorage.isConfigured()) {
      return res.status(503).json({
        error: 'Supabase Storage не налаштовано. Додайте SUPABASE_URL та SUPABASE_SERVICE_ROLE_KEY у .env.',
      });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Файл обкладинки не передано' });
    }

    const { coverUrl, storagePath, fileName } = await supabaseStorage.uploadCover(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype
    );

    res.status(201).json({
      coverUrl,
      storagePath,
      fileName,
      storageProvider: 'supabase',
      message: 'Обкладинку завантажено в Supabase Storage',
    });
  } catch (error) {
    res.status(500).json({
      error: error.message || 'Не вдалося завантажити обкладинку в Supabase Storage',
    });
  }
});

app.post('/books', async (req, res) => {
  try {
    const bookData = req.body;

    if (!bookData.title || !bookData.author || bookData.price === undefined) {
      return res.status(400).json({ error: "Не всі обов'язкові поля заповнені" });
    }

    const docRef = await db.collection('books').add(bookData);

    res.status(201).json({
      message: 'Книгу успішно додано!',
      book_id: docRef.id,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/books', async (req, res) => {
  try {
    const snapshot = await db.collection('books').get();
    const books = [];

    snapshot.forEach((doc) => {
      books.push({ id: doc.id, ...doc.data() });
    });

    res.status(200).json(books);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.message });
  }
  if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
});

app.listen(PORT, async () => {
  console.log(`Сервер працює на порту ${PORT}`);
  if (supabaseStorage.isConfigured()) {
    try {
      supabaseStorage.assertSupabaseServerKey(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
      console.log('Supabase Storage: ключ сервера перевірено');
    } catch (keyErr) {
      console.error('Supabase Storage:', keyErr.message);
    }
  }
  if (delengine.isConfigured()) {
    console.log('Delengine API: ключ налаштовано');
  } else {
    console.warn('Delengine API: DELENGINE_API_TOKEN не задано — підказки адреси недоступні');
  }

  if (firestoreDatabaseId) {
    console.log(`Firestore databaseId: ${firestoreDatabaseId}`);
  } else {
    console.warn(
      'Firestore: FIRESTORE_DATABASE_ID не задано — використовується база за замовчуванням. ' +
        'Якщо у проєкті база "default", додайте VITE_FIRESTORE_DATABASE_ID=default у .env'
    );
  }

  const status = await supabaseStorage.checkConnection();
  if (status.ok) {
    console.log(`Supabase Storage: bucket "${status.bucket}", prefix "${status.prefix}"`);
  } else if (status.configured) {
    console.warn('Supabase Storage: помилка —', status.error);
  } else {
    console.warn('Supabase Storage: SUPABASE_URL / SERVICE_ROLE_KEY не задано');
  }
});
