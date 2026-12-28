import { RegExpParser } from '@eslint-community/regexpp';

/**
 * RegexEngine - own backtracking interpreter over the syntax tree of @eslint-community/regexpp,
 * with the semantics of JavaScript without the u flag (flag i optional). It records every step,
 * for the step debugger of the regex editor. The match display of the editor always uses the real
 * engine; this one only explains how it gets there.
 *
 * One run = one attempt at one position (like the lexer: lastIndex = pos, match.index === pos).
 *
 * Semantics (ECMAScript RegExp, Annex B):
 * - chars compared by code unit, with i through Canonicalize (toUpperCase, no mapping of
 *   non-ASCII to ASCII); classes and escape sets are tested with the real engine on one char,
 *   so their meaning is exactly the one of JS
 * - quantifiers like RepeatMatcher: captures inside are cleared per iteration, an empty iteration
 *   after the minimum fails (no endless loop)
 * - lookaheads are atomic, captures of a positive one are kept
 * - back-reference to a group that didn't take part matches empty
 * - lookbehind simplified: for p = pos down to 0 the content is matched forward from p and has to
 *   end exactly at pos. Matches or not like JS; captures inside can differ in special cases (JS
 *   matches it backwards).
 *
 * Not supported (unsupported is set): modifiers like (?i:...).
 */

const parser = new RegExpParser();

export const MAX_STEPS = 100000;

/**
 * @typedef {Object} RegexStep
 * @property {'match'|'fail'|'backtrack'|'enter-group'|'exit-group'|'success'|'failure'} kind
 * @property {number} start  - node in the pattern
 * @property {number} end
 * @property {number} from   - text position before the step (exit-group: start of the group)
 * @property {number} pos    - text position after the step
 * @property {Array<[number, number]|null>} captures - per group (index 0 = group 1), after the step
 */

/**
 * @typedef {Object} RegexRun
 * @property {boolean} ok           - pattern parsed and supported
 * @property {string|null} unsupported - why not (ok false)
 * @property {boolean} matched
 * @property {number} start
 * @property {number} end
 * @property {Array<[number, number]|null>} captures
 * @property {RegexStep[]} steps
 * @property {boolean} limitHit     - stopped after maxSteps (catastrophic backtracking?)
 * @property {boolean} hasLookbehind
 * @property {{ pos: number, start: number, end: number }|null} furthest - furthest text position a node matched to
 */

/**
 * @param {string} source
 * @param {string} text  - one line
 * @param {number} pos   - start position
 * @param {Object} [options]
 * @param {boolean} [options.ignoreCase]
 * @param {number} [options.maxSteps]
 * @param {boolean} [options.record] - false: no step list (tests)
 * @returns {RegexRun}
 */
export function runRegex(source, text, pos, { ignoreCase = false, maxSteps = MAX_STEPS, record = true } = {}) {
  const empty = { matched: false, start: pos, end: pos, captures: [], steps: [], limitHit: false, hasLookbehind: false, furthest: null };
  let pattern;
  try {
    pattern = parser.parsePattern(source ?? '', 0, (source ?? '').length, { unicode: false });
    new RegExp(source ?? '', ignoreCase ? 'i' : '');
  } catch (error) {
    return { ok: false, unsupported: error.message, ...empty };
  }
  const info = _analyze(pattern);
  if (info.unsupported)
    return { ok: false, unsupported: info.unsupported, ...empty };

  const engine = new Engine(text, info, { ignoreCase, maxSteps, record });
  return { ok: true, unsupported: null, hasLookbehind: info.hasLookbehind, ...engine.run(pattern, pos) };
}

// ─── Analysis ───────────────────────────────────────────────────────────────

/** group numbers, groups inside every quantifier, unsupported constructs */
function _analyze(pattern) {
  const groups = [];
  const names = new Map();
  let unsupported = null;
  let hasLookbehind = false;
  _walk(pattern, node => {
    if (node.type === 'CapturingGroup')
      groups.push(node);
    if (node.type === 'Group' && node.modifiers)
      unsupported = 'modifiers';
    if (node.type === 'Assertion' && node.kind === 'lookbehind')
      hasLookbehind = true;
  });
  groups.sort((a, b) => a.start - b.start);
  const groupIndex = new Map(groups.map((group, index) => [group, index]));
  groups.forEach((group, index) => {
    if (group.name) {
      if (!names.has(group.name))
        names.set(group.name, []);
      names.get(group.name).push(index);
    }
  });

  // groups inside each quantifier: cleared at the start of every iteration
  const innerGroups = new Map();
  _walk(pattern, node => {
    if (node.type !== 'Quantifier')
      return;
    const inner = [];
    _walk(node.element, child => {
      if (child.type === 'CapturingGroup')
        inner.push(groupIndex.get(child));
    });
    innerGroups.set(node, inner);
  });

  return { groupCount: groups.length, groupIndex, names, innerGroups, unsupported, hasLookbehind };
}

function _walk(node, visit) {
  if (!node || typeof node !== 'object' || !node.type)
    return;
  visit(node);
  for (const key of ['alternatives', 'elements', 'element']) {
    const child = node[key];
    if (Array.isArray(child))
      child.forEach(c => _walk(c, visit));
    else if (child && typeof child === 'object')
      _walk(child, visit);
  }
}

// ─── Engine ─────────────────────────────────────────────────────────────────

class LimitError extends Error {}

const isWordChar = c => (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95;

/** ECMAScript Canonicalize without u: toUpperCase, kept if not one char or non-ASCII -> ASCII */
function canonicalize(code) {
  const upper = String.fromCharCode(code).toUpperCase();
  if (upper.length !== 1)
    return code;
  const result = upper.charCodeAt(0);
  return code >= 128 && result < 128 ? code : result;
}

class Engine {
  constructor(text, info, { ignoreCase, maxSteps, record }) {
    this.text = text;
    this.info = info;
    this.ignoreCase = ignoreCase;
    this.maxSteps = maxSteps;
    this.record = record;
    this.count = 0;
    this.steps = [];
    this.furthest = null;
    this.testers = new Map();
  }

  run(pattern, pos) {
    const captures = new Array(this.info.groupCount).fill(null);
    let result = null;
    let limitHit = false;
    try {
      result = this.alternatives(pattern, pos, captures, (end, caps) => ({ end, caps }));
    } catch (error) {
      // too many steps, or a recursion too deep for the stack (very long line)
      if (!(error instanceof LimitError) && !(error instanceof RangeError))
        throw error;
      limitHit = true;
    }

    const finalCaps = result?.caps ?? captures;
    if (this.record)
      this.steps.push({ kind: result ? 'success' : 'failure', start: pattern.start, end: pattern.end, from: pos, pos: result?.end ?? pos, captures: finalCaps });
    return {
      matched: !!result,
      start: pos,
      end: result?.end ?? pos,
      captures: result ? result.caps : [],
      steps: this.steps,
      limitHit,
      furthest: this.furthest,
    };
  }

  step(kind, node, from, pos, captures) {
    if (++this.count > this.maxSteps)
      throw new LimitError();
    if (kind === 'match' && (!this.furthest || pos > this.furthest.pos))
      this.furthest = { pos, start: node.start, end: node.end };
    if (this.record)
      this.steps.push({ kind, start: node.start, end: node.end, from, pos, captures });
  }

  // ─── Structure ──────────────────────────────────────────────────────────

  /** the alternatives of a pattern / group / lookaround, in order */
  alternatives(node, pos, caps, k) {
    for (let i = 0; i < node.alternatives.length; i++) {
      if (i > 0)
        this.step('backtrack', node.alternatives[i], pos, pos, caps);
      const result = this.sequence(node.alternatives[i].elements, 0, pos, caps, k);
      if (result)
        return result;
    }
    return null;
  }

  sequence(elements, index, pos, caps, k) {
    if (index === elements.length)
      return k(pos, caps);
    return this.node(elements[index], pos, caps, (next, nextCaps) => this.sequence(elements, index + 1, next, nextCaps, k));
  }

  node(node, pos, caps, k) {
    switch (node.type) {
      case 'Character':
        return this.char(node, pos, caps, k, this.equals(node.value, this.text.charCodeAt(pos)));
      case 'CharacterSet':
      case 'CharacterClass':
        return this.char(node, pos, caps, k, pos < this.text.length && this.tester(node)(this.text[pos]));
      case 'Group':
        return this.alternatives(node, pos, caps, k);
      case 'CapturingGroup':
        return this.capture(node, pos, caps, k);
      case 'Quantifier':
        return this.repeat(node, node.min, node.max, pos, caps, k);
      case 'Assertion':
        return this.assertion(node, pos, caps, k);
      case 'Backreference':
        return this.backreference(node, pos, caps, k);
      default:
        this.step('fail', node, pos, pos, caps);
        return null;
    }
  }

  // ─── Chars ──────────────────────────────────────────────────────────────

  char(node, pos, caps, k, ok) {
    if (!ok || pos >= this.text.length) {
      this.step('fail', node, pos, pos, caps);
      return null;
    }
    this.step('match', node, pos, pos + 1, caps);
    return k(pos + 1, caps);
  }

  equals(a, b) {
    if (Number.isNaN(b))
      return false;
    return a === b || (this.ignoreCase && canonicalize(a) === canonicalize(b));
  }

  /** class / escape set / dot tested with the real engine on one code unit */
  tester(node) {
    let test = this.testers.get(node);
    if (!test) {
      const regex = new RegExp(`^(?:${node.raw})$`, this.ignoreCase ? 'i' : '');
      test = char => regex.test(char);
      this.testers.set(node, test);
    }
    return test;
  }

  // ─── Groups ─────────────────────────────────────────────────────────────

  capture(node, pos, caps, k) {
    this.step('enter-group', node, pos, pos, caps);
    const index = this.info.groupIndex.get(node);
    return this.alternatives(node, pos, caps, (end, inner) => {
      const next = inner.slice();
      next[index] = [pos, end];
      // from = start of the group: the step covers its captured text
      this.step('exit-group', node, pos, end, next);
      return k(end, next);
    });
  }

  /** RepeatMatcher of the spec */
  repeat(node, min, max, pos, caps, k) {
    if (max === 0)
      return k(pos, caps);

    const inner = this.info.innerGroups.get(node);
    let cleared = caps;
    if (inner.length) {
      cleared = caps.slice();
      inner.forEach(index => { cleared[index] = null; });
    }
    const again = (end, next) => {
      // an empty iteration after the minimum ends the loop (it fails here)
      if (min === 0 && end === pos)
        return null;
      return this.repeat(node, min === 0 ? 0 : min - 1, max === Infinity ? Infinity : max - 1, end, next, k);
    };

    if (min > 0)
      return this.node(node.element, pos, cleared, again);

    if (node.greedy) {
      const result = this.node(node.element, pos, cleared, again);
      if (result)
        return result;
      this.step('backtrack', node, pos, pos, caps);
      return k(pos, caps);
    }
    const result = k(pos, caps);
    if (result)
      return result;
    this.step('backtrack', node, pos, pos, caps);
    return this.node(node.element, pos, cleared, again);
  }

  // ─── Assertions ─────────────────────────────────────────────────────────

  assertion(node, pos, caps, k) {
    let ok;
    switch (node.kind) {
      case 'start':
        ok = pos === 0;
        break;
      case 'end':
        ok = pos === this.text.length;
        break;
      case 'word': {
        const before = pos > 0 && isWordChar(this.text.charCodeAt(pos - 1));
        const after = pos < this.text.length && isWordChar(this.text.charCodeAt(pos));
        ok = (before !== after) !== node.negate;
        break;
      }
      case 'lookahead':
        return this.lookaround(node, pos, caps, k, () =>
          this.alternatives(node, pos, caps, (end, next) => ({ end, caps: next })));
      case 'lookbehind':
        return this.lookaround(node, pos, caps, k, () => {
          for (let from = pos; from >= 0; from--) {
            const result = this.alternatives(node, from, caps, (end, next) => (end === pos ? { end, caps: next } : null));
            if (result)
              return result;
          }
          return null;
        });
    }
    this.step(ok ? 'match' : 'fail', node, pos, pos, caps);
    return ok ? k(pos, caps) : null;
  }

  /** atomic: the content is matched once; positive keeps its captures, negative none */
  lookaround(node, pos, caps, k, matchContent) {
    this.step('enter-group', node, pos, pos, caps);
    const result = matchContent();
    const ok = !!result !== node.negate;
    const next = ok && !node.negate ? result.caps : caps;
    this.step(ok ? 'match' : 'fail', node, pos, pos, next);
    return ok ? k(pos, next) : null;
  }

  backreference(node, pos, caps, k) {
    const indices = node.ambiguous
      ? this.info.names.get(node.ref) ?? []
      : [this.info.groupIndex.get(node.resolved)];
    const range = indices.map(index => caps[index]).find(Boolean) ?? null;
    if (!range) {
      // a group that didn't take part: matches empty
      this.step('match', node, pos, pos, caps);
      return k(pos, caps);
    }
    const length = range[1] - range[0];
    let ok = pos + length <= this.text.length;
    for (let i = 0; ok && i < length; i++)
      ok = this.equals(this.text.charCodeAt(range[0] + i), this.text.charCodeAt(pos + i));
    this.step(ok ? 'match' : 'fail', node, pos, ok ? pos + length : pos, caps);
    return ok ? k(pos + length, caps) : null;
  }
}
