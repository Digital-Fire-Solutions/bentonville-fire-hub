import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { userDisplayName } from '../../shared/personName.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin access required' }, { status: 403 });

    const { start_date, end_date, anchor_date, anchor_shift, shift_start_time, shift_end_time, dry_run } = await req.json();
    if (!start_date || !end_date) return Response.json({ error: 'Missing date range' }, { status: 400 });

    // Rotation config: 48/96 pattern (CCAABB by default), each shift works 2 consecutive days
    const ANCHOR = anchor_date ? new Date(anchor_date + 'T00:00:00') : new Date('2025-12-10T00:00:00');
    const ANCHOR_SHIFT = anchor_shift || 'C';
    const shiftOrder = ['A', 'B', 'C'];
    const anchorIdx = shiftOrder.indexOf(ANCHOR_SHIFT);
    const fullPattern = [];
    for (let i = 0; i < 3; i++) {
      const s = shiftOrder[(anchorIdx + i) % 3];
      fullPattern.push(s, s);
    }
    // fullPattern is 6 entries, e.g. [C,C,A,A,B,B]

    function getShiftForDate(dateStr) {
      const d = new Date(dateStr + 'T00:00:00');
      const cycleDay = ((Math.round((d - ANCHOR) / 86400000) % 6) + 6) % 6;
      return fullPattern[cycleDay];
    }

    // Get all active users with assigned shift + station
    const allUsers = await base44.asServiceRole.entities.User.list();
    const activeUsers = allUsers.filter(u =>
      u.assigned_shift && u.assigned_station && u.is_active !== false &&
      u.email && !u.email.toLowerCase().includes('test')
    );

    // Department ranks for role resolution
    const ranks = await base44.asServiceRole.entities.DepartmentRank.list();
    const rankRoleMap = {};
    const VALID_ROLES = ['battalion_chief', 'captain', 'engineer', 'firefighter', 'paramedic', 'emt'];
    ranks.forEach(r => {
      const normalized = r.name?.toLowerCase().replace(/[\s/]+/g, '_');
      const matched = VALID_ROLES.find(v => normalized?.includes(v));
      rankRoleMap[r.id] = matched || 'firefighter';
    });

    function resolveRole(u) {
      if (u.assigned_role) return u.assigned_role;
      if (u.department_rank_id && rankRoleMap[u.department_rank_id]) return rankRoleMap[u.department_rank_id];
      return 'firefighter';
    }

    // Get existing shifts to avoid duplicates
    const existingShifts = await base44.asServiceRole.entities.EmployeeShift.list('-start_date', 3000);
    const existingKeys = new Set();
    existingShifts.forEach(s => {
      if (s.status !== 'cancelled' && s.start_date >= start_date && s.start_date <= end_date) {
        existingKeys.add(`${s.employee_email}-${s.start_date}`);
      }
    });

    // Generate shifts
    const shiftsToCreate = [];
    const start = new Date(start_date + 'T00:00:00');
    const end = new Date(end_date + 'T00:00:00');
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().slice(0, 10);
      const shiftType = getShiftForDate(dateStr);
      activeUsers
        .filter(u => u.assigned_shift === shiftType && !existingKeys.has(`${u.email}-${dateStr}`))
        .forEach(u => {
          shiftsToCreate.push({
            employee_email: u.email,
            employee_name: userDisplayName(u),
            shift_type: shiftType,
            station: u.assigned_station,
            role: resolveRole(u),
            start_date: dateStr,
            end_date: dateStr,
            start_time: shift_start_time || '07:00',
            end_time: shift_end_time || '07:00',
            status: 'scheduled',
          });
        });
    }

    if (dry_run) {
      return Response.json({
        success: true,
        dry_run: true,
        count: shiftsToCreate.length,
        pattern: fullPattern,
        sample: shiftsToCreate.slice(0, 10),
      });
    }

    // Bulk create in batches of 100
    let created = 0;
    for (let i = 0; i < shiftsToCreate.length; i += 100) {
      const batch = shiftsToCreate.slice(i, i + 100);
      await base44.asServiceRole.entities.EmployeeShift.bulkCreate(batch);
      created += batch.length;
    }

    return Response.json({ success: true, created, total_eligible: shiftsToCreate.length });
  } catch (error) {
    console.error('generateRotation error:', error);
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
}