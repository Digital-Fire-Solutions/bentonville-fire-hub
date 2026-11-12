import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const CONNECTOR_ID = '6af5f0b8f9913d94dcb6c3ec';
const TIME_ZONE = 'America/Chicago';
const CALENDAR_ID = 'primary';
const DEFAULT_START_TIME = '07:00';
const WINDOW_PAST_DAYS = 14;
const WINDOW_FUTURE_DAYS = 180;
const BATCH_SIZE = 6;

function pad(value) {
  return String(value).padStart(2, '0');
}

function toDateString(date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function addDays(dateString, days) {
  const date = new Date(`${dateString}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return toDateString(date);
}

function titleCase(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

async function googleRequest(token, path, options = {}) {
  const res = await fetch(`https://www.googleapis.com/calendar/v3${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const error = new Error(`Google Calendar ${res.status}: ${text.slice(0, 200)}`);
    error.status = res.status;
    throw error;
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

function shiftItem(shift) {
  if (!shift || !shift.start_date) return null;
  const startTime = (shift.start_time || DEFAULT_START_TIME).slice(0, 5);
  const endTime = (shift.end_time || DEFAULT_START_TIME).slice(0, 5);
  const startIso = `${shift.start_date}T${startTime}:00`;
  let endIso = `${shift.end_date || shift.start_date}T${endTime}:00`;
  if (endIso <= startIso) {
    endIso = `${addDays(shift.start_date, 1)}T${startTime}:00`;
  }

  const platoon = shift.shift_type || 'Shift';
  let label = platoon === 'Kelly Day' ? 'Kelly Day' : `${platoon} Shift`;
  if (shift.is_swap) label = `${platoon} Shift (Traded)`;
  else if (shift.is_overtime) label = `${platoon} Shift (OT)`;

  const details = [];
  if (shift.station) details.push(`Station: ${shift.station}`);
  if (shift.role) details.push(`Role: ${titleCase(shift.role)}`);
  if (shift.notes) details.push(shift.notes);
  details.push('Synced from Bentonville Fire Hub');

  return {
    source_type: 'shift',
    source_id: shift.id,
    signature: [shift.updated_date || '', startIso, endIso, label, details.join('|')].join('~'),
    summary: shift.station ? `${label} – ${shift.station}` : label,
    description: details.join('\n'),
    location: shift.station || '',
    starts_at: shift.start_date,
    start: { dateTime: startIso, timeZone: TIME_ZONE },
    end: { dateTime: endIso, timeZone: TIME_ZONE },
  };
}

function timeOffItem(record) {
  if (!record || !record.start_date) return null;
  const label = `Time Off – ${titleCase(record.leave_type || 'Leave')}`;
  return {
    source_type: 'time_off',
    source_id: record.id,
    signature: [record.updated_date || '', record.start_date, record.end_date || '', record.status || ''].join('~'),
    summary: label,
    description: [record.reason, 'Synced from Bentonville Fire Hub'].filter(Boolean).join('\n'),
    location: '',
    starts_at: record.start_date,
    start: { date: record.start_date },
    end: { date: addDays(record.end_date || record.start_date, 1) },
  };
}

function googleBody(item) {
  return {
    summary: item.summary,
    description: item.description,
    location: item.location || undefined,
    start: item.start,
    end: item.end,
    extendedProperties: {
      private: {
        source: 'bentonville-fire-hub',
        sourceType: item.source_type,
        sourceId: item.source_id,
      },
    },
  };
}

async function runSync(base44, user, token) {
  const now = new Date();
  const windowStart = toDateString(new Date(now.getTime() - WINDOW_PAST_DAYS * 86400000));
  const windowEnd = toDateString(new Date(now.getTime() + WINDOW_FUTURE_DAYS * 86400000));
  const range = { $gte: windowStart, $lte: windowEnd };

  const [shiftPage, timeOffPage, mappingPage] = await Promise.all([
    base44.asServiceRole.entities.EmployeeShift.filter(
      { employee_email: user.email, start_date: range },
      { limit: 500 }
    ),
    base44.asServiceRole.entities.TimeOffRequest.filter(
      { employee_email: user.email, status: 'approved', start_date: range },
      { limit: 500 }
    ),
    base44.asServiceRole.entities.CalendarSyncEvent.filter(
      { user_email: user.email },
      { limit: 500 }
    ),
  ]);

  const desired = [
    ...shiftPage.items.filter(s => s.status !== 'cancelled').map(shiftItem),
    ...timeOffPage.items.map(timeOffItem),
  ].filter(Boolean);

  const existing = new Map(mappingPage.items.map(m => [`${m.source_type}:${m.source_id}`, m]));
  const stats = { created: 0, updated: 0, removed: 0, unchanged: 0, failed: 0 };
  const keep = new Set();

  for (let i = 0; i < desired.length; i += BATCH_SIZE) {
    const batch = desired.slice(i, i + BATCH_SIZE);
    await Promise.allSettled(batch.map(async (item) => {
      const key = `${item.source_type}:${item.source_id}`;
      keep.add(key);
      const mapping = existing.get(key);
      try {
        if (!mapping) {
          const created = await googleRequest(token, `/calendars/${CALENDAR_ID}/events`, {
            method: 'POST',
            body: JSON.stringify(googleBody(item)),
          });
          await base44.asServiceRole.entities.CalendarSyncEvent.create({
            user_email: user.email,
            source_type: item.source_type,
            source_id: item.source_id,
            google_event_id: created.id,
            calendar_id: CALENDAR_ID,
            signature: item.signature,
            starts_at: item.starts_at,
            summary: item.summary,
          });
          stats.created++;
          return;
        }

        if (mapping.signature === item.signature) {
          stats.unchanged++;
          return;
        }

        try {
          await googleRequest(token, `/calendars/${CALENDAR_ID}/events/${encodeURIComponent(mapping.google_event_id)}`, {
            method: 'PATCH',
            body: JSON.stringify(googleBody(item)),
          });
        } catch (error) {
          if (error.status !== 404 && error.status !== 410) throw error;
          const created = await googleRequest(token, `/calendars/${CALENDAR_ID}/events`, {
            method: 'POST',
            body: JSON.stringify(googleBody(item)),
          });
          await base44.asServiceRole.entities.CalendarSyncEvent.update(mapping.id, {
            google_event_id: created.id,
            signature: item.signature,
            starts_at: item.starts_at,
            summary: item.summary,
          });
          stats.updated++;
          return;
        }

        await base44.asServiceRole.entities.CalendarSyncEvent.update(mapping.id, {
          signature: item.signature,
          starts_at: item.starts_at,
          summary: item.summary,
        });
        stats.updated++;
      } catch (error) {
        stats.failed++;
      }
    }));
  }

  const stale = mappingPage.items.filter(m => {
    if (keep.has(`${m.source_type}:${m.source_id}`)) return false;
    return m.starts_at && m.starts_at >= windowStart && m.starts_at <= windowEnd;
  });

  for (let i = 0; i < stale.length; i += BATCH_SIZE) {
    await Promise.allSettled(stale.slice(i, i + BATCH_SIZE).map(async (mapping) => {
      try {
        if (mapping.google_event_id) {
          try {
            await googleRequest(token, `/calendars/${CALENDAR_ID}/events/${encodeURIComponent(mapping.google_event_id)}`, {
              method: 'DELETE',
            });
          } catch (error) {
            if (error.status !== 404 && error.status !== 410) throw error;
          }
        }
        await base44.asServiceRole.entities.CalendarSyncEvent.delete(mapping.id);
        stats.removed++;
      } catch (error) {
        stats.failed++;
      }
    }));
  }

  return stats;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'status';

    let connection = null;
    try {
      connection = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);
    } catch (error) {
      connection = null;
    }

    const settingsPage = await base44.asServiceRole.entities.CalendarSync.filter(
      { user_email: user.email },
      { limit: 1 }
    );
    let settings = settingsPage.items[0] || null;

    if (!connection) {
      return Response.json({ connected: false, enabled: !!settings?.enabled, settings });
    }

    if (action === 'status') {
      const eventCount = await base44.asServiceRole.entities.CalendarSyncEvent.count({ user_email: user.email });
      return Response.json({
        connected: true,
        enabled: !!settings?.enabled,
        settings,
        event_count: eventCount,
      });
    }

    if (action === 'auto' && !settings?.enabled) {
      return Response.json({ connected: true, enabled: false, skipped: true, settings });
    }

    if (action === 'disable') {
      if (settings) {
        settings = await base44.asServiceRole.entities.CalendarSync.update(settings.id, { enabled: false });
      }
      return Response.json({ connected: true, enabled: false, settings });
    }

    if (action === 'enable') {
      settings = settings
        ? await base44.asServiceRole.entities.CalendarSync.update(settings.id, { enabled: true })
        : await base44.asServiceRole.entities.CalendarSync.create({
            user_email: user.email,
            enabled: true,
            calendar_id: CALENDAR_ID,
          });
    }

    const stats = await runSync(base44, user, connection.accessToken);
    const summaryText = `${stats.created} added · ${stats.updated} updated · ${stats.removed} removed`;

    settings = settings
      ? await base44.asServiceRole.entities.CalendarSync.update(settings.id, {
          enabled: true,
          last_synced_at: new Date().toISOString(),
          last_sync_summary: summaryText,
          last_error: stats.failed ? `${stats.failed} event(s) could not sync` : '',
        })
      : null;

    const eventCount = await base44.asServiceRole.entities.CalendarSyncEvent.count({ user_email: user.email });

    return Response.json({
      connected: true,
      enabled: true,
      settings,
      event_count: eventCount,
      result: stats,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}