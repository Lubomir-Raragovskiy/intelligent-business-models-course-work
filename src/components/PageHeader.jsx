import React from 'react';
import { Link } from 'react-router-dom';

const PageHeader = ({ title, subtitle, breadcrumbs = [], action }) => (
  <div className="page-header mb-4">
    {breadcrumbs.length > 0 && (
      <nav aria-label="breadcrumb" className="mb-2">
        <ol className="breadcrumb page-breadcrumb mb-0">
          {breadcrumbs.map((crumb, index) => (
            <li
              key={crumb.label}
              className={`breadcrumb-item${index === breadcrumbs.length - 1 ? ' active' : ''}`}
              aria-current={index === breadcrumbs.length - 1 ? 'page' : undefined}
            >
              {crumb.to && index < breadcrumbs.length - 1 ? (
                <Link to={crumb.to}>{crumb.label}</Link>
              ) : (
                crumb.label
              )}
            </li>
          ))}
        </ol>
      </nav>
    )}
    <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
      <div>
        <h1 className="page-title mb-1">{title}</h1>
        {subtitle && <p className="page-subtitle mb-0">{subtitle}</p>}
      </div>
      {action && <div className="page-header-action">{action}</div>}
    </div>
  </div>
);

export default PageHeader;
