import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { createAdminUser } from '../services/adminUsersApi';
import PageHeader from '../components/PageHeader';

const AdminUserCreate = () => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('user');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    setError('');
    setSaving(true);
    try {
      const token = await user.getIdToken();
      await createAdminUser(token, {
        email: email.trim(),
        password,
        displayName: displayName.trim(),
        role,
      });
      navigate('/admin/users');
    } catch (err) {
      setError(err.message || 'Не вдалося створити користувача.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container page-container py-4" style={{ maxWidth: '520px' }}>
      <PageHeader
        title="Новий користувач"
        subtitle="Створення облікового запису в Firebase Authentication"
        breadcrumbs={[
          { label: 'Головна', to: '/' },
          { label: 'Дашборд', to: '/admin' },
          { label: 'Користувачі', to: '/admin/users' },
          { label: 'Створення' },
        ]}
      />

      {!import.meta.env.VITE_API_URL && (
        <div className="alert alert-warning small">Потрібне підключення до сервера застосунку.</div>
      )}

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
            autoComplete="off"
          />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="password">
            Пароль * (мін. 6 символів)
          </label>
          <input
            id="password"
            type="password"
            className="form-control"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            autoComplete="new-password"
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
        <div className="mb-4">
          <label className="form-label" htmlFor="role">
            Роль
          </label>
          <select id="role" className="form-select" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="user">Користувач</option>
            <option value="admin">Адміністратор</option>
          </select>
        </div>
        <div className="d-flex gap-2">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Створення…' : 'Створити'}
          </button>
          <Link to="/admin/users" className="btn btn-outline-secondary">
            Скасувати
          </Link>
        </div>
      </form>
    </div>
  );
};

export default AdminUserCreate;
