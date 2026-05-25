import { getBookStoragePath } from '../utils/supabase';

const API_BASE = import.meta.env.VITE_API_URL || '';

const coverUrlCache = new Map();

export async function fetchCoverDisplayUrl(storagePath) {
  if (!storagePath || !API_BASE) return null;

  const cached = coverUrlCache.get(storagePath);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  const params = new URLSearchParams({ storagePath });
  const response = await fetch(`${API_BASE}/api/covers/url?${params}`);
  const data = await response.json();

  if (!response.ok || !data.coverUrl) {
    return null;
  }

  coverUrlCache.set(storagePath, {
    url: data.coverUrl,
    expiresAt: Date.now() + 6 * 24 * 60 * 60 * 1000,
  });

  return data.coverUrl;
}

export async function resolveBookCoverUrls(books) {
  if (!API_BASE || !books?.length) return books;

  const items = books
    .map((book) => {
      const storagePath = getBookStoragePath(book);
      return storagePath ? { id: book.id, storagePath } : null;
    })
    .filter(Boolean);

  if (!items.length) return books;

  try {
    const response = await fetch(`${API_BASE}/api/covers/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    const data = await response.json();
    if (!response.ok || !data.urlsById) return books;

    return books.map((book) => {
      const resolved = data.urlsById[book.id];
      return resolved ? { ...book, coverUrl: resolved } : book;
    });
  } catch {
    return books;
  }
}

export async function resolveBookCover(book) {
  const storagePath = getBookStoragePath(book);
  if (!storagePath) return book.coverUrl || '';
  const url = await fetchCoverDisplayUrl(storagePath);
  return url || book.coverUrl || '';
}
