import React, { useContext, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs } from 'firebase/firestore';
import { BookContext } from '../context/BookContext';
import { db } from '../firebaseConfig';
import OrderHistoryList from '../components/OrderHistoryList';
import PageHeader from '../components/PageHeader';
import StatCard from '../components/StatCard';
import { getOrderItemCount, sortOrdersByDate } from '../utils/orderHelpers';

const AdminDashboard = () => {
  const { books } = useContext(BookContext);
  const [orders, setOrders] = useState([]);
  const [userCount, setUserCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);
      setError('');
      try {
        const [ordersSnap, usersSnap] = await Promise.all([
          getDocs(collection(db, 'orders')),
          getDocs(collection(db, 'users')),
        ]);

        if (cancelled) return;

        const allOrders = ordersSnap.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));

        setOrders(sortOrdersByDate(allOrders));
        setUserCount(usersSnap.size);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Не вдалося завантажити дані дашборду.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    const revenue = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const booksSold = orders.reduce((sum, o) => sum + getOrderItemCount(o.items), 0);
    const avgOrder = orders.length ? revenue / orders.length : 0;
    return { revenue, booksSold, avgOrder };
  }, [orders]);

  const recentOrders = orders.slice(0, 10);

  return (
    <div className="container page-container py-4">
      <PageHeader
        title="Панель адміністратора"
        subtitle="Огляд магазину, замовлень та швидкий доступ до керування"
        breadcrumbs={[
          { label: 'Головна', to: '/' },
          { label: 'Дашборд' },
        ]}
      />

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="📦"
            label="Замовлень"
            value={loading ? '…' : orders.length}
            variant="primary"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="💰"
            label="Загальний дохід"
            value={loading ? '…' : `${stats.revenue.toFixed(2)} ₴`}
            variant="success"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="📚"
            label="Книг у каталозі"
            value={books.length}
            hint={`Продано: ${loading ? '…' : stats.booksSold}`}
            variant="info"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            icon="👥"
            label="Користувачів"
            value={loading ? '…' : userCount}
            hint={
              !loading && orders.length
                ? `Середній чек: ${stats.avgOrder.toFixed(2)} ₴`
                : undefined
            }
            variant="warning"
          />
        </div>
      </div>

      <div className="content-panel admin-dashboard-actions mb-4">
        <h2 className="panel-title">Швидкі дії</h2>
        <div className="admin-actions">
              <Link to="/admin/cluster-analysis" className="admin-action-card">
                <span className="admin-action-icon">🎯</span>
                <span>
                  <strong>Кластеризація</strong>
                  <small>Сегменти покупців</small>
                </span>
              </Link>
              <Link to="/admin/apriori" className="admin-action-card">
                <span className="admin-action-icon">🔗</span>
                <span>
                  <strong>Разом купують</strong>
                  <small>Спільні покупки в одному замовленні</small>
                </span>
              </Link>
              <Link to="/admin/google-analytics" className="admin-action-card">
                <span className="admin-action-icon">📡</span>
                <span>
                  <strong>Google Analytics</strong>
                  <small>Збір подій та звіт GA4</small>
                </span>
              </Link>
              <Link to="/admin/google-trends" className="admin-action-card">
                <span className="admin-action-icon">📈</span>
                <span>
                  <strong>Google Trends</strong>
                  <small>Інтерес до ключових слів</small>
                </span>
              </Link>
              <Link to="/admin/purchase-funnel" className="admin-action-card">
                <span className="admin-action-icon">🛒</span>
                <span>
                  <strong>Воронка покупок</strong>
                  <small>Від перегляду до оплати</small>
                </span>
              </Link>
              <Link to="/admin/users" className="admin-action-card">
                <span className="admin-action-icon">👥</span>
                <span>
                  <strong>Користувачі (CRUD)</strong>
                  <small>Облікові записи</small>
                </span>
              </Link>
              <Link to="/admin/books" className="admin-action-card">
                <span className="admin-action-icon">📚</span>
                <span>
                  <strong>Усі книги (CRUD)</strong>
                  <small>Редагування та видалення</small>
                </span>
              </Link>
              <Link to="/upload" className="admin-action-card">
                <span className="admin-action-icon">➕</span>
                <span>
                  <strong>Додати книгу</strong>
                  <small>Нова позиція в каталозі</small>
                </span>
              </Link>
              <Link to="/updates" className="admin-action-card">
                <span className="admin-action-icon">☁️</span>
                <span>
                  <strong>Оновлення</strong>
                  <small>Файли та резервні копії</small>
                </span>
              </Link>
              <Link to="/" className="admin-action-card">
                <span className="admin-action-icon">🛍️</span>
                <span>
                  <strong>Каталог</strong>
                  <small>Переглянути вітрину</small>
                </span>
              </Link>
        </div>
      </div>

      <div className="content-panel">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="panel-title mb-0">Останні замовлення</h2>
          {!loading && (
            <span className="badge bg-secondary">{orders.length} всього</span>
          )}
        </div>
        <OrderHistoryList
          orders={recentOrders}
          loading={loading}
          emptyMessage="Замовлень ще немає."
          showCustomer
        />
      </div>
    </div>
  );
};

export default AdminDashboard;
