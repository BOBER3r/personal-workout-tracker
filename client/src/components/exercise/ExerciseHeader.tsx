import type { Exercise } from '../../api/exercises';

type Props = { exercise: Exercise };

export function ExerciseHeader({ exercise }: Props) {
  return (
    <header className="space-y-2" data-testid="exercise-header">
      <h1 className="text-2xl font-bold leading-tight" data-testid="exercise-header-name">
        {exercise.name}
      </h1>
      <div className="flex flex-wrap gap-2">
        <span
          className="bg-emerald-700/80 text-emerald-100 px-2 py-0.5 rounded-full text-xs font-medium capitalize"
          data-testid="exercise-header-primary-muscle"
        >
          {exercise.primaryMuscle}
        </span>
        {exercise.secondaryMuscles.map((m) => (
          <span
            key={m}
            className="border border-slate-600 text-slate-300 px-2 py-0.5 rounded-full text-xs capitalize"
            data-testid={`exercise-header-secondary-muscle-${m}`}
          >
            {m}
          </span>
        ))}
        <span
          className="border border-slate-600 text-slate-300 px-2 py-0.5 rounded-full text-xs capitalize"
          data-testid="exercise-header-equipment"
        >
          {exercise.equipment}
        </span>
        {exercise.mechanic && (
          <span
            className="border border-slate-600 text-slate-300 px-2 py-0.5 rounded-full text-xs capitalize"
            data-testid="exercise-header-mechanic"
          >
            {exercise.mechanic}
          </span>
        )}
      </div>
    </header>
  );
}
