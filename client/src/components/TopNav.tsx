import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';

const linkBase = 'px-3 py-1.5 rounded-lg text-sm';
const linkInactive = 'text-slate-300 hover:text-white hover:bg-slate-800';
const linkActive = 'bg-slate-800 text-white';

export function TopNav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function onLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  // Hide nav on auth pages (when no user) to keep /login and /register clean.
  if (!user) return null;

  return (
    <header
      className="sticky top-0 z-20 bg-slate-950/90 backdrop-blur border-b border-slate-800"
      data-testid="top-nav"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-2 overflow-x-auto">
        <Link to="/dashboard" className="font-bold text-base shrink-0">WT</Link>
        <nav className="flex items-center gap-1">
          <NavLink
            to="/dashboard"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
            data-testid="nav-dashboard"
          >
            Dashboard
          </NavLink>
          <NavLink
            to="/workouts/new"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
            data-testid="nav-workouts"
          >
            Workout
          </NavLink>
          <NavLink
            to="/history"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
            data-testid="nav-history"
          >
            History
          </NavLink>
          <NavLink
            to="/library"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
            data-testid="nav-library"
          >
            Library
          </NavLink>
          <NavLink
            to="/plans"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
            data-testid="nav-plans"
          >
            Plans
          </NavLink>
          <NavLink
            to="/coach"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
            data-testid="nav-coach"
          >
            Coach
          </NavLink>
        </nav>
        <button
          onClick={() => void onLogout()}
          className="text-xs text-slate-400 hover:text-white shrink-0"
          data-testid="nav-logout"
        >
          Logout
        </button>
      </div>
    </header>
  );
}
