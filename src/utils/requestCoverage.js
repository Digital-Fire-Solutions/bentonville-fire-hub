import { eachDateStr, parseDateOnly } from './dateUtils';
import { filterActiveShifts, getShiftForDate } from './shiftUtils';
import { getStationRoleMinimums, computeGapsWithCascade } from './apparatusStaffing';
import { getRoleLabel, getStationName } from '../constants/scheduler';

const MAX_DATES = 7;

/**
 * What a battalion chief needs before answering a leave request:
 * where the person works, which seat goes uncovered while they're gone,
 * and who is still on duty that tour.
 */
export function getTimeOffCoverage({ req, shifts = [], stations = [], apparatus = [] }) {
  const active = filterActiveShifts(shifts);
  const dates = eachDateStr(req.start_date, req.end_date).slice(0, MAX_DATES);
  const shortRoles = new Set();
  const crewNames = new Set();
  let stationId = null;

  dates.forEach((dateStr) => {
    const empShift = active.find(s =>
      s.employee_email === req.employee_email &&
      s.start_date <= dateStr &&
      (s.end_date || s.start_date) >= dateStr
    );
    if (!empShift?.station) return;

    stationId = stationId || empShift.station;
    const mins = getStationRoleMinimums(apparatus, empShift.station);
    const crew = active.filter(s =>
      s.station === empShift.station &&
      s.employee_email !== req.employee_email &&
      s.start_date <= dateStr &&
      (s.end_date || s.start_date) >= dateStr
    );

    crew.forEach(s => crewNames.add(s.employee_name));
    const assigned = {};
    crew.forEach(s => { if (s.role) assigned[s.role] = (assigned[s.role] || 0) + 1; });

    const { gaps } = computeGapsWithCascade(assigned, mins);
    Object.keys(gaps).forEach(role => shortRoles.add(getRoleLabel(role)));
  });

  return {
    stationId,
    stationLabel: stationId ? getStationName(stations, stationId) : null,
    shiftType: getShiftForDate(parseDateOnly(req.start_date)),
    shortRoles: [...shortRoles],
    crewNames: [...crewNames],
    impacts: shortRoles.size > 0,
  };
}

/** Whole days the request has been sitting unanswered. */
export function getDaysWaiting(createdDate) {
  if (!createdDate) return null;
  const days = Math.floor((Date.now() - new Date(createdDate).getTime()) / 86400000);
  return days < 0 ? 0 : days;
}

/** Hours of notice before the first day of the request (negative = already started). */
export function getNoticeHours(startDate) {
  const d = parseDateOnly(startDate);
  if (!d) return null;
  return Math.round((d.getTime() - Date.now()) / 3600000);
}