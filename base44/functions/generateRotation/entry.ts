import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { userDisplayName } from '../../shared/personName.ts';
import { getShiftForDate, normalizeRotationConfig, rotationCycle, loadRotationConfig, isDarkDay, platoonsOf } from '../../shared/rotation.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin access required' }, { status: 403 });

    const { start_date, end_date, anchor_date, anchor_shift, pattern, shift_start_time, shift_end_time, dry_run } = await req.json();
    if (!start_date || !end_date) return Response.json({ error: 'Missing date range' }, { status: 400 });

    // The pattern and anchor live in DepartmentConfig; a caller may override either one
    // for a single run without changing what the rest of the app uses.
    const stored = await loadRotationConfig(base44);
    const rotation = normalizeRotationConfig({
      rotation_pattern: pattern || stored.pattern,
      rotation_anchor_date: anchor_date || stored.anchorDate,
      rotation_anchor_shift: anchor_shift || stored.anchorShift,
    });
    const fullPattern = rotationCycle(rotation);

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
      const shiftType = getShiftForDate(dateStr, rotation);
      if (isDarkDay(shiftType)) continue; // Kelly / off day — nobody is scheduled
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

    // Rotation shifts already on the books that the current pattern no longer calls for
    // (a changed cycle, or a platoon now off that day). Swaps, overtime and noted shifts
    // are never touched, and people who are off the roster are left to the employee sync.
    const platoonSet = new Set(platoonsOf(rotation.pattern));
    const staleIds = [];
    existingShifts.forEach((s) => {
      if (s.status === 'cancelled') return;
      if (s.start_date < start_date || s.start_date > end_date) return;
      if (s.start_date !== (s.end_date || s.start_date)) return;
      if (!platoonSet.has(s.shift_type)) return;
      if (s.is_swap || s.is_overtime || s.swap_id || s.notes) return;
      const employee = activeUsers.find(u => u.email === s.employee_email);
      if (!employee) return;
      const dayShift = getShiftForDate(s.start_date, rotation);
      const stillWorks = !isDarkDay(dayShift) && employee.assigned_shift === dayShift;
      if (!stillWorks || s.shift_type !== dayShift) staleIds.push(s.id);
    });

    if (dry_run) {
      return Response.json({
        success: true,
        dry_run: true,
        count: shiftsToCreate.length,
        would_cancel: staleIds.length,
        pattern: fullPattern,
        sample: shiftsToCreate.slice(0, 10),
      });
    }

    // Clear the stale rotation days first, then write the ones the new cycle calls for.
    let cancelled = 0;
    for (let i = 0; i < staleIds.length; i += 100) {
      const batch = staleIds.slice(i, i + 100);
      await base44.asServiceRole.entities.EmployeeShift.updateMany(
        { id: { $in: batch } },
        { $set: { status: 'cancelled', notes: 'Cancelled — shift rotation changed' } },
      );
      cancelled += batch.length;
    }

    // Bulk create in batches of 100
    let created = 0;
    for (let i = 0; i < shiftsToCreate.length; i += 100) {
      const batch = shiftsToCreate.slice(i, i + 100);
      await base44.asServiceRole.entities.EmployeeShift.bulkCreate(batch);
      created += batch.length;
    }

    return Response.json({ success: true, created, cancelled, total_eligible: shiftsToCreate.length });
  } catch (error) {
    console.error('generateRotation error:', error);
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
}