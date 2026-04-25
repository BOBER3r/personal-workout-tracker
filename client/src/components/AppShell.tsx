import { Link, NavLink, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/useAuth';

const NAV = [
  { to: '/dashboard', label: 'Home',    testid: 'nav-dashboard' },
  { to: '/history',   label: 'History', testid: 'nav-history' },
  { to: '/library',   label: 'Library', testid: 'nav-library' },
  { to: '/coach',     label: 'Coach',   testid: 'nav-coach' },
  { to: '/plans',     label: 'Plans',   testid: 'nav-plans' },
] as const;

const desktopBase   = 'px-3 py-1.5 rounded-lg text-sm transition-colors';
const desktopActive = 'bg-slate-800 text-white';
const desktopIdle   = 'text-slate-300 hover:text-white hover:bg-slate-800';

const mobileBase   = 'flex flex-col items-center justify-center flex-1 py-1.5 text-[11px] font-medium rounded-lg transition-colors';
const mobileActive = 'text-blue-400';
const mobileIdle   = 'text-slate-400 hover:text-slate-200';

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function onLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  // Hide entire shell chrome on auth pages (when no user).
  if (!user) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col" data-testid="app-shell">
      {/* ── Desktop topbar (>= md) ── */}
      <header
        className="hidden md:block sticky top-0 z-20 bg-slate-950/90 backdrop-blur border-b border-slate-800"
        data-testid="app-shell-desktop"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 px-4 py-2">
          <Link to="/dashboard" className="font-bold text-base shrink-0">WT</Link>
          <nav className="flex items-center gap-1">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `${desktopBase} ${isActive ? desktopActive : desktopIdle}`
                }
                data-testid={item.testid}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <button
            onClick={() => void onLogout()}
            className="text-xs text-slate-400 hover:text-white shrink-0 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-2 py-1"
            data-testid="nav-logout"
          >
            Logout
          </button>
        </div>
      </header>

      {/* ── Main content — pad bottom on mobile to clear fixed bottom-nav ── */}
      <div className="flex-1 max-w-6xl w-full mx-auto pb-20 md:pb-0">
        {children}
      </div>

      {/* ── Mobile bottom-nav (< md) ── */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-slate-950/95 backdrop-blur border-t border-slate-800 pb-[env(safe-area-inset-bottom)]"
        data-testid="app-shell-mobile"
      >
        <div className="flex items-stretch px-2 pt-1 pb-2 gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `${mobileBase} ${isActive ? mobileActive : mobileIdle}`
              }
              data-testid={`${item.testid}-mobile`}
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
