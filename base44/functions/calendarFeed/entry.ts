import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  getDepartmentTimeZone,
  addDays,
  toDateString,
  shiftTimes,
  shiftLabel,
  shiftDetails,
  timeOffLabel,
} from '../../shared/calendarSchedule.ts';

const WINDOW_PAST_DAYS = 60;
const WINDOW_FUTURE_DAYS = 365;
const CALENDAR_NAME = 'Bentonville Fire Hub';

function zoneOffsetMinutes(utcDate, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = {};
  for (const part of formatter.formatToParts(utcDate)) parts[part.type] = part.value;
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second)
  );
  return (asUtc - utcDate.getTime()) / 60000;
}

function localToUtc(dateString, timeString, timeZone) {
  const naive = new Date(`${dateString}T${timeString}Z`);
  const offset = zoneOffsetMinutes(naive, timeZone);
  return new Date(naive.getTime() - offset * 60000);
}

function stampUtc(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}T${p(date.getUTCHours())}${p(
    date.getUTCMinutes()
  )}${p(date.getUTCSeconds())}Z`;
}

function stampDate(dateString) {
  return String(dateString).replace(/-/g, '');
}

function escapeText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function fold(line) {
  if (line.length <= 73) return line;
  const chunks = [line.slice(0, 73)];
  let rest = line.slice(73);
  while (rest.length > 0) {
    chunks.push(rest.slice(0, 72));
    rest = rest.slice(72);
  }
  return chunks.join('\r\n ');
}

function shiftEvent(shift, timeZone) {
  if (!shift || !shift.start_date) return null;
  const { startTime, endLocal } = shiftTimes(shift);
  const label = shiftLabel(shift);
  const [endDatePart, endTimePart] = endLocal.split('T');

  return {
    uid: `shift-${shift.id}@bentonville-fire-hub`,
    summary: shift.station ? `${label} – ${shift.station}` : label,
    description: shiftDetails(shift).join('\n'),
    location: shift.station || '',
    all_day: false,
    start: stampUtc(localToUtc(shift.start_date, startTime, timeZone)),
    end: stampUtc(localToUtc(endDatePart, endTimePart.slice(0, 5), timeZone)),
  };
}

function timeOffEvent(record) {
  if (!record || !record.start_date) return null;
  return {
    uid: `timeoff-${record.id}@bentonville-fire-hub`,
    summary: timeOffLabel(record),
    description: [record.reason, 'Synced from Bentonville Fire Hub'].filter(Boolean).join('\n'),
    location: '',
    all_day: true,
    start: stampDate(record.start_date),
    end: stampDate(addDays(record.end_date || record.start_date, 1)),
  };
}

function buildCalendar(events) {
  const now = stampUtc(new Date());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Bentonville Fire Hub//Personal Schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(CALENDAR_NAME)}`,
    'X-PUBLISHED-TTL:PT1H',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
  ];

  for (const event of events) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${event.uid}`);
    lines.push(`DTSTAMP:${now}`);
    if (event.all_day) {
      lines.push(`DTSTART;VALUE=DATE:${event.start}`);
      lines.push(`DTEND;VALUE=DATE:${event.end}`);
    } else {
      lines.push(`DTSTART:${event.start}`);
      lines.push(`DTEND:${event.end}`);
    }
    lines.push(`SUMMARY:${escapeText(event.summary)}`);
    if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
    lines.push('TRANSP:OPAQUE');
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export default async function (req) {
  try {
    const url = new URL(req.url);
    const token = (url.searchParams.get('token') || '').trim();
    if (token.length < 24) return new Response('Not found', { status: 404 });

    const base44 = createClientFromRequest(req);
    const settingsPage = await base44.asServiceRole.entities.CalendarSync.filter({ feed_token: token }, { limit: 1 });
    const settings = settingsPage.items[0] || null;
    if (!settings || !settings.user_email) return new Response('Not found', { status: 404 });

    const now = new Date();
    const windowStart = toDateString(new Date(now.getTime() - WINDOW_PAST_DAYS * 86400000));
    const windowEnd = toDateString(new Date(now.getTime() + WINDOW_FUTURE_DAYS * 86400000));
    const range = { $gte: windowStart, $lte: windowEnd };

    const [shiftPage, timeOffPage] = await Promise.all([
      base44.asServiceRole.entities.EmployeeShift.filter(
        { employee_email: settings.user_email, start_date: range },
        { limit: 500 }
      ),
      base44.asServiceRole.entities.TimeOffRequest.filter(
        { employee_email: settings.user_email, status: 'approved', start_date: range },
        { limit: 500 }
      ),
    ]);

    const timeZone = await getDepartmentTimeZone(base44);

    const events = [
      ...shiftPage.items.filter((s) => s.status !== 'cancelled').map((s) => shiftEvent(s, timeZone)),
      ...timeOffPage.items.map(timeOffEvent),
    ].filter(Boolean);

    return new Response(buildCalendar(events), {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'inline; filename="bentonville-fire-hub.ics"',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    return new Response(`Calendar feed error: ${error.message}`, { status: 500 });
  }
}