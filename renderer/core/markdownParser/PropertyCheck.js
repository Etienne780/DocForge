import { t } from '@core/i18n/I18n.js';
import { normalizeLineEndings } from '@common/Common.js';
import { matchPropertyBlock, parsePropertyBlock, getFencedCodeLines, findSimilarName, markComments } from './Properties.js';
import { findEmbedsInLine, resolveEmbedSourceType } from './Embeds.js';
import { EMBED_COMMON_PROPS, getEmbedTypeIds, getEmbedType, getEmbedTypeProps, getEmbedTypeLabel } from './EmbedTypes.js';
import { ELEMENT_PROPS, FENCE_LINE_REGEX, getFenceElementType, getLineElementType } from './PropertyElements.js';

// Properties without effect in an entry, for the console: names an element doesn't know (with the
// probably meant one), embed properties its preview type doesn't use, col / row / cell entries outside
// tables and property blocks above no element with properties. Diagram blocks are checked by their type (DiagramCheck.js).

const INLINE_CODE_PROPS_REGEX = /(\{[^{}\n]*\})(`+)[^\n]*?\2(?!`)/g;

/** Properties of embeds: the common ones and those of every type. */
const embedProps = () => [...EMBED_COMMON_PROPS, ...getEmbedTypeIds().flatMap(id => getEmbedType(id)?.props ?? [])];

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

    for (const embed of findEmbedsInLine(line).filter(embed => embed.propsText))
      _checkEmbed(embed, embed.props, embed.props, project, () => i + 1, problems);
    for (const [, propsText] of line.matchAll(INLINE_CODE_PROPS_REGEX)) {
      const properties = parsePropertyBlock(propsText.slice(1, -1));
      if (properties)
        _checkProps(properties.props, ELEMENT_PROPS.inlineCode, 'inlineCode', () => i + 1, problems);
    }
  }
  return problems.map(problem => ({ ...problem, line: lineMap[problem.line - 1] + 1 }));
}

/** The element a property block belongs to: the line below it (null: none with properties). */
function _elementBelow(lines, block) {
  const line = lines[block.end + 1];
  if (line === undefined || !line.trim())
    return null;
  const fence = line.match(FENCE_LINE_REGEX);
  if (fence)
    return getFenceElementType(fence[3]);
  const element = getLineElementType(line);
  if (element)
    return element;
  // an embed alone on its line
  const embeds = findEmbedsInLine(line);
  if (embeds.length === 1 && !line.slice(0, embeds[0].start).trim() && !line.slice(embeds[0].end).trim())
    return 'embed';
  return null;
}

function _checkBlock(lines, start, block, project, problems) {
  const element = _elementBelow(lines, block);
  if (element === 'diagram')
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
  if (element === 'embed') {
    // the {...} in front of the embed wins (its own names are checked with its line)
    const [embed] = findEmbedsInLine(lines[block.end + 1]);
    _checkEmbed(embed, props, { ...props, ...embed.props }, project, lineOf, problems);
  } else {
    _checkProps(props, ELEMENT_PROPS[element], element, lineOf, problems);
  }
  if (!targets.length)
    return;
  if (element !== 'table') {
    problems.push({ severity: 'warning', message: t('structure.problems.targets'), line: lineOf(targets[0].type) });
    return;
  }
  for (const target of targets)
    _checkProps(target.props, ELEMENT_PROPS[target.type], target.type, lineOf, problems);
}

/**
 * Properties of an embed by its preview type: those of another type have no effect, the rest is unknown.
 * Without a project or with a target that isn't found every embed property counts.
 * @param {Object} props - to check
 * @param {Object} allProps - every property of the embed (`as` decides the type)
 */
function _checkEmbed(embed, props, allProps, project, lineOf, problems) {
  const type = project ? resolveEmbedSourceType(embed.target, allProps, project) : null;
  if (!type) {
    _checkProps(props, embedProps(), 'embed', lineOf, problems);
    return;
  }
  const known = getEmbedTypeProps(type);
  const other = embedProps();
  const label = getEmbedTypeLabel(type.id);
  for (const name of Object.keys(props).filter(name => !known.includes(name) && other.includes(name)))
    problems.push({ severity: 'warning', message: t('structure.problems.embedUnused', { name, type: label }), line: lineOf(name) });
  _checkProps(props, known, 'embed', lineOf, problems, other);
}

/**
 * Unknown names of `props`, with the known name they probably meant.
 * @param {string[]} [skip] - names that are reported otherwise
 */
function _checkProps(props, known, element, lineOf, problems, skip = []) {
  const elementText = t(`structure.problems.elements.${element}`);
  for (const name of Object.keys(props)) {
    if (known.includes(name) || skip.includes(name))
      continue;
    const similar = findSimilarName(name, known);
    problems.push({
      severity: 'warning',
      message: similar
        ? t('structure.problems.unknownSimilar', { name, element: elementText, similar })
        : t('structure.problems.unknown', { name, element: elementText }),
      line: lineOf(name),
    });
  }
}
