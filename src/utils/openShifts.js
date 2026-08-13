import { getShiftForDate, filterActiveShifts } from './shiftUtils';
import { eachDateStr, toDateStr, parseDateOnly } from './dateUtils';
import { getRoleMinimums, getTotalMinimum, hasOnlyTotal } from './stationStaffing';

/**
 * Derives genuinely open shift slots for a specific list of date strings by comparing
 * each station's minimum staffing requirement per role against who is actually
 * scheduled (minus approved leave).
 *
 * There is no "open shift" record type — coverage gaps are what an open shift is.
 */
export function computeOpenShiftsForDates({ shifts = [], stations = [], timeOffRequests = [], dates = [] }) {
  const active = filterActiveShifts(shifts);

  const offKeys = new Set();
  timeOffRequests
    .filter((r) => r.status === 'approved')
    .forEach((r) => eachDateStr(r.start_date, r.end_date).forEach((d) => offKeys.add(`${r.employee_email}|${d}`)));

  const out = [];
  dates.forEach((dateStr) => {
    const shiftType = getShiftForDate(parseDateOnly(dateStr));

    stations.forEach((station) => {
      const onDuty = active.filter(
        (s) =>
          s.station === station.id &&
          s.start_date <= dateStr &&
          (s.end_date || s.start_date) >= dateStr &&
          !offKeys.has(`${s.employee_email}|${dateStr}`)
      );

      // Stations that only carry a legacy total minimum are still checked — on head count.
      if (hasOnlyTotal(station)) {
        const need = getTotalMinimum(station);
        for (let n = 0; n < need - onDuty.length; n++) {
          out.push({
            id: `open-${dateStr}-${station.id}-any-${n}`,
            date: dateStr,
            type: shiftType,
            station: station.id,
            role: 'any',
            hours: 24,
          });
        }
        return;
      }

      const minimums = getRoleMinimums(station);
      Object.entries(minimums).forEach(([role, need]) => {
        const have = onDuty.filter((s) => s.role === role).length;
        for (let n = 0; n < need - have; n++) {
          out.push({
            id: `open-${dateStr}-${station.id}-${role}-${n}`,
            date: dateStr,
            type: shiftType,
            station: station.id,
            role,
            hours: 24,
          });
        }
      });
    });
  });
  return out;
}

/** Coverage gaps for the next `days` days, starting tomorrow. */
export function computeOpenShifts({ shifts = [], stations = [], timeOffRequests = [], days = 14, from = new Date() }) {
  const dates = [];
  for (let i = 1; i <= days; i++) {
    const day = new Date(from);
    day.setDate(day.getDate() + i);
    dates.push(toDateStr(day));
  }
  return computeOpenShiftsForDates({ shifts, stations, timeOffRequests, dates });
}