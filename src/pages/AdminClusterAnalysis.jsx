import React, { useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { fetchClustering } from '../services/adminAnalyticsApi';
import PageHeader from '../components/PageHeader';
import AdminOrderAnalyticsNav from '../components/analytics/AdminOrderAnalyticsNav';

const CLUSTER_METRIC_COLUMNS = [
  { key: 'recency_days', label: 'Днів з покупки', format: (v) => Math.round(v).toString() },
  { key: 'frequency_orders', label: 'Замовлень', format: (v) => Number(v).toFixed(1) },
  { key: 'monetary_ltv', label: 'Сума ₴', format: (v) => Math.round(v).toLocaleString('uk-UA') },
  { key: 'monetary_aov', label: 'Сер. чек ₴', format: (v) => Math.round(v).toLocaleString('uk-UA') },
  {
    key: 'cart_abandonment_rate',
    label: 'Кинуті кошики',
    format: (v) => `${Math.round(Number(v) * 100)}%`,
  },
  { key: 'pct_fiction', label: 'Художня', format: (v) => `${Math.round(Number(v) * 100)}%` },
  { key: 'pct_educational', label: 'Навчальна', format: (v) => `${Math.round(Number(v) * 100)}%` },
  { key: 'pct_children', label: 'Дитяча', format: (v) => `${Math.round(Number(v) * 100)}%` },
];

function computeMeansFromCustomers(customers, clusterId) {
  const rows = customers.filter((c) => c.clusterId === clusterId);
  if (!rows.length) return null;
  const n = rows.length;
  const sum = (fn) => rows.reduce((s, r) => s + fn(r), 0) / n;
  return {
    recency_days: sum((r) => Number(r.recencyDays) || 0),
    frequency_orders: sum((r) => Number(r.frequencyOrders) || 0),
    monetary_ltv: sum((r) => Number(r.monetaryLtv) || 0),
    monetary_aov: sum((r) => Number(r.monetaryAov) || 0),
    cart_abandonment_rate: sum((r) => Number(r.cartAbandonmentRate) || 0),
    pct_fiction: sum((r) => Number(r.pctFiction) || 0),
    pct_educational: sum((r) => Number(r.pctEducational) || 0),
    pct_children: sum((r) => Number(r.pctChildren) || 0),
  };
}

function formatMean(means, col) {
  const raw = means?.[col.key];
  if (raw == null || Number.isNaN(Number(raw))) return '—';
  return col.format(Number(raw));
}

function describeSilhouette(score) {
  if (score == null || Number.isNaN(Number(score))) {
    return { label: 'недоступно', hint: 'Недостатньо даних або одна група.', variant: 'secondary' };
  }
  const s = Number(score);
  if (s >= 0.7) {
    return { label: 'висока', hint: 'Групи добре відокремлені одна від одної.', variant: 'success' };
  }
  if (s >= 0.5) {
    return { label: 'помірна', hint: 'Структура груп помітна, придатна для аналізу.', variant: 'primary' };
  }
  if (s >= 0.25) {
    return { label: 'слабка', hint: 'Групи частково перетинаються — інтерпретуйте обережно.', variant: 'warning' };
  }
  return { label: 'низька', hint: 'Кластери майже не відрізняються — варто змінити k або період.', variant: 'danger' };
}

function SilhouetteGauge({ score }) {
  const hasScore = score != null && !Number.isNaN(Number(score));
  const value = hasScore ? Math.max(-1, Math.min(1, Number(score))) : null;
  const markerLeft = value != null ? `${((value + 1) / 2) * 100}%` : null;

  return (
    <div className="silhouette-gauge mt-2" aria-hidden={!hasScore}>
      <div
        className="silhouette-gauge-track position-relative rounded-pill overflow-hidden"
        style={{ height: '12px' }}
      >
        <div
          className="silhouette-gauge-zones h-100 w-100"
          style={{
            background:
              'linear-gradient(to right, #dc3545 0%, #dc3545 62.5%, #ffc107 62.5%, #ffc107 75%, #0d6efd 75%, #0d6efd 85%, #198754 85%, #198754 100%)',
          }}
        />
        {markerLeft != null && (
          <div
            className="silhouette-gauge-marker position-absolute top-50 translate-middle"
            style={{
              left: markerLeft,
              width: '14px',
              height: '14px',
              marginTop: '-7px',
              borderRadius: '50%',
              background: '#212529',
              border: '2px solid #fff',
              boxShadow: '0 0 0 1px rgba(0,0,0,0.2)',
            }}
            title={value.toFixed(3)}
          />
        )}
      </div>
      <div className="d-flex justify-content-between small text-muted mt-1 px-1">
        <span>−1</span>
        <span>0</span>
        <span>1</span>
      </div>
    </div>
  );
}

const AdminClusterAnalysis = () => {
  const { user } = useContext(AuthContext);
  const [k, setK] = useState(4);
  const [autoK, setAutoK] = useState(true);
  const [periodDays, setPeriodDays] = useState(365);
  const [clusterLoading, setClusterLoading] = useState(false);
  const [clusterError, setClusterError] = useState('');
  const [clusterData, setClusterData] = useState(null);

  const apiOk = Boolean(import.meta.env.VITE_API_URL);

  const runClustering = async () => {
    if (!user) return;
    setClusterError('');
    setClusterLoading(true);
    try {
      const token = await user.getIdToken();
      const data = await fetchClustering(token, {
        k,
        autoK,
        periodDays,
        plotElbow: true,
      });
      setClusterData(data);
    } catch (err) {
      setClusterError(err.message || 'Не вдалося виконати кластеризацію');
      setClusterData(null);
    } finally {
      setClusterLoading(false);
    }
  };

  const clusterSummary = useMemo(() => {
    const customers = clusterData?.customers;
    if (clusterData?.centroids?.length) {
      return [...clusterData.centroids]
        .map((c) => ({
          id: c.clusterId,
          buyers: c.customerCount,
          means:
            c.rawMeans ||
            (customers ? computeMeansFromCustomers(customers, c.clusterId) : null),
        }))
        .sort((a, b) => a.id - b.id);
    }
    if (!customers?.length) return null;
    const clusterIds = [...new Set(customers.map((c) => c.clusterId))].sort((a, b) => a - b);
    return clusterIds.map((id) => ({
      id,
      buyers: customers.filter((c) => c.clusterId === id).length,
      means: computeMeansFromCustomers(customers, id),
    }));
  }, [clusterData]);

  const featureLabels = clusterData?.featureDescriptions || clusterData?.featureNames || [];

  const elbowPlotSrc = clusterData?.elbow?.plotPngBase64
    ? `data:image/png;base64,${clusterData.elbow.plotPngBase64}`
    : null;

  return (
    <div className="container page-container py-4">
      <PageHeader
        title="Кластеризація покупців"
        subtitle="Групування покупців за активністю, витратами та інтересами до жанрів"
        breadcrumbs={[
          { label: 'Головна', to: '/' },
          { label: 'Дашборд', to: '/admin' },
          { label: 'Кластеризація' },
        ]}
      />

      <AdminOrderAnalyticsNav />

      {!apiOk && (
        <div className="alert alert-warning">
          Аналітика недоступна: перевірте підключення до сервера застосунку.
        </div>
      )}

      <div className="content-panel">
        {featureLabels.length > 0 && (
          <ul className="small text-muted mb-3">
            {featureLabels.map((label, i) => (
              <li key={clusterData?.featureNames?.[i] || i}>{label}</li>
            ))}
          </ul>
        )}

        <div className="row g-2 align-items-end mb-3">
          <div className="col-sm-3">
            <label className="form-label small mb-0">Період (дні)</label>
            <input
              type="number"
              className="form-control"
              min={30}
              max={730}
              value={periodDays}
              onChange={(e) => setPeriodDays(Number(e.target.value))}
            />
          </div>
          <div className="col-sm-3">
            <label className="form-label small mb-0">Кількість груп</label>
            <input
              type="number"
              className="form-control"
              min={2}
              max={12}
              value={k}
              disabled={autoK}
              onChange={(e) => setK(Number(e.target.value))}
            />
          </div>
          <div className="col-sm-3">
            <div className="form-check mt-4">
              <input
                id="autoK"
                type="checkbox"
                className="form-check-input"
                checked={autoK}
                onChange={(e) => setAutoK(e.target.checked)}
              />
              <label className="form-check-label small" htmlFor="autoK">
                Підібрати кількість груп автоматично
              </label>
            </div>
          </div>
          <div className="col-sm-3">
            <button
              type="button"
              className="btn btn-primary w-100"
              disabled={!apiOk || clusterLoading}
              onClick={runClustering}
            >
              {clusterLoading ? 'Обчислення…' : 'Запустити кластеризацію'}
            </button>
          </div>
        </div>

        {clusterError && <div className="alert alert-danger py-2 small">{clusterError}</div>}
        {clusterData?.message && <div className="alert alert-info py-2 small">{clusterData.message}</div>}

        {clusterData?.k != null && clusterData.k > 0 && (
          <div className="row g-2 mb-3">
            <div className="col-md-6">
              <div className="border rounded p-3 h-100 bg-light">
                <div className="small text-muted mb-1">Кількість груп</div>
                <div className="fs-5 fw-semibold mb-0">
                  {clusterData.k}
                  {autoK && clusterData.optimalKElbow != null && (
                    <span className="fs-6 fw-normal text-muted">
                      {' '}
                      (автопідбір: {clusterData.optimalKElbow})
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="col-md-6">
              {(() => {
                const sil = describeSilhouette(clusterData.silhouetteScore);
                const hasScore = clusterData.silhouetteScore != null && !Number.isNaN(Number(clusterData.silhouetteScore));
                return (
                  <div className="border rounded p-3 h-100 bg-light">
                    <div className="small text-muted mb-1">Якість кластеризації (Silhouette)</div>
                    <div className="d-flex align-items-center flex-wrap gap-2 mb-1">
                      <span className="fs-5 fw-semibold mb-0">
                        {hasScore ? Number(clusterData.silhouetteScore).toFixed(3) : '—'}
                      </span>
                      <span className={`badge bg-${sil.variant}`}>{sil.label}</span>
                    </div>
                    <p className="small text-muted mb-0">{sil.hint}</p>
                    <SilhouetteGauge score={hasScore ? clusterData.silhouetteScore : null} />
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {elbowPlotSrc && (
          <div className="mb-3 w-100">
            <h3 className="h6">Підбір кількості груп</h3>
            <img
              src={elbowPlotSrc}
              alt="Графік підбору кількості груп"
              className="img-fluid border rounded w-100"
              style={{ width: '100%', height: 'auto', display: 'block' }}
            />
          </div>
        )}

        {clusterSummary?.length > 0 && (
          <>
            <p className="small mb-1">
              Замовлень: <strong>{clusterData.orderCount}</strong>, користувачів у аналізі:{' '}
              <strong>{clusterData.userCount ?? clusterData.customers?.length ?? '—'}</strong>
            </p>
            <h3 className="h6 mb-2">Профіль груп (середні показники)</h3>
            <p className="text-muted small mb-2">
              Порівняйте рядки, щоб зрозуміти характер кожної групи: нещодавність покупок, частота,
              витрати, кинуті кошики та переважні жанри.
            </p>
            <div className="table-responsive mb-3">
              <table className="table table-sm table-bordered mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Група</th>
                    <th className="text-end">Покупців</th>
                    {CLUSTER_METRIC_COLUMNS.map((col) => (
                      <th key={col.key} className="text-end">
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {clusterSummary.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <span className="badge bg-primary">{row.id}</span>
                      </td>
                      <td className="text-end">{row.buyers}</td>
                      {CLUSTER_METRIC_COLUMNS.map((col) => (
                        <td key={col.key} className="text-end small">
                          {formatMean(row.means, col)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <p className="text-muted small mt-4 mb-0">
        <Link to="/admin/apriori">Разом купують</Link>
        {' · '}
        <Link to="/admin">Дашборд</Link>
      </p>
    </div>
  );
};

export default AdminClusterAnalysis;
