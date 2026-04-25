import { useEffect, useRef, useState } from 'react';
import type { Exercise } from '../api/exercises';
import { listExercises } from '../api/exercises';

type Props = {
  onSelect: (exercise: Exercise) => void;
  onClose: () => void;
};

/**
 * Modal exercise picker — reuses listExercises from api/exercises (no duplicate fetch).
 * Closes on backdrop click or Escape key.
 */
export function ExercisePicker({ onSelect, onClose }: Props) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [items, setItems] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus the search input when the picker opens
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Close on Escape key
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Debounce search 300ms
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Fetch exercises on search change with AbortController
  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    listExercises({ q: debouncedSearch || undefined, pageSize: 20 }, ctrl.signal)
      .then((data) => setItems(data.items))
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : 'Failed to load exercises');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [debouncedSearch]);

  return (
    // Backdrop
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60"
      data-testid="exercise-picker-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Pick an exercise"
    >
      {/* Panel */}
      <div
        className="w-full max-w-lg bg-slate-900 rounded-t-2xl sm:rounded-2xl flex flex-col max-h-[80vh]"
        data-testid="exercise-picker"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h2 className="text-lg font-semibold">Add exercise</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded"
            aria-label="Close exercise picker"
            data-testid="exercise-picker-close"
          >
            ✕
          </button>
        </div>

        {/* Search input */}
        <div className="px-4 pb-3">
          <input
            ref={inputRef}
            type="search"
            placeholder="Search exercises…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg bg-slate-800 px-3 py-2 text-sm"
            data-testid="exercise-picker-search"
          />
        </div>

        {/* Results */}
        <div className="overflow-y-auto flex-1 px-4 pb-4" data-testid="exercise-picker-results">
          {loading && (
            <p className="text-slate-400 text-sm py-4 text-center" data-testid="exercise-picker-loading">
              Loading…
            </p>
          )}
          {error && (
            <p className="text-red-400 text-sm py-4 text-center" data-testid="exercise-picker-error">
              {error}
            </p>
          )}
          {!loading && !error && items.length === 0 && (
            <p className="text-slate-400 text-sm py-4 text-center" data-testid="exercise-picker-empty">
              No exercises found.
            </p>
          )}
          <ul className="space-y-1">
            {items.map((ex) => (
              <li key={ex.id}>
                <button
                  onClick={() => onSelect(ex)}
                  className="w-full text-left rounded-lg px-3 py-2 hover:bg-slate-700 transition-colors"
                  data-testid={`exercise-picker-item-${ex.id}`}
                >
                  <span className="block font-medium text-sm">{ex.name}</span>
                  <span className="block text-xs text-slate-400 capitalize">
                    {ex.primaryMuscle} · {ex.equipment}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
