import React from 'react';
import { NavLink } from 'react-router-dom';

const LINKS = [
  { to: '/admin/google-analytics', label: 'Google Analytics' },
  { to: '/admin/google-trends', label: 'Google Trends' },
  { to: '/admin/purchase-funnel', label: 'Воронка покупок' },
];

const AdminAnalyticsNav = () => (
  <nav className="admin-analytics-nav mb-4" aria-label="Маркетингова аналітика">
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

export default AdminAnalyticsNav;
