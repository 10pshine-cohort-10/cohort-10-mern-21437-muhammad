import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../context/authContext';
import { Icon, IconName } from './Icon';
import { ThemeToggle } from './ThemeToggle';

const LINKS: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Dashboard', icon: 'grid', end: true },
  { to: '/notes', label: 'Notes', icon: 'notes' },
  { to: '/profile', label: 'Profile', icon: 'user' },
];

export function AppShell() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);

  async function handleLogout() {
    setLeaving(true);
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" end>
          <span className="logo" aria-hidden="true" />
          <span className="brand-name">Notes</span>
        </NavLink>

        <nav className="sidenav" aria-label="Main">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end}>
              <Icon name={link.icon} size={18} />
              <span className="nav-label">{link.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          <ThemeToggle />
          <button type="button" className="icon-btn" onClick={handleLogout} disabled={leaving} aria-label="Log out" title="Log out">
            <Icon name="logout" />
          </button>
        </div>
      </aside>

      <div className="shell-main">
        <Outlet />
      </div>
    </div>
  );
}
