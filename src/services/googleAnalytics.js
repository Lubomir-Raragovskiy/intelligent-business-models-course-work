const MEASUREMENT_ID = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim() || '';
const GA_DISABLED = import.meta.env.VITE_GA_DISABLED === 'true';
const API_BASE = import.meta.env.VITE_API_URL || '';

export const FUNNEL_STEPS = [
  { event: 'view_item_list', label: 'Каталог' },
  { event: 'view_item', label: 'Перегляд книги' },
  { event: 'add_to_cart', label: 'Додано в кошик' },
  { event: 'view_cart', label: 'Кошик' },
  { event: 'begin_checkout', label: 'Початок оформлення' },
  { event: 'purchase', label: 'Покупка' },
];

let initAttempted = false;
let gaScriptLoaded = false;
let gaBlocked = false;

function getSessionId() {
  const key = 'bookstore_funnel_session';
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    sessionStorage.setItem(key, id);
  }
  return id;
}

export function isGoogleAnalyticsConfigured() {
  return Boolean(MEASUREMENT_ID) && !GA_DISABLED;
}

export function isGoogleAnalyticsActive() {
  return isGoogleAnalyticsConfigured() && gaScriptLoaded && !gaBlocked;
}

/** @deprecated use isGoogleAnalyticsConfigured */
export function isGoogleAnalyticsEnabled() {
  return isGoogleAnalyticsConfigured();
}

export function isGoogleAnalyticsBlocked() {
  return isGoogleAnalyticsConfigured() && gaBlocked;
}

function safeGtag(...args) {
  if (!isGoogleAnalyticsActive()) return;
  try {
    window.gtag(...args);
  } catch {
    gaBlocked = true;
  }
}

export function initGoogleAnalytics() {
  if (!isGoogleAnalyticsConfigured() || initAttempted) return;
  initAttempted = true;

  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function gtag() {
      window.dataLayer.push(arguments);
    };

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;

  script.onload = () => {
    gaScriptLoaded = true;
    safeGtag('js', new Date());
    safeGtag('config', MEASUREMENT_ID, { send_page_view: false });
  };

  script.onerror = () => {
    gaBlocked = true;
    if (import.meta.env.DEV) {
      console.info(
        '[BookStore] Google Analytics blocked by browser/extension (ERR_BLOCKED_BY_CLIENT). ' +
          'Funnel events are still recorded via the API for /admin/purchase-funnel.'
      );
    }
  };

  document.head.appendChild(script);
}

export function trackPageView(path, title) {
  safeGtag('event', 'page_view', {
    page_path: path,
    page_title: title || document.title,
  });
}

function toGaItem(book, quantity = 1) {
  return {
    item_id: String(book.id),
    item_name: book.title,
    item_category: book.genre || 'Books',
    price: Number(book.price) || 0,
    quantity,
  };
}

export function trackViewItemList(books, listName = 'Catalog') {
  trackFunnelEvent('view_item_list', {
    item_list_name: listName,
    items: books.slice(0, 20).map((b) => toGaItem(b)),
  });
}

export function trackViewItem(book) {
  trackFunnelEvent('view_item', {
    currency: 'UAH',
    value: Number(book.price) || 0,
    items: [toGaItem(book)],
  });
}

export function trackAddToCart(book, quantity = 1) {
  trackFunnelEvent('add_to_cart', {
    currency: 'UAH',
    value: (Number(book.price) || 0) * quantity,
    items: [toGaItem(book, quantity)],
  });
}

export function trackViewCart(cartItems, cartTotal) {
  trackFunnelEvent('view_cart', {
    currency: 'UAH',
    value: cartTotal,
    items: cartItems.map((item) => toGaItem(item, item.quantity)),
  });
}

export function trackBeginCheckout(cartItems, cartTotal) {
  trackFunnelEvent('begin_checkout', {
    currency: 'UAH',
    value: cartTotal,
    items: cartItems.map((item) => toGaItem(item, item.quantity)),
  });
}

export function trackPurchase(orderId, cartItems, cartTotal) {
  trackFunnelEvent('purchase', {
    transaction_id: String(orderId),
    currency: 'UAH',
    value: cartTotal,
    items: cartItems.map((item) => toGaItem(item, item.quantity)),
  });
}

export function trackFunnelEvent(eventName, params = {}) {
  safeGtag('event', eventName, params);
  mirrorFunnelEvent(eventName, params);
}

async function mirrorFunnelEvent(eventName, params) {
  if (!API_BASE) return;

  try {
    await fetch(`${API_BASE}/api/analytics/funnel-event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventName,
        sessionId: getSessionId(),
        params,
      }),
    });
  } catch {
    // mirror is best-effort for admin reporting
  }
}
