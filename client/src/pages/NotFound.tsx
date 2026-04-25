import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main
      className="min-h-screen p-4 flex flex-col items-center justify-center text-center"
      data-testid="not-found-page"
    >
      <p className="text-6xl font-extrabold text-slate-700">404</p>
      <h1 className="text-2xl font-bold mt-4">Page not found</h1>
      <p className="text-slate-400 mt-2 max-w-sm">
        The page you&apos;re looking for doesn&apos;t exist or has moved.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-2xl bg-blue-600 hover:bg-blue-500 px-5 py-3 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-400"
        data-testid="not-found-home"
      >
        Go home
      </Link>
    </main>
  );
}
