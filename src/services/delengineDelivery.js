const API_BASE = import.meta.env.VITE_API_URL || '';

async function parseJsonResponse(response) {
  const text = await response.text();
  if (text.trim().startsWith('<')) {
    throw new Error(
      'Сервер доставки повернув некоректну відповідь. Спробуйте пізніше.'
    );
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Некоректна відповідь сервера доставки');
  }
}

async function deliveryFetch(path, idToken, params = {}) {
  if (!API_BASE) {
    throw new Error('Сервіс доставки тимчасово недоступний.');
  }

  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      qs.set(key, String(value).trim());
    }
  });

  const url = `${API_BASE}${path}${qs.toString() ? `?${qs}` : ''}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await parseJsonResponse(response);

  if (!response.ok) {
    throw new Error(data.error || 'Помилка запиту до Delengine');
  }

  return data;
}

export function searchSettlements(idToken, name) {
  return deliveryFetch('/api/delivery/settlements', idToken, { name });
}

export function searchStreets(idToken, { name, settlementUuid }) {
  return deliveryFetch('/api/delivery/streets', idToken, { name, settlementUuid });
}

export function fetchDeliveryCompanies(idToken) {
  return deliveryFetch('/api/delivery/companies', idToken);
}

export function searchDepartments(idToken, { settlementUuid, companyUuid, name }) {
  return deliveryFetch('/api/delivery/departments', idToken, {
    settlementUuid,
    companyUuid,
    name,
  });
}

export function isDelengineApiAvailable() {
  return Boolean(API_BASE);
}
