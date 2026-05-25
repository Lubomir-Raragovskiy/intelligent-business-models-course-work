const API_BASE = import.meta.env.VITE_API_URL || '';

export async function uploadCoverToSupabase(file, idToken) {
  const formData = new FormData();
  formData.append('cover', file);

  const response = await fetch(`${API_BASE}/api/covers/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    body: formData,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Не вдалося завантажити обкладинку в Supabase Storage');
  }

  return data;
}

export async function uploadAvatarToSupabase(file, idToken) {
  const formData = new FormData();
  formData.append('avatar', file);

  const response = await fetch(`${API_BASE}/api/avatars/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    body: formData,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Не вдалося завантажити фото профілю');
  }

  return data;
}
