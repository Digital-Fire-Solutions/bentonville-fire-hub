import { defaultUrlTransform } from 'react-markdown';

// Matches US-style phone numbers: 385-416-0165, (385) 416-0165, 385.416.0165, +1 385 416 0165
const PHONE_RE = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/g;

/**
 * Turns bare phone numbers in text into tap-to-call markdown links.
 * Skips numbers that are already inside a markdown link.
 */
export function linkifyPhones(text) {
  if (!text) return text;
  return text.replace(PHONE_RE, (match, offset, full) => {
    if (full[offset - 1] === '[') return match;
    const digits = match.replace(/\D/g, '');
    const dial = digits.length === 11 && digits.startsWith('1') ? `+${digits}` : digits;
    return `[${match}](tel:${dial})`;
  });
}

/** Keeps tel: links intact while still sanitizing other URLs. */
export function safeUrlTransform(url) {
  return url.startsWith('tel:') ? url : defaultUrlTransform(url);
}