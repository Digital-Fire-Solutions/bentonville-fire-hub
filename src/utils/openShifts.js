import { STAFFING_ROLES } from '../constants/scheduler';
import { getShiftForDate, filterActiveShifts } from './shiftUtils';
import { eachDateStr, toDateStr } from './dateUtils';

/**
 * Derives genuinely open shift slots by comparing each station's minimum staffing
 * requirement per role against who is actually scheduled (minus approved leave).
 *
 * There is no "open shift" record type — coverage gaps are what an open shift is.
 */
export function computeOpenShifts({ shifts = [], stations = [], timeOffRequests = [], days = 14, from = new Date() }) {
  const active = filterActiveShifts(shifts);

  const offKeys = new Set();
  timeOffRequests
    .filter((r) => r.status === 'approved')
    .forEach((r) => eachDateStr(r.start_date, r.end_date).forEach((d) => offKeys.add(`${r.employee_email}|${d}`)));

  const out = [];
  for (let i = 1; i <= days; i++) {
    const day = new Date(from);
    day.setDate(day.getDate() + i);
    const dateStr = toDateStr(day);
    const shiftType = getShiftForDate(day);

    stations.forEach((station) => {
      const onDuty = active.filter(
        (s) =>
          s.station === station.id &&
          s.start_date <= dateStr &&
          (s.end_date || s.start_date) >= dateStr &&
          !offKeys.has(`${s.employee_email}|${dateStr}`)
      );

      STAFFING_ROLES.forEach((role) => {
        const need = station.min_staffing?.[role] || 0;
        if (!need) return;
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
  }
  return out;
}