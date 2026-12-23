import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { fetchAdminMe } from '../api';
import { clearAdminToken, hasAdminToken } from '../utils/auth';
import {
  CalendarIcon,
  CloseIcon,
  LogOutIcon,
  MenuIcon,
  UserIcon,
  UsersIcon,
} from './Icons';

function getPageMeta(pathname) {
  if (pathname.startsWith('/socialhubamsadmin/calendar')) {
    return {
      title: 'Overall Content Calendar',
      subtitle: 'All clients combined by month',
    };
  }
  if (/^\/socialhubamsadmin\/clients\/[^/]+/.test(pathname)) {
    return {
      title: 'Client Schedule',
      subtitle: 'Content plan, tasks & ad campaigns',
    };
  }
  if (pathname.startsWith('/socialhubamsadmin/clients')) {
    return {
      title: 'Clients',
      subtitle: 'Manage clients, targets & portal logins',
    };
  }
  if (pathname.startsWith('/socialhubamsadmin/profile')) {
    return {
      title: 'Admin Profile',
      subtitle: 'Email, password & session security',
    };
  }
  return {
    title: 'Admin Dashboard',
    subtitle: import.meta.env.VITE_APP_NAME || 'AMS Social Hub',
  };
}

export default function AdminLayout({ onNotify }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const pageMeta = getPageMeta(location.pathname);

  useEffect(() => {
    let active = true;
    if (!hasAdminToken()) {
      navigate('/socialhubamsadmin', { replace: true });
      return () => {
        active = false;
      };
    }

    fetchAdminMe()
      .then((res) => {
        if (!active) return;
        setAdmin(res.admin);
      })
      .catch(() => {
        if (!active) return;
        clearAdminToken();
        navigate('/socialhubamsadmin', { replace: true });
      })
      .finally(() => {
        if (!active) return;
        setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [navigate]);

  function handleLogout() {
    clearAdminToken();
    onNotify?.('Signed out', 'info');
    navigate('/socialhubamsadmin', { replace: true });
  }

  if (checking || !admin) {
    return (
      <div className="admin-boot-screen">
        <div className="spinner" />
        <span>Verifying admin session...</span>
      </div>
    );
  }

  const navItems = [
    {
      to: '/socialhubamsadmin/calendar',
      label: 'Overall Calendar',
      icon: CalendarIcon,
    },
    {
      to: '/socialhubamsadmin/clients',
      label: 'Clients',
      icon: UsersIcon,
    },
    {
      to: '/socialhubamsadmin/profile',
      label: 'Profile',
      icon: UserIcon,
    },
  ];

  return (
    <div className="admin-shell">
      {mobileOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`admin-sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-top">
          <div className="admin-logo-plate">
            <img
              src="/ams-full-logo.png"
              alt="Aarti Multi Services Pvt. Ltd."
              className="admin-sidebar-logo"
            />
          </div>

          <button
            type="button"
            className="btn-icon admin-sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="admin-nav-section-label">Admin Workspace</div>

        <nav className="admin-nav" aria-label="Admin navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `admin-nav-link ${isActive ? 'active' : ''}`
                }
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="admin-sidebar-footer">
          <button
            type="button"
            className="admin-logout-btn"
            onClick={handleLogout}
          >
            <LogOutIcon size={16} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="admin-main-wrap">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="btn-icon admin-mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <MenuIcon size={18} />
            </button>
            <div className="admin-topbar-titles">
              <h1 className="admin-topbar-title">{pageMeta.title}</h1>
              <span className="admin-topbar-subtitle">{pageMeta.subtitle}</span>
            </div>
          </div>
        </header>

        <main className="admin-content">
          <Outlet context={{ admin, setAdmin, onNotify }} />
        </main>
      </div>
    </div>
  );
}
