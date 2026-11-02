import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { userDisplayName } from '../../shared/personName.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { callback_id } = await req.json();
    if (!callback_id) return Response.json({ error: 'Missing callback_id' }, { status: 400 });

    const callback = await base44.asServiceRole.entities.CallbackRequest.get(callback_id);
    if (!callback) return Response.json({ error: 'Callback not found' }, { status: 404 });
    if (callback.status !== 'open') return Response.json({ error: 'This callback has already been filled' }, { status: 400 });

    // Block if already working that date
    const dayShifts = await base44.asServiceRole.entities.EmployeeShift.list('-start_date', 2000);
    const alreadyWorking = dayShifts.some(s =>
      s.employee_email === user.email && s.status !== 'cancelled' && s.start_date === callback.shift_date
    );
    if (alreadyWorking) return Response.json({ error: 'You are already scheduled for this date' }, { status: 400 });

    // Block if on approved leave
    const timeOff = await base44.asServiceRole.entities.TimeOffRequest.list('-created_date', 1000);
    const onLeave = timeOff.some(t =>
      t.employee_email === user.email && t.status === 'approved' &&
      t.start_date <= callback.shift_date && (t.end_date || t.start_date) >= callback.shift_date
    );
    if (onLeave) return Response.json({ error: 'You are on approved leave for this date' }, { status: 400 });

    // Atomically fill — only succeeds if still open (prevents race condition)
    const result = await base44.asServiceRole.entities.CallbackRequest.updateMany(
      { id: callback_id, status: 'open' },
      { $set: { status: 'filled', assigned_to: user.email, assigned_date: new Date().toISOString() } }
    );
    if (!result || result.modified_count === 0) {
      return Response.json({ error: 'This callback was just filled by someone else' }, { status: 409 });
    }

    // Create the OT shift
    await base44.asServiceRole.entities.EmployeeShift.create({
      employee_email: user.email,
      employee_name: userDisplayName(user),
      shift_type: callback.shift_type,
      station: callback.station,
      role: callback.role,
      start_date: callback.shift_date,
      end_date: callback.shift_date,
      start_time: '07:00',
      end_time: '07:00',
      is_overtime: true,
      status: 'confirmed',
      notes: `Auto-filled via callback: ${callback.reason}`,
    });

    // Create OT assignment record
    await base44.asServiceRole.entities.OvertimeAssignment.create({
      employee_email: user.email,
      employee_name: userDisplayName(user),
      shift_date: callback.shift_date,
      shift_type: callback.shift_type,
      station: callback.station,
      role: callback.role,
      hours: callback.hours,
      reason: callback.reason,
      status: 'accepted',
    });

    return Response.json({ success: true });
  } catch (error) {
    console.error('acceptCallback error:', error);
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
}