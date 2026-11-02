/**
 * Shared name resolution for backend functions.
 *
 * The platform's account full_name is generated from the login email and cannot be
 * overwritten, so it often reads as an email username (e.g. "tanner.christie").
 * The profile editor stores the real name in first_name / last_name, so those win.
 */

const capitalize = (word: string) => (word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : '');

export function prettifyEmailName(email?: string | null): string {
  const local = String(email || '').split('@')[0];
  if (!local) return '';
  return local
    .split(/[._\-+]+/)
    .filter(Boolean)
    .map(capitalize)
    .join(' ');
}

const looksLikeUsername = (name: string, email?: string | null) => {
  if (!name) return true;
  if (name.includes('@')) return true;
  const local = String(email || '').split('@')[0];
  if (local && name.toLowerCase() === local.toLowerCase()) return true;
  return !name.includes(' ') && /[._]/.test(name);
};

export function resolveDisplayName(user: any): string {
  if (!user) return '';
  if (typeof user === 'string') return user;

  const first = String(user.first_name || '').trim();
  const last = String(user.last_name || '').trim();
  if (first || last) return `${first} ${last}`.replace(/\s+/g, ' ').trim();

  const full = String(user.full_name || '').trim();
  if (full && !looksLikeUsername(full, user.email)) return full;

  const prettified = prettifyEmailName(user.email);
  if (prettified) return prettified;

  return full;
}

/** Name to show for a user record, falling back through email. */
export function userDisplayName(user: any): string {
  return resolveDisplayName(user) || String(user?.email || '');
}