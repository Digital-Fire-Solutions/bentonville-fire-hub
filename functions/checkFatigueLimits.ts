import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

const MIN_REST_HOURS = 10; // Minimum hours between shifts

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const { employeeEmail, proposedStartDate, proposedEndDate, proposedStartTime, proposedEndTime } = await req.json();

    // Get all shifts for this employee
    const shifts = await base44.entities.EmployeeShift.filter({
      employee_email: employeeEmail
    });

    const proposedStart = new Date(`${proposedStartDate}T${proposedStartTime || '07:00'}`);
    const proposedEnd = new Date(`${proposedEndDate}T${proposedEndTime || '07:00'}`);

    const violations = [];

    for (const shift of shifts) {
      const shiftStart = new Date(`${shift.start_date}T${shift.start_time || '07:00'}`);
      const shiftEnd = new Date(`${shift.end_date}T${shift.end_time || '07:00'}`);

      // Check if shifts overlap
      if (proposedStart < shiftEnd && proposedEnd > shiftStart) {
        violations.push({
          type: 'overlap',
          shift: shift,
          message: `Overlaps with existing shift on ${shift.start_date}`
        });
      }

      // Check rest period after proposed shift ends
      const hoursUntilNext = (shiftStart - proposedEnd) / (1000 * 60 * 60);
      if (hoursUntilNext > 0 && hoursUntilNext < MIN_REST_HOURS) {
        violations.push({
          type: 'insufficient_rest_after',
          shift: shift,
          message: `Only ${Math.round(hoursUntilNext)}h rest before next shift on ${shift.start_date}`
        });
      }

      // Check rest period before proposed shift starts
      const hoursSinceLast = (proposedStart - shiftEnd) / (1000 * 60 * 60);
      if (hoursSinceLast > 0 && hoursSinceLast < MIN_REST_HOURS) {
        violations.push({
          type: 'insufficient_rest_before',
          shift: shift,
          message: `Only ${Math.round(hoursSinceLast)}h rest after previous shift on ${shift.end_date}`
        });
      }
    }

    // Calculate hours this week
    const weekStart = new Date(proposedStart);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    let weekHours = 0;
    shifts.forEach(shift => {
      const shiftStart = new Date(`${shift.start_date}T${shift.start_time || '07:00'}`);
      const shiftEnd = new Date(`${shift.end_date}T${shift.end_time || '07:00'}`);

      if (shiftStart >= weekStart && shiftStart < weekEnd) {
        weekHours += (shiftEnd - shiftStart) / (1000 * 60 * 60);
      }
    });

    const proposedHours = (proposedEnd - proposedStart) / (1000 * 60 * 60);
    const totalWeekHours = weekHours + proposedHours;

    if (totalWeekHours > 60) {
      violations.push({
        type: 'weekly_overtime',
        message: `Total week would be ${Math.round(totalWeekHours)}h (max 60h recommended)`
      });
    }

    return Response.json({
      hasFatigueViolations: violations.length > 0,
      violations: violations
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});