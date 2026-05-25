const { createClient } = require('@supabase/supabase-js');

const COVERS_PREFIX = 'book-covers';
const AVATARS_PREFIX = 'avatars';

function getBucketName() {
  return process.env.SUPABASE_STORAGE_BUCKET || 'covers';
}

function sanitizeFileName(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function decodeJwtPayload(token) {
  const part = token.split('.')[1];
  if (!part) return null;
  const normalized = part.replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(Buffer.from(normalized, 'base64').toString('utf8'));
}

function assertSupabaseServerKey(key) {
  if (!key || typeof key !== 'string') {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY не задано в .env');
  }

  const trimmed = key.trim();

  if (trimmed.startsWith('sb_publishable_') || trimmed.startsWith('sb_publish')) {
    throw new Error(
      'У SUPABASE_SERVICE_ROLE_KEY вказано publishable (anon) ключ. ' +
        'Скопіюйте Secret key (sb_secret_...) або legacy service_role (JWT) з Supabase → Project Settings → API.'
    );
  }

  if (trimmed.startsWith('eyJ')) {
    try {
      const payload = decodeJwtPayload(trimmed);
      if (payload?.role === 'anon') {
        throw new Error(
          'У SUPABASE_SERVICE_ROLE_KEY вказано anon JWT. Потрібен service_role JWT або sb_secret_ ключ.'
        );
      }
    } catch (err) {
      if (err.message.includes('SUPABASE_SERVICE_ROLE_KEY') || err.message.includes('anon JWT')) {
        throw err;
      }
    }
  }
}

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey) {
    throw new Error('SUPABASE_URL та SUPABASE_SERVICE_ROLE_KEY мають бути в .env');
  }

  assertSupabaseServerKey(serviceKey);

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function isConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

async function uploadCover(buffer, originalName, mimeType = 'image/jpeg') {
  const supabase = getSupabaseAdmin();
  const bucket = getBucketName();
  const fileName = `${Date.now()}_${sanitizeFileName(originalName)}`;
  const storagePath = `${COVERS_PREFIX}/${fileName}`;

  const { data, error } = await supabase.storage.from(bucket).upload(storagePath, buffer, {
    contentType: mimeType,
    upsert: false,
    cacheControl: '3600',
  });

  if (error) {
    throw new Error(error.message || 'Помилка завантаження в Supabase Storage');
  }

  const { data: publicData } = supabase.storage.from(bucket).getPublicUrl(data.path);
  const coverUrl = await resolveDisplayUrl(data.path, publicData.publicUrl);

  return {
    coverUrl,
    storagePath: data.path,
    fileName,
  };
}

function assertValidCoverStoragePath(storagePath) {
  if (!storagePath || typeof storagePath !== 'string') {
    throw new Error('Невірний шлях до обкладинки');
  }
  const normalized = storagePath.replace(/^\/+/, '');
  if (!normalized.startsWith(`${COVERS_PREFIX}/`) || normalized.includes('..')) {
    throw new Error('Невірний шлях до обкладинки');
  }
  return normalized;
}

async function getCoverDisplayUrl(storagePath) {
  const path = assertValidCoverStoragePath(storagePath);
  const supabase = getSupabaseAdmin();
  const bucket = getBucketName();
  const { data: publicData } = supabase.storage.from(bucket).getPublicUrl(path);
  return resolveDisplayUrl(path, publicData.publicUrl);
}

async function resolveCoverDisplayUrls(storagePaths) {
  const unique = [
    ...new Set(
      storagePaths
        .filter(Boolean)
        .map((p) => {
          try {
            return assertValidCoverStoragePath(p);
          } catch {
            return null;
          }
        })
        .filter(Boolean)
    ),
  ];

  const urlsByPath = {};
  await Promise.all(
    unique.map(async (path) => {
      try {
        urlsByPath[path] = await getCoverDisplayUrl(path);
      } catch (err) {
        console.warn('Cover signed URL:', path, err.message);
        urlsByPath[path] = null;
      }
    })
  );
  return urlsByPath;
}

function avatarExtension(originalName, mimeType) {
  const fromName = originalName?.includes('.')
    ? originalName.split('.').pop().toLowerCase()
    : '';
  const allowed = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);
  if (allowed.has(fromName)) {
    return fromName === 'jpeg' ? 'jpg' : fromName;
  }
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  if (mimeType === 'image/gif') return 'gif';
  return 'jpg';
}

async function uploadAvatar(buffer, originalName, mimeType, userId) {
  const supabase = getSupabaseAdmin();
  const bucket = getBucketName();
  const ext = avatarExtension(originalName, mimeType);
  const storagePath = `${AVATARS_PREFIX}/${userId}/profile.${ext}`;

  const { data, error } = await supabase.storage.from(bucket).upload(storagePath, buffer, {
    contentType: mimeType,
    upsert: true,
    cacheControl: '3600',
  });

  if (error) {
    const hint =
      error.message?.includes('row-level security') || error.message?.includes('RLS')
        ? ' Перевірте, що в .env вказано Secret/service_role ключ (не publishable). Також виконайте supabase/storage-policies.sql.'
        : '';
    throw new Error((error.message || 'Помилка завантаження аватара в Supabase Storage') + hint);
  }

  const { data: publicData } = supabase.storage.from(bucket).getPublicUrl(data.path);
  const photoURL = await resolveDisplayUrl(data.path, publicData.publicUrl);

  return {
    photoURL,
    storagePath: data.path,
    publicUrl: publicData.publicUrl,
  };
}

const SIGNED_URL_TTL_SEC = 60 * 60 * 24 * 7;

async function createSignedStorageUrl(storagePath) {
  const supabase = getSupabaseAdmin();
  const bucket = getBucketName();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(storagePath, SIGNED_URL_TTL_SEC);

  if (error) {
    throw new Error(error.message || 'Не вдалося створити посилання на аватар');
  }

  return data.signedUrl;
}

async function resolveDisplayUrl(storagePath, publicUrl) {
  try {
    return await createSignedStorageUrl(storagePath);
  } catch (err) {
    console.warn('Signed URL для аватара недоступний, використовуємо public URL:', err.message);
    return publicUrl;
  }
}

async function getAvatarSignedUrlForUser(userId) {
  const prefix = `${AVATARS_PREFIX}/${userId}`;
  const supabase = getSupabaseAdmin();
  const bucket = getBucketName();
  const { data: files, error } = await supabase.storage.from(bucket).list(`${AVATARS_PREFIX}/${userId}`, {
    limit: 10,
  });

  if (error) {
    throw new Error(error.message || 'Не вдалося знайти аватар');
  }

  const profileFile = (files || []).find((f) => f.name?.startsWith('profile.'));
  if (!profileFile) {
    return null;
  }

  const storagePath = `${prefix}/${profileFile.name}`;
  const { data: publicData } = supabase.storage.from(bucket).getPublicUrl(storagePath);
  return resolveDisplayUrl(storagePath, publicData.publicUrl);
}

async function checkConnection() {
  if (!isConfigured()) {
    return { configured: false, ok: false };
  }

  try {
    const supabase = getSupabaseAdmin();
    const bucket = getBucketName();
    const { data, error } = await supabase.storage.from(bucket).list(COVERS_PREFIX, {
      limit: 1,
    });

    if (error) {
      return {
        configured: true,
        ok: false,
        bucket,
        error: error.message,
      };
    }

    return {
      configured: true,
      ok: true,
      bucket,
      prefix: COVERS_PREFIX,
      objectsFound: data?.length ?? 0,
    };
  } catch (error) {
    return {
      configured: true,
      ok: false,
      error: error.message,
    };
  }
}

module.exports = {
  COVERS_PREFIX,
  AVATARS_PREFIX,
  isConfigured,
  assertSupabaseServerKey,
  checkConnection,
  uploadCover,
  uploadAvatar,
  createSignedStorageUrl,
  getAvatarSignedUrlForUser,
  assertValidCoverStoragePath,
  getCoverDisplayUrl,
  resolveCoverDisplayUrls,
};
