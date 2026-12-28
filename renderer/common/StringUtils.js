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
 * Words of a text (separated by whitespace, Markdown characters are not removed).
 * @param {string} text
 * @returns {number}
 */
export function countWords(text) {
  return text?.match(/\S+/g)?.length ?? 0;
}
