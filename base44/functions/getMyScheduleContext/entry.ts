import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { userDisplayName } from '../../shared/personName.ts';
import {
  getShiftForDate,
  eachDateStr,
  loadRotationConfig,
  platoonsOf,
  toDateStr,
} from '../../shared/rotation.ts';

const WINDOW_DAYS = 60;
const MAX_SHIFTS = 10;
const ROLE_VALUES = ['battalion_chief', 'captain', 'engineer', 'firefighter', 'paramedic', 'emt'];

function asRows(result) {
  return Array.isArray(result) ? result : result?.items || [];
}

// The assistant's schedule must match the calendar the crew actually sees, so this
// builds the same three layers the scheduler does: manual/shift records win,
// cancelled records take a day off, and the department rotation fills the rest.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const email = user.email;
    const today = toDateStr(new Date());
    const end = toDateStr(new Date(Date.now() + WINDOW_DAYS * 86400000));

    const [shiftResult, timeOffResult, swapResult, rankResult, rotation] = await Promise.all([
      base44.asServiceRole.entities.EmployeeShift.filter({
        employee_email: email,
        start_date: { $gte: today, $lte: end },
      }),
      base44.asServiceRole.entities.TimeOffRequest.filter({
        employee_email: email,
        start_date: { $lte: end },
      }),
      base44.asServiceRole.entities.ShiftSwap.list('-created_date', 200),
      base44.asServiceRole.entities.DepartmentRank.list(),
      loadRotationConfig(base44),
    ]);

    const shiftRows = asRows(shiftResult);
    const timeOffRows = asRows(timeOffResult);
    const rankRows = asRows(rankResult);

    const rankRoleMap = new Map();
    rankRows.forEach((rank) => {
      const normalized = rank.name?.toLowerCase().replace(/[\s/]+/g, '_');
      rankRoleMap.set(rank.id, ROLE_VALUES.find((v) => normalized?.includes(v)) || 'firefighter');
    });
    const role = user.assigned_role
      || (user.department_rank_id ? rankRoleMap.get(user.department_rank_id) : null)
      || 'firefighter';

    // Approved leave takes the person off the board for those days.
    const offDays = new Set();
    const upcomingTimeOff = [];
    timeOffRows
      .filter((t) => t.status === 'approved' && t.end_date >= today)
      .forEach((t) => {
        eachDateStr(t.start_date, t.end_date).forEach((d) => offDays.add(d));
        upcomingTimeOff.push({
          leave_type: t.leave_type,
          start_date: t.start_date,
          end_date: t.end_date,
        });
      });

    const cancelledDays = new Set();
    const byDate = new Map();
    shiftRows.forEach((s) => {
      eachDateStr(s.start_date, s.end_date).forEach((d) => {
        if (d < today || d > end) return;
        if (s.status === 'cancelled') {
          cancelledDays.add(d);
          return;
        }
        if (!byDate.has(d)) byDate.set(d, []);
        byDate.get(d).push(s);
      });
    });

    const platoons = platoonsOf(rotation.pattern);
    const assignedShift = platoons.includes(user.assigned_shift) ? user.assigned_shift : null;

    const upcoming = [];
    const cursor = new Date(`${today}T00:00:00Z`);
    for (let i = 0; i <= WINDOW_DAYS && upcoming.length < MAX_SHIFTS; i += 1) {
      const dateStr = toDateStr(cursor);
      cursor.setUTCDate(cursor.getUTCDate() + 1);

      if (offDays.has(dateStr)) continue;

      const records = byDate.get(dateStr) || [];
      if (records.length > 0) {
        // A swap or overtime record outranks the plain rotation row for the same day.
        const primary = records.find((s) => s.is_swap || s.is_overtime) || records[0];
        upcoming.push({
          start_date: dateStr,
          shift_type: primary.shift_type,
          station: primary.station,
          role: primary.role,
          start_time: primary.start_time || '07:00',
          end_time: primary.end_time || '07:00',
          status: primary.status,
          source: primary.is_swap || primary.is_overtime ? 'swap_or_overtime' : 'schedule',
        });
        continue;
      }

      if (cancelledDays.has(dateStr)) continue;

      if (assignedShift && getShiftForDate(dateStr, rotation) === assignedShift) {
        upcoming.push({
          start_date: dateStr,
          shift_type: assignedShift,
          station: user.assigned_station || null,
          role,
          start_time: '07:00',
          end_time: '07:00',
          status: 'scheduled',
          source: 'rotation',
        });
      }
    }

    const pendingTimeOff = timeOffRows
      .filter((t) => t.status === 'pending')
      .map((t) => ({ id: t.id, leave_type: t.leave_type, start_date: t.start_date, end_date: t.end_date }));

    const pendingSwaps = asRows(swapResult)
      .filter((s) => (s.requesting_employee_email === email || s.target_employee_email === email)
        && (s.status === 'pending_employee' || s.status === 'pending_admin'))
      .map((s) => ({ id: s.id, status: s.status, my_role: s.requesting_employee_email === email ? 'requester' : 'target' }));

    return Response.json({
      success: true,
      user: {
        email,
        full_name: userDisplayName(user),
        role: user.role || 'user',
        assigned_shift: user.assigned_shift || null,
        assigned_station: user.assigned_station || null,
      },
      today,
      next_shift: upcoming[0] || null,
      upcoming_shifts: upcoming,
      upcoming_time_off: upcomingTimeOff,
      pending_time_off: pendingTimeOff,
      pending_swaps: pendingSwaps,
      window_days: WINDOW_DAYS,
    });
  } catch (error) {
    console.error('getMyScheduleContext error:', error);
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
}