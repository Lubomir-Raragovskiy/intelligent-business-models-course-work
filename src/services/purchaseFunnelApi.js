const API_BASE = import.meta.env.VITE_API_URL || '';

async function parseJson(response) {
  const text = await response.text();
  const contentType = response.headers.get('content-type') || '';

  if (text.trimStart().startsWith('<') || contentType.includes('text/html')) {
    if (!API_BASE) {
      throw new Error(
        'Сервер аналітики недоступний. Зверніться до адміністратора.'
      );
    }
    throw new Error(
      'Сервер повернув некоректну відповідь. Перевірте підключення до застосунку.'
    );
  }

  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error('Некоректна відповідь API (не JSON)');
  }

  if (!response.ok) {
    throw new Error(data.error || response.statusText || 'Помилка API');
  }
  return data;
}

export async function fetchLocalPurchaseFunnel(idToken, days = 30) {
  const response = await fetch(`${API_BASE}/api/admin/analytics/purchase-funnel?days=${days}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  return parseJson(response);
}

export async function fetchGa4Overview(idToken, days = 30) {
  const response = await fetch(`${API_BASE}/api/admin/analytics/ga-data?days=${days}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  return parseJson(response);
}

export async function fetchGoogleTrends(idToken, keywords, geo = 'UA', months = 3) {
  const q = new URLSearchParams({
    keywords: Array.isArray(keywords) ? keywords.join(',') : keywords,
    geo,
    months,
  });
  const response = await fetch(`${API_BASE}/api/admin/analytics/trends?${q}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  return parseJson(response);
}
