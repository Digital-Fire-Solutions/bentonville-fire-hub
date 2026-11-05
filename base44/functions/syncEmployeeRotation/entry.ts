import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { getShiftForDate, toDateStr } from '../../shared/rotation.ts';

/**
 * Reconciles one employee's rotation shifts against their current assignment.
 * Called whenever a user is added or their station / shift / role changes, so the
 * schedule updates itself instead of waiting for a manual regeneration.
 *
 * - Missing rotation days are created.
 * - Existing rotation-day shifts are moved to the person's current station/role.
 * - Days the rotation says they're off (or all future shifts when they have no
 *   station/shift) are cancelled — swaps, overtime and noted shifts are left alone.
 */

const ROTATION_SHIFTS = ['A', 'B', 'C'];
const ROLE_VALUES = ['battalion_chief', 'captain', 'engineer', 'firefighter', 'paramedic', 'emt'];

function isPlainShift(shift) {
  return !shift.is_swap && !shift.is_overtime && !shift.swap_id && !shift.notes;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin access required' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const email = body.email;
    const days = Math.min(Math.max(Number(body.days) || 120, 1), 180);
    const dryRun = body.dry_run === true;

    if (!email) return Response.json({ error: 'Missing email' }, { status: 400 });

    const matches = await base44.asServiceRole.entities.User.filter({ email });
    const employee = matches[0];
    if (!employee) return Response.json({ success: true, skipped: 'employee not found', email });

    const today = toDateStr(new Date());
    const end = toDateStr(new Date(Date.now() + days * 86400000));

    const ranks = await base44.asServiceRole.entities.DepartmentRank.list();
    const rankRoleMap = {};
    (ranks || []).forEach((rank) => {
      const normalized = rank.name?.toLowerCase().replace(/[\s/]+/g, '_');
      rankRoleMap[rank.id] = ROLE_VALUES.find((v) => normalized?.includes(v)) || 'firefighter';
    });

    const role = employee.assigned_role
      || (employee.department_rank_id ? rankRoleMap[employee.department_rank_id] : null)
      || 'firefighter';

    const existing = await base44.asServiceRole.entities.EmployeeShift.filter({
      employee_email: email,
      start_date: { $gte: today, $lte: end },
    });
    const rows = Array.isArray(existing) ? existing : existing?.items || [];

    const byDate = new Map();
    rows
      .filter((s) => s.status !== 'cancelled')
      .forEach((s) => {
        if (!byDate.has(s.start_date)) byDate.set(s.start_date, []);
        byDate.get(s.start_date).push(s);
      });

    const toCreate = [];
    const toUpdate = [];
    const toCancel = [];

    const dates = [];
    const cursor = new Date(`${today}T00:00:00Z`);
    for (let i = 0; i < days; i += 1) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      dates.push(toDateStr(cursor));
    }

    const assignedShift = ROTATION_SHIFTS.includes(employee.assigned_shift) ? employee.assigned_shift : null;
    const station = employee.assigned_station || null;

    dates.forEach((dateStr) => {
      const rotations = byDate.get(dateStr) || [];
      const plain = rotations.filter(isPlainShift);
      const worksToday = assignedShift && getShiftForDate(dateStr) === assignedShift;

      // Off the rotation (or no assignment at all): clear stale plain shifts.
      if (!assignedShift || !station || !worksToday) {
        plain.forEach((s) => toCancel.push(s.id));
        return;
      }

      if (plain.length > 0) {
        const primary = plain[0];
        const needsMove = primary.station !== station
          || primary.role !== role
          || primary.shift_type !== assignedShift;
        if (needsMove) {
          toUpdate.push({
            id: primary.id,
            station,
            role,
            shift_type: assignedShift,
            start_date: dateStr,
            end_date: dateStr,
            start_time: primary.start_time || '07:00',
            end_time: primary.end_time || '07:00',
            employee_email: primary.employee_email,
            employee_name: primary.employee_name,
            status: primary.status || 'scheduled',
          });
        }
        plain.slice(1).forEach((s) => toCancel.push(s.id));
        return;
      }

      // A swap or overtime record already covers this day — don't add a duplicate.
      if (rotations.length > 0) return;

      toCreate.push({
        employee_email: email,
        employee_name: employee.first_name && employee.last_name
          ? `${employee.first_name} ${employee.last_name}`
          : (employee.full_name || email),
        shift_type: assignedShift,
        station,
        role,
        start_date: dateStr,
        end_date: dateStr,
        start_time: '07:00',
        end_time: '07:00',
        status: 'scheduled',
      });
    });

    if (dryRun) {
      return Response.json({
        success: true,
        dry_run: true,
        email,
        assigned_shift: assignedShift,
        station,
        role,
        would_create: toCreate.length,
        would_update: toUpdate.length,
        would_cancel: toCancel.length,
      });
    }

    for (let i = 0; i < toCreate.length; i += 100) {
      await base44.asServiceRole.entities.EmployeeShift.bulkCreate(toCreate.slice(i, i + 100));
    }
    for (let i = 0; i < toUpdate.length; i += 100) {
      await base44.asServiceRole.entities.EmployeeShift.bulkUpdate(toUpdate.slice(i, i + 100));
    }
    if (toCancel.length > 0) {
      await base44.asServiceRole.entities.EmployeeShift.updateMany(
        { id: { $in: toCancel } },
        { $set: { status: 'cancelled', notes: 'Cancelled — assignment changed' } },
      );
    }

    return Response.json({
      success: true,
      email,
      created: toCreate.length,
      updated: toUpdate.length,
      cancelled: toCancel.length,
    });
  } catch (error) {
    console.error('syncEmployeeRotation error:', error);
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
}