import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { getWorkout, deleteWorkout, type Workout } from '../api/workouts';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatFriendlyDate } from '../lib/formatDate';
import { PRBadge } from '../components/PRBadge';

export default function WorkoutDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    getWorkout(id, ctrl.signal)
      .then((data) => setWorkout(data.workout))
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : 'Failed to load workout');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [id]);

  async function onConfirmDelete() {
    if (!id) return;
    setDeleting(true);
    try {
      await deleteWorkout(id);
      navigate('/history', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete');
      setDeleting(false);
      setConfirmOpen(false);
    }
  }

  if (loading) return <main className="p-4 text-slate-400" data-testid="detail-loading">Loading…</main>;
  if (error) return <main className="p-4 text-red-400" data-testid="detail-error">{error}</main>;
  if (!workout) return null;

  return (
    <main className="min-h-screen p-4 pb-32" data-testid="workout-detail-page">
      <header className="mb-6">
        <Link to="/history" className="text-slate-400 text-sm" data-testid="detail-back">← Back</Link>
        <h1 className="text-2xl font-bold mt-2">{workout.title || 'Workout'}</h1>
        <p className="text-sm text-slate-400">{formatFriendlyDate(workout.date)}</p>
        {workout.notes && <p className="text-sm text-slate-300 mt-3 whitespace-pre-wrap">{workout.notes}</p>}
      </header>

      <div className="space-y-6">
        {workout.exercises.length === 0 && (
          <p className="text-slate-400 text-sm" data-testid="detail-no-exercises">No exercises in this workout.</p>
        )}
        {workout.exercises.map((we) => (
          <section key={we.id} className="rounded-xl bg-slate-900 overflow-hidden" data-testid={`detail-exercise-${we.id}`}>
            <div className="px-4 py-3 border-b border-slate-800">
              <p className="font-semibold text-sm">{we.exercise.name}</p>
              <p className="text-xs text-slate-400 capitalize">
                {we.exercise.primaryMuscle} · {we.exercise.equipment}
              </p>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500">
                  <th className="px-4 py-2 font-normal w-8">#</th>
                  <th className="py-2 pr-3 font-normal">Reps</th>
                  <th className="py-2 pr-3 font-normal">kg</th>
                  <th className="py-2 pr-4 font-normal">RPE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {we.sets.map((s, i) => (
                  <tr key={s.id} data-testid={`detail-set-${s.id}`}>
                    <td className="px-4 py-1.5 text-slate-500 text-xs">{i + 1}</td>
                    <td className="py-1.5 pr-3">{s.reps}</td>
                    <td className="py-1.5 pr-3">
                      <span className="inline-flex items-center gap-1.5">
                        {s.weight}
                        {s.isPRWeight && <PRBadge kind="weight" />}
                        {s.isPRReps && <PRBadge kind="reps" />}
                      </span>
                    </td>
                    <td className="py-1.5 pr-4">{s.rpe ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>

      {/* Delete button */}
      <div className="fixed bottom-0 left-0 right-0 px-4 pb-6 pt-3 bg-gradient-to-t from-slate-950 to-transparent">
        <button
          onClick={() => setConfirmOpen(true)}
          className="w-full rounded-2xl bg-red-600 hover:bg-red-500 py-3 text-base font-semibold disabled:opacity-50"
          disabled={deleting}
          data-testid="detail-delete"
        >
          {deleting ? 'Deleting…' : 'Delete workout'}
        </button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete workout?"
        body="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        onConfirm={() => void onConfirmDelete()}
        onCancel={() => setConfirmOpen(false)}
      />
    </main>
  );
}
