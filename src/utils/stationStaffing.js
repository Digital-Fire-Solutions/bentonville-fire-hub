import { STAFFING_ROLES } from '../constants/scheduler';

/**
 * Station staffing minimums are stored per role: { captain: 1, engineer: 1, ... }.
 * Older station records hold a single number (a station-wide total) instead.
 * These helpers read both shapes so a legacy station is never silently treated
 * as having no minimum at all.
 */

export function isLegacyTotal(value) {
  return typeof value === 'number' || (typeof value === 'string' && value !== '' && !isNaN(value));
}

/** Per-role minimums, or an empty object for legacy/total-only stations. */
export function getRoleMinimums(station) {
  const min = station?.min_staffing;
  if (!min || isLegacyTotal(min)) return {};
  const out = {};
  STAFFING_ROLES.forEach(r => { if (min[r] > 0) out[r] = min[r]; });
  return out;
}

/** Station-wide minimum head count, whichever shape the record uses. */
export function getTotalMinimum(station) {
  const min = station?.min_staffing;
  if (!min) return 0;
  if (isLegacyTotal(min)) return Number(min) || 0;
  return Object.values(min).reduce((sum, v) => sum + (Number(v) || 0), 0);
}

/** True when this station only has a total (no per-role breakdown configured). */
export function hasOnlyTotal(station) {
  return Object.keys(getRoleMinimums(station)).length === 0 && getTotalMinimum(station) > 0;
}