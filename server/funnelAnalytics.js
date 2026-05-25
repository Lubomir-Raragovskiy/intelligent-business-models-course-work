const FUNNEL_EVENTS = [
  'view_item_list',
  'view_item',
  'add_to_cart',
  'view_cart',
  'begin_checkout',
  'purchase',
];

const FUNNEL_LABELS = {
  view_item_list: 'Каталог',
  view_item: 'Перегляд книги',
  add_to_cart: 'Додано в кошик',
  view_cart: 'Кошик',
  begin_checkout: 'Початок оформлення',
  purchase: 'Покупка',
};

function buildFunnelSteps(countsByEvent) {
  const baseCount = countsByEvent.view_item_list || countsByEvent.view_item || 1;
  return FUNNEL_EVENTS.map((event) => {
    const count = countsByEvent[event] || 0;
    const conversionFromTop = baseCount > 0 ? count / baseCount : 0;
    return {
      event,
      label: FUNNEL_LABELS[event],
      count,
      conversionFromTop,
    };
  });
}

function addRatesBetweenSteps(steps) {
  return steps.map((step, index) => {
    if (index === 0) {
      return { ...step, conversionFromPrevious: 1 };
    }
    const prev = steps[index - 1].count || 0;
    const conversionFromPrevious = prev > 0 ? step.count / prev : 0;
    return { ...step, conversionFromPrevious };
  });
}

async function aggregateFunnelFromFirestore(db, days = 30) {
  const since = new Date();
  since.setDate(since.getDate() - days);

  const snap = await db
    .collection('funnel_events')
    .where('createdAt', '>=', since)
    .get();

  const eventSessions = {};
  const eventTotals = {};

  snap.forEach((doc) => {
    const data = doc.data();
    const eventName = data.eventName;
    if (!FUNNEL_EVENTS.includes(eventName)) return;

    eventTotals[eventName] = (eventTotals[eventName] || 0) + 1;

    const sessionKey = data.sessionId || doc.id;
    if (!eventSessions[eventName]) eventSessions[eventName] = new Set();
    eventSessions[eventName].add(sessionKey);
  });

  const countsByEvent = {};
  FUNNEL_EVENTS.forEach((event) => {
    countsByEvent[event] = eventSessions[event]?.size || 0;
  });

  const ordersSnap = await db.collection('orders').where('createdAt', '>=', since).get();
  const purchaseOrders = ordersSnap.size;
  if (purchaseOrders > countsByEvent.purchase) {
    countsByEvent.purchase = purchaseOrders;
  }

  const steps = addRatesBetweenSteps(buildFunnelSteps(countsByEvent));

  return {
    source: 'firestore',
    periodDays: days,
    totalEvents: snap.size,
    steps,
  };
}

async function recordFunnelEvent(db, payload) {
  const { eventName, sessionId, params, userId, userEmail } = payload;

  if (!FUNNEL_EVENTS.includes(eventName)) {
    throw new Error('Невідома подія воронки');
  }

  await db.collection('funnel_events').add({
    eventName,
    sessionId: sessionId || null,
    params: params || {},
    userId: userId || null,
    userEmail: userEmail || null,
    createdAt: new Date(),
  });
}

module.exports = {
  FUNNEL_EVENTS,
  FUNNEL_LABELS,
  aggregateFunnelFromFirestore,
  recordFunnelEvent,
};
