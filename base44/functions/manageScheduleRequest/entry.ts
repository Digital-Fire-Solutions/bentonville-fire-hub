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