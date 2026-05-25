import React, { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { fetchAssociationRules } from '../services/adminAnalyticsApi';
import PageHeader from '../components/PageHeader';
import AdminOrderAnalyticsNav from '../components/analytics/AdminOrderAnalyticsNav';

const pct = (x) => `${(100 * x).toFixed(1)}%`;

const THRESHOLD = {
  support: { min: 0.01, max: 1, default: 0.08, step: 0.01 },
  confidence: { min: 0.05, max: 1, default: 0.25, step: 0.01 },
};

function clampThreshold(value, bounds) {
  const n = Number(value);
  if (!Number.isFinite(n)) return bounds.default;
  return Math.round(Math.min(bounds.max, Math.max(bounds.min, n)) * 100) / 100;
}

function TableTh({ title, hint, className = '' }) {
  return (
    <th className={className}>
      <div className="fw-semibold">{title}</div>
      {hint ? <div className="fw-normal text-muted lh-sm mt-1" style={{ fontSize: '0.7rem' }}>{hint}</div> : null}
    </th>
  );
}

const AdminApriori = () => {
  const { user } = useContext(AuthContext);
  const [minSupport, setMinSupport] = useState(0.08);
  const [minConfidence, setMinConfidence] = useState(0.25);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesError, setRulesError] = useState('');
  const [rulesData, setRulesData] = useState(null);

  const apiOk = Boolean(import.meta.env.VITE_API_URL);

  const handleThresholdInput = (setter, bounds) => (e) => {
    const raw = e.target.value.trim().replace(',', '.');
    if (raw === '') {
      setter(bounds.default);
      return;
    }
    const n = parseFloat(raw);
    if (Number.isNaN(n)) return;
    if (n > bounds.max || n < bounds.min) {
      setter(clampThreshold(n, bounds));
      return;
    }
    setter(n);
  };

  const handleThresholdBlur = (setter, bounds) => (e) => {
    setter(clampThreshold(e.target.value.trim().replace(',', '.'), bounds));
  };

  const runRules = async () => {
    if (!user) return;
    const support = clampThreshold(minSupport, THRESHOLD.support);
    const confidence = clampThreshold(minConfidence, THRESHOLD.confidence);
    setMinSupport(support);
    setMinConfidence(confidence);
    setRulesError('');
    setRulesLoading(true);
    try {
      const token = await user.getIdToken();
      const data = await fetchAssociationRules(token, support, confidence);
      setRulesData(data);
    } catch (err) {
      setRulesError(err.message || 'Не вдалося побудувати правила');
      setRulesData(null);
    } finally {
      setRulesLoading(false);
    }
  };

  return (
    <div className="container page-container py-4">
      <PageHeader
        title="Книги, які купують разом"
        subtitle="Які позиції часто потрапляють в одне замовлення"
        breadcrumbs={[
          { label: 'Головна', to: '/' },
          { label: 'Дашборд', to: '/admin' },
          { label: 'Разом купують' },
        ]}
      />

      <AdminOrderAnalyticsNav />

      {!apiOk && (
        <div className="alert alert-warning">
          Аналітика недоступна: перевірте підключення до сервера застосунку.
        </div>
      )}

      <div className="content-panel">
        <div className="row g-2 align-items-end mb-3">
          <div className="col-auto">
            <label className="form-label small mb-0" htmlFor="minSupport">
              Мін. частка замовлень із парою
            </label>
            <input
              id="minSupport"
              type="number"
              className="form-control"
              style={{ width: '7.5rem' }}
              step={THRESHOLD.support.step}
              min={THRESHOLD.support.min}
              max={THRESHOLD.support.max}
              value={minSupport}
              onChange={handleThresholdInput(setMinSupport, THRESHOLD.support)}
              onBlur={handleThresholdBlur(setMinSupport, THRESHOLD.support)}
            />
            <div className="form-text">від {THRESHOLD.support.min} до {THRESHOLD.support.max}</div>
          </div>
          <div className="col-auto">
            <label className="form-label small mb-0" htmlFor="minConfidence">
              Мін. ймовірність «купили разом»
            </label>
            <input
              id="minConfidence"
              type="number"
              className="form-control"
              style={{ width: '7.5rem' }}
              step={THRESHOLD.confidence.step}
              min={THRESHOLD.confidence.min}
              max={THRESHOLD.confidence.max}
              value={minConfidence}
              onChange={handleThresholdInput(setMinConfidence, THRESHOLD.confidence)}
              onBlur={handleThresholdBlur(setMinConfidence, THRESHOLD.confidence)}
            />
            <div className="form-text">
              від {THRESHOLD.confidence.min} до {THRESHOLD.confidence.max}
            </div>
          </div>
          <div className="col-auto ms-md-auto">
            <button
              type="button"
              className="btn btn-success"
              disabled={!apiOk || rulesLoading}
              onClick={runRules}
            >
              {rulesLoading ? 'Обчислення…' : 'Пошук правил'}
            </button>
          </div>
        </div>

        {rulesError && <div className="alert alert-danger py-2 small">{rulesError}</div>}

        {rulesData && (
          <>
            <p className="small mb-2">
              Замовлень: <strong>{rulesData.orderCount}</strong>, з кількома книгами:{' '}
              <strong>{rulesData.transactionCount}</strong>, різних позицій у замовленнях:{' '}
              <strong>{rulesData.uniqueBooksInOrders}</strong>
            </p>
            <h3 className="h6 mb-2">Рекомендації «купили A — часто беруть B»</h3>
            <div className="table-responsive mb-3" style={{ maxHeight: '320px' }}>
              <table className="table table-sm table-hover mb-0">
                <thead className="table-light sticky-top">
                  <tr>
                    <TableTh title="Книга A" hint="Вже є в замовленні" />
                    <TableTh title="Книга B" hint="Часто додають до неї" />
                    <TableTh
                      className="text-end"
                      title="Частка замовлень"
                      hint="У скількох % кошиків є обидві книги"
                    />
                    <TableTh
                      className="text-end"
                      title="Ймовірність B"
                      hint="Якщо взяли A, у скільких % також взяли B"
                    />
                    <TableTh
                      className="text-end"
                      title="Сила зв’язку"
                      hint={'Наскільки частіше беруть A і B разом, ніж якби вони були незалежні'}
                    />
                  </tr>
                </thead>
                <tbody>
                  {rulesData.rules?.length ? (
                    rulesData.rules.map((r, idx) => (
                      <tr key={`${r.antecedent}-${r.consequent}-${idx}`}>
                        <td className="small">{r.antecedentLabels?.[0] ?? r.antecedent[0]}</td>
                        <td className="small">{r.consequentLabels?.[0] ?? r.consequent[0]}</td>
                        <td className="text-end small">{pct(r.support)}</td>
                        <td className="text-end small">{pct(r.confidence)}</td>
                        <td className="text-end small">{r.lift?.toFixed?.(2) ?? r.lift}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="text-muted small text-center py-3">
                        Немає зв’язків при цих порогах. Зменшіть фільтри вище або додайте замовлення з кількома
                        різними книгами.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <p className="text-muted small mt-4 mb-0">
        <Link to="/admin/cluster-analysis">Кластеризація</Link>
        {' · '}
        <Link to="/admin">Дашборд</Link>
      </p>
    </div>
  );
};

export default AdminApriori;
