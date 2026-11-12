export const DEFAULT_TIME_ZONE = 'America/Chicago';
export const DEFAULT_START_TIME = '07:00';

export function pad(value) {
  return String(value).padStart(2, '0');
}

export function toDateString(date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function addDays(dateString, days) {
  const date = new Date(`${dateString}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return toDateString(date);
}

export function titleCase(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// Local (department time zone) start/end for a shift record.
// endLocal is rolled to a 24-hour block when the stored times would end before they start.
export function shiftTimes(shift) {
  const startTime = (shift.start_time || DEFAULT_START_TIME).slice(0, 5);
  const endTime = (shift.end_time || DEFAULT_START_TIME).slice(0, 5);
  const startLocal = `${shift.start_date}T${startTime}:00`;
  let endLocal = `${shift.end_date || shift.start_date}T${endTime}:00`;
  if (endLocal <= startLocal) endLocal = `${addDays(shift.start_date, 1)}T${startTime}:00`;
  return { startTime, endTime, startLocal, endLocal };
}

export function shiftLabel(shift) {
  const platoon = shift.shift_type || 'Shift';
  let label = platoon === 'Kelly Day' ? 'Kelly Day' : `${platoon} Shift`;
  if (shift.is_swap) label = `${platoon} Shift (Traded)`;
  else if (shift.is_overtime) label = `${platoon} Shift (OT)`;
  return label;
}

export function shiftDetails(shift) {
  const details = [];
  if (shift.station) details.push(`Station: ${shift.station}`);
  if (shift.role) details.push(`Role: ${titleCase(shift.role)}`);
  if (shift.notes) details.push(shift.notes);
  details.push('Synced from Bentonville Fire Hub');
  return details;
}

export function timeOffLabel(record) {
  return `Time Off – ${titleCase(record.leave_type || 'Leave')}`;
}

export function isValidTimeZone(timeZone) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch (error) {
    return false;
  }
}

// The department's configured zone (admin dashboard → Department Setup → Dept Config).
export async function getDepartmentTimeZone(base44) {
  try {
    const page = await base44.asServiceRole.entities.DepartmentConfig.filter({}, { limit: 1 });
    const zone = page?.items?.[0]?.time_zone;
    if (zone && isValidTimeZone(zone)) return zone;
  } catch (error) {
    // fall back to the default zone
  }
  return DEFAULT_TIME_ZONE;
}