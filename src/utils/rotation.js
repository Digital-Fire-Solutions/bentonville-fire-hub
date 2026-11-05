/**
 * Browser-side copy of the department rotation math. It mirrors
 * base44/shared/rotation.ts so every screen and the backend agree on which shift
 * works a given day.
 *
 * The active configuration is published by useRotationConfig() from DepartmentConfig
 * and cached in localStorage, so the first paint already uses the department's real
 * pattern instead of flashing the default.
 *
 * PATTERN GRAMMAR — one character per day:
 *   A–F        a platoon works that day (up to six platoons)
 *   anything else ( -, ., x, K )   a dark day: nobody is scheduled (Kelly / off day)
 * So "ABC" is 24/48, "ABCD" is 24/72, "AABBCC" is 48/96, and
 * "-BCABCAB-ABCABCA-CABC" is 24/48 with a Kelly day every 21 days.
 */

export const PLATOONS = ['A', 'B', 'C', 'D', 'E', 'F'];
export const DARK = '-';
export const DARK_LABEL = 'OFF';
export const DEFAULT_ROTATION = { anchorDate: '2025-12-10', anchorShift: 'C', pattern: 'CCAABB' };
const STORAGE_KEY = 'bfd-rotation-config';
const MAX_PATTERN_LENGTH = 120;

/** Reads whatever the admin typed into the canonical pattern (letters + dashes). */
export function cleanPattern(input) {
  return Array.from(String(input ?? ''))
    .filter((ch) => !/\s/.test(ch))
    .map((ch) => {
      const upper = ch.toUpperCase();
      return PLATOONS.includes(upper) ? upper : DARK;
    })
    .join('');
}

/** A day nobody is scheduled: a Kelly day, or just an off day. */
export function isDarkDay(value) {
  return !value || !PLATOONS.includes(value);
}

/** Distinct platoons used by a pattern, in the order they first appear. */
export function platoonsOf(pattern) {
  const seen = [];
  Array.from(String(pattern || '')).forEach((ch) => {
    if (PLATOONS.includes(ch) && !seen.includes(ch)) seen.push(ch);
  });
  return seen;
}

export function isValidPattern(input) {
  const cleaned = cleanPattern(input);
  return cleaned.length >= 2 && platoonsOf(cleaned).length >= 1;
}

export function normalizeRotationConfig(raw) {
  const candidate = cleanPattern(raw?.rotation_pattern ?? raw?.pattern ?? '');
  const pattern = isValidPattern(candidate)
    ? candidate.slice(0, MAX_PATTERN_LENGTH)
    : DEFAULT_ROTATION.pattern;

  const requestedShift = String(raw?.rotation_anchor_shift ?? raw?.anchorShift ?? '').toUpperCase();
  const anchorShift = pattern.includes(requestedShift) ? requestedShift : platoonsOf(pattern)[0];

  const rawDate = String(raw?.rotation_anchor_date ?? raw?.anchorDate ?? '');
  const anchorDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : DEFAULT_ROTATION.anchorDate;

  return { anchorDate, anchorShift, pattern };
}

export function rotationCycle(config) {
  const { pattern, anchorShift } = config;
  const start = pattern.indexOf(anchorShift);
  if (start <= 0) return pattern.split('');
  return (pattern.slice(start) + pattern.slice(0, start)).split('');
}

function utcDay(value) {
  if (value instanceof Date) return Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

function readStored() {
  if (typeof window === 'undefined') return DEFAULT_ROTATION;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeRotationConfig(JSON.parse(raw)) : DEFAULT_ROTATION;
  } catch {
    return DEFAULT_ROTATION;
  }
}

let activeConfig = readStored();
const listeners = new Set();

export function getActiveRotationConfig() {
  return activeConfig;
}

export function subscribeRotationConfig(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setActiveRotationConfig(raw) {
  const next = normalizeRotationConfig(raw || {});
  const unchanged = next.anchorDate === activeConfig.anchorDate
    && next.anchorShift === activeConfig.anchorShift
    && next.pattern === activeConfig.pattern;
  if (unchanged) return;
  activeConfig = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // storage unavailable — the in-memory value still drives this session
  }
  listeners.forEach((listener) => listener());
}

export function getShiftForDate(date, config = activeConfig) {
  const cycle = rotationCycle(config);
  const cycleDay = ((Math.round((utcDay(date) - utcDay(config.anchorDate)) / 86400000) % cycle.length) + cycle.length) % cycle.length;
  return cycle[cycleDay];
}

// Start of the current tour (07:00 of its first day). The tour length comes from how
// many days the pattern works the same shift in a row — CCAABB is a 48-hour tour.
export function getCurrentTourStart(date = new Date(), config = activeConfig) {
  const cycle = rotationCycle(config);
  let tourDays = 1;
  while (tourDays < cycle.length && cycle[tourDays] === cycle[0]) tourDays += 1;

  const totalDays = Math.round((utcDay(date) - utcDay(config.anchorDate)) / 86400000);
  const tourStartDay = Math.floor(totalDays / tourDays) * tourDays;

  const [y, m, d] = config.anchorDate.split('-').map(Number);
  const start = new Date(y, m - 1, d);
  start.setDate(start.getDate() + tourStartDay);
  start.setHours(7, 0, 0, 0);
  return start;
}

/** Ready-made schedules, so the common iterations take one tap. */
export const ROTATION_PRESETS = [
  { id: '24_48', label: '24/48', pattern: 'ABC', note: '3 platoons · 1 on, 2 off' },
  { id: '24_72', label: '24/72', pattern: 'ABCD', note: '4 platoons · 1 on, 3 off' },
  { id: '24_24', label: '24/24', pattern: 'AB', note: '2 platoons · 1 on, 1 off' },
  { id: '48_96', label: '48/96', pattern: 'AABBCC', note: '3 platoons · 2 on, 4 off' },
  { id: '48_48', label: '48/48', pattern: 'AABB', note: '2 platoons · 2 on, 2 off' },
  {
    id: 'kelly_24_48',
    label: '24/48 + Kelly',
    pattern: '-BCABCAB-ABCABCA-CABC',
    note: '3 platoons · Kelly day every 21 days, rotating through all three',
  },
  {
    id: 'kelly_48_96',
    label: '48/96 + Kelly',
    pattern: '-ABBCCAA-BCCAABB-C',
    note: '3 platoons · Kelly day every 18 days, rotating through all three',
  },
];