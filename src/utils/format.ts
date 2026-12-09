export function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  // Parse yyyy-mm-dd as a local date (new Date('yyyy-mm-dd') is UTC and can shift a day).
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString('en-AU', { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Today's date as yyyy-mm-dd in the user's own time zone. */
export function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
