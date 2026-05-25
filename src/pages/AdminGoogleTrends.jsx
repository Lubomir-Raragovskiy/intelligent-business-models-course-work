import React, { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import AdminAnalyticsNav from '../components/analytics/AdminAnalyticsNav';
import TrendsChart from '../components/analytics/TrendsChart';
import { fetchGoogleTrends } from '../services/purchaseFunnelApi';

const AdminGoogleTrends = () => {
  const { user } = useContext(AuthContext);
  const [trendKeywords, setTrendKeywords] = useState('книги, фантастика, детектив');
  const [trendGeo, setTrendGeo] = useState('UA');
  const [trendMonths, setTrendMonths] = useState(3);
  const [trendsLoading, setTrendsLoading] = useState(false);
  const [trendsError, setTrendsError] = useState('');
  const [trendsData, setTrendsData] = useState(null);

  const apiOk = Boolean(import.meta.env.VITE_API_URL);

  const parsedKeywords = trendKeywords
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 5);

  const loadTrends = async () => {
    if (!user || parsedKeywords.length === 0) return;
    setTrendsError('');
    setTrendsLoading(true);
    setTrendsData(null);

    try {
      const token = await user.getIdToken();
      const data = await fetchGoogleTrends(token, parsedKeywords, trendGeo, trendMonths);
      setTrendsData(data);
    } catch (err) {
      setTrendsError(err.message || 'Не вдалося завантажити Google Trends');
    } finally {
      setTrendsLoading(false);
    }
  };

  return (
    <div className="container page-container py-4">
      <PageHeader
        title="Google Trends"
        subtitle="Динаміка інтересу до ключових слів (зовнішній попит)"
        breadcrumbs={[
          { label: 'Головна', to: '/' },
          { label: 'Дашборд', to: '/admin' },
          { label: 'Google Trends' },
        ]}
      />

      <AdminAnalyticsNav />

      {!apiOk && (
        <div className="alert alert-warning">
          Аналітика недоступна: перевірте підключення до сервера застосунку.
        </div>
      )}

      <div className="content-panel">
        <div className="mb-2">
          <label className="form-label small mb-0">
            Ключові слова (через кому, до 5 слів для правильного порівняння)
          </label>
          <input
            type="text"
            className="form-control"
            value={trendKeywords}
            onChange={(e) => setTrendKeywords(e.target.value)}
            placeholder="наприклад: iphone, samsung, xiaomi"
          />
        </div>
        
        <div className="mb-3">
          <label className="form-label small mb-0">Регіон (geo)</label>
          <input
            type="text"
            className="form-control"
            value={trendGeo}
            onChange={(e) => setTrendGeo(e.target.value)}
            placeholder="UA"
          />
        </div>
        
        <div className="mb-3">
          <label className="form-label small mb-0">Період (місяців)</label>
          <input
            type="number"
            className="form-control"
            min={1}
            max={60}
            value={trendMonths}
            onChange={(e) => setTrendMonths(Math.max(1, Number(e.target.value)))}
          />
        </div>
        
        <div className="d-flex flex-wrap gap-2 mb-3">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!apiOk || trendsLoading || parsedKeywords.length === 0}
            onClick={loadTrends}
          >
            {trendsLoading ? 'Завантаження…' : 'Завантажити графік'}
          </button>
        </div>

        {trendsError && <div className="alert alert-danger py-2 small">{trendsError}</div>}
        
        {trendsData && trendsData.series && (
          <TrendsChart series={trendsData.series} />
        )}
      </div>

      <p className="text-muted small mt-4 mb-0">
        <Link to="/admin/purchase-funnel">Воронка покупок</Link>
        {' · '}
        <Link to="/admin">Дашборд</Link>
      </p>
    </div>
  );
};

export default AdminGoogleTrends;