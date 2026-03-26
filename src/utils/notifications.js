import { base44 } from '@/api/base44Client';

/**
 * Send SMS notifications to a filtered set of users.
 * @param {Array} targets - array of user objects with .email
 * @param {string} message - the SMS body
 * @param {Array} preferences - all UserPreferences records
 * @returns {number} count of SMS sent
 */
export async function sendSMSToUsers(targets, message, preferences) {
  const emails = new Set(targets.map(u => u.email));
  const smsPrefs = preferences.filter(
    p => p.sms_notifications_enabled && p.phone_number && emails.has(p.created_by)
  );
  await Promise.all(
    smsPrefs.map(p =>
      base44.functions.invoke('sendSMS', { to: p.phone_number, message }).catch(() => {})
    )
  );
  return smsPrefs.length;
}