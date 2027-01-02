import { t } from '@core/i18n/I18n.js';
import { normalizeLineEndings } from '@common/Common.js';

// Blocks without an end and footnotes without a text in an entry, for the console. The editor marks the
// same places (findUnclosedLines() in EditorTokenizer.js). Tag regions: findNodeTagIssues() (@data/TagManager.js).

const RELEVANT_REGEX = /`{3}|<!--|:::|\[\^|^[ \t]*\{[ \t]*$/m;
const QUOTE_PREFIX_REGEX = /^(?:> ?)+/;
const FENCE_REGEX = /^[ \t]*(`{3,})(.*)$/;
const PROPERTY_OPEN_REGEX = /^[ \t]*\{[ \t]*$/;
const PROPERTY_CLOSE_REGEX = /^[ \t]*\}[ \t]*$/;
const SECTION_REGEX = /^[ \t]*:::(?!:)[ \t]*(.*?)[ \t]*$/;
const FOOTNOTE_DEF_REGEX = /^\[\^([^\]\s]+)\]:/;
// a `(` after it makes it a link
const FOOTNOTE_REF_REGEX = /\[\^([^\]\s]+)\](?![:(])/g;
// escape | inline code | comment start
const INLINE_REGEX = /\\[!-/:-@[-`{-~]|(`+).*?\1(?!`)|<!--/g;

/**
 * @param {string} content - Markdown of an entry
 * @returns {import('@data/ConsoleManager.js').ConsoleProblem[]}
 */
export function findBlockProblems(content) {
  if (!content || !RELEVANT_REGEX.test(normalizeLineEndings(content)))
    return [];

  const lines = normalizeLineEndings(content).split('\n');
  const lastCommentEnd = lines.findLastIndex(line => line.includes('-->'));
  const problems = [];
  const add = (key, line, vars) => problems.push({ severity: 'warning', message: t(`console.checks.${key}`, vars), line: line + 1 });

  const sections = [];            // lines of the open ::: sections
  const footnotes = new Map();    // label -> line of the first reference
  const defined = new Set();
  let fence = null;               // { ticks, line } of the open code block
  let comment = false;
  let propsLine = -1;             // line of the open multi-line property block

  // text outside of blocks: collects footnote references, may open a comment
  const readText = (text, i) => {
    let visible = '';
    let last = 0;
    INLINE_REGEX.lastIndex = 0;
    for (let match; (match = INLINE_REGEX.exec(text));) {
      visible += `${text.slice(last, match.index)} `;
      last = INLINE_REGEX.lastIndex;
      if (match[0] !== '<!--')
        continue;
      const end = text.indexOf('-->', last);
      if (end >= 0) {
        last = INLINE_REGEX.lastIndex = end + 3;
      } else if (lastCommentEnd > i) {
        comment = true;
        last = text.length;
        break;
      } else {
        add('unclosedComment', i); // the parser shows it as text, so the rest still counts
      }
    }
    visible += text.slice(last);
    for (const [, label] of visible.matchAll(FOOTNOTE_REF_REGEX)) {
      if (!footnotes.has(label))
        footnotes.set(label, i);
    }
  };

  lines.forEach((line, i) => {
    if (fence) {
      const end = _findFence(line, fence.ticks);
      if (end < 0)
        return;
      const rest = line.slice(end + fence.ticks.length);
      fence = null;
      readText(rest, i);
      return;
    }
    if (comment) {
      const end = line.indexOf('-->');
      if (end < 0)
        return;
      comment = false;
      readText(line.slice(end + 3), i);
      return;
    }
    if (propsLine >= 0) {
      if (line.trim() && !PROPERTY_CLOSE_REGEX.test(line))
        return;
      // a blank line ends an unclosed block
      if (!line.trim())
        add('unclosedProperties', propsLine);
      propsLine = -1;
      return;
    }

    const open = line.replace(QUOTE_PREFIX_REGEX, '').match(FENCE_REGEX);
    if (open) {
      const end = _findFence(open[2], open[1]);
      if (end < 0)
        fence = { ticks: open[1], line: i };
      else
        readText(open[2].slice(end + open[1].length), i);
      return;
    }
    if (PROPERTY_OPEN_REGEX.test(line)) {
      propsLine = i;
      return;
    }
    const section = line.match(SECTION_REGEX);
    if (section && section[1])
      sections.push(i);
    else if (section)
      sections.pop();

    const definition = line.match(FOOTNOTE_DEF_REGEX);
    if (definition)
      defined.add(definition[1]);
    readText(definition ? line.slice(definition[0].length) : line, i);
  });

  if (propsLine >= 0)
    add('unclosedProperties', propsLine);
  if (fence) {
    // ends of sections and footnote texts may be in the swallowed rest
    add('unclosedCode', fence.line, { end: fence.ticks });
  } else {
    sections.forEach(line => add('unclosedSection', line));
    for (const [label, line] of footnotes) {
      if (!defined.has(label))
        add('footnoteWithoutText', line, { label });
    }
  }
  return problems.sort((a, b) => a.line - b.line);
}

/** Index of exactly `ticks` (not part of a longer run), -1 if missing. */
function _findFence(text, ticks) {
  for (const match of text.matchAll(/`+/g)) {
    if (match[0] === ticks)
      return match.index;
  }
  return -1;
}
