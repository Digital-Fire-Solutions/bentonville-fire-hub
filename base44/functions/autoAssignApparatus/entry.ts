import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

const TYPE_PRIORITY = {
  Engine: 0, Medic: 1, Ladder: 2, Rescue: 3, Tanker: 4, Brush: 5, Command: 6, Squad: 7, Chief: 8
};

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
      const assigned = {};   // appId -> { role -> count }
      const unassigned = [];

      stationShifts.forEach(s => {
        if (s.apparatus_id && appById[s.apparatus_id]) {
          assigned[s.apparatus_id] = assigned[s.apparatus_id] || {};
          assigned[s.apparatus_id][s.role] = (assigned[s.apparatus_id][s.role] || 0) + 1;
        } else {
          unassigned.push(s);
        }
      });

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
    });

    if (updates.length) {
      await base44.asServiceRole.entities.EmployeeShift.bulkUpdate(
        updates.map(u => ({ id: u.id, apparatus_id: u.apparatus_id }))
      );
    }

    return Response.json({ assigned: updates.length, date: dateStr });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}