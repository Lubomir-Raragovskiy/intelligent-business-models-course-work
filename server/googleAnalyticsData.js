const EVENT_LABELS = {
  view_item_list: 'Каталог',
  view_item: 'Перегляд книги',
  add_to_cart: 'Додано в кошик',
  view_cart: 'Кошик',
  begin_checkout: 'Початок оформлення',
  purchase: 'Покупка',
  page_view: 'Перегляд сторінки',
  session_start: 'Початок сесії',
  first_visit: 'Перший візит',
};

function isConfigured() {
  return Boolean(process.env.GA4_PROPERTY_ID);
}

function getCredentialsOptions() {
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return { keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS };
  }

  const clientEmail = process.env.GA4_CLIENT_EMAIL;
  const privateKey = process.env.GA4_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (clientEmail && privateKey) {
    return {
      credentials: {
        client_email: clientEmail,
        private_key: privateKey,
      },
    };
  }

  return null;
}

function createGa4Client() {
  let BetaAnalyticsDataClient;
  try {
    ({ BetaAnalyticsDataClient } = require('@google-analytics/data'));
  } catch {
    throw new Error('Встановіть пакет @google-analytics/data на сервері');
  }

  const creds = getCredentialsOptions();
  if (!creds) {
    throw new Error(
      'Для GA4 Data API вкажіть GOOGLE_APPLICATION_CREDENTIALS або GA4_CLIENT_EMAIL + GA4_PRIVATE_KEY'
    );
  }

  const propertyId = process.env.GA4_PROPERTY_ID.replace(/^properties\//, '');
  const client = new BetaAnalyticsDataClient(creds);

  return { client, propertyId };
}

function metricAt(row, index = 0) {
  return Number(row?.metricValues?.[index]?.value || 0);
}

function formatGa4Date(yyyymmdd) {
  if (!yyyymmdd || yyyymmdd.length !== 8) return yyyymmdd;
  return `${yyyymmdd.slice(6, 8)}.${yyyymmdd.slice(4, 6)}`;
}

async function fetchGa4Overview(days = 30) {
  if (!isConfigured()) {
    return null;
  }

  const { client, propertyId } = createGa4Client();
  const property = `properties/${propertyId}`;
  const dateRanges = [{ startDate: `${days}daysAgo`, endDate: 'today' }];

  const [[summaryResponse], [eventsResponse], [dailyResponse]] = await Promise.all([
    client.runReport({
      property,
      dateRanges,
      metrics: [
        { name: 'activeUsers' },
        { name: 'sessions' },
        { name: 'screenPageViews' },
        { name: 'newUsers' },
        { name: 'eventCount' },
      ],
    }),
    client.runReport({
      property,
      dateRanges,
      dimensions: [{ name: 'eventName' }],
      metrics: [{ name: 'eventCount' }],
      orderBys: [{ desc: true, metric: { metricName: 'eventCount' } }],
      limit: 12,
    }),
    client.runReport({
      property,
      dateRanges,
      dimensions: [{ name: 'date' }],
      metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
      orderBys: [{ dimension: { dimensionName: 'date' } }],
    }),
  ]);

  const summaryRow = summaryResponse.rows?.[0];
  const summary = {
    activeUsers: metricAt(summaryRow, 0),
    sessions: metricAt(summaryRow, 1),
    screenPageViews: metricAt(summaryRow, 2),
    newUsers: metricAt(summaryRow, 3),
    eventCount: metricAt(summaryRow, 4),
  };

  const topEvents = (eventsResponse.rows || []).map((row) => {
    const event = row.dimensionValues?.[0]?.value || '';
    return {
      event,
      label: EVENT_LABELS[event] || event,
      count: metricAt(row, 0),
    };
  });

  const daily = (dailyResponse.rows || []).map((row) => {
    const rawDate = row.dimensionValues?.[0]?.value || '';
    return {
      date: rawDate,
      dateLabel: formatGa4Date(rawDate),
      sessions: metricAt(row, 0),
      activeUsers: metricAt(row, 1),
    };
  });

  return {
    source: 'ga4',
    periodDays: days,
    propertyId,
    summary,
    topEvents,
    daily,
  };
}

module.exports = {
  isConfigured,
  fetchGa4Overview,
};
