import { t } from '@core/i18n/I18n.js';
import { normalizeLineEndings } from '@common/Common.js';
import { matchPropertyBlock, parsePropertyBlock, getFencedCodeLines, markComments } from './Properties.js';
import { findPropertyIssues, formatPropertyIssue } from './PropertyDefs.js';
import { findEmbedsInLine, resolveEmbedSourceType } from './Embeds.js';
import { getEmbedTypeProperties, getAllEmbedProperties, getEmbedTypeLabel } from './EmbedTypes.js';
import { ELEMENT_PROPERTIES, getPropertyElement } from './PropertyElements.js';

// Properties without effect in an entry, for the console: names an element doesn't know (with the
// probably meant one), missing or invalid values, embed properties its preview type doesn't use,
// col / row / cell entries outside tables, property blocks above no element with properties and blocks
// that can't be read (they stay text).
// Diagram blocks are checked by their type (DiagramCheck.js).

// also matches code without properties, so `{name}` in one code span isn't taken as those of the next (as in the parser)
const INLINE_CODE_REGEX = /(\{[^{}\n]*\})?(`+)[^\n]*?\2(?!`)/g;

// what makes an unreadable {...} a property block and not just text: `name=value` or `col 1:`
const PROPERTY_HINT_REGEX = /(?:^|[\s;])(?:[a-zA-Z][\w-]*=\S|(?:col|row|cell)[ \t]+\d[\d ,-]*:)/;
const TARGET_IN_ENTRY_REGEX = /\s((?:col|row|cell)[ \t]+\d[\d ,-]*?)[ \t]*:/;

/**
 * @param {string} content - Markdown of an entry
 * @param {Object} [project] - resolves the preview type of embeds (without: all embed properties count)
 * @returns {import('@data/ConsoleManager.js').ConsoleProblem[]}
 */
export function findPropertyProblems(content, project = null) {
  if (!content || !content.includes('{'))
    return [];

  // comments as the parser sees them: <!-- {...} --> on its own lines is a property block, other comments
  // go, lines that only held them are dropped; lineMap: line in the entry of every line that is left
  const lines = [];
  const lineMap = [];
  markComments(normalizeLineEndings(content)).split('\n').forEach((line, i) => {
    if (line.includes('\x02') && /^[ \t\x02]*$/.test(line))
      return;
    lines.push(line.replace(/\x02/g, ''));
    lineMap.push(i);
  });
  const skipped = getFencedCodeLines(lines.join('\n'));

  const problems = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (skipped.has(i) || !line.includes('{'))
      continue;

    const block = /^[ \t]*\{/.test(line) ? matchPropertyBlock(lines, i) : null;
    if (block) {
      _checkBlock(lines, i, block, project, problems);
      i = block.end;
      continue;
    }
    const unreadable = _findUnreadableBlock(lines, i);
    if (unreadable) {
      problems.push(unreadable.problem);
      i = unreadable.end;
      continue;
    }

    for (const embed of findEmbedsInLine(line).filter(embed => embed.propsText))
      _checkEmbed(embed, embed.props, embed.props, project, () => i + 1, problems);
    for (const [, propsText] of line.matchAll(INLINE_CODE_REGEX)) {
      const properties = propsText ? parsePropertyBlock(propsText.slice(1, -1)) : null;
      if (properties)
        _checkProps(properties.props, ELEMENT_PROPERTIES.inlineCode, 'inlineCode', () => i + 1, problems);
    }
  }
  return problems.map(problem => ({ ...problem, line: lineMap[problem.line - 1] + 1 }));
}

/**
 * A block (on one or several lines) that looks like properties but has a mistake.
 * @returns {{ end: number, problem: import('@data/ConsoleManager.js').ConsoleProblem }|null}
 */
function _findUnreadableBlock(lines, start) {
  const single = lines[start].match(/^[ \t]*\{(.*)\}[ \t]*$/);
  let end = start;
  if (!single) {
    if (!/^[ \t]*\{[ \t]*$/.test(lines[start]))
      return null;
    do {
      end++;
      if (end >= lines.length || !lines[end].trim())
        return null;
    } while (!/^[ \t]*\}[ \t]*$/.test(lines[end]));
  }

  const rows = single ? [single[1]] : lines.slice(start + 1, end);
  // quoted values can hold anything: same length, so the positions stay
  const plain = rows.map(row => row.replace(/"[^"]*"/g, text => `"${'_'.repeat(text.length - 2)}"`));
  if (!plain.some(row => PROPERTY_HINT_REGEX.test(row)))
    return null;

  for (let i = 0; i < rows.length; i++) {
    let from = 0;
    for (const part of plain[i].split(';')) {
      const entry = rows[i].slice(from, from + part.length).trim();
      from += part.length + 1;
      if (!entry || parsePropertyBlock(entry))
        continue;
      const target = part.trim().match(TARGET_IN_ENTRY_REGEX);
      const message = target
        ? t('structure.problems.missingSeparator', { entry: target[1] })
        : t('structure.problems.unreadable', { entry });
      return { end, problem: { severity: 'warning', message, line: start + (single ? 0 : i + 1) + 1 } };
    }
  }
  return null;
}

function _checkBlock(lines, start, block, project, problems) {
  const element = getPropertyElement(lines[block.end + 1]);
  if (element?.type === 'diagram')
    return;
  if (!element) {
    problems.push({ severity: 'warning', message: t('structure.problems.noElement'), line: start + 1 });
    return;
  }

  // 1-based line of the block where a name is written
  const lineOf = name => {
    const regex = new RegExp(`(^|[\\s{;:])${name}(?=[=\\s;}]|$)`);
    for (let i = start; i <= block.end; i++) {
      if (regex.test(lines[i]))
        return i + 1;
    }
    return start + 1;
  };

  const { props, targets } = block.properties;
  if (element.type === 'embed') {
    // the {...} in front of the embed wins (its own names are checked with its line)
    const own = element.embed.props ?? {};
    const above = Object.fromEntries(Object.entries(props).filter(([name]) => !(name in own)));
    _checkEmbed(element.embed, above, { ...props, ...own }, project, lineOf, problems);
  } else {
    _checkProps(props, ELEMENT_PROPERTIES[element.type], element.type, lineOf, problems);
  }
  if (!targets.length)
    return;
  if (element.type !== 'table') {
    problems.push({ severity: 'warning', message: t('structure.problems.targets'), line: lineOf(targets[0].type) });
    return;
  }
  for (const target of targets)
    _checkProps(target.props, ELEMENT_PROPERTIES[target.type], target.type, lineOf, problems);
}

/**
 * Properties of an embed by its preview type: those of another type have no effect, the rest is checked.
 * Without a project or with a target that isn't found every embed property counts.
 * @param {Object} props - to check
 * @param {Object} allProps - every property of the embed (`as` decides the type)
 */
function _checkEmbed(embed, props, allProps, project, lineOf, problems) {
  const type = project ? resolveEmbedSourceType(embed.target, allProps, project) : null;
  if (!type) {
    _checkProps(props, getAllEmbedProperties(), 'embed', lineOf, problems);
    return;
  }
  const own = getEmbedTypeProperties(type).map(def => def.name);
  const other = getAllEmbedProperties().map(def => def.name).filter(name => !own.includes(name));
  const label = getEmbedTypeLabel(type.id);
  for (const name of Object.keys(props).filter(name => other.includes(name)))
    problems.push({ severity: 'warning', message: t('structure.problems.embedUnused', { name, type: label }), line: lineOf(name) });
  _checkProps(props, getEmbedTypeProperties(type), 'embed', lineOf, problems, other);
}

/**
 * Issues of `props` against the definitions of the element (PropertyDefs.js).
 * @param {string[]} [skip] - names that are reported otherwise
 */
function _checkProps(props, defs, element, lineOf, problems, skip = []) {
  for (const issue of findPropertyIssues(props, defs, { skip }))
    problems.push({ severity: 'warning', message: formatPropertyIssue(issue, element), line: lineOf(issue.name) });
}
