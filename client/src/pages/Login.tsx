import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await login(email, password);
      nav('/dashboard', { replace: true });
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm bg-slate-900 rounded-2xl p-6 space-y-4"
        data-testid="login-form"
      >
        <h1 className="text-2xl font-bold">Sign in</h1>
        <label className="block text-sm">
          <span className="block text-slate-300 mb-1">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg bg-slate-800 px-3 py-2"
            data-testid="login-email"
          />
        </label>
        <label className="block text-sm">
          <span className="block text-slate-300 mb-1">Password</span>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg bg-slate-800 px-3 py-2"
            data-testid="login-password"
          />
        </label>
        {err && (
          <p className="text-red-400 text-sm" data-testid="login-error">
            {err}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-blue-600 disabled:opacity-50 py-2 font-semibold"
        >
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="text-sm text-slate-400">
          No account?{' '}
          <Link className="underline" to="/register">
            Register
          </Link>
        </p>
      </form>
    </main>
  );
}
