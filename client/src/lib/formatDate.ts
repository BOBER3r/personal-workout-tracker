/**
 * Friendly date formatter for workout cards.
 * Returns 'Today' / 'Yesterday' for the current local day and yesterday,
 * '<Mon> <DD>' for the current local year, '<Mon> <DD>, <YYYY>' otherwise.
 *
 * Uses Intl.DateTimeFormat with explicit options so timezone differences
 * between the server (UTC) and the client (local) don't desync the bucket.
 */
export function formatFriendlyDate(input: string | Date, now: Date = new Date()): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';

  // Compute local-day buckets (midnight in user's tz)
  const startOfDay = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

  const dDay = startOfDay(d);
  const today = startOfDay(now);
  const oneDay = 24 * 60 * 60 * 1000;

  if (dDay === today) return 'Today';
  if (dDay === today - oneDay) return 'Yesterday';

  const sameYear = d.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(d);
}
