import { useEffect, useMemo, useState } from 'react';
import type { Exercise } from '../api/exercises';
import { listExercises } from '../api/exercises';
import { ExerciseCard } from '../components/ExerciseCard';

const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'core'];
const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'bodyweight', 'cable', 'kettlebell', 'other'];
const PAGE_SIZE = 24;

export default function Library() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equipment, setEquipment] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<Exercise[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Debounce search 300ms
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Reset to page 1 whenever a filter changes
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, muscle, equipment]);

  // Fetch on any filter/page change with AbortController cancellation
  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    listExercises(
      {
        q: debouncedSearch || undefined,
        muscle: muscle || undefined,
        equipment: equipment || undefined,
        page,
        pageSize: PAGE_SIZE,
      },
      ctrl.signal,
    )
      .then((data) => {
        setItems(data.items);
        setTotal(data.total);
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : 'Failed to load');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [debouncedSearch, muscle, equipment, page]);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / PAGE_SIZE)), [total]);

  return (
    <main className="min-h-screen p-4">
      <header className="mb-4">
        <h1 className="text-2xl font-bold mb-3">Exercise Library</h1>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="search"
            placeholder="Search exercises…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg bg-slate-800 px-3 py-2"
            data-testid="library-search"
          />
          <select
            value={muscle}
            onChange={(e) => setMuscle(e.target.value)}
            className="w-full rounded-lg bg-slate-800 px-3 py-2"
            data-testid="library-muscle"
          >
            <option value="">All muscles</option>
            {MUSCLES.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <select
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
            className="w-full rounded-lg bg-slate-800 px-3 py-2"
            data-testid="library-equipment"
          >
            <option value="">All equipment</option>
            {EQUIPMENT.map((eq) => (
              <option key={eq} value={eq}>{eq}</option>
            ))}
          </select>
        </div>
      </header>

      {error && (
        <p className="text-red-400 text-sm mb-3" data-testid="library-error">
          {error}
        </p>
      )}
      {loading && (
        <p className="text-slate-400 text-sm mb-3" data-testid="library-loading">
          Loading…
        </p>
      )}
      {!loading && items.length === 0 && !error && (
        <p className="text-slate-400 text-sm" data-testid="library-empty">
          No exercises match your filters.
        </p>
      )}

      <section
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        data-testid="library-grid"
      >
        {items.map((ex) => (
          <ExerciseCard key={ex.id} exercise={ex} />
        ))}
      </section>

      {totalPages > 1 && (
        <nav className="flex items-center justify-between mt-6">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="rounded-lg bg-slate-700 disabled:opacity-50 px-3 py-2 text-sm"
            data-testid="library-prev"
          >
            Prev
          </button>
          <span className="text-sm text-slate-300" data-testid="library-page-indicator">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="rounded-lg bg-slate-700 disabled:opacity-50 px-3 py-2 text-sm"
            data-testid="library-next"
          >
            Next
          </button>
        </nav>
      )}
    </main>
  );
}
