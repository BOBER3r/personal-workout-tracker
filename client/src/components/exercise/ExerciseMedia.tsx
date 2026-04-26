import { useState } from 'react';
import type { Exercise } from '../../api/exercises';

type Props = {
  exercise: Exercise;
  className?: string;
};

export function ExerciseMedia({ exercise, className = '' }: Props) {
  const [failed, setFailed] = useState(false);
  const showPlaceholder = !exercise.mediaUrl || failed;

  if (showPlaceholder) {
    return (
      <div
        role="img"
        aria-label={`${exercise.primaryMuscle} exercise placeholder`}
        className={`aspect-video w-full rounded-2xl bg-slate-800 flex items-center justify-center text-slate-400 capitalize ${className}`}
        data-testid="exercise-media-placeholder"
      >
        {exercise.primaryMuscle}
      </div>
    );
  }

  return (
    <img
      src={exercise.mediaUrl ?? undefined}
      alt={exercise.name}
      onError={() => setFailed(true)}
      className={`aspect-video w-full object-cover rounded-2xl bg-slate-800 ${className}`}
      data-testid="exercise-media"
    />
  );
}
