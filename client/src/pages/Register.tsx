import { useState, type FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';

export default function Register() {
  const { register } = useAuth();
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
      await register(email, password);
      nav('/dashboard', { replace: true });
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm bg-slate-900 rounded-2xl p-6 space-y-4"
        data-testid="register-form"
      >
        <h1 className="text-2xl font-bold">Create account</h1>
        <label className="block text-sm">
          <span className="block text-slate-300 mb-1">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg bg-slate-800 px-3 py-2"
            data-testid="register-email"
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
            data-testid="register-password"
          />
        </label>
        {err && (
          <p className="text-red-400 text-sm" data-testid="register-error">
            {err}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-blue-600 disabled:opacity-50 py-2 font-semibold"
        >
          {busy ? 'Creating account…' : 'Create account'}
        </button>
        <p className="text-sm text-slate-400">
          Already have an account?{' '}
          <Link className="underline" to="/login">
            Sign in
          </Link>
        </p>
      </form>
    </main>
  );
}
