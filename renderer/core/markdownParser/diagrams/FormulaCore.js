// ─── Formulas (complexity, plot) ──────────────────────────────────────────────
// Own parser (recursive descent) to a tree that is evaluated; no eval / new Function (CSP).
// Precedence, strongest first: ( … ), functions (`log n` = log(n): without brackets the next term,
// e.g. `sin x^2` = sin(x^2)), `!` (factorial), `^` (right to left: 2^3^2 = 2^9), sign (-x^2 = -(x^2)),
// * / and implicit multiplication (2n, n log n, 2(x+1), left to right: 8/2*4 = 16), + -.
// Values outside the domain (log(0), sqrt(-1), 1/0) evaluate to NaN / ±Infinity: a gap, no error.
// Own functions (plot: other functions of the block) take one value, built-in names win.

const NUMBER_REGEX = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i;
const NAME_REGEX = /^[A-Za-z_]\w*/;
export const FORMULA_CONSTANTS = { pi: Math.PI, e: Math.E };

/** Functions: number of values and the computation (log: base from the options). */
const FUNCTIONS = {
  log: { count: 1, fn: (v, base) => Math.log(v) / Math.log(base) },
  log2: { count: 1, fn: Math.log2 },
  ln: { count: 1, fn: Math.log },
  sqrt: { count: 1, fn: Math.sqrt },
  abs: { count: 1, fn: Math.abs },
  exp: { count: 1, fn: Math.exp },
  sin: { count: 1, fn: Math.sin },
  cos: { count: 1, fn: Math.cos },
  tan: { count: 1, fn: Math.tan },
  floor: { count: 1, fn: Math.floor },
  ceil: { count: 1, fn: Math.ceil },
  min: { count: 2, fn: Math.min },
  max: { count: 2, fn: Math.max },
};
export const FORMULA_FUNCTIONS = Object.keys(FUNCTIONS);

/** Factorial for all real values ≥ 0 (gamma(v + 1), Lanczos), so curves stay smooth. */
function factorial(v) {
  if (v < 0 && Number.isInteger(v))
    return NaN;
  if (Number.isInteger(v) && v <= 170) {
    let result = 1;
    for (let i = 2; i <= v; i++)
      result *= i;
    return result;
  }
  return gamma(v + 1);
}

const LANCZOS = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];

function gamma(z) {
  if (z < 0.5)
    return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  z -= 1;
  let a = 0.99999999999980993;
  const t = z + 7.5;
  LANCZOS.forEach((c, i) => { a += c / (z + i + 1); });
  return Math.sqrt(2 * Math.PI) * t ** (z + 0.5) * Math.exp(-t) * a;
}

/**
 * Tokens of a formula: { type: 'number'|'name'|'op'|'end', text, at (index in the text) }.
 * @returns {{ tokens: Object[], error: Object|null }}
 */
function lex(text) {
  const tokens = [];
  let at = 0;
  while (at < text.length) {
    const rest = text.slice(at);
    const space = rest.match(/^\s+/);
    if (space) {
      at += space[0].length;
      continue;
    }
    const number = rest.match(NUMBER_REGEX);
    if (number) {
      tokens.push({ type: 'number', text: number[0], at });
      at += number[0].length;
      continue;
    }
    const name = rest.match(NAME_REGEX);
    if (name) {
      tokens.push({ type: 'name', text: name[0], at });
      at += name[0].length;
      continue;
    }
    if ('+-*/^!(),'.includes(rest[0])) {
      tokens.push({ type: 'op', text: rest[0], at });
      at += 1;
      continue;
    }
    return { tokens, error: { key: 'formulaSyntax', at, vars: { token: rest[0] } } };
  }
  tokens.push({ type: 'end', text: '', at: text.length });
  return { tokens, error: null };
}

class FormulaError extends Error {
  constructor(key, at, vars = {}) {
    super(key);
    Object.assign(this, { key, at, vars });
  }
}

/**
 * Parses a formula.
 * @param {string} text
 * @param {{ variable?: string|null, functions?: string[] }} [options] - variable: the one name besides the constants (null: none);
 *   functions: own functions with one value, evaluated through `calls` of evaluateFormula
 * @returns {{ tree: Object|null, error: { key, at (index in the text), vars }|null }}
 */
export function parseFormula(text, { variable = 'x', functions = [] } = {}) {
  if (!text.trim())
    return { tree: null, error: { key: 'formulaEmpty', at: 0, vars: {} } };
  const { tokens, error } = lex(text);
  if (error)
    return { tree: null, error };
  let i = 0;
  const peek = () => tokens[i];
  const next = () => tokens[i++];
  const isOp = (token, op) => token.type === 'op' && token.text === op;
  // a term can start here: number, name, (
  const startsTerm = token => token.type === 'number' || token.type === 'name' || isOp(token, '(');

  const expression = () => {
    let left = term();
    while (isOp(peek(), '+') || isOp(peek(), '-')) {
      const op = next().text;
      left = { op, args: [left, term()] };
    }
    return left;
  };
  const term = () => {
    let left = unary();
    for (;;) {
      if (isOp(peek(), '*') || isOp(peek(), '/')) {
        const op = next().text;
        left = { op, args: [left, unary()] };
      } else if (startsTerm(peek())) {
        left = { op: '*', args: [left, power()] };
      } else {
        return left;
      }
    }
  };
  const unary = () => {
    if (isOp(peek(), '-')) {
      next();
      return { op: 'neg', args: [unary()] };
    }
    if (isOp(peek(), '+')) {
      next();
      return unary();
    }
    return power();
  };
  const power = () => {
    const base = postfix();
    if (isOp(peek(), '^')) {
      next();
      return { op: '^', args: [base, unary()] };
    }
    return base;
  };
  const postfix = () => {
    let value = primary();
    while (isOp(peek(), '!')) {
      next();
      value = { op: '!', args: [value] };
    }
    return value;
  };
  const primary = () => {
    const token = next();
    if (token.type === 'number')
      return { value: Number(token.text) };
    if (isOp(token, '(')) {
      const inner = expression();
      if (!isOp(peek(), ')'))
        throw new FormulaError('formulaParen', token.at);
      next();
      return inner;
    }
    if (token.type === 'name') {
      const own = !FUNCTIONS[token.text] && functions.includes(token.text);
      if (FUNCTIONS[token.text] || own) {
        const count = own ? 1 : FUNCTIONS[token.text].count;
        let args;
        if (isOp(peek(), '(')) {
          const open = next();
          args = [expression()];
          while (isOp(peek(), ',')) {
            next();
            args.push(expression());
          }
          if (!isOp(peek(), ')'))
            throw new FormulaError('formulaParen', open.at);
          next();
        } else {
          // without brackets: the next term (log n, sin x^2, abs -3)
          if (!startsTerm(peek()) && !isOp(peek(), '-'))
            throw new FormulaError('formulaArgs', token.at, { name: token.text, count });
          args = [unary()];
        }
        if (args.length !== count)
          throw new FormulaError('formulaArgs', token.at, { name: token.text, count });
        return own ? { call: token.text, args } : { fn: token.text, args };
      }
      if (token.text in FORMULA_CONSTANTS)
        return { value: FORMULA_CONSTANTS[token.text] };
      if (token.text === variable)
        return { variable: true };
      throw new FormulaError('formulaUnknown', token.at, { name: token.text, variable: variable ?? '' });
    }
    if (token.type === 'end')
      throw new FormulaError('formulaEnd', token.at);
    if (isOp(token, ')'))
      throw new FormulaError('formulaClose', token.at);
    throw new FormulaError('formulaSyntax', token.at, { token: token.text });
  };

  try {
    const tree = expression();
    const rest = peek();
    if (rest.type !== 'end')
      throw isOp(rest, ')') ? new FormulaError('formulaClose', rest.at) : new FormulaError('formulaSyntax', rest.at, { token: rest.text });
    return { tree, error: null };
  } catch (failure) {
    if (failure instanceof FormulaError)
      return { tree: null, error: { key: failure.key, at: failure.at, vars: failure.vars } };
    throw failure;
  }
}

/**
 * Value of a parsed formula.
 * @param {Object} tree - from parseFormula
 * @param {number} value - of the variable
 * @param {number} [logBase] - base of `log`
 * @param {Object<string, (value: number) => number>} [calls] - own functions by name
 * @returns {number} NaN / ±Infinity outside the domain
 */
export function evaluateFormula(tree, value, logBase = 10, calls = {}) {
  const run = node => {
    if ('value' in node)
      return node.value;
    if (node.variable)
      return value;
    const args = node.args.map(run);
    if (node.call)
      return calls[node.call] ? calls[node.call](args[0]) : NaN;
    if (node.fn)
      return node.fn === 'log' ? FUNCTIONS.log.fn(args[0], logBase) : FUNCTIONS[node.fn].fn(...args);
    switch (node.op) {
      case '+': return args[0] + args[1];
      case '-': return args[0] - args[1];
      case '*': return args[0] * args[1];
      case '/': return args[1] === 0 ? NaN : args[0] / args[1];
      case '^': return args[0] ** args[1];
      case 'neg': return -args[0];
      case '!': return factorial(args[0]);
      default: return NaN;
    }
  };
  return run(tree);
}

/** Names of the own functions a tree calls. */
export function formulaCalls(tree) {
  const names = new Set();
  const walk = node => {
    if (node.call)
      names.add(node.call);
    node.args?.forEach(walk);
  };
  walk(tree);
  return names;
}

/** A formula without variable as a number (property values like x=-pi..pi), null if it isn't one. */
export function constantValue(text) {
  const { tree, error } = parseFormula(String(text), { variable: null });
  if (error)
    return null;
  const value = evaluateFormula(tree, 0);
  return Number.isFinite(value) ? value : null;
}

/** `from..to` with from < to (both may be formulas without variable), null if it isn't one. */
export function rangeValue(text) {
  const at = typeof text === 'string' ? text.indexOf('..') : -1;
  if (at < 0)
    return null;
  const from = constantValue(text.slice(0, at));
  const to = constantValue(text.slice(at + 2));
  // the span must be a number too (-1e308..1e308 is not)
  return from !== null && to !== null && from < to && Number.isFinite(to - from) ? { from, to } : null;
}

/**
 * Error of a formula in a line as a diagram error, the column counted in the line.
 * @param {{ key, at, vars }} error - from parseFormula
 * @param {number} line
 * @param {number} offset - index of the formula in the line
 */
export const formulaLineError = (error, line, offset) => ({ line, key: error.key, vars: { ...error.vars, col: offset + error.at + 1 } });

/**
 * Highlighting tokens of a formula (DiagramSyntax tokens: their texts joined are the text): built-in functions
 * 'name', constants 'number', variable plain; other names 'keyword' with ownFunctions (calls), else plain.
 * @param {string} text
 * @param {{ variable?: string, ownFunctions?: boolean }} [options]
 */
export function tokenizeFormula(text, { variable = 'x', ownFunctions = false } = {}) {
  const tokens = [];
  let at = 0;
  while (at < text.length) {
    const rest = text.slice(at);
    const match = rest.match(/^\s+/) ?? rest.match(NUMBER_REGEX) ?? rest.match(NAME_REGEX);
    const part = match ? match[0] : rest[0];
    let type = null;
    if (/^\s/.test(part))
      type = null;
    else if (/^[\d.]/.test(part))
      type = 'number';
    else if (NAME_REGEX.test(part))
      type = FUNCTIONS[part] ? 'name' : part in FORMULA_CONSTANTS ? 'number' : part !== variable && ownFunctions ? 'keyword' : null;
    else
      type = 'operator';
    tokens.push([type, part]);
    at += part.length;
  }
  return tokens;
}
