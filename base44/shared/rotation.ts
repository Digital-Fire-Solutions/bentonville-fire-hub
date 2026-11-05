/**
 * Department rotation math, shared by the schedule generators, the coverage
 * report, and the per-employee schedule sync.
 *
 * The pattern and its anchor live in DepartmentConfig so a department can change
 * them from the admin dashboard instead of editing code:
 *   rotation_pattern       e.g. "CCAABB" — one letter per day, each run is a tour
 *   rotation_anchor_date   the date the cycle starts on the anchor shift
 *   rotation_anchor_shift  which shift works that date
 *
 * Defaults (Dec 10, 2025 = C, pattern CCAABB) reproduce the original 48/96 cycle,
 * so a department that never opens the setting keeps exactly the schedule it had.
 */

export const SHIFT_LETTERS = ['A', 'B', 'C'];

export const DEFAULT_ROTATION = {
  anchorDate: '2025-12-10',
  anchorShift: 'C',
  pattern: 'CCAABB',
};

export interface RotationConfig {
  anchorDate: string;
  anchorShift: string;
  pattern: string;
}

export function toDateStr(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function normalizeRotationConfig(raw: any): RotationConfig {
  const rawPattern = String(raw?.rotation_pattern ?? raw?.pattern ?? '')
    .toUpperCase()
    .replace(/[^ABC]/g, '');
  const pattern = rawPattern.length >= SHIFT_LETTERS.length ? rawPattern : DEFAULT_ROTATION.pattern;

  const requestedShift = String(raw?.rotation_anchor_shift ?? raw?.anchorShift ?? '').toUpperCase();
  // An anchor shift the pattern never works would make the cycle meaningless, so it
  // falls back to whichever shift the pattern actually starts with.
  const anchorShift = pattern.includes(requestedShift) ? requestedShift : pattern[0];

  const rawDate = String(raw?.rotation_anchor_date ?? raw?.anchorDate ?? '');
  const anchorDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : DEFAULT_ROTATION.anchorDate;

  return { anchorDate, anchorShift, pattern };
}

// The cycle read from the anchor shift onward: "CCAABB" with a C anchor stays as-is,
// the same pattern with an A anchor reads [A,A,B,B,C,C].
export function rotationCycle(config: RotationConfig): string[] {
  const { pattern, anchorShift } = config;
  const start = pattern.indexOf(anchorShift);
  if (start <= 0) return pattern.split('');
  return (pattern.slice(start) + pattern.slice(0, start)).split('');
}

function utcDay(value: any): number {
  if (value instanceof Date) return Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function getShiftForDate(dateStr: any, config: RotationConfig = DEFAULT_ROTATION): string {
  const cycle = rotationCycle(config);
  const day = utcDay(dateStr);
  const anchor = utcDay(config.anchorDate);
  const cycleDay = ((Math.round((day - anchor) / 86400000) % cycle.length) + cycle.length) % cycle.length;
  return cycle[cycleDay];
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

export async function loadRotationConfig(base44: any): Promise<RotationConfig> {
  try {
    const rows = await base44.asServiceRole.entities.DepartmentConfig.list();
    return normalizeRotationConfig((rows || [])[0] || {});
  } catch {
    return DEFAULT_ROTATION;
  }
}