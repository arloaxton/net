import { NavLink } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function Navbar() {
  const { signOut, user } = useAuth();

  return (
    <nav className="navbar">
      <NavLink to="/dashboard" className="navbar-brand">
        NFX CODE PORTAL
      </NavLink>
      <div className="navbar-actions">
        <NavLink
          to="/dashboard"
          className={({ isActive }) => `navbar-link${isActive ? ' active' : ''}`}
        >
          Dashboard
        </NavLink>
        <NavLink
          to="/profile"
          className={({ isActive }) => `navbar-link${isActive ? ' active' : ''}`}
        >
          Profile
        </NavLink>
        {user && (
          <span style={{ fontSize: '0.8rem', color: 'var(--muted)', marginRight: '0.25rem' }}>
            {user.email?.split('@')[0]}
          </span>
        )}
        <button className="navbar-logout" onClick={signOut}>
          Sign Out
        </button>
      </div>
    </nav>
  );
}
