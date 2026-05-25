import React from 'react';

const pct = (x) => `${(100 * x).toFixed(1)}%`;

const FunnelChart = ({ steps, title }) => {
  if (!steps?.length) {
    return <p className="text-muted small mb-0">Немає даних за обраний період.</p>;
  }

  const maxCount = Math.max(...steps.map((s) => s.count), 1);

  return (
    <div>
      {title && <h3 className="h6 text-muted mb-3">{title}</h3>}
      <div className="funnel-chart">
        {steps.map((step) => (
          <div key={step.event} className="funnel-row">
            <div className="funnel-label">
              <span>{step.label}</span>
              <small className="text-muted">{step.event}</small>
            </div>

            <div className="funnel-bar-wrap d-flex justify-content-center">
              <div
                className="funnel-bar"
                style={{ width: `${Math.max(4, (step.count / maxCount) * 100)}%` }}
                title={`${step.count} сесій`}
              />
            </div>

            <div className="funnel-stats">
              <strong>{step.count}</strong>
              <small> / {pct(step.conversionFromTop)} від каталогу</small>

              {step.conversionFromPrevious !== undefined && step.event !== 'view_item_list' ? (
                <small className="d-block text-muted">
                  {pct(step.conversionFromPrevious)} від попереднього кроку
                </small>
              ) : (
                <small className="d-block" style={{ visibility: 'hidden' }}>
                  0.00% від попереднього кроку
                </small>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default FunnelChart;
