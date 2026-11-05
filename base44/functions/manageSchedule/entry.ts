import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { userDisplayName } from '../../shared/personName.ts';
import { getShiftForDate as rotationShiftForDate, loadRotationConfig, isDarkDay, platoonsOf } from '../../shared/rotation.ts';

/**
 * Admin scheduling actions used by the scheduler UI and the scheduling assistant.
 * Approvals here do the whole job — bank the leave, write the traded shifts, and
 * text the affected employee — so nothing bypasses the real workflow.
 */

const LEAVE_TYPE_FIELDS = {
  vacation: 'vacation_hours',
  sick: 'sick_hours',
  personal: 'personal_hours',
  comp: 'comp_hours',
};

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

function eachDateStr(start, end) {
  const out = [];
  if (!start) return out;
  const last = end || start;
  const cursor = new Date(`${start}T00:00:00Z`);
  const stop = new Date(`${last}T00:00:00Z`);
  for (let i = 0; i < 400 && cursor <= stop; i += 1) {
    out.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

function ownsShiftRange(email, startDate, endDate, shifts) {
  return eachDateStr(startDate, endDate).every((d) => shifts.some((s) => (
    s.employee_email === email &&
    s.status !== 'cancelled' &&
    s.start_date <= d &&
    (s.end_date || s.start_date) >= d
  )));
}

function resolveCoverage(email, dateStr, shifts, users, rotation) {
  const person = users.find((u) => u.email === email);
  const existing = shifts.find((s) => (
    s.employee_email === email &&
    s.status !== 'cancelled' &&
    s.start_date <= dateStr &&
    (s.end_date || s.start_date) >= dateStr
  ));
  const rotationShift = rotationShiftForDate(dateStr, rotation);
  return {
    station: existing?.station || person?.assigned_station || '',
    role: existing?.role || person?.assigned_role || 'firefighter',
    // A trade on a Kelly / off day still needs a real platoon letter on the record.
    shift_type: existing?.shift_type
      || (isDarkDay(rotationShift) ? (person?.assigned_shift || platoonsOf(rotation.pattern)[0] || 'A') : rotationShift),
  };
}

function buildLeg(records, { giver, taker, startDate, endDate, startTime, endTime, shifts, users, swapId, rotation }) {
  eachDateStr(startDate, endDate).forEach((dateStr) => {
    const { station, role, shift_type } = resolveCoverage(giver.email, dateStr, shifts, users, rotation);
    const base = {
      shift_type,
      station,
      role,
      start_date: dateStr,
      end_date: dateStr,
      start_time: startTime || '07:00',
      end_time: endTime || '07:00',
      is_swap: true,
      swap_id: swapId,
    };
    records.push({
      ...base,
      employee_email: giver.email,
      employee_name: giver.name,
      status: 'cancelled',
      notes: `Traded away — covered by ${taker.name}`,
    });
    records.push({
      ...base,
      employee_email: taker.email,
      employee_name: taker.name,
      status: 'scheduled',
      notes: `Shift trade — covering for ${giver.name}`,
    });
  });
}

async function adjustLeaveBalance(base44, { email, leaveType, hours, onDate, direction = -1 }) {
  const field = LEAVE_TYPE_FIELDS[leaveType];
  if (!field || !hours || !email) return null;

  const year = Number(String(onDate || '').slice(0, 4)) || new Date().getFullYear();
  const balances = await base44.asServiceRole.entities.LeaveBalance.filter({ employee_email: email, year });
  const balance = balances[0];
  if (!balance) return null;

  const before = balance[field] || 0;
  const after = Math.max(0, before + direction * hours);
  await base44.asServiceRole.entities.LeaveBalance.update(balance.id, { [field]: after });
  return { field, before, after, insufficient: direction < 0 && before < hours };
}

// Best-effort: a notification failure must never make a saved decision look failed.
async function notify(base44, payload) {
  try {
    await base44.asServiceRole.functions.invoke('scheduleNotifications', payload);
  } catch (error) {
    console.warn('scheduleNotifications failed:', error?.message);
  }
}

async function applyApprovedSwap(base44, swap) {
  const [shifts, users, allSwaps] = await Promise.all([
    base44.asServiceRole.entities.EmployeeShift.list('-start_date', 500),
    base44.asServiceRole.entities.User.list(),
    base44.asServiceRole.entities.ShiftSwap.filter({ requesting_employee_email: swap.requesting_employee_email }),
  ]);
  const rotation = await loadRotationConfig(base44);

  if (!ownsShiftRange(swap.requesting_employee_email, swap.my_shift_start_date, swap.my_shift_end_date, shifts || [])) {
    throw new Error(`${swap.requesting_employee_name} no longer has an active shift covering ${swap.my_shift_start_date}`);
  }
  if (!ownsShiftRange(swap.target_employee_email, swap.their_shift_start_date, swap.their_shift_end_date, shifts || [])) {
    throw new Error(`${swap.target_employee_name} no longer has an active shift covering ${swap.their_shift_start_date}`);
  }

  const requesterShift = (shifts || []).find((s) => (
    s.employee_email === swap.requesting_employee_email && s.status !== 'cancelled' &&
    s.start_date <= swap.my_shift_start_date && (s.end_date || s.start_date) >= swap.my_shift_start_date
  ));
  const targetUser = (users || []).find((u) => u.email === swap.target_employee_email);
  const requiredRole = requesterShift?.role || targetUser?.assigned_role || 'firefighter';
  if (!canFillRole(targetUser?.assigned_role, requiredRole)) {
    throw new Error(`${swap.target_employee_name} is not qualified for the ${requiredRole} role on this shift`);
  }

  const records = [];
  buildLeg(records, {
    giver: { email: swap.requesting_employee_email, name: swap.requesting_employee_name },
    taker: { email: swap.target_employee_email, name: swap.target_employee_name },
    startDate: swap.my_shift_start_date,
    endDate: swap.my_shift_end_date,
    startTime: swap.my_shift_start_time,
    endTime: swap.my_shift_end_time,
    shifts: shifts || [],
    users: users || [],
    swapId: swap.id,
    rotation,
  });
  buildLeg(records, {
    giver: { email: swap.target_employee_email, name: swap.target_employee_name },
    taker: { email: swap.requesting_employee_email, name: swap.requesting_employee_name },
    startDate: swap.their_shift_start_date,
    endDate: swap.their_shift_end_date,
    startTime: swap.their_shift_start_time,
    endTime: swap.their_shift_end_time,
    shifts: shifts || [],
    users: users || [],
    swapId: swap.id,
    rotation,
  });

  await base44.asServiceRole.entities.EmployeeShift.bulkCreate(records);

  // The requester's other offers for the same shift close out so nobody is double-scheduled.
  const siblings = (allSwaps || []).filter((s) => (
    s.id !== swap.id &&
    s.my_shift_start_date === swap.my_shift_start_date &&
    (s.status === 'pending_employee' || s.status === 'pending_admin')
  ));
  for (const sibling of siblings) {
    await base44.asServiceRole.entities.ShiftSwap.update(sibling.id, {
      status: 'denied_admin',
      admin_notes: 'Closed automatically — the shift was traded with another employee.',
      reviewed_date: new Date().toISOString(),
    });
  }

  return { shifts_written: records.length, siblings_closed: siblings.length };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin access required' }, { status: 403 });

    const { action, data = {} } = await req.json();
    const reviewer = userDisplayName(user);

    const findUser = async (email) => {
      const found = await base44.asServiceRole.entities.User.filter({ email });
      return found[0] || { email, full_name: email };
    };

    switch (action) {
      case 'create_time_off': {
        const result = await base44.asServiceRole.entities.TimeOffRequest.create({
          employee_email: data.employee_email,
          employee_name: data.employee_name,
          leave_type: data.leave_type || 'other',
          start_date: data.start_date,
          end_date: data.end_date,
          hours_requested: data.hours_requested || 24,
          reason: data.reason || 'Admin created',
          status: data.status || 'approved',
          reviewed_by: reviewer,
          reviewed_date: new Date().toISOString(),
        });
        return Response.json({ success: true, data: result });
      }

      case 'approve_time_off': {
        const request = await base44.asServiceRole.entities.TimeOffRequest.get(data.request_id);
        if (!request) return Response.json({ error: 'Request not found' }, { status: 404 });

        const result = await base44.asServiceRole.entities.TimeOffRequest.update(data.request_id, {
          status: 'approved',
          admin_notes: data.note || 'Approved',
          reviewed_by: reviewer,
          reviewed_date: new Date().toISOString(),
        });

        const balance = await adjustLeaveBalance(base44, {
          email: request.employee_email,
          leaveType: request.leave_type,
          hours: request.hours_requested,
          onDate: request.start_date,
          direction: -1,
        });

        await notify(base44, {
          action: 'time_off_decision',
          timeOff: { ...request, ...result },
          decision: 'approved',
          note: data.note || '',
          affectedEmployee: await findUser(request.employee_email),
        });

        return Response.json({ success: true, data: result, leave_balance: balance });
      }

      case 'deny_time_off': {
        const request = await base44.asServiceRole.entities.TimeOffRequest.get(data.request_id);
        if (!request) return Response.json({ error: 'Request not found' }, { status: 404 });

        const result = await base44.asServiceRole.entities.TimeOffRequest.update(data.request_id, {
          status: 'denied',
          reviewed_by: reviewer,
          reviewed_date: new Date().toISOString(),
          admin_notes: data.reason || 'Denied by admin',
        });

        await notify(base44, {
          action: 'time_off_decision',
          timeOff: { ...request, ...result },
          decision: 'denied',
          note: data.reason || '',
          affectedEmployee: await findUser(request.employee_email),
        });

        return Response.json({ success: true, data: result });
      }

      case 'create_shift': {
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
          notes: data.notes || '',
        });
        await notify(base44, {
          action: 'create',
          shift: result,
          affectedEmployee: await findUser(data.employee_email),
        });
        return Response.json({ success: true, data: result });
      }

      case 'update_shift': {
        const result = await base44.asServiceRole.entities.EmployeeShift.update(data.shift_id, data.updates || {});
        await notify(base44, {
          action: 'update',
          shift: result,
          affectedEmployee: await findUser(result.employee_email),
        });
        return Response.json({ success: true, data: result });
      }

      case 'delete_shift': {
        const shift = await base44.asServiceRole.entities.EmployeeShift.get(data.shift_id);
        await base44.asServiceRole.entities.EmployeeShift.delete(data.shift_id);
        if (shift) {
          await notify(base44, {
            action: 'delete',
            oldShift: shift,
            affectedEmployee: await findUser(shift.employee_email),
          });
        }
        return Response.json({ success: true });
      }

      case 'move_shift': {
        const result = await base44.asServiceRole.entities.EmployeeShift.update(data.shift_id, {
          station: data.new_station,
        });
        await notify(base44, {
          action: 'update',
          shift: result,
          affectedEmployee: await findUser(result.employee_email),
        });
        return Response.json({ success: true, data: result });
      }

      case 'create_event': {
        const result = await base44.asServiceRole.entities.Event.create({
          title: data.title,
          date: data.date,
          time: data.time || '',
          location: data.location || '',
          type: data.type || 'general',
          description: data.description || '',
        });
        return Response.json({ success: true, data: result });
      }

      case 'approve_swap': {
        const swap = await base44.asServiceRole.entities.ShiftSwap.get(data.swap_id);
        if (!swap) return Response.json({ error: 'Swap not found' }, { status: 404 });
        if (swap.status !== 'pending_admin') {
          return Response.json({ error: 'This trade is not waiting on admin approval' }, { status: 400 });
        }

        const applied = await applyApprovedSwap(base44, swap);

        const result = await base44.asServiceRole.entities.ShiftSwap.update(data.swap_id, {
          status: 'approved',
          admin_approved: true,
          admin_notes: data.note || 'Approved',
          reviewed_by: reviewer,
          reviewed_date: new Date().toISOString(),
        });

        return Response.json({ success: true, data: result, applied });
      }

      case 'deny_swap': {
        const result = await base44.asServiceRole.entities.ShiftSwap.update(data.swap_id, {
          status: 'denied_admin',
          admin_approved: false,
          reviewed_by: reviewer,
          reviewed_date: new Date().toISOString(),
          admin_notes: data.reason || 'Denied by admin',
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
      success: false,
    }, { status: 500 });
  }
}