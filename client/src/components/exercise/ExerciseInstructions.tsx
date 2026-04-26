import { useState } from 'react';

type Props = { text: string | null | undefined };

const SPLIT_RE = /(?<=[.])\s+|\n+/;
const MIN_SEG_LEN = 2;

export function ExerciseInstructions({ text }: Props) {
  const [showFull, setShowFull] = useState(false);

  const raw = text ?? '';
  if (raw.length === 0) return null;

  const segs = raw
    .split(SPLIT_RE)
    .map((s) => s.trim())
    .filter((s) => s.length > MIN_SEG_LEN);

  // Single-paragraph mode: <p>, no toggle
  if (segs.length < 2) {
    return (
      <p
        className="text-sm text-slate-300 whitespace-pre-wrap"
        data-testid="exercise-instructions-text"
      >
        {raw}
      </p>
    );
  }

  // Multi-step mode: <ol> + Show full text toggle
  return (
    <div className="space-y-2" data-testid="exercise-instructions">
      {showFull ? (
        <p
          className="text-sm text-slate-300 whitespace-pre-wrap"
          data-testid="exercise-instructions-raw"
        >
          {raw}
        </p>
      ) : (
        <ol
          className="list-decimal list-inside space-y-1 text-sm text-slate-300"
          data-testid="exercise-instructions-list"
        >
          {segs.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      )}
      <button
        type="button"
        onClick={() => setShowFull((v) => !v)}
        className="text-xs text-slate-400 hover:text-slate-200 underline"
        data-testid="exercise-instructions-toggle"
      >
        {showFull ? 'Show steps' : 'Show full text'}
      </button>
    </div>
  );
}
