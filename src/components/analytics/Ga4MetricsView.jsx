import React from 'react';

const formatInt = (n) => Math.round(Number(n) || 0).toLocaleString('uk-UA');

const Ga4MetricsView = ({ data }) => {
  if (!data?.summary) {
    return <p className="text-muted small mb-0">Немає даних за обраний період.</p>;
  }

  const { summary, topEvents = [], daily = [] } = data;
  const maxEventCount = Math.max(...topEvents.map((e) => e.count), 1);
  const maxDailySessions = Math.max(...daily.map((d) => d.sessions), 1);

  const cards = [
    { label: 'Активні користувачі', value: summary.activeUsers },
    { label: 'Сесії', value: summary.sessions },
    { label: 'Перегляди сторінок', value: summary.screenPageViews },
    { label: 'Нові користувачі', value: summary.newUsers },
    { label: 'Події (усього)', value: summary.eventCount },
  ];

  return (
    <div className="ga4-metrics">
      <p className="small text-muted mb-3">
        Property ID: <strong>{data.propertyId}</strong>, період: <strong>{data.periodDays}</strong> днів.
        Дані в GA4 можуть з’являтися із затримкою 24–48 год.
      </p>

      <div className="row g-2 mb-4">
        {cards.map((card) => (
          <div key={card.label} className="col-6 col-md-4 col-lg">
            <div className="border rounded p-3 h-100 bg-light text-center">
              <div className="small text-muted mb-1">{card.label}</div>
              <div className="fs-5 fw-semibold">{formatInt(card.value)}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <h3 className="h6 mb-3">Сесії по днях</h3>
          {daily.length === 0 ? (
            <p className="text-muted small">Немає даних по днях.</p>
          ) : (
            <div className="ga4-daily-chart d-flex align-items-end gap-1" style={{ minHeight: '160px' }}>
              {daily.map((d) => (
                <div
                  key={d.date}
                  className="flex-grow-1 d-flex flex-column align-items-center"
                  style={{ minWidth: 0 }}
                >
                  <div
                    className="ga4-daily-bar bg-primary rounded-top w-100"
                    style={{
                      height: `${Math.max(4, (d.sessions / maxDailySessions) * 120)}px`,
                    }}
                    title={`${d.dateLabel}: ${d.sessions} сесій`}
                  />
                  <small className="text-muted mt-1" style={{ fontSize: '0.65rem' }}>
                    {d.dateLabel}
                  </small>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="col-lg-6">
          <h3 className="h6 mb-3">Топ подій</h3>
          {topEvents.length === 0 ? (
            <p className="text-muted small">Немає подій за період.</p>
          ) : (
            <div className="ga4-events-chart">
              {topEvents.map((ev) => (
                <div key={ev.event} className="d-flex align-items-center gap-2 mb-2">
                  <div className="small text-truncate" style={{ width: '42%', minWidth: 0 }} title={ev.label}>
                    {ev.label}
                  </div>
                  <div className="flex-grow-1">
                    <div
                      className="bg-info rounded"
                      style={{
                        height: '10px',
                        width: `${Math.max(4, (ev.count / maxEventCount) * 100)}%`,
                      }}
                    />
                  </div>
                  <div className="small text-end fw-semibold" style={{ width: '3.5rem' }}>
                    {formatInt(ev.count)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Ga4MetricsView;
