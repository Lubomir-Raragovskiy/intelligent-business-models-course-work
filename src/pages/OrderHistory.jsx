import React, { useContext, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { AuthContext } from '../context/AuthContext';
import { db } from '../firebaseConfig';
import OrderHistoryList from '../components/OrderHistoryList';
import PageHeader from '../components/PageHeader';
import { getOrderItemCount, sortOrdersByDate } from '../utils/orderHelpers';

const OrderHistory = () => {
  const { state } = useLocation();
  const { user } = useContext(AuthContext);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    async function loadOrders() {
      setLoading(true);
      setError('');
      try {
        const q = query(collection(db, 'orders'), where('userId', '==', user.uid));
        const snapshot = await getDocs(q);
        const list = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));
        if (!cancelled) setOrders(sortOrdersByDate(list));
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Не вдалося завантажити історію замовлень.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadOrders();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const stats = useMemo(() => {
    const totalSpent = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const totalBooks = orders.reduce((sum, o) => sum + getOrderItemCount(o.items), 0);
    return { count: orders.length, totalSpent, totalBooks };
  }, [orders]);

  return (
    <div className="container page-container py-4">
      <PageHeader
        title="Історія замовлень"
        subtitle="Переглядайте всі ваші покупки та деталі кожного замовлення"
        breadcrumbs={[
          { label: 'Головна', to: '/' },
          { label: 'Профіль', to: '/user' },
          { label: 'Замовлення' },
        ]}
        action={
          <Link to="/cart" className="btn btn-primary">
            🛒 Кошик
          </Link>
        }
      />

      {state?.orderSuccess && (
        <div className="alert alert-success">
          Замовлення успішно оформлено! Дякуємо за покупку.
        </div>
      )}
      {error && <div className="alert alert-danger">{error}</div>}

      {!loading && orders.length > 0 && (
        <div className="row g-3 mb-4">
          <div className="col-md-4">
            <div className="summary-pill">
              <span className="summary-pill-label">Замовлень</span>
              <span className="summary-pill-value">{stats.count}</span>
            </div>
          </div>
          <div className="col-md-4">
            <div className="summary-pill">
              <span className="summary-pill-label">Книг куплено</span>
              <span className="summary-pill-value">{stats.totalBooks}</span>
            </div>
          </div>
          <div className="col-md-4">
            <div className="summary-pill summary-pill-accent">
              <span className="summary-pill-label">На суму</span>
              <span className="summary-pill-value">{stats.totalSpent.toFixed(2)} ₴</span>
            </div>
          </div>
        </div>
      )}

      <div className="content-panel">
        <OrderHistoryList orders={orders} loading={loading} />
      </div>
    </div>
  );
};

export default OrderHistory;
