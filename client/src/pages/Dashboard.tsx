import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  async function onLogout() {
    await logout();
    nav('/login', { replace: true });
  }

  return (
    <main className="min-h-screen p-4">
      <header className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold" data-testid="dashboard-greeting">
          Welcome, {user?.email}
        </h1>
        <button
          onClick={onLogout}
          className="rounded-lg bg-slate-700 px-3 py-2 text-sm"
          data-testid="logout-button"
        >
          Logout
        </button>
      </header>
      <Link
        to="/workouts/new"
        data-testid="start-workout-cta"
        className="block w-full rounded-2xl bg-blue-600 hover:bg-blue-500 px-4 py-4 text-center text-base font-semibold"
      >
        Start workout
      </Link>
    </main>
  );
}
