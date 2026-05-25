import React from 'react';
import { NavLink } from 'react-router-dom';

const LINKS = [
  { to: '/admin/cluster-analysis', label: 'Кластеризація' },
  { to: '/admin/apriori', label: 'Разом купують' },
];

const AdminOrderAnalyticsNav = () => (
  <nav className="admin-analytics-nav mb-4" aria-label="Аналітика замовлень">
    {LINKS.map(({ to, label }) => (
      <NavLink
        key={to}
        to={to}
        className={({ isActive }) => `admin-analytics-nav-link${isActive ? ' active' : ''}`}
      >
        {label}
      </NavLink>
    ))}
  </nav>
);

export default AdminOrderAnalyticsNav;
