export const DEFAULT_TIME_ZONE = 'America/Chicago';

// Common US department time zones. The stored value is the IANA zone id.
export const TIME_ZONE_OPTIONS = [
  { value: 'America/New_York', label: 'Eastern — New York' },
  { value: 'America/Detroit', label: 'Eastern — Detroit' },
  { value: 'America/Chicago', label: 'Central — Chicago' },
  { value: 'America/Denver', label: 'Mountain — Denver' },
  { value: 'America/Phoenix', label: 'Mountain — Phoenix (no daylight saving)' },
  { value: 'America/Los_Angeles', label: 'Pacific — Los Angeles' },
  { value: 'America/Anchorage', label: 'Alaska — Anchorage' },
  { value: 'Pacific/Honolulu', label: 'Hawaii — Honolulu' },
  { value: 'America/Puerto_Rico', label: 'Atlantic — Puerto Rico' },
  { value: 'America/Indiana/Indianapolis', label: 'Eastern — Indianapolis' },
];

export function zoneLabel(value) {
  const match = TIME_ZONE_OPTIONS.find((o) => o.value === value);
  return match ? match.label : value || 'Central — Chicago';
}

// "Thu, Nov 12, 5:08 PM" in the given zone, plus its short abbreviation (CST, PDT, ...).
export function formatZoneNow(timeZone, date = new Date()) {
  try {
    const time = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
    const abbreviation =
      new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' })
        .formatToParts(date)
        .find((p) => p.type === 'timeZoneName')?.value || '';
    return `${time} ${abbreviation}`.trim();
  } catch (error) {
    return '';
  }
}