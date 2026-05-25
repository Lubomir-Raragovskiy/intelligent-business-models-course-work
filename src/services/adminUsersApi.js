const API_BASE = import.meta.env.VITE_API_URL || '';

async function parseJsonSafe(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export async function adminUsersRequest(path, idToken, options = {}) {
  const { method = 'GET', body } = options;
  const headers = {
    Authorization: `Bearer ${idToken}`,
    ...options.headers,
  };
  if (body !== undefined && body !== null) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined && body !== null ? JSON.stringify(body) : undefined,
  });

  const data = await parseJsonSafe(response);
  if (!response.ok) {
    throw new Error(data.error || response.statusText || 'Помилка запиту');
  }
  return data;
}

export function listAdminUsers(idToken) {
  return adminUsersRequest('/api/admin/users', idToken);
}

export function getAdminUser(idToken, uid) {
  return adminUsersRequest(`/api/admin/users/${encodeURIComponent(uid)}`, idToken);
}

export function createAdminUser(idToken, payload) {
  return adminUsersRequest('/api/admin/users', idToken, { method: 'POST', body: payload });
}

export function updateAdminUser(idToken, uid, payload) {
  return adminUsersRequest(`/api/admin/users/${encodeURIComponent(uid)}`, idToken, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteAdminUser(idToken, uid) {
  return adminUsersRequest(`/api/admin/users/${encodeURIComponent(uid)}`, idToken, {
    method: 'DELETE',
  });
}
