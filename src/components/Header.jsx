import React, { useContext } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import UserAvatar from './UserAvatar';

const Header = () => {
  const { itemCount } = useContext(CartContext);
  const { user, userProfile, isAdmin, logout } = useContext(AuthContext);

  const displayName = userProfile?.displayName?.trim() || '';
  const email = userProfile?.email || user?.email || '';
  const userLabel = displayName || email;

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const navClass = ({ isActive }) =>
    `app-nav-link${isActive ? ' active' : ''}`;

  const roleBadge = isAdmin ? (
    <span className="badge bg-warning text-dark">Адмін</span>
  ) : user ? (
    <span className="badge bg-light text-dark">Користувач</span>
  ) : null;

  return (
    <header className="app-header">
      <div className="container app-header-inner">
        <Link to="/" className="app-brand">
          <span aria-hidden="true">📚</span> BookStore
        </Link>

        <nav className="app-nav">
          <NavLink to="/" end className={navClass}>
            Каталог
          </NavLink>

          <NavLink to="/cart" className={navClass}>
            Кошик{itemCount > 0 ? ` (${itemCount})` : ''}
          </NavLink>

          {user ? (
            <>
              <NavLink to="/orders" className={navClass}>
                Замовлення
              </NavLink>
              <NavLink to="/user" className={navClass}>
                Профіль
              </NavLink>
              <div className="app-user-chip">
                <UserAvatar
                  photoURL={userProfile?.photoURL || user.photoURL}
                  displayName={displayName}
                  email={email}
                />
                <span>{userLabel}</span>
                {roleBadge}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="btn btn-sm btn-outline-light"
                style={{ borderRadius: '8px' }}
              >
                Вийти
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-sm btn-outline-light" style={{ borderRadius: '8px' }}>
                Увійти
              </Link>
              <Link to="/register" className="btn btn-sm btn-light" style={{ borderRadius: '8px' }}>
                Реєстрація
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
};

export default Header;
