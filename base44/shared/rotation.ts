/**
 * Department rotation math, shared by the schedule generators, the coverage
 * report, and the per-employee schedule sync.
 *
 * The pattern and its anchor live in DepartmentConfig so a department can change
 * them from the admin dashboard instead of editing code:
 *   rotation_pattern       one character per day, see the grammar below
 *   rotation_anchor_date   the date the cycle starts on the anchor shift
 *   rotation_anchor_shift  which platoon works that date
 *
 * PATTERN GRAMMAR:
 *   A–F     a platoon works that day (up to six platoons)
 *   other   a dark day — nobody scheduled (Kelly / off day)
 * "ABC" = 24/48, "ABCD" = 24/72, "AABBCC" = 48/96,
 * "-BCABCAB-ABCABCA-CABC" = 24/48 with a Kelly day every 21 days.
 *
 * Defaults (Dec 10, 2025 = C, pattern CCAABB) reproduce the original 48/96 cycle,
 * so a department that never opens the setting keeps exactly the schedule it had.
 */

export const PLATOONS = ['A', 'B', 'C', 'D', 'E', 'F'];
export const DARK = '-';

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

export function cleanPattern(input: any): string {
  return Array.from(String(input ?? ''))
    .filter((ch) => !/\s/.test(ch))
    .map((ch) => {
      const upper = ch.toUpperCase();
      return PLATOONS.includes(upper) ? upper : DARK;
    })
    .join('');
}

export function platoonsOf(pattern: any): string[] {
  const seen: string[] = [];
  Array.from(String(pattern || '')).forEach((ch) => {
    if (PLATOONS.includes(ch) && !seen.includes(ch)) seen.push(ch);
  });
  return seen;
}

export function isDarkDay(value: any): boolean {
  return !value || !PLATOONS.includes(String(value));
}

export function isValidPattern(input: any): boolean {
  const cleaned = cleanPattern(input);
  return cleaned.length >= 2 && platoonsOf(cleaned).length >= 1;
}

export function normalizeRotationConfig(raw: any): RotationConfig {
  const candidate = cleanPattern(raw?.rotation_pattern ?? raw?.pattern ?? '');
  const pattern = isValidPattern(candidate) ? candidate.slice(0, 120) : DEFAULT_ROTATION.pattern;

  const requestedShift = String(raw?.rotation_anchor_shift ?? raw?.anchorShift ?? '').toUpperCase();
  // An anchor platoon the pattern never works would make the cycle meaningless, so it
  // falls back to whichever platoon the pattern actually starts with.
  const anchorShift = pattern.includes(requestedShift) ? requestedShift : platoonsOf(pattern)[0];

  const rawDate = String(raw?.rotation_anchor_date ?? raw?.anchorDate ?? '');
  const anchorDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : DEFAULT_ROTATION.anchorDate;

  return { anchorDate, anchorShift, pattern };
}

// The cycle read from the anchor platoon onward: "CCAABB" with a C anchor stays as-is,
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