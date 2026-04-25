export default function App() {
  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <section
        className="w-full max-w-sm rounded-2xl bg-slate-900 shadow-xl p-6 text-center"
        data-testid="landing-card"
      >
        <h1 className="text-3xl font-bold tracking-tight" data-testid="app-title">
          Workout Tracker
        </h1>
        <p className="mt-2 text-sm text-slate-400" data-testid="app-subtitle">
          Mobile-first training log. Sign-in coming soon.
        </p>
      </section>
    </main>
  );
}
