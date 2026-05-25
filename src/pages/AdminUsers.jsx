import React, { useContext, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { listAdminUsers, deleteAdminUser } from '../services/adminUsersApi';
import PageHeader from '../components/PageHeader';

const AdminUsers = () => {
  const { user } = useContext(AuthContext);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [deletingUid, setDeletingUid] = useState(null);

  const apiConfigured = Boolean(import.meta.env.VITE_API_URL);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const token = await user.getIdToken();
      const data = await listAdminUsers(token);
      setUsers(data.users || []);
    } catch (err) {
      setError(err.message || 'Не вдалося завантажити користувачів.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email?.toLowerCase().includes(q) ||
        u.displayName?.toLowerCase().includes(q) ||
        u.uid?.toLowerCase().includes(q)
    );
  }, [users, search]);

  const handleDelete = async (target) => {
    if (target.uid === user?.uid) {
      setError('Не можна видалити власний обліковий запис.');
      return;
    }
    const ok = window.confirm(`Видалити користувача ${target.email || target.uid}? Дію не можна скасувати.`);
    if (!ok) return;
    setError('');
    setDeletingUid(target.uid);
    try {
      const token = await user.getIdToken();
      await deleteAdminUser(token, target.uid);
      await load();
    } catch (err) {
      setError(err.message || 'Не вдалося видалити.');
    } finally {
      setDeletingUid(null);
    }
  };

  return (
    <div className="container page-container py-4">
      <PageHeader
        title="Користувачі (CRUD)"
        subtitle="Створення, редагування та видалення облікових записів покупців"
        breadcrumbs={[
          { label: 'Головна', to: '/' },
          { label: 'Дашборд', to: '/admin' },
          { label: 'Користувачі' },
        ]}
        action={
          <Link to="/admin/users/new" className="btn btn-primary">
            ➕ Створити користувача
          </Link>
        }
      />

      {!apiConfigured && (
        <div className="alert alert-warning">
          Керування користувачами недоступне: перевірте підключення до сервера застосунку.
        </div>
      )}

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="content-panel mb-3">
        <label className="form-label" htmlFor="user-search">
          Пошук
        </label>
        <input
          id="user-search"
          type="search"
          className="form-control"
          placeholder="Email, ім’я, UID…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="form-text">
          Показано {filtered.length} з {users.length}
        </div>
      </div>

      <div className="content-panel p-0 overflow-hidden">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Завантаження...</span>
            </div>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Email</th>
                  <th>Ім’я</th>
                  <th>Роль</th>
                  <th>Статус</th>
                  <th className="text-end" style={{ minWidth: '200px' }}>
                    Дії
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.uid}>
                    <td>
                      <div className="fw-semibold">{u.email || '—'}</div>
                      <small className="text-muted font-monospace">{u.uid}</small>
                    </td>
                    <td>{u.displayName || '—'}</td>
                    <td>
                      <span className={`badge ${u.role === 'admin' ? 'bg-warning text-dark' : 'bg-secondary'}`}>
                        {u.role === 'admin' ? 'Адмін' : 'Користувач'}
                      </span>
                    </td>
                    <td>
                      {u.disabled ? (
                        <span className="badge bg-danger">Вимкнено</span>
                      ) : (
                        <span className="badge bg-success">Активний</span>
                      )}
                      {u.emailVerified ? (
                        <span className="badge bg-info text-dark ms-1">Email OK</span>
                      ) : null}
                    </td>
                    <td className="text-end">
                      <div className="btn-group btn-group-sm">
                        <Link to={`/admin/users/${u.uid}/edit`} className="btn btn-outline-primary">
                          Змінити
                        </Link>
                        <button
                          type="button"
                          className="btn btn-outline-danger"
                          disabled={deletingUid === u.uid || u.uid === user?.uid}
                          onClick={() => handleDelete(u)}
                        >
                          {deletingUid === u.uid ? '…' : 'Видалити'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="text-muted text-center py-5 px-3">Немає користувачів за цим запитом.</div>
        )}
      </div>

      <p className="text-muted small mt-3 mb-0">
        Після зміни ролі користувачу потрібен повторний вхід або оновлення токена (<code>getIdToken(true)</code>).
        Якщо email зазначено в <code>ADMIN_EMAILS</code> на сервері, при наступному виклику <code>/api/auth/claims</code> роль
        знову стане <strong>admin</strong> — це окрема логіка списку адмінів.
      </p>
    </div>
  );
};

export default AdminUsers;
