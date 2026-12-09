import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon';
import { useAuth } from '../context/AuthContext';
import { recall, criteriaQuery } from '../lib/search';
import { Spinner } from './ui';

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Carbook home">
      carbook<span className="logo__dot">.</span>
    </Link>
  );
}

function browseHref(type) {
  const last = recall();
  return `/search?${criteriaQuery({ ...(last || {}), type })}`;
}

export function Header() {
  const { user, isAdmin, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const menuRef = useRef(null);
  const params = new URLSearchParams(location.search);
  const onSearch = location.pathname === '/search';
  const activeType = onSearch ? params.get('type') || 'car' : null;

  useEffect(() => {
    setOpen(false);
    setMenu(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => {
      if (e.type === 'keydown' && e.key !== 'Escape') return;
      if (e.type === 'mousedown' && menuRef.current?.contains(e.target)) return;
      setMenu(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menu]);

  const signOut = async () => {
    await logout();
    navigate('/');
  };

  const signInHref = `/signin?next=${encodeURIComponent(location.pathname + location.search)}`;

  const links = (
    <>
      <Link to={browseHref('car')} className="nav__link" aria-current={activeType === 'car' ? 'page' : undefined}>
        Cars
      </Link>
      <Link to={browseHref('bike')} className="nav__link" aria-current={activeType === 'bike' ? 'page' : undefined}>
        Bikes
      </Link>
      <NavLink to="/bookings" className="nav__link">
        My bookings
      </NavLink>
      {isAdmin && (
        <NavLink to="/admin" className="nav__link">
          Admin
        </NavLink>
      )}
    </>
  );

  return (
    <header className="header">
      <div className="wrap header__inner">
        <Logo />
        <nav className="nav nav--desktop" aria-label="Main">
          {links}
        </nav>
        <div className="header__actions">
          {user ? (
            <div className="account" ref={menuRef}>
              <button
                type="button"
                className="account__btn"
                aria-expanded={menu}
                aria-haspopup="true"
                onClick={() => setMenu((m) => !m)}
              >
                <span className="account__avatar" aria-hidden="true">
                  {user.name?.[0]?.toUpperCase() || 'U'}
                </span>
                <span className="account__name">{user.name?.split(' ')[0]}</span>
              </button>
              {menu && (
                <div className="account__menu" role="menu">
                  <p className="account__email">{user.email}</p>
                  <Link to="/bookings" role="menuitem" className="account__item">
                    <Icon name="ticket" size={18} /> My bookings
                  </Link>
                  <button type="button" role="menuitem" className="account__item" onClick={signOut}>
                    <Icon name="logout" size={18} /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to={signInHref} className="btn btn--ghost btn--sm header__signin">
              Sign in
            </Link>
          )}
          <button
            type="button"
            className="icon-btn nav__toggle"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? 'x' : 'menu'} />
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" className="nav nav--mobile" aria-label="Main">
          <div className="wrap">
            {links}
            {user ? (
              <button type="button" className="nav__link" onClick={signOut}>
                Sign out
              </button>
            ) : (
              <Link to={signInHref} className="nav__link">
                Sign in
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer__inner">
        <Logo />
        <p className="footer__line">Cars and bikes by the day, booked in a minute.</p>
        <nav className="footer__links" aria-label="Footer">
          <Link to={browseHref('car')}>Cars</Link>
          <Link to={browseHref('bike')}>Bikes</Link>
          <Link to="/bookings">My bookings</Link>
        </nav>
      </div>
    </footer>
  );
}

export function RequireAuth({ children, admin = false }) {
  const { user, ready, isAdmin } = useAuth();
  const location = useLocation();
  if (!ready) {
    return (
      <div className="wrap page-pad center-block">
        <Spinner />
      </div>
    );
  }
  if (!user) return <Navigate to={`/signin?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (admin && !isAdmin) return <Navigate to="/" replace />;
  return children;
}
