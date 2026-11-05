import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';
import { userDisplayName } from '../../shared/personName.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { action, shift, oldShift, affectedEmployee, swap, timeOff, decision, note } = await req.json();

    // Build notification message
    let message = '';
    if (action === 'create') {
      message = `New shift assigned: ${shift.shift_type}-Shift on ${shift.start_date}`;
    } else if (action === 'update') {
      message = `Shift updated: ${shift.shift_type}-Shift on ${shift.start_date}`;
    } else if (action === 'delete') {
      message = `Shift canceled: ${oldShift.shift_type}-Shift on ${oldShift.start_date}`;
    } else if (action === 'swap_request') {
      message = `Shift swap request from ${swap?.requesting_employee_name || 'a coworker'} — review in the scheduler.`;
    } else if (action === 'time_off_decision') {
      const range = timeOff?.end_date && timeOff.end_date !== timeOff.start_date
        ? `${timeOff.start_date} to ${timeOff.end_date}`
        : `${timeOff?.start_date}`;
      message = decision === 'approved'
        ? `Time off approved: ${range}.`
        : `Time off denied: ${range}.${note ? ` Reason: ${note}` : ''}`;
    }

    // Get user phone number from preferences
    const prefs = await base44.entities.UserPreferences.filter({
      created_by: affectedEmployee.email
    });

    const phone = prefs?.[0]?.phone_number;

    if (phone) {
      try {
        await base44.functions.invoke('sendSMS', {
          to: phone,
          message: message
        });
      } catch (error) {
        console.warn('Failed to send SMS:', error.message);
      }
    }

    // Log to audit trail
    const isTimeOff = action === 'time_off_decision';
    await base44.entities.ScheduleAuditLog.create({
      action: action,
      entity_type: isTimeOff ? 'time_off_request' : 'shift',
      entity_id: isTimeOff ? timeOff.id : (shift?.id || oldShift?.id),
      changed_by: user.email,
      changed_by_name: userDisplayName(user),
      affected_employee: affectedEmployee.email,
      affected_employee_name: userDisplayName(affectedEmployee),
      old_data: oldShift || null,
      new_data: isTimeOff ? { status: decision, note: note || null } : (shift || null),
      change_summary: message
    });

    return Response.json({ success: true, notified: !!phone });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});