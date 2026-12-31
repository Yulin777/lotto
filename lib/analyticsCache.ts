/**
 * When the precomputed stats were last written (`analytics_cache.computed_at`).
 *
 * The Analytics screen falls back to computing from the latest local draws when the
 * cache is missing, so a stale cache looks exactly like a fresh one. Showing the
 * timestamp makes the difference visible instead of something to infer (#100).
 */
export function formatCacheDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jerusalem',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const day = get('day');
  const month = get('month');
  const year = get('year');
  const hour = get('hour');
  const minute = get('minute');
  if (!day || !month || !year || !hour || !minute) return null;
  // The time matters as much as the date: a cache computed this morning can be
  // stale for tonight's draw, and a bare date hides that (#100 review).
  return `${day}/${month}/${year} ${hour}:${minute}`;
}
