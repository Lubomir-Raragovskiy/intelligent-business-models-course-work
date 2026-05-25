import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteField, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AuthContext } from '../context/AuthContext';
import { db } from '../firebaseConfig';
import PageHeader from '../components/PageHeader';
import UserAvatar from '../components/UserAvatar';
import { fetchSignedAvatarUrl } from '../services/avatarUrl';
import { uploadAvatarToSupabase } from '../services/supabaseUpload';

const User = () => {
  const { user, userProfile, role, isAdmin, refreshClaims } = useContext(AuthContext);
  const [displayName, setDisplayName] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [removePhoto, setRemovePhoto] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const avatarInputRef = useRef(null);
  const previewUrlRef = useRef('');

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    async function loadProfile() {
      setLoadingProfile(true);
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (!cancelled) {
          const data = snap.exists() ? snap.data() : {};
          setDisplayName(data.displayName || '');
          const signed = await fetchSignedAvatarUrl(await user.getIdToken());
          setPhotoURL(signed || data.photoURL || '');
          setAvatarFile(null);
          setRemovePhoto(false);
          if (previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current);
            previewUrlRef.current = '';
          }
          setAvatarPreview('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Не вдалося завантажити профіль.');
        }
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    }

    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Оберіть файл зображення (JPG, PNG, WebP тощо).');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError('Максимальний розмір фото — 2 МБ.');
      return;
    }

    setError('');
    setRemovePhoto(false);
    setAvatarFile(file);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const nextPreview = URL.createObjectURL(file);
    previewUrlRef.current = nextPreview;
    setAvatarPreview(nextPreview);
  };

  const handleRemovePhoto = () => {
    setError('');
    setAvatarFile(null);
    setRemovePhoto(true);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = '';
    }
    setAvatarPreview('');
    setPhotoURL('');
    if (avatarInputRef.current) {
      avatarInputRef.current.value = '';
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    setUploadProgress('');

    try {
      let nextPhotoURL = photoURL;
      let avatarStoragePath;

      if (avatarFile) {
        setUploadProgress('Завантаження фото в Supabase Storage...');
        const idToken = await user.getIdToken();
        const uploaded = await uploadAvatarToSupabase(avatarFile, idToken);
        nextPhotoURL = uploaded.photoURL;
        avatarStoragePath = uploaded.storagePath;
      }

      const tokenResult = await user.getIdTokenResult();
      const tokenRole = tokenResult.claims.role || 'user';

      const profilePayload = {
        email: user.email,
        displayName: displayName.trim(),
        role: tokenRole,
        updatedAt: serverTimestamp(),
      };

      if (removePhoto) {
        profilePayload.photoURL = deleteField();
        profilePayload.avatarStoragePath = deleteField();
      } else if (avatarFile) {
        profilePayload.photoURL = nextPhotoURL;
        profilePayload.avatarStoragePath = avatarStoragePath;
      }

      setUploadProgress('Збереження профілю...');

      await setDoc(doc(db, 'users', user.uid), profilePayload, { merge: true });

      if (removePhoto) {
        setPhotoURL('');
      } else if (avatarFile) {
        setPhotoURL(nextPhotoURL);
        setAvatarFile(null);
        if (previewUrlRef.current) {
          URL.revokeObjectURL(previewUrlRef.current);
          previewUrlRef.current = '';
        }
        setAvatarPreview('');
        if (avatarInputRef.current) {
          avatarInputRef.current.value = '';
        }
      }

      setRemovePhoto(false);
      setMessage('Профіль збережено.');
      const updated = await refreshClaims();
      if (updated?.photoURL) {
        setPhotoURL(updated.photoURL);
      }
    } catch (err) {
      setError(err.message || 'Не вдалося зберегти профіль.');
    } finally {
      setSaving(false);
      setUploadProgress('');
    }
  };

  const roleLabel = isAdmin ? 'Адміністратор' : 'Користувач';
  const email = userProfile?.email || user.email;
  const visiblePhotoURL = removePhoto
    ? ''
    : avatarPreview || photoURL || userProfile?.photoURL || user.photoURL;

  return (
    <div className="container page-container py-4">
      <PageHeader
        title="Мій профіль"
        subtitle="Керуйте обліковим записом та переглядайте активність"
        breadcrumbs={[{ label: 'Головна', to: '/' }, { label: 'Профіль' }]}
      />

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}
      {uploadProgress && <div className="alert alert-info">{uploadProgress}</div>}

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="content-panel account-panel h-100">
            <UserAvatar
              className="account-avatar"
              photoURL={visiblePhotoURL}
              displayName={displayName}
              email={email}
            />
            <h2 className="h5 mb-1">{displayName || 'Користувач'}</h2>
            <p className="text-muted small mb-3">{userProfile?.email || user.email}</p>
            <span className={`badge ${isAdmin ? 'bg-warning text-dark' : 'bg-primary'}`}>
              {roleLabel}
            </span>
            <hr />
            <dl className="account-meta mb-0">
              <dt>Роль у системі</dt>
              <dd>{role}</dd>
              <dt>Дата реєстрації</dt>
              <dd>
                {user.metadata?.creationTime
                  ? new Date(user.metadata.creationTime).toLocaleDateString('uk-UA')
                  : '—'}
              </dd>
            </dl>
            {!isAdmin && (
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary mt-3 w-100"
                onClick={refreshClaims}
              >
                Оновити роль
              </button>
            )}
          </div>
        </div>

        <div className="col-lg-8">
          <div className="content-panel mb-4">
            <h2 className="panel-title">Швидкий доступ</h2>
            <div className="row g-3">
              <div className="col-sm-6">
                <Link to="/orders" className="quick-link-card">
                  <span className="quick-link-icon">📦</span>
                  <span>
                    <strong>Історія замовлень</strong>
                    <small>Усі ваші покупки</small>
                  </span>
                </Link>
              </div>
              <div className="col-sm-6">
                <Link to="/cart" className="quick-link-card">
                  <span className="quick-link-icon">🛒</span>
                  <span>
                    <strong>Кошик</strong>
                    <small>Оформити замовлення</small>
                  </span>
                </Link>
              </div>
              {isAdmin && (
                <div className="col-sm-6">
                  <Link to="/admin" className="quick-link-card quick-link-card-admin">
                    <span className="quick-link-icon">⚙️</span>
                    <span>
                      <strong>Дашборд</strong>
                      <small>Панель адміністратора</small>
                    </span>
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="content-panel">
            <h2 className="panel-title">Налаштування профілю</h2>
            {loadingProfile ? (
              <div className="text-center py-4">
                <div className="spinner-border spinner-border-sm text-primary" role="status" />
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="profile-form">
                <div className="mb-4">
                  <label className="form-label">Фото профілю</label>
                  <div className="profile-avatar-editor">
                    <UserAvatar
                      className="account-avatar"
                      photoURL={visiblePhotoURL}
                      displayName={displayName}
                      email={email}
                    />
                    <div className="profile-avatar-actions">
                      <input
                        ref={avatarInputRef}
                        type="file"
                        id="avatar"
                        accept="image/*"
                        className="form-control form-control-sm"
                        onChange={handleAvatarChange}
                        disabled={saving}
                      />
                      {(visiblePhotoURL || avatarFile) && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={handleRemovePhoto}
                          disabled={saving}
                        >
                          Видалити фото
                        </button>
                      )}
                      <small className="text-muted d-block">
                        JPG, PNG або WebP, до 2 МБ
                      </small>
                    </div>
                  </div>
                </div>
                <div className="mb-3">
                  <label htmlFor="displayName" className="form-label">
                    Ім&apos;я для відображення
                  </label>
                  <input
                    id="displayName"
                    type="text"
                    className="form-control"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ваше ім'я"
                    maxLength={80}
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Збереження...' : 'Зберегти зміни'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default User;
