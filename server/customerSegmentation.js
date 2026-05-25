'use strict';

const { spawn } = require('child_process');
const path = require('path');

const PROJECT_ROOT = path.join(__dirname, '..');
const PYTHON_SCRIPT = path.join(
  PROJECT_ROOT,
  'analytics',
  'customer_segmentation',
  'api_runner.py'
);

function toIsoDate(value) {
  if (!value) return null;
  if (typeof value.toDate === 'function') {
    return value.toDate().toISOString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  if (value._seconds != null) {
    return new Date(value._seconds * 1000).toISOString();
  }
  return null;
}

/**
 * Transform Firestore orders + funnel events into Python pipeline input.
 */
function buildPythonPayload(orders, funnelEvents = [], usersById = new Map()) {
  const orderRows = [];
  const cartRows = [];
  const loginRows = [];
  const userEmails = {};

  for (const o of orders) {
    const uid = o.userId;
    if (!uid) continue;

    if (o.userEmail) userEmails[uid] = o.userEmail;

    const orderDate = toIsoDate(o.createdAt) || new Date().toISOString();
    const orderId = o.id || `${uid}_${orderDate}`;
    const items = Array.isArray(o.items) ? o.items : [];

    if (items.length === 0) {
      const amount = Number(o.total) || 0;
      orderRows.push({
        user_id: uid,
        order_id: orderId,
        order_date: orderDate,
        amount,
        genre: 'other',
        quantity: 1,
      });
    } else {
      for (const it of items) {
        orderRows.push({
          user_id: uid,
          order_id: orderId,
          order_date: orderDate,
          amount: (Number(it.price) || 0) * (Number(it.quantity) || 1),
          genre: it.genre || 'other',
          quantity: Number(it.quantity) || 1,
        });
      }
    }
  }

  for (const ev of funnelEvents) {
    const uid = ev.userId;
    if (!uid) continue;
    if (ev.userEmail) userEmails[uid] = ev.userEmail;

    const eventDate = toIsoDate(ev.createdAt) || new Date().toISOString();
    const name = ev.eventName;

    if (name === 'add_to_cart' || name === 'view_cart') {
      cartRows.push({ user_id: uid, event_date: eventDate, purchased: 0 });
    } else if (name === 'purchase') {
      cartRows.push({ user_id: uid, event_date: eventDate, purchased: 1 });
    }
  }

  for (const [uid, profile] of usersById.entries()) {
    if (profile.email) userEmails[uid] = profile.email;
    const loginDate = toIsoDate(profile.updatedAt) || toIsoDate(profile.lastLoginAt);
    if (loginDate) {
      loginRows.push({ user_id: uid, login_date: loginDate });
    }
  }

  return {
    orders: orderRows,
    cart_events: cartRows,
    logins: loginRows,
    userEmails,
    orderCount: orders.length,
  };
}

function runPythonSegmentation(payload, options = {}) {
  const pythonBin = process.env.PYTHON_BIN || process.env.PYTHON_PATH || 'python';
  const input = JSON.stringify({
    ...payload,
    options: {
      k: options.k,
      auto_k: options.autoK !== false,
      k_min: options.kMin ?? 2,
      k_max: options.kMax ?? 10,
      period_days: options.periodDays ?? 365,
      reference_date: options.referenceDate || new Date().toISOString(),
      plot_elbow: Boolean(options.plotElbow),
    },
  });

  return new Promise((resolve, reject) => {
    const proc = spawn(
      pythonBin,
      ['-m', 'analytics.customer_segmentation.api_runner'],
      {
        cwd: PROJECT_ROOT,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
        windowsHide: true,
      }
    );

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });

    proc.on('error', (err) => {
      reject(
        new Error(
          `Не вдалося запустити модуль аналітики: ${err.message}. Зверніться до адміністратора сервера.`
        )
      );
    });

    proc.on('close', (code) => {
      const tryParseStdout = () => {
        const combined = stdout.trim();
        if (!combined) return null;
        try {
          return JSON.parse(combined);
        } catch {
          return null;
        }
      };

      if (code !== 0) {
        const fromStdout = tryParseStdout();
        if (fromStdout?.error) {
          return reject(new Error(fromStdout.error));
        }
        let message = stderr.trim() || `Python завершився з кодом ${code}`;
        try {
          const errJson = JSON.parse(stderr.trim());
          if (errJson.error) message = errJson.error;
        } catch {
          /* keep message */
        }
        return reject(new Error(message));
      }

      try {
        const parsed = tryParseStdout();
        if (!parsed) {
          throw new Error('empty');
        }
        if (parsed.error) {
          return reject(new Error(parsed.error));
        }
        resolve(parsed);
      } catch {
        if (stderr.trim()) {
          try {
            const errJson = JSON.parse(stderr.trim());
            if (errJson.error) return reject(new Error(errJson.error));
          } catch {
            /* fall through */
          }
        }
        reject(new Error(`Некоректна JSON-відповідь Python: ${stdout.slice(0, 200)}`));
      }
    });

    proc.stdin.write(input, 'utf8');
    proc.stdin.end();
  });
}

async function runCustomerSegmentation(db, marketBasketAnalytics, options = {}) {
  const ordersSnap = await db.collection('orders').get();
  const orders = marketBasketAnalytics.normalizeOrdersFromSnapshot(ordersSnap);

  let funnelEvents = [];
  try {
    const funnelSnap = await db.collection('funnel_events').limit(5000).get();
    funnelEvents = funnelSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (funnelErr) {
    console.warn('funnel_events недоступні для сегментації:', funnelErr.message);
  }

  const userIds = [...new Set(orders.map((o) => o.userId).filter(Boolean))];
  const usersById = new Map();

  await Promise.all(
    userIds.slice(0, 500).map(async (uid) => {
      try {
        const doc = await db.collection('users').doc(uid).get();
        if (doc.exists) {
          usersById.set(uid, doc.data());
        }
      } catch {
        /* ignore */
      }
    })
  );

  const payload = buildPythonPayload(orders, funnelEvents, usersById);
  const result = await runPythonSegmentation(payload, options);
  return result;
}

module.exports = {
  buildPythonPayload,
  runPythonSegmentation,
  runCustomerSegmentation,
};
