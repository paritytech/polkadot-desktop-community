/** The longest label a DNS name can carry. */
export const MAX_LABEL_LENGTH = 63;

// A label registered under the TLD: lowercase ASCII letters, digits and inner hyphens, at least two characters, as
// no name under the TLD is a single one.
const DOT_LABEL_PATTERN = /^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/;

/**
 * Whether a label registered under the TLD is one a product can be named by. A punycode label can spell a name in
 * letters that only look like another, and `sn--` marks a subname's sandbox origin, so neither is one.
 */
export function isValidDotLabel(label: string): boolean {
  return DOT_LABEL_PATTERN.test(label) && !label.startsWith('xn--') && !label.startsWith('sn--');
}
