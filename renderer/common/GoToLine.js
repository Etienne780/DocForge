/**
 * Target of "go to line" (QuickOpen ':' mode, Ctrl+G): the doc editor input sets itself while it exists.
 *
 * @typedef {Object} GoToLineTarget
 * @property {() => { lineCount: number, line: number, column: number }|null} getInfo - null: no entry open (1-based)
 * @property {(line: number, column: number) => void} preview - shows the line while typing (remembers the old position once)
 * @property {(line: number, column: number) => void} commit  - focuses the input with the cursor there
 * @property {() => void} cancel - back to the position before the first preview
 */

/** @type {GoToLineTarget|null} */
let target = null;

/** @param {GoToLineTarget|null} next */
export function setGoToLineTarget(next) {
  target = next;
}

/** @returns {GoToLineTarget|null} */
export function getGoToLineTarget() {
  return target;
}

/** Active end of a textarea selection (where the cursor is). */
export function getActiveEnd(textarea) {
  return textarea.selectionDirection === 'backward' ? textarea.selectionStart : textarea.selectionEnd;
}

/** 1-based source line and column of a text position. */
export function getLineColumn(text, position) {
  const before = text.slice(0, position);
  const lineStart = before.lastIndexOf('\n') + 1;
  let line = 1;
  for (let i = before.indexOf('\n'); i !== -1; i = before.indexOf('\n', i + 1))
    line++;
  return { line, column: position - lineStart + 1 };
}

/** Text position of the start of a 1-based line (clamped to the last line). */
export function getLineStart(text, line) {
  let position = 0;
  for (let current = 1; current < line; current++) {
    const next = text.indexOf('\n', position);
    if (next === -1)
      break;
    position = next + 1;
  }
  return position;
}

/** Text position of a 1-based line and column (column clamped to the end of the line). */
export function getLinePosition(text, line, column) {
  const start = getLineStart(text, line);
  const end = text.indexOf('\n', start);
  const length = (end === -1 ? text.length : end) - start;
  return start + Math.min(Math.max(column, 1) - 1, length);
}

/**
 * Parses the typed text: `42`, `42:5` or `42,5` (line, column). Empty -> { empty: true }.
 * @returns {{ empty: true }|{ line: number, column: number|null }|null} null = not a line number
 */
export function parseLineQuery(text) {
  const value = text.trim();
  if (!value)
    return { empty: true };
  const match = /^(\d+)\s*(?:[:,]\s*(\d*))?$/.exec(value);
  if (!match)
    return null;
  return { line: Number(match[1]), column: match[2] ? Number(match[2]) : null };
}
