import { RegExpParser } from '@eslint-community/regexpp';
import { t } from '@core/i18n/I18n.js';

/**
 * RegexSupportCheck - checks a pattern against the conditions of the syntax highlighter
 * (core/syntaxHighlighter/SyntaxHighlightWorker.js):
 * - compiled with the flags 'gd' (+ 'i'), never 'u'
 * - every line is its own string: no line break to match, ^ / $ are line start / end, a
 *   lookbehind sees only the text left of it in the same line
 * - anchored at the lexer position (lastIndex = pos, match.index === pos)
 * - empty matches in a row at the same position give up after a few tries
 *
 * Errors come from the real engine, warnings from the syntax tree of @eslint-community/regexpp
 * (non-unicode mode, Annex B like the engine).
 */

const parser = new RegExpParser();

const LINE_FEED = 0x0a;
const CARRIAGE_RETURN = 0x0d;
const isSurrogate = value => value >= 0xd800 && value <= 0xdfff;
const isLowSurrogate = value => value >= 0xdc00 && value <= 0xdfff;

/**
 * @typedef {Object} RegexIssue
 * @property {'error'|'warning'} level
 * @property {string} code     - key of the message (languageEditor.regexEditor.check.<code>)
 * @property {string} message
 * @property {number} start    - position in the pattern
 * @property {number} end
 */

/**
 * @param {string} source
 * @param {Object} [options]
 * @param {boolean} [options.caseInsensitive]
 * @param {boolean} [options.allowEmpty] - an empty match is fine (balanced lookahead "after")
 * @returns {RegexIssue[]} sorted by position, errors first
 */
export function check(source, { caseInsensitive = false, allowEmpty = false } = {}) {
  source = source ?? '';
  const issues = [];
  const add = (level, code, start, end, vars) =>
    issues.push({ level, code, message: t(`languageEditor.regexEditor.check.${code}`, vars), start, end });

  // inline flags like (?i): not JS, they don't compile (the engine message alone doesn't tell why)
  for (const found of source.matchAll(/\(\?[a-zA-Z]+(?:-[a-zA-Z]+)?\)/g)) {
    if (!_isEscaped(source, found.index))
      add('error', 'inlineFlags', found.index, found.index + found[0].length);
  }

  try {
    new RegExp(source, 'gd' + (caseInsensitive ? 'i' : ''));
  } catch (error) {
    if (!issues.length)
      add('error', 'invalid', 0, source.length, { error: error.message });
    return _sort(issues);
  }

  let pattern;
  try {
    pattern = parser.parsePattern(source, 0, source.length, { unicode: false });
  } catch {
    // the engine takes it, the parser not (newer syntax): no tree warnings
    return _sort(issues);
  }

  _walk(pattern, node => {
    switch (node.type) {
      case 'Character':
        _checkCharacter(source, node, add);
        break;
      case 'CharacterClass':
        if (_matchesAnything(node))
          add('warning', 'anyIncludingLineBreak', node.start, node.end);
        break;
      case 'Assertion':
        if (node.kind === 'lookahead' && !node.negate && _endsWithOptionalSpace(node))
          add('warning', 'lookaheadTrailingSpace', node.start, node.end);
        if (node.kind === 'lookbehind' && _isAtPatternStart(node))
          add('warning', 'lookbehindLine', node.start, node.end);
        break;
      case 'Quantifier':
        if (node.element.type === 'Character' && isLowSurrogate(node.element.value) && node.element.start > 0)
          add('warning', 'astralQuantified', node.element.start - 1, node.end);
        break;
    }
  });

  if (!allowEmpty && source && _canBeEmpty(pattern))
    add('warning', 'emptyMatch', 0, source.length);
  if (!allowEmpty && !source)
    add('warning', 'emptyMatch', 0, 0);

  return _sort(issues);
}

/**
 * Names of the capture groups in their order (index 0 = group 1), null for unnamed ones.
 * @param {string} source
 * @returns {Array<string|null>}
 */
export function getCaptureGroupNames(source) {
  const names = [];
  try {
    const pattern = parser.parsePattern(source ?? '', 0, (source ?? '').length, { unicode: false });
    _walk(pattern, node => {
      if (node.type === 'CapturingGroup')
        names.push({ start: node.start, name: node.name ?? null });
    });
  } catch {
    return [];
  }
  return names.sort((a, b) => a.start - b.start).map(group => group.name);
}

// ─── Checks ──────────────────────────────────────────────────────────────────

function _checkCharacter(source, node, add) {
  const inClass = node.parent?.type === 'CharacterClass' || node.parent?.type === 'CharacterClassRange';

  if (node.value === LINE_FEED || node.value === CARRIAGE_RETURN) {
    add('warning', 'lineBreak', node.start, node.end);
    return;
  }

  // \p{..} / \P{..} / \u{..} without the u flag: an escaped letter, then "{...}" as text or quantifier
  if (/^\\[pPu]$/.test(node.raw) && source[node.end] === '{') {
    const close = source.indexOf('}', node.end);
    add('warning', node.raw === '\\u' ? 'unicodeCodePoint' : 'unicodeProperty',
      node.start, close === -1 ? node.end : close + 1, { text: source.slice(node.start, close === -1 ? node.end : close + 1) });
    return;
  }

  // a character outside the BMP is two code units without u: in a class they are two separate entries
  if (inClass && isSurrogate(node.value)) {
    // once per pair: at the high surrogate (a lone low one gets its own)
    const pairedLow = isLowSurrogate(node.value) && node.start > 0 && isSurrogate(source.charCodeAt(node.start - 1));
    if (!pairedLow) {
      const end = isLowSurrogate(source.charCodeAt(node.end)) ? node.end + 1 : node.end;
      add('warning', 'astralInClass', node.start, end);
    }
  }
}

/** [\s\S], [\d\D], [\w\W], [^]: any character, but in the highlighter never a line break */
function _matchesAnything(node) {
  if (node.negate)
    return node.elements.length === 0;
  const kinds = new Map();
  for (const element of node.elements) {
    if (element.type !== 'CharacterSet' || !['digit', 'space', 'word'].includes(element.kind))
      continue;
    const seen = kinds.get(element.kind) ?? new Set();
    seen.add(element.negate);
    kinds.set(element.kind, seen);
  }
  return [...kinds.values()].some(seen => seen.size === 2);
}

/** (?=...\s*) / (?=...\s+): whitespace at the end, as if the next line were visible */
function _endsWithOptionalSpace(assertion) {
  return assertion.alternatives.some(alternative => {
    const last = alternative.elements.at(-1);
    if (last?.type !== 'Quantifier')
      return false;
    const element = last.element;
    const isSpace = element.type === 'CharacterSet' && element.kind === 'space' && !element.negate;
    const isSpaceClass = element.type === 'CharacterClass' && !element.negate
      && element.elements.some(e => e.type === 'CharacterSet' && e.kind === 'space' && !e.negate);
    return isSpace || isSpaceClass;
  });
}

/** first element of a top level alternative */
function _isAtPatternStart(node) {
  const alternative = node.parent;
  return alternative?.type === 'Alternative' && alternative.parent?.type === 'Pattern'
    && alternative.elements[0] === node;
}

/** can the node match an empty string (lookarounds, x*, (?:), an empty alternative ...) */
function _canBeEmpty(node) {
  switch (node.type) {
    case 'Pattern':
    case 'Group':
    case 'CapturingGroup':
      return node.alternatives.some(_canBeEmpty);
    case 'Alternative':
      return node.elements.every(_canBeEmpty);
    case 'Quantifier':
      return node.min === 0 || _canBeEmpty(node.element);
    case 'Assertion':
    case 'Backreference':
      return true;
    default:
      return false;
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const CHILD_KEYS = ['alternatives', 'elements', 'element', 'min', 'max'];

function _walk(node, visit) {
  if (!node || typeof node !== 'object' || !node.type)
    return;
  visit(node);
  for (const key of CHILD_KEYS) {
    const child = node[key];
    if (Array.isArray(child))
      child.forEach(c => _walk(c, visit));
    else if (child && typeof child === 'object')
      _walk(child, visit);
  }
}

/** odd number of backslashes before the index */
function _isEscaped(source, index) {
  let count = 0;
  for (let i = index - 1; i >= 0 && source[i] === '\\'; i--)
    count++;
  return count % 2 === 1;
}

function _sort(issues) {
  return issues.sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1) || a.start - b.start);
}
