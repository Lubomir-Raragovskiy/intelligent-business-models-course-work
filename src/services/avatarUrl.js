const API_BASE = import.meta.env.VITE_API_URL || '';

export async function fetchSignedAvatarUrl(idToken) {
  const response = await fetch(`${API_BASE}/api/avatars/signed-url`, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    return null;
  }

  return data.photoURL || null;
}
