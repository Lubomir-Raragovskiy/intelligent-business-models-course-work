export function getFirebaseConfigStatus() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID;

  if (!apiKey || apiKey === 'your_api_key' || apiKey.includes('your_')) {
    return {
      ok: false,
      message:
        'У файлі .env вкажіть справжній VITE_FIREBASE_API_KEY з Firebase Console → Project settings → Your apps → Web app.',
    };
  }

  if (!projectId || !appId) {
    return {
      ok: false,
      message: 'У .env відсутні VITE_FIREBASE_PROJECT_ID або VITE_FIREBASE_APP_ID.',
    };
  }

  return { ok: true };
}
