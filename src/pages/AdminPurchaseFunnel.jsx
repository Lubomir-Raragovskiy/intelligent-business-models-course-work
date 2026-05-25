import React, { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import AdminAnalyticsNav from '../components/analytics/AdminAnalyticsNav';
import FunnelChart from '../components/analytics/FunnelChart';
import { FUNNEL_STEPS } from '../services/googleAnalytics';
import { fetchLocalPurchaseFunnel } from '../services/purchaseFunnelApi';

const AdminPurchaseFunnel = () => {
  const { user } = useContext(AuthContext);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [funnelData, setFunnelData] = useState(null);

  const apiOk = Boolean(import.meta.env.VITE_API_URL);

  const loadFunnel = async () => {
    if (!user) return;
    setError('');
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const data = await fetchLocalPurchaseFunnel(token, days);
      setFunnelData(data);
    } catch (err) {
      setError(err.message || 'Не вдалося завантажити воронку');
      setFunnelData(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container page-container py-4">
      <PageHeader
        title="Воронка покупок"
        subtitle="Скільки відвідувачів доходять від перегляду каталогу до оплаченого замовлення"
        breadcrumbs={[
          { label: 'Головна', to: '/' },
          { label: 'Дашборд', to: '/admin' },
          { label: 'Воронка покупок' },
        ]}
      />

      <AdminAnalyticsNav />

      {!apiOk && (
        <div className="alert alert-warning">
          Аналітика недоступна: перевірте підключення до сервера застосунку.
        </div>
      )}

      <div className="content-panel">
        <div className="row g-2 align-items-end mb-3">
          <div className="col-sm-4">
            <label className="form-label small mb-0">Період (днів)</label>
            <input
              type="number"
              className="form-control"
              min={1}
              max={90}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            />
          </div>
          <div className="col-sm-8">
            <button
              type="button"
              className="btn btn-primary w-100"
              disabled={!apiOk || loading}
              onClick={loadFunnel}
            >
              {loading ? 'Завантаження…' : 'Оновити воронку'}
            </button>
          </div>
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        {funnelData && (
          <>
            <p className="small text-muted mb-3">
              Унікальні сесії за кроками. Усього записів подій: <strong>{funnelData.totalEvents ?? 0}</strong>.
            </p>
            <FunnelChart
              steps={funnelData.steps}
              title={`Воронка продажів за ${funnelData.periodDays} днів`}
            />
          </>
        )}
      </div>

      <p className="text-muted small mt-4 mb-0">
        <Link to="/admin/google-analytics">Google Analytics</Link>
        {' · '}
        <Link to="/admin/cluster-analysis">Кластеризація</Link>
        {' · '}
        <Link to="/admin">Дашборд</Link>
      </p>
    </div>
  );
};

export default AdminPurchaseFunnel;
