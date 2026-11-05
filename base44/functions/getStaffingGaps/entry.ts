import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

/**
 * Coverage math for the scheduling assistant — the same rules the scheduler UI uses:
 * station minimums come from the apparatus housed there, and higher ranks cascade
 * down to fill lower-role gaps. Returns the gaps that remain after cascade.
 */

const ROLE_ORDER = ['battalion_chief', 'captain', 'engineer', 'paramedic', 'emt', 'firefighter'];

const CAN_FILL = {
  battalion_chief: ['battalion_chief'],
  captain: ['battalion_chief', 'captain'],
  engineer: ['battalion_chief', 'captain', 'engineer'],
  paramedic: ['battalion_chief', 'captain', 'paramedic'],
  emt: ['battalion_chief', 'captain', 'engineer', 'paramedic', 'emt'],
  firefighter: ['battalion_chief', 'captain', 'engineer', 'paramedic', 'emt', 'firefighter'],
};

// Dec 10, 2025 = C-shift day 0, pattern CCAABB (48/96 rotation).
function getShiftForDate(dateStr) {
  const base = Date.UTC(2025, 11, 10);
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const day = Date.UTC(y, (m || 1) - 1, d || 1);
  const cycleDay = ((Math.round((day - base) / 86400000) % 6) + 6) % 6;
  if (cycleDay < 2) return 'C';
  if (cycleDay < 4) return 'A';
  return 'B';
}

function toDateStr(date) {
  return date.toISOString().slice(0, 10);
}

function eachDateStr(start, end) {
  const out = [];
  if (!start) return out;
  const last = end || start;
  const cursor = new Date(`${start}T00:00:00Z`);
  const stop = new Date(`${last}T00:00:00Z`);
  for (let i = 0; i < 400 && cursor <= stop; i += 1) {
    out.push(toDateStr(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

function activeShifts(shifts) {
  const cancelled = new Set();
  shifts.forEach((s) => {
    if (s.status !== 'cancelled') return;
    eachDateStr(s.start_date, s.end_date || s.start_date).forEach((d) => cancelled.add(`${s.employee_email}|${d}`));
  });
  return shifts.filter((s) => (
    s.status !== 'cancelled' &&
    !(s.start_date === (s.end_date || s.start_date) && cancelled.has(`${s.employee_email}|${s.start_date}`))
  ));
}

// Pulls every shift covering each day in the window. Reading "the newest 500 shifts"
// silently drops anything further back, which makes a staffed station look empty.
async function loadShifts(base44, dates) {
  const byId = new Map();
  const results = await Promise.all(dates.map((dateStr) => (
    base44.asServiceRole.entities.EmployeeShift.filter({
      start_date: { $lte: dateStr },
      end_date: { $gte: dateStr },
    })
  )));
  results.forEach((res) => {
    const items = Array.isArray(res) ? res : (res?.items || []);
    items.forEach((shift) => byId.set(shift.id, shift));
  });
  return Array.from(byId.values());
}

function stationRoleMinimums(apparatus, stationId) {
  const out = {};
  apparatus
    .filter((a) => a.is_active !== false && a.station_id === stationId)
    .forEach((app) => {
      (app.staffing_requirements || []).forEach((req) => {
        if (!req?.role) return;
        const count = Number(req.count);
        out[req.role] = (out[req.role] || 0) + (count > 0 ? count : 1);
      });
    });
  return out;
}

function gapsWithCascade(assigned, minimums) {
  const available = {};
  ROLE_ORDER.forEach((role) => { available[role] = (assigned[role] || 0) - (minimums[role] || 0); });
  const gaps = {};
  for (const role of ROLE_ORDER) {
    if (available[role] >= 0) continue;
    let deficit = -available[role];
    const fillers = (CAN_FILL[role] || []).filter((r) => r !== role);
    fillers.sort((a, b) => ROLE_ORDER.indexOf(b) - ROLE_ORDER.indexOf(a));
    for (const fillerRole of fillers) {
      if (deficit <= 0) break;
      if (available[fillerRole] <= 0) continue;
      const transfer = Math.min(available[fillerRole], deficit);
      available[fillerRole] -= transfer;
      deficit -= transfer;
    }
    if (deficit > 0) gaps[role] = deficit;
    available[role] = 0;
  }
  return gaps;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const days = Math.min(Math.max(Number(body.days) || 14, 1), 30);
    const stationFilter = body.station_id || null;
    const today = toDateStr(new Date());

    const dates = [];
    const cursor = new Date(`${today}T00:00:00Z`);
    for (let i = 1; i <= days; i += 1) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      dates.push(toDateStr(cursor));
    }

    const [stations, apparatus, shiftRows, timeOff] = await Promise.all([
      base44.asServiceRole.entities.Station.list(),
      base44.asServiceRole.entities.Apparatus.list(),
      loadShifts(base44, [today, ...dates]),
      base44.asServiceRole.entities.TimeOffRequest.filter({ status: 'approved' }),
    ]);

    const active = activeShifts(shiftRows || []);
    const offKeys = new Set();
    (Array.isArray(timeOff) ? timeOff : timeOff?.items || []).forEach((r) => {
      eachDateStr(r.start_date, r.end_date).forEach((d) => offKeys.add(`${r.employee_email}|${d}`));
    });

    const liveStations = (stations || []).filter((s) => s.is_active !== false && (!stationFilter || s.id === stationFilter));

    const gaps = [];
    const byDate = [];

    dates.forEach((dateStr) => {
      const shiftType = getShiftForDate(dateStr);
      const stationsOnDate = [];

      liveStations.forEach((station) => {
        const minimums = stationRoleMinimums(apparatus || [], station.id);
        if (Object.keys(minimums).length === 0) return;

        const onDuty = active.filter((s) => (
          s.station === station.id &&
          s.start_date <= dateStr &&
          (s.end_date || s.start_date) >= dateStr &&
          !offKeys.has(`${s.employee_email}|${dateStr}`)
        ));

        const assigned = {};
        onDuty.forEach((s) => { if (s.role) assigned[s.role] = (assigned[s.role] || 0) + 1; });
        const stationGaps = gapsWithCascade(assigned, minimums);
        const gapCount = Object.values(stationGaps).reduce((sum, n) => sum + n, 0);

        Object.entries(stationGaps).forEach(([role, count]) => {
          for (let n = 0; n < count; n += 1) {
            gaps.push({
              date: dateStr,
              shift_type: shiftType,
              station_id: station.id,
              station_name: station.name,
              role,
              hours: 24,
            });
          }
        });

        stationsOnDate.push({
          station_id: station.id,
          station_name: station.name,
          minimums,
          assigned,
          gaps: stationGaps,
          gap_count: gapCount,
          on_duty_count: onDuty.length,
        });
      });

      byDate.push({
        date: dateStr,
        shift_type: shiftType,
        gap_count: stationsOnDate.reduce((sum, s) => sum + s.gap_count, 0),
        stations: stationsOnDate,
      });
    });

    const byStation = {};
    gaps.forEach((g) => {
      byStation[g.station_name] = byStation[g.station_name] || { gaps: 0, by_role: {} };
      byStation[g.station_name].gaps += 1;
      byStation[g.station_name].by_role[g.role] = (byStation[g.station_name].by_role[g.role] || 0) + 1;
    });

    return Response.json({
      success: true,
      today,
      days,
      total_gaps: gaps.length,
      by_station: byStation,
      gaps: gaps.slice(0, 250),
      dates: byDate,
    });
  } catch (error) {
    console.error('getStaffingGaps error:', error);
    return Response.json({ error: error.message, success: false }, { status: 500 });
  }
}