import { getShiftForDate, filterActiveShifts } from './shiftUtils';
import { isDarkDay } from './rotation';
import { eachDateStr, toDateStr, parseDateOnly } from './dateUtils';
import { getStationRoleMinimums, computeGapsWithCascade } from './apparatusStaffing';

/**
 * Derives genuinely open shift slots for a specific list of date strings by comparing
 * each station's apparatus staffing requirements per role against who is actually
 * scheduled (minus approved leave), WITH role cascade.
 *
 * Overstaffed roles automatically fill gaps in roles they can work down to
 * (e.g., extra Engineers fill Firefighter/EMT spots). Only gaps that remain
 * after cascade are reported as open shifts.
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
    // Nobody is scheduled on a Kelly / off day, so there is nothing short.
    if (isDarkDay(shiftType)) return;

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

      // Count assigned per role, then let cascade fill what it can
      const assigned = {};
      onDuty.forEach((s) => {
        if (s.role) assigned[s.role] = (assigned[s.role] || 0) + 1;
      });

      const { gaps } = computeGapsWithCascade(assigned, minimums);

      Object.entries(gaps).forEach(([role, count]) => {
        for (let n = 0; n < count; n++) {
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
 * Checks whether an employee's approved leave would create a coverage gap
 * that cascade cannot fix — i.e., removing them drops the station below a
 * role minimum that no surplus from another role can fill.
 */
export function doesLeaveImpactStaffing({ employeeEmail, startDate, endDate, shifts = [], stations = [], apparatus = [] }) {
  const dates = eachDateStr(startDate, endDate);
  const active = filterActiveShifts(shifts);
  for (const dateStr of dates) {
    const empShift = active.find(s =>
      s.employee_email === employeeEmail &&
      s.start_date <= dateStr && (s.end_date || s.start_date) >= dateStr
    );
    if (!empShift?.station) continue;
    const mins = getStationRoleMinimums(apparatus, empShift.station);
    if (Object.keys(mins).length === 0) continue;

    // Count on-duty per role WITHOUT this employee
    const onDuty = active.filter(s =>
      s.station === empShift.station &&
      s.employee_email !== employeeEmail &&
      s.start_date <= dateStr && (s.end_date || s.start_date) >= dateStr
    );
    const assigned = {};
    onDuty.forEach(s => {
      if (s.role) assigned[s.role] = (assigned[s.role] || 0) + 1;
    });

    const { gaps } = computeGapsWithCascade(assigned, mins);
    if (Object.keys(gaps).length > 0) return true;
  }
  return false;
}