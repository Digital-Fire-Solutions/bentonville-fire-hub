/**
 * Department 48/96 rotation math, shared by the schedule generators, the
 * coverage report, and the per-employee schedule sync.
 *
 * Anchor: Dec 10, 2025 = C-shift day 0. Pattern CCAABB (each pair = 48h tour).
 */

export function toDateStr(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function getShiftForDate(dateStr: string): string {
  const base = Date.UTC(2025, 11, 10);
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const day = Date.UTC(y, (m || 1) - 1, d || 1);
  const cycleDay = ((Math.round((day - base) / 86400000) % 6) + 6) % 6;
  if (cycleDay < 2) return 'C';
  if (cycleDay < 4) return 'A';
  return 'B';
}

export function eachDateStr(start: string, end?: string): string[] {
  const out: string[] = [];
  if (!start) return out;
  const last = end || start;
  const cursor = new Date(`${start}T00:00:00Z`);
  const stop = new Date(`${last}T00:00:00Z`);
  for (let i = 0; i < 400 && cursor <= stop; i += 1) {
    out.push(toDateStr(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}