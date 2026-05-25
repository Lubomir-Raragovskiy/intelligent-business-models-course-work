import React, { useContext, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { getAdminUser, updateAdminUser } from '../services/adminUsersApi';
import PageHeader from '../components/PageHeader';

const AdminUserEdit = () => {
  const { uid } = useParams();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('user');
  const [password, setPassword] = useState('');
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!user || !uid) return;
      setLoading(true);
      setLoadError('');
      try {
        const token = await user.getIdToken();
        const data = await getAdminUser(token, uid);
        if (cancelled) return;
        setEmail(data.email || '');
        setDisplayName(data.displayName || '');
        setRole(data.role === 'admin' ? 'admin' : 'user');
      } catch (err) {
        if (!cancelled) setLoadError(err.message || 'Не вдалося завантажити користувача.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [user, uid]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || !uid) return;
    setError('');
    setSaving(true);
    try {
      const token = await user.getIdToken();
      const payload = {
        email: email.trim(),
        displayName: displayName.trim(),
        role,
      };
      if (password.trim().length > 0) {
        payload.password = password;
      }
      await updateAdminUser(token, uid, payload);
      setPassword('');
      navigate('/admin/users');
    } catch (err) {
      setError(err.message || 'Не вдалося зберегти зміни.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="container page-container py-5 text-center">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Завантаження...</span>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="container page-container py-4">
        <div className="alert alert-warning">{loadError}</div>
        <Link to="/admin/users" className="btn btn-outline-primary">
          До списку
        </Link>
      </div>
    );
  }

  return (
    <div className="container page-container py-4" style={{ maxWidth: '520px' }}>
      <PageHeader
        title="Редагувати користувача"
        subtitle={`UID: ${uid}`}
        breadcrumbs={[
          { label: 'Головна', to: '/' },
          { label: 'Дашборд', to: '/admin' },
          { label: 'Користувачі', to: '/admin/users' },
          { label: 'Редагування' },
        ]}
      />

      {error && <div className="alert alert-danger">{error}</div>}

      <form onSubmit={handleSubmit} className="content-panel">
        <div className="mb-3">
          <label className="form-label" htmlFor="email">
            Email *
          </label>
          <input
            id="email"
            type="email"
            className="form-control"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="displayName">
            Ім’я для відображення
          </label>
          <input
            id="displayName"
            type="text"
            className="form-control"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={80}
          />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="role">
            Роль
          </label>
          <select id="role" className="form-select" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="user">Користувач</option>
            <option value="admin">Адміністратор</option>
          </select>
        </div>
        <div className="mb-4">
          <label className="form-label" htmlFor="password">
            Новий пароль
          </label>
          <input
            id="password"
            type="password"
            className="form-control"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="Залиште порожнім, щоб не змінювати"
          />
          <div className="form-text">Мінімум 6 символів, якщо вказано.</div>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Збереження…' : 'Зберегти'}
          </button>
          <Link to="/admin/users" className="btn btn-outline-secondary">
            Скасувати
          </Link>
        </div>
      </form>
    </div>
  );
};

export default AdminUserEdit;
