import { resolveDisplayName } from '@/lib/userNames';

/**
 * Returns the display name for a user, preferring admin-set first/last name
 * over the auth system's full_name, which is generated from the email.
 */
export function getUserDisplayName(user) {
  return resolveDisplayName(user);
}