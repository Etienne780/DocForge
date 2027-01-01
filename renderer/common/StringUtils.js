// Dependency-free string helpers, safe to import from web workers.

/**
 * Escapes special RegEx characters in a string.
 * @param {string} string
 * @returns {string}
 */
export function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Converts CRLF and lone CR line endings to LF.
 * @param {string} string
 * @returns {string}
 */
export function normalizeLineEndings(string) {
  return String(string ?? '').replace(/\r\n?/g, '\n');
}

/**
 * Escapes special HTML characters in a string.
 * @param {string} string
 * @returns {string}
 */
export function escapeHTML(string) {
  return String(string)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * `base`, or `base 2`, `base 3`, … - the first one not in `names` (case insensitive).
 * @param {string} base
 * @param {string[]} names
 * @returns {string}
 */
export function getFreeName(base, names) {
  const used = new Set(names.map(n => n.trim().toLowerCase()));
  if (!used.has(base.toLowerCase()))
    return base;
  for (let i = 2; ; i++) {
    if (!used.has(`${base} ${i}`.toLowerCase()))
      return `${base} ${i}`;
  }
}

/**
 * Words of a text (separated by whitespace, Markdown characters are not removed).
 * @param {string} text
 * @returns {number}
 */
export function countWords(text) {
  return text?.match(/\S+/g)?.length ?? 0;
}
