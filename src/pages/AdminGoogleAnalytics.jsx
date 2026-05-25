import React, { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import AdminAnalyticsNav from '../components/analytics/AdminAnalyticsNav';
import Ga4MetricsView from '../components/analytics/Ga4MetricsView';
import { isGoogleAnalyticsBlocked } from '../services/googleAnalytics';
import { fetchGa4Overview } from '../services/purchaseFunnelApi';

const AdminGoogleAnalytics = () => {
  const { user } = useContext(AuthContext);
  const blocked = isGoogleAnalyticsBlocked();
  const apiOk = Boolean(import.meta.env.VITE_API_URL);

  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [gaData, setGaData] = useState(null);

  const loadGa4 = async () => {
    if (!user) return;
    setError('');
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const result = await fetchGa4Overview(token, days);
      setGaData(result);
    } catch (err) {
      setError(err.message || 'Не вдалося завантажити дані GA4');
      setGaData(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container page-container py-4">
      <PageHeader
        title="Google Analytics"
        subtitle="Збір подій на сайті та звіти з GA4 Data API"
        breadcrumbs={[
          { label: 'Головна', to: '/' },
          { label: 'Дашборд', to: '/admin' },
          { label: 'Google Analytics' },
        ]}
      />

      <AdminAnalyticsNav />

      {!apiOk && (
        <div className="alert alert-warning">
          Аналітика недоступна: перевірте підключення до сервера застосунку.
        </div>
      )}

      <div className="content-panel">
        <h2 className="panel-title">Звіт GA4</h2>
        <div className="row g-2 align-items-end mb-3">
          <div className="col-auto">
            <label className="form-label small mb-0" htmlFor="ga4-days">
              Період (днів)
            </label>
            <input
              id="ga4-days"
              type="number"
              className="form-control"
              style={{ width: '6rem' }}
              min={1}
              max={90}
              value={days}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isNaN(n)) return;
                setDays(Math.min(90, Math.max(1, n)));
              }}
            />
          </div>
          <div className="col-auto">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!apiOk || loading}
              onClick={loadGa4}
            >
              {loading ? 'Завантаження…' : 'Завантажити звіт'}
            </button>
          </div>
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        {gaData && !gaData.configured && (
          <div className="alert alert-secondary small">
            GA4 Data API не налаштовано. Додайте <code>GA4_PROPERTY_ID</code> у <code>.env</code> сервера.
          </div>
        )}

        {gaData?.configured && gaData.error && (
          <div className="alert alert-warning py-2 small">{gaData.error}</div>
        )}

        {gaData?.configured && gaData.ga4 && <Ga4MetricsView data={gaData.ga4} />}

        {gaData?.configured && !gaData.ga4 && !gaData.error && (
          <p className="text-muted small mb-0">Немає даних за обраний період.</p>
        )}
      </div>

      {blocked && (
        <div className="alert alert-warning mt-4 small mb-0">
          Браузер блокує <code>googletagmanager.com</code>. Події в GA4 можуть не збиратися; локальна воронка в{' '}
          <Link to="/admin/purchase-funnel">Воронка покупок</Link> працює незалежно.
        </div>
      )}

      <p className="text-muted small mt-4 mb-0">
        <Link to="/admin/purchase-funnel">Воронка покупок</Link>
        {' · '}
        <Link to="/admin/google-trends">Google Trends</Link>
        {' · '}
        <Link to="/admin">Дашборд</Link>
      </p>
    </div>
  );
};

export default AdminGoogleAnalytics;
