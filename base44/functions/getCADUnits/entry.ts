import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Real apparatus list so unit names match the department
    const apparatus = await base44.entities.Apparatus.filter({ is_active: true });

    // ===== SAMPLE DATA =====
    // Replace this block with the real CAD API call once the API is acquired.
    // Expected real output shape per unit: { unit_id, unit_name, type, station_id, status, status_since, duration_minutes, address }
    const STATUSES = ['In quarters', 'Available', 'Available', 'Dispatched', 'Enroute', 'On Scene', 'Transporting', 'At Destination', 'Unavailable', 'Out of Service'];
    const ON_CALL_STATUSES = ['Dispatched', 'Enroute', 'On Scene', 'Transporting', 'At Destination'];
    const SAMPLE_ADDRESSES = [
      '1200 SE Moberly Ln, Bentonville, AR',
      '501 S Main St, Bentonville, AR',
      '2701 SE 14th St, Bentonville, AR',
      '1900 SE Walton Blvd, Bentonville, AR',
      '1106 SW 8th St, Bentonville, AR',
    ];
    const now = Date.now();

    const units = apparatus.map((a, i) => {
      const status = STATUSES[(i * 5) % STATUSES.length];
      const onCall = ON_CALL_STATUSES.includes(status);
      const durationMin = 5 + ((i * 7) % 95);
      // Mock coordinates near Bentonville, AR — replaced by real lat/lng from the CAD API
      const lat = 36.3729 + (onCall ? (i * 0.018) : (i * 0.006));
      const lng = -94.2088 - (onCall ? (i * 0.018) : (i * 0.006));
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

    return Response.json({ units, source: 'sample', updated_at: new Date().toISOString() });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}