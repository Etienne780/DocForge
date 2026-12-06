// ─── Tag expressions ─────────────────────────────────────────────────────────
//
// Condition of a tag region (`<!-- tag: EXPR -->`) or of an entry (node.tagExpression):
//
//   expr    := and ( '||' and )*
//   and     := not ( '&&' not )*
//   not     := '!' not | primary
//   primary := NAME | '(' expr ')'
//
// NAME: [A-Za-z][A-Za-z0-9_-]*, compared lower-cased (`Intern` = `intern`).
// A name is true when it is one of the active tags.

const NAME_REGEX = /^[A-Za-z][A-Za-z0-9_-]*$/;
const NAME_START_REGEX = /[A-Za-z]/;
const NAME_CHAR_REGEX = /[A-Za-z0-9_-]/;

/**
 * Error codes of parseTagExpression (i18n: tags.expressionErrors.<code>).
 */
export const TAG_EXPRESSION_ERROR = Object.freeze({
  EMPTY:              'empty',             // nothing but whitespace
  INVALID_CHARACTER:  'invalidCharacter',  // a character that is no part of the syntax
  MISSING_OPERAND:    'missingOperand',    // `a &&`, `!`, `()`, `|| a`
  MISSING_OPERATOR:   'missingOperator',   // `a b`, `a (b)`
  MISSING_CLOSE:      'missingClose',      // `(a`
  UNEXPECTED_CLOSE:   'unexpectedClose',   // `a)`
});

/**
 * @typedef {{ type: 'name', name: string, start: number, end: number }
 *   | { type: 'not', operand: TagAst }
 *   | { type: 'and' | 'or', items: TagAst[] }} TagAst
 *   start / end: position of the name in the expression text (for rename / remove)
 */

/**
 * @typedef {Object} TagExpressionError
 * @property {string} code  - TAG_EXPRESSION_ERROR
 * @property {number} start - position in the expression text
 * @property {number} end
 */

/**
 * @typedef {Object} ParsedTagExpression
 * @property {TagAst|null} ast           - null if empty or invalid
 * @property {string[]} names            - lower-cased, unique, in order of appearance (also when invalid)
 * @property {TagExpressionError|null} error
 */

/**
 * @param {string} name
 * @returns {boolean}
 */
export function isValidTagName(name) {
  return typeof name === 'string' && NAME_REGEX.test(name);
}

/**
 * Lower-cased form a tag name is compared in.
 * @param {string} name
 * @returns {string}
 */
export function normalizeTagName(name) {
  return String(name ?? '').toLowerCase();
}

/**
 * @param {string} text
 * @returns {Array<{ type: string, value?: string, start: number, end: number }>}
 * @throws {TagExpressionError} on an invalid character
 */
function tokenize(text) {
  const tokens = [];
  let i = 0;

  while (i < text.length) {
    const char = text[i];

    if (/\s/.test(char)) {
      i++;
      continue;
    }

    if (NAME_START_REGEX.test(char)) {
      const start = i;
      while (i < text.length && NAME_CHAR_REGEX.test(text[i]))
        i++;
      tokens.push({ type: 'name', value: text.slice(start, i), start, end: i });
      continue;
    }

    const pair = text.slice(i, i + 2);
    if (pair === '&&' || pair === '||') {
      tokens.push({ type: pair, start: i, end: i + 2 });
      i += 2;
      continue;
    }

    if (char === '!' || char === '(' || char === ')') {
      tokens.push({ type: char, start: i, end: i + 1 });
      i++;
      continue;
    }

    throw { code: TAG_EXPRESSION_ERROR.INVALID_CHARACTER, start: i, end: i + 1 };
  }

  return tokens;
}

/**
 * Recursive descent parser over the tokens of one expression.
 */
class Parser {
  constructor(tokens, length) {
    this.tokens = tokens;
    this.pos = 0;
    this.length = length;
  }

  peek() {
    return this.tokens[this.pos] ?? null;
  }

  fail(code, token = this.peek()) {
    throw {
      code,
      start: token?.start ?? this.length,
      end: token?.end ?? this.length,
    };
  }

  parse() {
    const ast = this.parseOr();
    const rest = this.peek();
    if (rest) {
      this.fail(rest.type === ')' ? TAG_EXPRESSION_ERROR.UNEXPECTED_CLOSE : TAG_EXPRESSION_ERROR.MISSING_OPERATOR, rest);
    }
    return ast;
  }

  parseOr() {
    return this.parseList('||', 'or', () => this.parseAnd());
  }

  parseAnd() {
    return this.parseList('&&', 'and', () => this.parseNot());
  }

  parseList(operator, type, parseItem) {
    const items = [parseItem()];
    while (this.peek()?.type === operator) {
      this.pos++;
      items.push(parseItem());
    }
    return items.length === 1 ? items[0] : { type, items };
  }

  parseNot() {
    if (this.peek()?.type === '!') {
      this.pos++;
      return { type: 'not', operand: this.parseNot() };
    }
    return this.parsePrimary();
  }

  parsePrimary() {
    const token = this.peek();

    if (token?.type === 'name') {
      this.pos++;
      return { type: 'name', name: normalizeTagName(token.value), start: token.start, end: token.end };
    }

    if (token?.type === '(') {
      this.pos++;
      const inner = this.parseOr();
      if (this.peek()?.type !== ')')
        this.fail(this.peek() ? TAG_EXPRESSION_ERROR.MISSING_OPERATOR : TAG_EXPRESSION_ERROR.MISSING_CLOSE, this.peek() ?? token);
      this.pos++;
      return inner;
    }

    this.fail(TAG_EXPRESSION_ERROR.MISSING_OPERAND);
  }
}

/**
 * Parses a tag expression.
 * @param {string} text
 * @returns {ParsedTagExpression}
 */
export function parseTagExpression(text) {
  const source = String(text ?? '');
  const names = _collectNames(source);

  if (!source.trim())
    return { ast: null, names, error: { code: TAG_EXPRESSION_ERROR.EMPTY, start: 0, end: source.length } };

  try {
    const tokens = tokenize(source);
    const ast = new Parser(tokens, source.length).parse();
    return { ast, names, error: null };
  } catch (error) {
    if (!error || typeof error.code !== 'string')
      throw error;
    return { ast: null, names, error };
  }
}

/**
 * Names in the text, also when the expression is invalid (for completions / unknown tag checks).
 * @param {string} text
 * @returns {string[]}
 */
function _collectNames(text) {
  const names = new Set();
  for (const match of text.matchAll(/[A-Za-z][A-Za-z0-9_-]*/g)) {
    // only whole names (not the end of something like `1abc`)
    const before = text[match.index - 1];
    if (before && NAME_CHAR_REGEX.test(before))
      continue;
    names.add(normalizeTagName(match[0]));
  }
  return [...names];
}

// ─── Rewriting ──────────────────────────────────────────────────────────────

const PRECEDENCE = { or: 1, and: 2, not: 3, name: 4 };

/**
 * Writes an ast back as text, with parentheses only where they are needed.
 * @param {TagAst|null} ast
 * @returns {string} '' for null
 */
export function stringifyTagExpression(ast) {
  if (!ast)
    return '';

  const write = (node, parentPrecedence) => {
    const precedence = PRECEDENCE[node.type];
    let text;
    switch (node.type) {
      case 'name': text = node.name; break;
      case 'not':  text = `!${write(node.operand, precedence)}`; break;
      case 'and':  text = node.items.map(item => write(item, precedence)).join(' && '); break;
      case 'or':   text = node.items.map(item => write(item, precedence)).join(' || '); break;
      default:     text = '';
    }
    return precedence < parentPrecedence ? `(${text})` : text;
  };
  return write(ast, 0);
}

/**
 * Replaces a tag name in an expression (whole names, ignoring case). Works on invalid
 * expressions too, everything else of the text stays as it is.
 * @param {string} text
 * @param {string} oldName
 * @param {string} newName
 * @returns {string}
 */
export function renameTagInExpression(text, oldName, newName) {
  const source = String(text ?? '');
  const key = normalizeTagName(oldName);
  return source.replace(/[A-Za-z][A-Za-z0-9_-]*/g, (name, index) => {
    const before = source[index - 1];
    if (before && NAME_CHAR_REGEX.test(before))
      return name;
    return normalizeTagName(name) === key ? newName : name;
  });
}

/**
 * Takes a tag out of an expression, the rest stays valid:
 *   `a && del` -> `a`, `(del || b) && c` -> `b && c`, `!del` -> ''
 * Invalid expressions are returned unchanged.
 * @param {string} text
 * @param {string} name
 * @returns {{ text: string, changed: boolean }} text '' when no tag is left
 */
export function removeTagFromExpression(text, name) {
  const parsed = parseTagExpression(text);
  const key = normalizeTagName(name);
  if (parsed.error || !parsed.names.includes(key))
    return { text: String(text ?? ''), changed: false };

  const remove = (node) => {
    switch (node.type) {
      case 'name': return node.name === key ? null : node;
      case 'not': {
        const operand = remove(node.operand);
        return operand ? { type: 'not', operand } : null;
      }
      case 'and':
      case 'or': {
        const items = node.items.map(remove).filter(Boolean);
        if (!items.length)
          return null;
        return items.length === 1 ? items[0] : { type: node.type, items };
      }
      default: return null;
    }
  };

  return { text: stringifyTagExpression(remove(parsed.ast)), changed: true };
}

/**
 * Turns a list / set of tag names into the set evaluateTagExpression expects.
 * @param {Iterable<string>|null|undefined} tags
 * @returns {Set<string>}
 */
export function toActiveTagSet(tags) {
  if (tags instanceof Set && [...tags].every(tag => tag === normalizeTagName(tag)))
    return tags;
  return new Set([...(tags ?? [])].map(normalizeTagName));
}

/**
 * @param {TagAst|null} ast
 * @param {Set<string>|Iterable<string>} activeTags - lower-cased names (see toActiveTagSet)
 * @returns {boolean} false for a missing ast (empty / invalid expression)
 */
export function evaluateTagExpression(ast, activeTags) {
  if (!ast)
    return false;

  const active = toActiveTagSet(activeTags);
  const evaluate = (node) => {
    switch (node.type) {
      case 'name': return active.has(node.name);
      case 'not':  return !evaluate(node.operand);
      case 'and':  return node.items.every(evaluate);
      case 'or':   return node.items.some(evaluate);
      default:     return false;
    }
  };
  return evaluate(ast);
}
