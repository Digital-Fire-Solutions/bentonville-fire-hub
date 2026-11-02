/**
 * Single source of truth for how a person's name is displayed.
 *
 * The platform's account `full_name` is generated from the login email and cannot
 * be overwritten, so it is frequently just the email username (e.g. "tanner.christie").
 * The profile editor stores the real name in first_name / last_name — those are the
 * fields every screen should read first.
 */

const capitalize = word =>
  word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : '';

/** Turns an email username into a readable name: tanner.christie -> Tanner Christie */
export function prettifyEmailName(email) {
  const local = String(email || '').split('@')[0];
  if (!local) return '';
  return local
    .split(/[._\-+]+/)
    .filter(Boolean)
    .map(capitalize)
    .join(' ');
}

const looksLikeUsername = (name, email) => {
  if (!name) return true;
  if (name.includes('@')) return true;
  const local = String(email || '').split('@')[0];
  if (local && name.toLowerCase() === local.toLowerCase()) return true;
  return !name.includes(' ') && /[._]/.test(name);
};

/** Resolves the name to show for a user record, a name string, or nothing. */
export function resolveDisplayName(user) {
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

/** Returns the user record with `full_name` replaced by the resolved display name. */
export function withDisplayName(user) {
  if (!user || typeof user !== 'object') return user;
  const name = resolveDisplayName(user);
  if (!name || name === user.full_name) return user;
  return { ...user, full_name: name };
}

/** Normalizes a User.list() array or a { items } page. */
export function normalizeUserResult(result) {
  if (Array.isArray(result)) return result.map(withDisplayName);
  if (result && Array.isArray(result.items)) {
    return { ...result, items: result.items.map(withDisplayName) };
  }
  return result;
}