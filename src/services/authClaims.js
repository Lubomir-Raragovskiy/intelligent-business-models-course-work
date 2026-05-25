const API_BASE = import.meta.env.VITE_API_URL || '';

async function readRoleFromToken(firebaseUser) {
  const tokenResult = await firebaseUser.getIdTokenResult();
  return {
    role: tokenResult.claims.role || 'user',
    email: firebaseUser.email,
  };
}

export async function syncUserClaims(firebaseUser) {
  try {
    const idToken = await firebaseUser.getIdToken();

    const response = await fetch(`${API_BASE}/api/auth/claims`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
    });

    let data = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      console.warn('Claims API:', data.error || response.status);
      return readRoleFromToken(firebaseUser);
    }

    await firebaseUser.getIdToken(true);
    return readRoleFromToken(firebaseUser);
  } catch (err) {
    console.warn('Сервер claims недоступний, використовуємо роль з токена:', err.message);
    try {
      return await readRoleFromToken(firebaseUser);
    } catch {
      return { role: 'user', email: firebaseUser.email };
    }
  }
}

export async function getRoleFromClaims(firebaseUser) {
  return (await readRoleFromToken(firebaseUser)).role;
}
