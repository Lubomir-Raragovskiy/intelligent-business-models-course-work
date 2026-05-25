import React from 'react';

const StatCard = ({ icon, label, value, hint, variant = 'primary' }) => (
  <div className={`stat-card stat-card-${variant}`}>
    <div className="stat-card-icon" aria-hidden="true">
      {icon}
    </div>
    <div className="stat-card-body">
      <div className="stat-card-value">{value}</div>
      <div className="stat-card-label">{label}</div>
      {hint && <div className="stat-card-hint">{hint}</div>}
    </div>
  </div>
);

export default StatCard;
