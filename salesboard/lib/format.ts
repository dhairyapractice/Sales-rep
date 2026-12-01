export const inr = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n) || 0);
export const pct = (a: number, b: number) => (Number(b) > 0 ? Math.round((100 * Number(a)) / Number(b)) : 0);
const iso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const mondayOf = (s: string) => addDays(s, -((new Date(s + 'T00:00:00Z').getUTCDay() + 6) % 7));
export const day = (s: string) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const weekLabel = (s: string) => `${day(s)} – ${day(addDays(s, 6))}`;
const isDate = (s?: string): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && iso(new Date(s)) === s;
export const safeWeek = (s: string | undefined, current: string) => (isDate(s) && mondayOf(s) <= current ? mondayOf(s) : current);

export type Search = { period?: string; from?: string; to?: string };
/** A week belongs to the period that contains its Monday. */
export function range(q: Search, current: string) {
  const period = ['this', 'last', 'month', 'custom'].includes(q.period ?? '') ? q.period! : 'this';
  let from = current, to = current;
  if (period === 'last') from = to = addDays(current, -7);
  if (period === 'month') { const first = current.slice(0, 8) + '01'; from = mondayOf(first) < first ? addDays(mondayOf(first), 7) : first; if (from > current) from = current; }
  if (period === 'custom') {
    from = mondayOf(isDate(q.from) ? q.from : current); to = mondayOf(isDate(q.to) ? q.to : current);
    if (to > current) to = current;
    if (from > to) from = to;
  }
  const weeks = Math.round((Date.parse(to) - Date.parse(from)) / 6048e5) + 1;
  return { period, from, to, prevFrom: addDays(from, -7 * weeks), prevTo: addDays(from, -7),
    label: from === to ? weekLabel(from) : `${day(from)} – ${day(addDays(to, 6))}` };
}
