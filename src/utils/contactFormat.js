// Phone display + tap-to-call helpers for the crew directory.
export function phoneDigits(raw) {
  return String(raw || '').replace(/\D/g, '');
}

export function formatPhone(raw) {
  const d = phoneDigits(raw);
  if (d.length === 10) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  if (d.length === 11 && d.startsWith('1')) return `(${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}`;
  return raw || '';
}

export function telHref(raw) {
  const d = phoneDigits(raw);
  if (!d) return '';
  if (d.length === 10) return `tel:+1${d}`;
  if (d.length === 11) return `tel:+${d}`;
  return `tel:${d}`;
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}