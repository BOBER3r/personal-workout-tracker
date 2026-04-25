type Props = { kind: 'weight' | 'reps' };

export function PRBadge({ kind }: Props) {
  const styles =
    kind === 'weight'
      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
      : 'bg-purple-500/20 text-purple-200 border border-purple-500/40';
  const label = kind === 'weight' ? 'PR · weight' : 'PR · reps';
  return (
    <span
      className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${styles}`}
      data-testid={`pr-badge-${kind}`}
    >
      {label}
    </span>
  );
}
