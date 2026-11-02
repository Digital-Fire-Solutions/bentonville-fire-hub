import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { userDisplayName } from '../../shared/personName.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const today = new Date().toISOString().slice(0, 10);

    const shifts = await base44.asServiceRole.entities.EmployeeShift.list('-start_date', 500);
    const upcomingShifts = shifts
      .filter(s => s.employee_email === user.email && s.status !== 'cancelled' && s.start_date >= today)
      .slice(0, 10)
      .map(s => ({ start_date: s.start_date, shift_type: s.shift_type, station: s.station, role: s.role, status: s.status }));

    const timeOff = await base44.asServiceRole.entities.TimeOffRequest.list('-created_date', 200);
    const pendingTimeOff = timeOff
      .filter(t => t.employee_email === user.email && t.status === 'pending')
      .map(t => ({ id: t.id, leave_type: t.leave_type, start_date: t.start_date, end_date: t.end_date }));

    const swaps = await base44.asServiceRole.entities.ShiftSwap.list('-created_date', 200);
    const pendingSwaps = swaps
      .filter(s => (s.requesting_employee_email === user.email || s.target_employee_email === user.email) &&
              (s.status === 'pending_employee' || s.status === 'pending_admin'))
      .map(s => ({ id: s.id, status: s.status, my_role: s.requesting_employee_email === user.email ? 'requester' : 'target' }));

    return Response.json({
      success: true,
      user: {
        email: user.email,
        full_name: userDisplayName(user),
        role: user.role || 'user',
        assigned_shift: user.assigned_shift || null,
        assigned_station: user.assigned_station || null,
      },
      today,
      upcoming_shifts: upcomingShifts,
      pending_time_off: pendingTimeOff,
      pending_swaps: pendingSwaps,
    });
  } catch (error) {
    console.error('getMyScheduleContext error:', error);
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
}