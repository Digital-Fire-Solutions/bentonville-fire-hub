import { getShiftForDate, filterActiveShifts } from './shiftUtils';
import { eachDateStr, toDateStr, parseDateOnly } from './dateUtils';
import { getStationRoleMinimums } from './apparatusStaffing';

/**
 * Derives genuinely open shift slots for a specific list of date strings by comparing
 * each station's apparatus staffing requirements per role against who is actually
 * scheduled (minus approved leave).
 *
 * Minimums come from apparatus, not station records — see utils/apparatusStaffing.
 * There is no "open shift" record type — coverage gaps are what an open shift is.
 */
export function computeOpenShiftsForDates({ shifts = [], stations = [], apparatus = [], timeOffRequests = [], dates = [] }) {
  const active = filterActiveShifts(shifts);

  const offKeys = new Set();
  timeOffRequests
    .filter((r) => r.status === 'approved')
    .forEach((r) => eachDateStr(r.start_date, r.end_date).forEach((d) => offKeys.add(`${r.employee_email}|${d}`)));

  const out = [];
  dates.forEach((dateStr) => {
    const shiftType = getShiftForDate(parseDateOnly(dateStr));

    stations.forEach((station) => {
      const minimums = getStationRoleMinimums(apparatus, station.id);
      if (Object.keys(minimums).length === 0) return;

      const onDuty = active.filter(
        (s) =>
          s.station === station.id &&
          s.start_date <= dateStr &&
          (s.end_date || s.start_date) >= dateStr &&
          !offKeys.has(`${s.employee_email}|${dateStr}`)
      );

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
export function computeOpenShifts({ shifts = [], stations = [], apparatus = [], timeOffRequests = [], days = 14, from = new Date() }) {
  const dates = [];
  for (let i = 1; i <= days; i++) {
    const day = new Date(from);
    day.setDate(day.getDate() + i);
    dates.push(toDateStr(day));
  }
  return computeOpenShiftsForDates({ shifts, stations, apparatus, timeOffRequests, dates });
}

/**
 * Checks whether an employee's approved leave would drop their station below the
 * apparatus-driven role minimum on any day in the range — used to flag time-off
 * requests that impact minimum staffing.
 */
export function doesLeaveImpactStaffing({ employeeEmail, startDate, endDate, shifts = [], stations = [], apparatus = [] }) {
  const dates = eachDateStr(startDate, endDate);
  const active = filterActiveShifts(shifts);
  for (const dateStr of dates) {
    const empShift = active.find(s =>
      s.employee_email === employeeEmail &&
      s.start_date <= dateStr && (s.end_date || s.start_date) >= dateStr
    );
    if (!empShift?.station || !empShift?.role) continue;
    const mins = getStationRoleMinimums(apparatus, empShift.station);
    const need = mins[empShift.role];
    if (!need) continue;
    const countWithout = active.filter(s =>
      s.station === empShift.station &&
      s.role === empShift.role &&
      s.employee_email !== employeeEmail &&
      s.start_date <= dateStr && (s.end_date || s.start_date) >= dateStr
    ).length;
    if (countWithout < need) return true;
  }
  return false;
}