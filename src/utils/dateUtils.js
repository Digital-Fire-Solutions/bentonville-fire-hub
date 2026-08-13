/**
 * Timezone-safe helpers for date-only strings ('yyyy-MM-dd').
 *
 * `new Date('2026-08-13')` is parsed as UTC midnight, which in US timezones
 * renders as the PREVIOUS day. Always route date-only strings through
 * parseDateOnly() before formatting or comparing against a real Date.
 */

export function parseDateOnly(value) {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value) ? null : value;
  const parts = String(value).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const [y, m, d] = parts;
  // Noon local time — immune to DST shifts and UTC offsets in either direction.
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function toDateStr(value) {
  const d = value instanceof Date ? value : parseDateOnly(value);
  if (!d || isNaN(d)) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function todayStr() {
  return toDateStr(new Date());
}

/** Inclusive list of 'yyyy-MM-dd' strings between start and end. */
export function eachDateStr(start, end) {
  const s = parseDateOnly(start);
  if (!s) return [];
  const e = parseDateOnly(end) || s;
  if (e < s) return [toDateStr(s)];
  const out = [];
  const cursor = new Date(s);
  // Hard cap guards against corrupt data producing an infinite range.
  while (cursor <= e && out.length < 400) {
    out.push(toDateStr(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

/** True when dateStr falls inside [start, end] (all 'yyyy-MM-dd' strings). */
export function dateInRange(dateStr, start, end) {
  if (!dateStr || !start) return false;
  return start <= dateStr && dateStr <= (end || start);
}