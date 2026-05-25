export function isSupabaseStorageUrl(url) {
  if (!url?.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.hostname.includes('supabase.co') && parsed.pathname.includes('/storage/');
  } catch {
    return false;
  }
}

/** Витягує storagePath з публічного або signed URL Supabase (bucket/шлях/файл). */
export function parseStoragePathFromSupabaseUrl(url) {
  if (!url?.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    const match = parsed.pathname.match(/\/storage\/v1\/object\/(?:public|sign)\/[^/]+\/(.+)$/);
    if (!match) return null;
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

export function getBookStoragePath(book) {
  if (book?.storagePath?.trim()) return book.storagePath.trim();
  if (isSupabaseStorageUrl(book?.coverUrl)) {
    return parseStoragePathFromSupabaseUrl(book.coverUrl);
  }
  return null;
}

export function getSupabaseStorageHelpText() {
  return 'Обкладинки книг зберігаються в хмарному сховищі. Переконайтеся, що сховище налаштоване адміністратором.';
}
