import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

const MIN_REST_HOURS = 10;
const MAX_WEEKLY_HOURS = 60;
const LOOKBACK_DAYS = 60;
const LOOKAHEAD_DAYS = 60;

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { employeeEmail, proposedStartDate, proposedEndDate, proposedStartTime, proposedEndTime } = await req.json();
    if (!employeeEmail || !proposedStartDate) {
      return Response.json({ error: 'employeeEmail and proposedStartDate required' }, { status: 400 });
    }

    const proposedStart = new Date(`${proposedStartDate}T${proposedStartTime || '07:00'}`);
    const proposedEnd = new Date(`${proposedEndDate || proposedStartDate}T${proposedEndTime || '07:00'}`);

    // Date window — only consider shifts near the proposal. Cancelled markers are
    // excluded so a traded-away shift can't create a false overlap.
    const windowStart = new Date(proposedStart);
    windowStart.setDate(windowStart.getDate() - LOOKBACK_DAYS);
    const windowEnd = new Date(proposedStart);
    windowEnd.setDate(windowEnd.getDate() + LOOKAHEAD_DAYS);

    const allShifts = await base44.asServiceRole.entities.EmployeeShift.filter({ employee_email: employeeEmail });
    const shifts = allShifts.filter(s => {
      if (s.status === 'cancelled') return false;
      const d = new Date(`${s.start_date}T00:00:00`);
      return d >= windowStart && d <= windowEnd;
    });

    const violations = [];

    for (const shift of shifts) {
      const shiftStart = new Date(`${shift.start_date}T${shift.start_time || '07:00'}`);
      const shiftEnd = new Date(`${(shift.end_date || shift.start_date)}T${shift.end_time || '07:00'}`);

      if (proposedStart < shiftEnd && proposedEnd > shiftStart) {
        violations.push({ type: 'overlap', message: `Overlaps with existing shift on ${shift.start_date}` });
      }

      const hoursUntilNext = (shiftStart - proposedEnd) / (1000 * 60 * 60);
      if (hoursUntilNext > 0 && hoursUntilNext < MIN_REST_HOURS) {
        violations.push({ type: 'insufficient_rest_after', message: `Only ${Math.round(hoursUntilNext)}h rest before next shift on ${shift.start_date}` });
      }

      const hoursSinceLast = (proposedStart - shiftEnd) / (1000 * 60 * 60);
      if (hoursSinceLast > 0 && hoursSinceLast < MIN_REST_HOURS) {
        violations.push({ type: 'insufficient_rest_before', message: `Only ${Math.round(hoursSinceLast)}h rest after previous shift on ${shift.end_date || shift.start_date}` });
      }
    }

    // Weekly hours
    const weekStart = new Date(proposedStart);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    weekStart.setHours(0, 0, 0, 0);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    let weekHours = 0;
    shifts.forEach(shift => {
      const shiftStart = new Date(`${shift.start_date}T${shift.start_time || '07:00'}`);
      const shiftEnd = new Date(`${(shift.end_date || shift.start_date)}T${shift.end_time || '07:00'}`);
      if (shiftStart >= weekStart && shiftStart < weekEnd) {
        weekHours += (shiftEnd - shiftStart) / (1000 * 60 * 60);
      }
    });

    const proposedHours = (proposedEnd - proposedStart) / (1000 * 60 * 60);
    const totalWeekHours = weekHours + proposedHours;
    if (totalWeekHours > MAX_WEEKLY_HOURS) {
      violations.push({ type: 'weekly_overtime', message: `Total week would be ${Math.round(totalWeekHours)}h (max ${MAX_WEEKLY_HOURS}h recommended)` });
    }

    return Response.json({ hasFatigueViolations: violations.length > 0, violations });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}