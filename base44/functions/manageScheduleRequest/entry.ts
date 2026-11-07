import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const ROLE_CAPABILITIES = {
  battalion_chief: ['battalion_chief', 'captain', 'engineer', 'firefighter', 'paramedic', 'emt', 'other'],
  captain: ['captain', 'engineer', 'firefighter', 'paramedic', 'emt', 'other'],
  engineer: ['engineer', 'firefighter', 'other'],
  paramedic: ['paramedic', 'emt', 'firefighter', 'other'],
  firefighter: ['firefighter', 'other'],
  emt: ['emt', 'firefighter', 'other'],
  other: ['other'],
};

function canFillRole(employeeRole, requiredRole) {
  if (!requiredRole || requiredRole === 'any') return true;
  return (ROLE_CAPABILITIES[employeeRole] || []).includes(requiredRole);
}

const LEAVE_TYPE_FIELDS = {
  vacation: 'vacation_hours',
  sick: 'sick_hours',
  personal: 'personal_hours',
  comp: 'comp_hours',
};

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { action, data } = await req.json();

    switch (action) {
      // Time off is filed one 24-hour shift at a time: a 48-hour tour becomes two records.
      case 'request_time_off': {
        const callerEmail = (user.email || '').toLowerCase();
        const targetEmail = (data?.employee_email || user.email || '').toLowerCase();
        if (targetEmail !== callerEmail && user.role !== 'admin') {
          return Response.json({ error: 'You can only file your own time off' }, { status: 403 });
        }

        const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
        const start = data?.start_date;
        const end = data?.end_date || start;
        if (!isDate(start) || !isDate(end) || end < start) {
          return Response.json({ error: 'start_date and end_date must be YYYY-MM-DD, with end on or after start' }, { status: 400 });
        }

        const leaveType = data.leave_type || 'vacation';
        const allowedLeave = ['vacation', 'sick', 'personal', 'fmla', 'training', 'military', 'other'];
        if (!allowedLeave.includes(leaveType)) {
          return Response.json({ error: `leave_type must be one of ${allowedLeave.join(', ')}` }, { status: 400 });
        }

        const shiftHours = Number(data.hours_per_shift) || 24;
        const days = [];
        const cursor = new Date(`${start}T00:00:00Z`);
        const last = new Date(`${end}T00:00:00Z`);
        while (cursor <= last) {
          days.push(cursor.toISOString().slice(0, 10));
          cursor.setUTCDate(cursor.getUTCDate() + 1);
        }
        if (days.length > 62) {
          return Response.json({ error: 'That range is longer than 62 days — split it up' }, { status: 400 });
        }

        const users = await base44.asServiceRole.entities.User.filter({ email: targetEmail });
        const employee = users[0];
        const employeeName = employee
          ? (employee.first_name && employee.last_name ? `${employee.first_name} ${employee.last_name}` : (employee.full_name || targetEmail))
          : (data.employee_name || targetEmail);

        const existing = await base44.asServiceRole.entities.TimeOffRequest.filter({ employee_email: targetEmail });
        const takenDays = new Set();
        (Array.isArray(existing) ? existing : existing?.items || [])
          .filter((r) => r.status === 'pending' || r.status === 'approved')
          .forEach((r) => {
            const c = new Date(`${r.start_date}T00:00:00Z`);
            const e = new Date(`${r.end_date || r.start_date}T00:00:00Z`);
            while (c <= e) {
              takenDays.add(c.toISOString().slice(0, 10));
              c.setUTCDate(c.getUTCDate() + 1);
            }
          });

        const tourId = crypto.randomUUID();
        const toCreate = days
          .filter((day) => !takenDays.has(day))
          .map((day) => ({
            employee_email: targetEmail,
            employee_name: employeeName,
            leave_type: leaveType,
            start_date: day,
            end_date: day,
            hours_requested: shiftHours,
            reason: data.reason || '',
            tour_id: tourId,
          }));

        if (toCreate.length === 0) {
          return Response.json({
            success: true,
            created: 0,
            dates: [],
            skipped_dates: days,
            message: 'Those shifts already have time off filed on them',
          });
        }

        const created = await base44.asServiceRole.entities.TimeOffRequest.bulkCreate(toCreate);
        return Response.json({
          success: true,
          created: toCreate.length,
          dates: toCreate.map((r) => r.start_date),
          hours_per_shift: shiftHours,
          total_hours: toCreate.length * shiftHours,
          skipped_dates: days.filter((d) => takenDays.has(d)),
          tour_id: tourId,
          data: created,
        });
      }

      case 'cancel_time_off': {
        const request = await base44.asServiceRole.entities.TimeOffRequest.get(data.request_id);
        if (!request) return Response.json({ error: 'Request not found' }, { status: 404 });
        if (request.employee_email !== user.email && user.role !== 'admin') {
          return Response.json({ error: 'You can only cancel your own requests' }, { status: 403 });
        }
        // Restore leave balance if the request was already approved.
        if (request.status === 'approved') {
          const field = LEAVE_TYPE_FIELDS[request.leave_type];
          if (field && request.hours_requested) {
            const year = Number(String(request.start_date || '').slice(0, 4)) || new Date().getFullYear();
            const balances = await base44.asServiceRole.entities.LeaveBalance.filter({ employee_email: request.employee_email, year });
            const balance = balances[0];
            if (balance) {
              const after = (balance[field] || 0) + request.hours_requested;
              await base44.asServiceRole.entities.LeaveBalance.update(balance.id, { [field]: after });
            }
          }
        }
        const result = await base44.asServiceRole.entities.TimeOffRequest.update(data.request_id, { status: 'cancelled' });
        return Response.json({ success: true, data: result });
      }

      case 'respond_to_swap': {
        const swap = await base44.asServiceRole.entities.ShiftSwap.get(data.swap_id);
        if (!swap) return Response.json({ error: 'Swap not found' }, { status: 404 });
        if (swap.target_employee_email !== user.email) {
          return Response.json({ error: 'Only the target employee can respond' }, { status: 403 });
        }
        if (swap.status !== 'pending_employee') {
          return Response.json({ error: 'This swap is no longer awaiting your response' }, { status: 400 });
        }
        if (data.accepted) {
          // Qualification gate: target must be able to fill the requester's shift role.
          const targetUsers = await base44.asServiceRole.entities.User.filter({ email: swap.target_employee_email });
          const targetUser = targetUsers[0];
          const requesterShifts = await base44.asServiceRole.entities.EmployeeShift.filter({ employee_email: swap.requesting_employee_email }, '-start_date', 50);
          const covering = requesterShifts.find(s => s.status !== 'cancelled' && s.start_date <= swap.my_shift_start_date && (s.end_date || s.start_date) >= swap.my_shift_start_date);
          const requiredRole = covering?.role || targetUser?.assigned_role || 'firefighter';
          if (!canFillRole(targetUser?.assigned_role, requiredRole)) {
            return Response.json({ error: `You are not qualified for the ${requiredRole} role on this shift` }, { status: 400 });
          }
        }
        const result = await base44.asServiceRole.entities.ShiftSwap.update(data.swap_id, {
          status: data.accepted ? 'pending_admin' : 'declined_employee',
          employee_approved: data.accepted,
          target_response: data.note || (data.accepted ? 'Accepted' : 'Declined'),
          target_response_date: new Date().toISOString(),
        });
        return Response.json({ success: true, data: result });
      }

      case 'cancel_swap': {
        const swap = await base44.asServiceRole.entities.ShiftSwap.get(data.swap_id);
        if (!swap) return Response.json({ error: 'Swap not found' }, { status: 404 });
        if (swap.requesting_employee_email !== user.email) {
          return Response.json({ error: 'Only the requester can cancel' }, { status: 403 });
        }
        if (swap.status === 'approved') {
          return Response.json({ error: 'Cannot cancel an approved swap' }, { status: 400 });
        }
        await base44.asServiceRole.entities.ShiftSwap.delete(data.swap_id);
        return Response.json({ success: true });
      }

      default:
        return Response.json({ error: 'Unknown action' }, { status: 400 });
    }
  } catch (error) {
    console.error('manageScheduleRequest error:', error);
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
}