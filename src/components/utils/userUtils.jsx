/**
 * Returns the display name for a user, preferring admin-set first/last name
 * over the auth system's full_name.
 */
export function getUserDisplayName(user) {
  if (!user) return '';
  if (user.first_name || user.last_name) {
    return `${user.first_name || ''} ${user.last_name || ''}`.trim();
  }
  return user.full_name || user.email || '';
}