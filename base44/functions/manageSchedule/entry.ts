import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { userDisplayName } from '../../shared/personName.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (user.role !== 'admin') {
      return Response.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { action, data } = await req.json();

    switch (action) {
      case 'create_time_off': {
        // data: { employee_email, employee_name, leave_type, start_date, end_date, hours_requested, reason, status }
        const result = await base44.asServiceRole.entities.TimeOffRequest.create({
          employee_email: data.employee_email,
          employee_name: data.employee_name,
          leave_type: data.leave_type || 'other',
          start_date: data.start_date,
          end_date: data.end_date,
          hours_requested: data.hours_requested || 24,
          reason: data.reason || 'Admin created',
          status: data.status || 'approved',
          reviewed_by: userDisplayName(user),
          reviewed_date: new Date().toISOString()
        });
        return Response.json({ success: true, data: result });
      }

      case 'approve_time_off': {
        // data: { request_id }
        const result = await base44.asServiceRole.entities.TimeOffRequest.update(data.request_id, {
          status: 'approved',
          reviewed_by: userDisplayName(user),
          reviewed_date: new Date().toISOString()
        });
        return Response.json({ success: true, data: result });
      }

      case 'deny_time_off': {
        // data: { request_id, reason }
        const result = await base44.asServiceRole.entities.TimeOffRequest.update(data.request_id, {
          status: 'denied',
          reviewed_by: userDisplayName(user),
          reviewed_date: new Date().toISOString(),
          admin_notes: data.reason || 'Denied by admin'
        });
        return Response.json({ success: true, data: result });
      }

      case 'create_shift': {
        // data: { employee_email, employee_name, shift_type, station, role, start_date, end_date, start_time, end_time, notes }
        const result = await base44.asServiceRole.entities.EmployeeShift.create({
          employee_email: data.employee_email,
          employee_name: data.employee_name,
          shift_type: data.shift_type || 'A',
          station: data.station,
          role: data.role || 'firefighter',
          start_date: data.start_date,
          end_date: data.end_date || data.start_date,
          start_time: data.start_time || '07:00',
          end_time: data.end_time || '07:00',
          status: 'scheduled',
          notes: data.notes || ''
        });
        return Response.json({ success: true, data: result });
      }

      case 'update_shift': {
        // data: { shift_id, updates }
        const result = await base44.asServiceRole.entities.EmployeeShift.update(data.shift_id, data.updates);
        return Response.json({ success: true, data: result });
      }

      case 'delete_shift': {
        // data: { shift_id }
        await base44.asServiceRole.entities.EmployeeShift.delete(data.shift_id);
        return Response.json({ success: true });
      }

      case 'move_shift': {
        // data: { shift_id, new_station }
        const result = await base44.asServiceRole.entities.EmployeeShift.update(data.shift_id, {
          station: data.new_station
        });
        return Response.json({ success: true, data: result });
      }

      case 'create_event': {
        // data: { title, date, time, location, type, description }
        const result = await base44.asServiceRole.entities.Event.create({
          title: data.title,
          date: data.date,
          time: data.time || '',
          location: data.location || '',
          type: data.type || 'general',
          description: data.description || ''
        });
        return Response.json({ success: true, data: result });
      }

      case 'approve_swap': {
        // data: { swap_id }
        const result = await base44.asServiceRole.entities.ShiftSwap.update(data.swap_id, {
          status: 'approved',
          reviewed_by: userDisplayName(user),
          reviewed_date: new Date().toISOString()
        });
        return Response.json({ success: true, data: result });
      }

      case 'deny_swap': {
        // data: { swap_id, reason }
        const result = await base44.asServiceRole.entities.ShiftSwap.update(data.swap_id, {
          status: 'denied',
          reviewed_by: userDisplayName(user),
          reviewed_date: new Date().toISOString(),
          admin_notes: data.reason || 'Denied by admin'
        });
        return Response.json({ success: true, data: result });
      }

      default:
        return Response.json({ error: 'Unknown action' }, { status: 400 });
    }

  } catch (error) {
    console.error('Error:', error);
    return Response.json({ 
      error: error.message,
      success: false 
    }, { status: 500 });
  }
});