import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

const TYPE_PRIORITY = {
  Engine: 0, Medic: 1, Ladder: 2, Rescue: 3, Tanker: 4, Brush: 5, Command: 6, Squad: 7, Chief: 8
};

// Role hierarchy: higher roles can cascade down to fill lower-role slots.
// e.g., an Engineer can fill Firefighter or EMT spots.
const ROLE_HIERARCHY: Record<string, string[]> = {
  battalion_chief: ['captain', 'engineer', 'firefighter', 'paramedic', 'emt'],
  captain: ['engineer', 'firefighter', 'paramedic', 'emt'],
  engineer: ['firefighter', 'emt'],
  paramedic: ['emt', 'firefighter'],
  emt: ['firefighter'],
  firefighter: [],
};

const ROLE_ORDER = ['battalion_chief', 'captain', 'engineer', 'paramedic', 'emt', 'firefighter'];

// Returns roles that can cascade to fill the given role, sorted from
// lowest-ranking to highest so higher surpluses are preserved for more
// restrictive gaps.
function cascadeFillers(role: string): string[] {
  const fillers: string[] = [];
  Object.entries(ROLE_HIERARCHY).forEach(([higher, lowers]) => {
    if (lowers.includes(role)) fillers.push(higher);
  });
  return fillers.sort((a, b) => ROLE_ORDER.indexOf(b) - ROLE_ORDER.indexOf(a));
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    let isAdmin = user.role === 'admin';
    if (!isAdmin && user.department_rank_id) {
      try {
        const ranks = await base44.asServiceRole.entities.DepartmentRank.list('order');
        const rank = ranks.find(r => r.id === user.department_rank_id);
        isAdmin = rank?.is_admin === true;
      } catch (e) { /* ignore */ }
    }
    if (!isAdmin) return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const rawDate = body?.date;
    if (!rawDate) return Response.json({ error: 'date required' }, { status: 400 });
    const dateStr = typeof rawDate === 'string' && rawDate.length === 10
      ? rawDate
      : new Date(rawDate).toISOString().slice(0, 10);

    const [shifts, apparatus] = await Promise.all([
      base44.asServiceRole.entities.EmployeeShift.filter({ start_date: dateStr }),
      base44.asServiceRole.entities.Apparatus.filter({ is_active: true })
    ]);

    if (!apparatus.length) return Response.json({ assigned: 0, date: dateStr });

    const apparatusByStation = {};
    apparatus.forEach(a => {
      const sid = a.station_id || 'unassigned';
      (apparatusByStation[sid] = apparatusByStation[sid] || []).push(a);
    });
    Object.values(apparatusByStation).forEach(arr =>
      arr.sort((a, b) =>
        (TYPE_PRIORITY[a.type] ?? 99) - (TYPE_PRIORITY[b.type] ?? 99) ||
        String(a.unit_id || '').localeCompare(String(b.unit_id || ''))
      )
    );

    const appById = {};
    apparatus.forEach(a => { appById[a.id] = a; });

    const shiftsByStation = {};
    shifts.forEach(s => {
      const sid = s.station || 'unassigned';
      (shiftsByStation[sid] = shiftsByStation[sid] || []).push(s);
    });

    const updates = [];

    Object.keys(apparatusByStation).forEach(sid => {
      const apps = apparatusByStation[sid];
      const stationShifts = shiftsByStation[sid] || [];
      const assigned: Record<string, Record<string, number>> = {};
      const unassigned: any[] = [];

      stationShifts.forEach(s => {
        if (s.apparatus_id && appById[s.apparatus_id]) {
          assigned[s.apparatus_id] = assigned[s.apparatus_id] || {};
          assigned[s.apparatus_id][s.role] = (assigned[s.apparatus_id][s.role] || 0) + 1;
        } else {
          unassigned.push(s);
        }
      });

      // Pass 1: exact role match — fill each slot with someone of the same role.
      apps.forEach(app => {
        const reqs = app.staffing_requirements || [];
        reqs.forEach(req => {
          const role = req.role;
          const need = req.count || 1;
          assigned[app.id] = assigned[app.id] || {};
          while ((assigned[app.id][role] || 0) < need) {
            const idx = unassigned.findIndex(s => s.role === role);
            if (idx === -1) break;
            const s = unassigned.splice(idx, 1)[0];
            assigned[app.id][role] = (assigned[app.id][role] || 0) + 1;
            updates.push({ id: s.id, apparatus_id: app.id });
          }
        });
      });

      // Pass 2: cascade — plug remaining unassigned people into unfilled slots
      // they can work down to, so no one is left floating. Process roles from
      // most restrictive to least so surpluses are preserved for harder-to-fill gaps.
      apps.forEach(app => {
        const reqs = (app.staffing_requirements || []).slice().sort((a, b) =>
          ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)
        );
        reqs.forEach(req => {
          const role = req.role;
          const need = req.count || 1;
          assigned[app.id] = assigned[app.id] || {};
          while ((assigned[app.id][role] || 0) < need) {
            // Try exact match first (in case pass 1 missed any)
            let idx = unassigned.findIndex(s => s.role === role);
            if (idx === -1) {
              // Cascade: find someone from a role that can work down to this one
              const fillers = cascadeFillers(role);
              for (const fillerRole of fillers) {
                idx = unassigned.findIndex(s => s.role === fillerRole);
                if (idx !== -1) break;
              }
            }
            if (idx === -1) break;
            const s = unassigned.splice(idx, 1)[0];
            assigned[app.id][role] = (assigned[app.id][role] || 0) + 1;
            // Update both apparatus and role so the shift reflects the slot they're filling
            updates.push({ id: s.id, apparatus_id: app.id, role });
          }
        });
      });

      // Pass 3: redistribute roles within apparatus — reassign surplus people
      // to deficit roles they can cascade to, so slots are properly filled.
      // This handles people already on an apparatus but in the wrong role.
      apps.forEach(app => {
        const reqs = (app.staffing_requirements || []).slice().sort((a, b) =>
          ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)
        );
        if (!reqs.length) return;

        // Collect all shifts originally assigned to this apparatus
        const appShifts = stationShifts.filter(s => s.apparatus_id === app.id);
        if (!appShifts.length) return;

        const roleCount: Record<string, number> = {};
        const shiftsByRole: Record<string, any[]> = {};
        appShifts.forEach(s => {
          roleCount[s.role] = (roleCount[s.role] || 0) + 1;
          shiftsByRole[s.role] = shiftsByRole[s.role] || [];
          shiftsByRole[s.role].push(s);
        });

        // Identify surplus shifts (extra people beyond what's needed for their role)
        const surplusPool: any[] = [];
        reqs.forEach(req => {
          const role = req.role;
          const need = req.count || 1;
          const have = roleCount[role] || 0;
          if (have > need) {
            const extra = (shiftsByRole[role] || []).slice(need);
            surplusPool.push(...extra);
          }
        });
        // Also include shifts with roles not in the requirements at all
        appShifts.forEach(s => {
          if (!reqs.some(r => r.role === s.role)) {
            surplusPool.push(s);
          }
        });

        if (!surplusPool.length) return;

        // Fill deficits from surplus using cascade
        reqs.forEach(req => {
          const role = req.role;
          const need = req.count || 1;
          let deficit = need - (roleCount[role] || 0);
          if (deficit <= 0) return;

          // Try exact match from surplus first
          let idx = surplusPool.findIndex(s => s.role === role);
          while (deficit > 0 && idx !== -1) {
            const s = surplusPool.splice(idx, 1)[0];
            updates.push({ id: s.id, apparatus_id: app.id, role });
            deficit--;
            idx = surplusPool.findIndex(s => s.role === role);
          }

          // Then try cascade from surplus
          if (deficit > 0) {
            const fillers = cascadeFillers(role);
            for (const fillerRole of fillers) {
              if (deficit <= 0) break;
              idx = surplusPool.findIndex(s => s.role === fillerRole);
              while (deficit > 0 && idx !== -1) {
                const s = surplusPool.splice(idx, 1)[0];
                updates.push({ id: s.id, apparatus_id: app.id, role });
                deficit--;
                idx = surplusPool.findIndex(s => s.role === fillerRole);
              }
            }
          }
        });
      });
    });

    if (updates.length) {
      await base44.asServiceRole.entities.EmployeeShift.bulkUpdate(updates as any);
    }

    return Response.json({ assigned: updates.length, date: dateStr });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}