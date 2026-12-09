const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export const inr = (n) => inrFmt.format(Number(n) || 0);

const toDate = (iso) => new Date(`${iso}T00:00:00Z`);

export const fmtDay = (iso, opts = {}) =>
  iso ? toDate(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC', ...opts }) : '';

export const fmtDayLong = (iso) =>
  iso ? toDate(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';

export function fmtRange(start, end) {
  if (!start || !end) return '';
  const a = toDate(start);
  const b = toDate(end);
  const sameMonth = a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear();
  return sameMonth
    ? `${a.getUTCDate()}–${fmtDay(end)}`
    : `${fmtDay(start)} – ${fmtDay(end)}`;
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function addDays(iso, n) {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function diffDays(a, b) {
  return Math.round((toDate(b) - toDate(a)) / 86400000);
}

export const categoryLabel = (type, n = 2) => (type === 'bike' ? (n === 1 ? 'bike' : 'bikes') : n === 1 ? 'car' : 'cars');
