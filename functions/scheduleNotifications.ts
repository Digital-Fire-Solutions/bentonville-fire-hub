import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { action, shift, oldShift, affectedEmployee } = await req.json();

    // Build notification message
    let message = '';
    if (action === 'create') {
      message = `New shift assigned: ${shift.shift_type}-Shift on ${shift.start_date}`;
    } else if (action === 'update') {
      message = `Shift updated: ${shift.shift_type}-Shift on ${shift.start_date}`;
    } else if (action === 'delete') {
      message = `Shift canceled: ${oldShift.shift_type}-Shift on ${oldShift.start_date}`;
    }

    // Get user phone number from preferences
    const prefs = await base44.entities.UserPreferences.filter({
      created_by: affectedEmployee.email
    });

    const phone = prefs?.[0]?.phone_number;

    if (phone) {
      // Send SMS via Twilio
      const twilioResponse = await fetch('https://api.twilio.com/2010-04-01/Accounts/' + Deno.env.get('TWILIO_ACCOUNT_SID') + '/Messages.json', {
        method: 'POST',
        headers: {
          'Authorization': 'Basic ' + btoa(Deno.env.get('TWILIO_ACCOUNT_SID') + ':' + Deno.env.get('TWILIO_AUTH_TOKEN')),
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
          From: Deno.env.get('TWILIO_PHONE_NUMBER'),
          To: phone,
          Body: message
        }).toString()
      });

      if (!twilioResponse.ok) {
        console.warn('Failed to send SMS:', await twilioResponse.text());
      }
    }

    // Log to audit trail
    await base44.entities.ScheduleAuditLog.create({
      action: action,
      entity_type: 'shift',
      entity_id: shift.id || oldShift.id,
      changed_by: user.email,
      changed_by_name: user.full_name,
      affected_employee: affectedEmployee.email,
      affected_employee_name: affectedEmployee.full_name || affectedEmployee.name,
      old_data: oldShift || null,
      new_data: shift || null,
      change_summary: message
    });

    return Response.json({ success: true, notified: !!phone });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});