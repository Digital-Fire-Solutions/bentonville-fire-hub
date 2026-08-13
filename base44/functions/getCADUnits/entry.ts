import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

/**
 * CAD Board feed.
 *
 * This board is a VIEW-ONLY portal — it never mutates unit state.
 *
 * Data source priority:
 *   1. Live CAD API  — active when CAD_API_URL is set (see Secrets).
 *   2. Sample data   — deterministic mock so the board always renders
 *                      before the real feed is connected.
 *
 * When the real API is acquired, just set the CAD_API_URL (and CAD_API_KEY
 * if it needs a token) secrets — no code change required. If the live call
 * fails, we automatically fall back to sample data and mark source:'sample'
 * so the UI can flag it.
 */

const STATUSES = ['In quarters', 'Available', 'Available', 'Dispatched', 'Enroute', 'On Scene', 'Transporting', 'At Destination', 'Unavailable', 'Out of Service'];
const ON_CALL_STATUSES = ['Dispatched', 'Enroute', 'On Scene', 'Transporting', 'At Destination'];
const SAMPLE_ADDRESSES = [
  '1200 SE Moberly Ln, Bentonville, AR',
  '501 S Main St, Bentonville, AR',
  '2701 SE 14th St, Bentonville, AR',
  '1900 SE Walton Blvd, Bentonville, AR',
  '1106 SW 8th St, Bentonville, AR',
];

/** Deterministic sample feed built from the department's real apparatus. */
function buildSampleUnits(apparatus) {
  const now = Date.now();
  return apparatus.map((a, i) => {
    const status = STATUSES[(i * 5) % STATUSES.length];
    const onCall = ON_CALL_STATUSES.includes(status);
    const durationMin = 5 + ((i * 7) % 95);
    const lat = 36.3729 + (onCall ? i * 0.018 : i * 0.006);
    const lng = -94.2088 - (onCall ? i * 0.018 : i * 0.006);
    return {
      unit_id: a.unit_id,
      unit_name: a.unit_id,
      type: a.type,
      station_id: a.station_id,
      status,
      status_since: new Date(now - durationMin * 60000).toISOString(),
      duration_minutes: durationMin,
      address: onCall ? SAMPLE_ADDRESSES[i % SAMPLE_ADDRESSES.length] : null,
      lat,
      lng,
    };
  });
}

/**
 * Fetch + map the live CAD API into the board's unit shape.
 * Adjust the field mapping here to match your provider's response.
 */
async function fetchLiveUnits(apparatus) {
  const url = process.env.CAD_API_URL;
  const key = process.env.CAD_API_KEY;
  const headers = { 'Accept': 'application/json' };
  if (key) headers['Authorization'] = `Bearer ${key}`;

  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`CAD API ${res.status}`);
  const raw = await res.json();
  const list = Array.isArray(raw) ? raw : (raw.units || raw.data || []);

  // Index apparatus for enrichment (names/stations) if the API only gives IDs.
  const byId = {};
  apparatus.forEach(a => { byId[a.unit_id] = a; });

  return list.map(u => {
    const app = byId[u.unit_id] || byId[u.id] || null;
    return {
      unit_id: u.unit_id || u.id,
      unit_name: u.unit_name || u.name || u.unit_id || u.id,
      type: u.type || app?.type || 'Unknown',
      station_id: u.station_id || app?.station_id || null,
      status: u.status || 'Available',
      status_since: u.status_since || u.timestamp || null,
      duration_minutes: u.duration_minutes ?? (u.status_since ? Math.max(0, Math.round((Date.now() - new Date(u.status_since).getTime()) / 60000)) : 0),
      address: u.address || u.location || null,
      lat: u.lat ?? u.latitude ?? null,
      lng: u.lng ?? u.longitude ?? null,
    };
  });
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const apparatus = await base44.entities.Apparatus.filter({ is_active: true });

    // Live feed when configured; fall back to sample on any failure.
    if (process.env.CAD_API_URL) {
      try {
        const units = await fetchLiveUnits(apparatus);
        return Response.json({ units, source: 'live', updated_at: new Date().toISOString() });
      } catch (e) {
        const units = buildSampleUnits(apparatus);
        return Response.json({ units, source: 'sample', updated_at: new Date().toISOString(), live_error: e.message });
      }
    }

    const units = buildSampleUnits(apparatus);
    return Response.json({ units, source: 'sample', updated_at: new Date().toISOString() });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}