import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Exercise } from '../api/exercises';

const PLACEHOLDER =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120"><rect width="200" height="120" fill="%231e293b"/><text x="50%25" y="50%25" fill="%2364748b" font-family="sans-serif" font-size="14" text-anchor="middle" dominant-baseline="middle">No image</text></svg>';

export function ExerciseCard({ exercise }: { exercise: Exercise }) {
  const [imgErrored, setImgErrored] = useState(false);
  const src = !exercise.mediaUrl || imgErrored ? PLACEHOLDER : exercise.mediaUrl;

  return (
    <Link
      to={`/library/${exercise.slug}`}
      className="block bg-slate-900 rounded-2xl overflow-hidden hover:bg-slate-800 transition"
      data-testid={`exercise-card-${exercise.slug}`}
    >
      <img
        src={src}
        alt={exercise.name}
        loading="lazy"
        onError={() => setImgErrored(true)}
        className="w-full aspect-[5/3] object-cover bg-slate-800"
      />
      <div className="p-3 space-y-2">
        <h2 className="font-semibold text-base leading-tight">{exercise.name}</h2>
        <div className="flex flex-wrap gap-1.5">
          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-900/50 text-blue-200">
            {exercise.primaryMuscle}
          </span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-200">
            {exercise.equipment}
          </span>
        </div>
      </div>
    </Link>
  );
}
