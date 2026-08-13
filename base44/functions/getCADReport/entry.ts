import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

const ON_CALL_STATUSES = ['Dispatched', 'Enroute', 'On Scene', 'Transporting', 'At Destination'];

function hashStr(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}
function seededRand(seed) {
  let s = seed || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function aggregate(logs) {
  const unitsMap = {};
  const dailyMap = {};
  const statusTotals = {};
  let totalResponseMins = 0, responseCount = 0, totalCalls = 0;

  logs.forEach(l => {
    const key = l.unit_id;
    if (!unitsMap[key]) unitsMap[key] = {
      unit_id: l.unit_id,
      unit_name: l.unit_name || l.unit_id,
      station_id: l.station_id,
      status_breakdown: {},
      call_count: 0,
      response_times: [],
    };
    const u = unitsMap[key];
    const dur = l.duration_minutes || 0;
    u.status_breakdown[l.status] = (u.status_breakdown[l.status] || 0) + dur;
    statusTotals[l.status] = (statusTotals[l.status] || 0) + dur;
    if (l.status === 'Enroute') { u.response_times.push(dur); totalResponseMins += dur; responseCount++; }
    if (l.status === 'Dispatched') { u.call_count++; totalCalls++; }
    const dStr = new Date(l.logged_at).toISOString().slice(0, 10);
    if (!dailyMap[dStr]) dailyMap[dStr] = {};
    dailyMap[dStr][l.status] = (dailyMap[dStr][l.status] || 0) + dur;
  });

  const units = Object.values(unitsMap).map(u => ({
    unit_id: u.unit_id,
    unit_name: u.unit_name,
    station_id: u.station_id,
    status_breakdown: u.status_breakdown,
    call_count: u.call_count,
    response_time_avg: u.response_times.length
      ? Math.round(u.response_times.reduce((a, b) => a + b, 0) / u.response_times.length)
      : null,
    on_call_minutes: ON_CALL_STATUSES.reduce((s, st) => s + (u.status_breakdown[st] || 0), 0),
  }));

  const daily = Object.keys(dailyMap).sort().map(date => ({ date, statuses: dailyMap[date] }));

  return {
    units,
    daily,
    status_totals: statusTotals,
    overall: {
      avg_response_time: responseCount ? Math.round(totalResponseMins / responseCount) : null,
      total_calls: totalCalls,
      total_on_call_minutes: ON_CALL_STATUSES.reduce((s, st) => s + (statusTotals[st] || 0), 0),
    },
  };
}

function syntheticWeek(apparatus, days) {
  const now = Date.now();
  const logs = [];
  apparatus.forEach((a, i) => {
    const rand = seededRand(hashStr(a.unit_id || ('u' + i)));
    const numCalls = 3 + Math.floor(rand() * 5);
    for (let c = 0; c < numCalls; c++) {
      const dayOffset = Math.floor(rand() * days);
      const hour = 6 + Math.floor(rand() * 16);
      const callStart = new Date(now - (days - 1 - dayOffset) * 86400000);
      callStart.setHours(hour, Math.floor(rand() * 60), 0, 0);
      let t = callStart.getTime();
      const seq = [
        { status: 'Dispatched', lo: 1, hi: 4 },
        { status: 'Enroute', lo: 3, hi: 9 },
        { status: 'On Scene', lo: 12, hi: 45 },
      ];
      if (rand() > 0.4) seq.push({ status: 'Transporting', lo: 8, hi: 22 });
      if (rand() > 0.5) seq.push({ status: 'At Destination', lo: 5, hi: 18 });
      seq.forEach(s => {
        const dur = s.lo + Math.floor(rand() * (s.hi - s.lo + 1));
        logs.push({
          unit_id: a.unit_id,
          unit_name: a.unit_id,
          station_id: a.station_id,
          status: s.status,
          duration_minutes: dur,
          logged_at: new Date(t).toISOString(),
        });
        t += dur * 60000;
      });
    }
  });
  return logs;
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    let payload = {};
    try { payload = await req.json(); } catch { payload = {}; }
    const now = Date.now();
    const since = payload.since ? new Date(payload.since).getTime() : now - 7 * 86400000;
    const days = Math.max(1, Math.ceil((now - since) / 86400000));
    const stationId = payload.station_id || null;
    const unitId = payload.unit_id || null;

    const logs = await base44.entities.CADStatusLog.list('-logged_at', 5000);
    const allRealLogs = logs.filter(l => l.logged_at && new Date(l.logged_at).getTime() >= since);

    let source = 'live';
    let usedLogs;
    if (allRealLogs.length < 20) {
      const apparatus = await base44.entities.Apparatus.filter({ is_active: true });
      usedLogs = syntheticWeek(apparatus, days);
      source = 'sample';
    } else {
      usedLogs = allRealLogs;
    }
    if (stationId) usedLogs = usedLogs.filter(l => l.station_id === stationId);
    if (unitId) usedLogs = usedLogs.filter(l => l.unit_id === unitId);

    const result = aggregate(usedLogs);
    return Response.json({ ...result, source, days });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}