import { normalizeLineEndings } from '@common/StringUtils.js';

/**
 * RegexMatcher - matches of a pattern in an example text, line by line like the syntax highlighter
 * (SyntaxHighlightWorker.js), with the real JS engine. Used by RegexMatchWorker.js (the engine can
 * hang on catastrophic backtracking, the worker is terminated then) and by the Node tests.
 *
 * Modes:
 * - 'all':   every match of a line, like a normal search (an empty match moves on by one char)
 * - 'lexer': only matches starting exactly at a position where the rule is tried: from the line
 *            start, behind a match, otherwise one char further. Like the lexer with this rule alone
 *            (other rules of the language can take positions before). The lexer never tries at the
 *            line end, so an empty line has no match.
 */

export const MAX_MATCHES = 5000;

/**
 * @typedef {Object} RegexMatch
 * @property {number} line   - 0-based line
 * @property {number} start  - column of the match start
 * @property {number} end    - column behind the match
 * @property {Array<[number, number]|null>} groups - [start, end] per capture group (index 0 = group 1), null if not taking part
 */

/**
 * @param {string} source
 * @param {string} text
 * @param {Object} [options]
 * @param {boolean} [options.caseInsensitive]
 * @param {'all'|'lexer'} [options.mode]
 * @param {number} [options.limit]
 * @returns {{ ok: boolean, error: string|null, matches: RegexMatch[], truncated: boolean }}
 */
export function findMatches(source, text, { caseInsensitive = false, mode = 'all', limit = MAX_MATCHES } = {}) {
  let regex;
  try {
    regex = new RegExp(source ?? '', 'gd' + (caseInsensitive ? 'i' : ''));
  } catch (error) {
    return { ok: false, error: error.message, matches: [], truncated: false };
  }

  const lines = splitLines(text);
  const matches = [];
  const push = (lineIndex, match) => {
    matches.push({
      line: lineIndex,
      start: match.index,
      end: match.index + match[0].length,
      groups: match.indices.slice(1).map(range => (range ? [range[0], range[1]] : null)),
    });
    return matches.length < limit;
  };

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex];
    if (mode === 'lexer') {
      let pos = 0;
      while (pos < line.length) {
        regex.lastIndex = pos;
        const match = regex.exec(line);
        if (match && match.index === pos) {
          if (!push(lineIndex, match))
            return { ok: true, error: null, matches, truncated: true };
          // an empty match doesn't move the lexer: after a few tries the char counts as unmatched
          pos += Math.max(1, match[0].length);
        } else {
          pos++;
        }
      }
    } else {
      regex.lastIndex = 0;
      let match;
      while ((match = regex.exec(line))) {
        if (!push(lineIndex, match))
          return { ok: true, error: null, matches, truncated: true };
        if (match[0].length === 0)
          regex.lastIndex++;
        if (regex.lastIndex > line.length)
          break;
      }
    }
  }
  return { ok: true, error: null, matches, truncated: false };
}

/** Lines like the highlighter splits them (\r\n and \r count as line breaks). */
export function splitLines(text) {
  return normalizeLineEndings(text).split('\n');
}
