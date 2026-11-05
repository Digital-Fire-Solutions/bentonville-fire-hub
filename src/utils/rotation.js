/**
 * Browser-side copy of the department rotation math. It mirrors
 * base44/shared/rotation.ts so every screen and the backend agree on which shift
 * works a given day.
 *
 * The active configuration is published by useRotationConfig() from DepartmentConfig
 * and cached in localStorage, so the first paint already uses the department's real
 * pattern instead of flashing the default.
 */

export const DEFAULT_ROTATION = { anchorDate: '2025-12-10', anchorShift: 'C', pattern: 'CCAABB' };
const SHIFT_LETTERS = ['A', 'B', 'C'];
const STORAGE_KEY = 'bfd-rotation-config';

export function normalizeRotationConfig(raw) {
  const rawPattern = String(raw?.rotation_pattern ?? raw?.pattern ?? '').toUpperCase().replace(/[^ABC]/g, '');
  const pattern = rawPattern.length >= SHIFT_LETTERS.length ? rawPattern : DEFAULT_ROTATION.pattern;

  const requestedShift = String(raw?.rotation_anchor_shift ?? raw?.anchorShift ?? '').toUpperCase();
  const anchorShift = pattern.includes(requestedShift) ? requestedShift : pattern[0];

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