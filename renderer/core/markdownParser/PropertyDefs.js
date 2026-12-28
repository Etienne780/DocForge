import { t } from '@core/i18n/I18n.js';

// Property definitions: one object per property with everything about it. The parser module that reads a
// property defines it next to that code; the property check (PropertyCheck.js, DiagramCore.js), the
// completions of the doc editor and the diagram editor are built from it, PropertyValidator.js checks
// in dev builds that its texts exist.

/**
 * @typedef {Object} PropertyDef
 * @property {string} name
 * @property {string[]|(() => string[])} [values] - the values it takes (with hasValue / valid: only suggestions)
 * @property {boolean} [hasValue] - takes any value (`name=…`), checked by `valid` if given
 * @property {boolean} [list] - a comma list of `values` (e.g. hover=row,col)
 * @property {(value: string) => boolean} [valid] - checks a value instead of `values` (best: the parser's own function)
 * @property {boolean} [flag] - may stand without value (default: when it takes no value at all)
 * @property {(props: Object) => boolean} [when] - only has an effect with these other properties (e.g. donut only for type=pie)
 * @property {{ grow?: boolean, range?: string }} [form] - diagram editor: wide text field / shares a "from … to" row
 */

/** @returns {string[]|null} */
export const getPropertyValues = def => (typeof def.values === 'function' ? def.values() : def.values) ?? null;

const takesValue = def => Boolean(def.values || def.hasValue || def.valid);

/** May be written without value. */
export const isFlagProperty = def => def.flag ?? !takesValue(def);

/**
 * Field of the diagram editor: check (no value), select (only fixed values) or text.
 * @returns {'check'|'select'|'text'}
 */
export function getPropertyFieldType(def) {
  if (!takesValue(def))
    return 'check';
  return def.values && !def.hasValue && !def.valid && !def.list ? 'select' : 'text';
}

/**
 * Problem of a value, null if it is fine.
 * @param {PropertyDef} def
 * @param {string|true} value - true: written without value
 * @returns {{ kind: 'needsValue'|'noValue'|'invalid', value?: string, values?: string[]|null, similar?: string|null }|null}
 */
export function checkPropertyValue(def, value) {
  if (value === true)
    return isFlagProperty(def) ? null : { kind: 'needsValue' };
  if (!takesValue(def))
    return { kind: 'noValue' };

  const values = getPropertyValues(def);
  // numbers: no "did you mean" (95 is no typo of 55)
  const invalid = wrong => ({
    kind: 'invalid', value: wrong, values: def.hasValue || def.valid ? null : values,
    similar: values && !/^-?\d/.test(wrong) ? findSimilarName(wrong, values) : null,
  });
  if (def.valid)
    return def.valid(value) ? null : invalid(value);
  if (def.hasValue)
    return null;
  const wrong = (def.list ? value.split(',').map(part => part.trim()) : [value]).find(part => !values.includes(part));
  return wrong === undefined ? null : invalid(wrong);
}

/**
 * @typedef {Object} PropertyIssue
 * @property {string} name
 * @property {'unknown'|'unused'|'needsValue'|'noValue'|'invalid'} kind
 * @property {string} [value]
 * @property {string[]|null} [values] - the possible values (invalid, fixed values only)
 * @property {string|null} [similar] - the name / value probably meant
 */

/**
 * Properties without effect: unknown names, `when` false, missing / needless / invalid values.
 * @param {Object<string, string|true>} props
 * @param {PropertyDef[]} defs
 * @param {{ skip?: string[] }} [options] - names that are reported otherwise
 * @returns {PropertyIssue[]}
 */
export function findPropertyIssues(props, defs, { skip = [] } = {}) {
  const byName = new Map(defs.map(def => [def.name, def]));
  const issues = [];
  for (const [name, value] of Object.entries(props)) {
    if (skip.includes(name))
      continue;
    const def = byName.get(name);
    if (!def)
      issues.push({ name, kind: 'unknown', similar: findSimilarName(name, [...byName.keys()]) });
    else if (def.when && !def.when(props))
      issues.push({ name, kind: 'unused' });
    else {
      const issue = checkPropertyValue(def, value);
      if (issue)
        issues.push({ name, ...issue });
    }
  }
  return issues;
}

/**
 * UI text of an issue.
 * @param {PropertyIssue} issue
 * @param {string} element - key of structure.problems.elements (code, table, diagram, …)
 * @returns {string}
 */
export function formatPropertyIssue({ name, kind, value, values, similar }, element) {
  const key = kind === 'invalid' ? (similar ? 'invalidSimilar' : values ? 'invalidValues' : 'invalid')
    : kind === 'unknown' && similar ? 'unknownSimilar'
    : kind;
  return t(`structure.problems.${key}`, {
    name, value, similar, values: values?.join(', '), element: t(`structure.problems.elements.${element}`),
  });
}

// ─── Similar names ───────────────────────────────────────────────────────────

/**
 * Longest run of equal characters in a row that both texts share.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
function longestCommonRun(a, b) {
  let best = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      let length = 0;
      while (a[i + length] !== undefined && a[i + length] === b[j + length])
        length++;
      best = Math.max(best, length);
    }
  }
  return best;
}

/** Characters to insert, delete, replace or swap with their neighbour to turn a into b. */
function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++)
    d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/**
 * The known name an unknown one probably meant (typo): few characters different, or a long run of
 * characters in a row in common (at least 3 and 60 % of the shorter name).
 * @param {string} name
 * @param {string[]} candidates
 * @returns {string|null}
 */
export function findSimilarName(name, candidates) {
  const lower = name.toLowerCase();
  let best = null;
  let bestScore = -Infinity;
  for (const candidate of new Set(candidates)) {
    const other = candidate.toLowerCase();
    const shorter = Math.min(lower.length, other.length);
    const distance = editDistance(lower, other);
    const run = longestCommonRun(lower, other);
    const isTypo = distance <= (shorter >= 5 ? 2 : 1) && distance < shorter;
    if (!isTypo && !(run >= 3 && run >= shorter * 0.6))
      continue;
    const score = run - distance;
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

