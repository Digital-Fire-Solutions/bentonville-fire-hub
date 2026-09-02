export const APPARATUS_STATUSES = ['In Service', 'Reserve', 'Out of Service'];

// Legacy "Repairing" was renamed to "Reserve" — normalize old records.
export function normalizeStatus(status) {
  if (!status) return 'In Service';
  if (status === 'Repairing') return 'Reserve';
  return status;
}

// Apparatus in Reserve or Out of Service do not require a daily check.
export function requiresDailyCheck(apparatus) {
  if (!apparatus) return false;
  if (apparatus.is_active === false) return false;
  return normalizeStatus(apparatus.current_status) === 'In Service';
}