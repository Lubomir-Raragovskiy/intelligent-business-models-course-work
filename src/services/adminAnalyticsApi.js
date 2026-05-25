const API_BASE = import.meta.env.VITE_API_URL || '';

async function parseJson(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

async function adminAnalyticsGet(path, idToken) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await parseJson(response);
  if (!response.ok) {
    throw new Error(data.error || response.statusText || 'Помилка запиту');
  }
  return data;
}

export function fetchClustering(idToken, options = {}) {
  const { k = 3, autoK = true, periodDays = 365, plotElbow = true } = options;
  const q = new URLSearchParams({
    periodDays: String(periodDays),
    plotElbow: plotElbow ? '1' : '0',
  });
  if (autoK) {
    q.set('autoK', '1');
  } else {
    q.set('autoK', '0');
    q.set('k', String(k));
  }
  return adminAnalyticsGet(`/api/admin/analytics/clustering?${q}`, idToken);
}

export function fetchAssociationRules(idToken, minSupport, minConfidence) {
  const q = new URLSearchParams();
  if (minSupport != null && minSupport !== '') q.set('minSupport', String(minSupport));
  if (minConfidence != null && minConfidence !== '') q.set('minConfidence', String(minConfidence));
  return adminAnalyticsGet(`/api/admin/analytics/association-rules?${q}`, idToken);
}
