import { t } from '@core/i18n/I18n.js';
import { normalizeLineEndings } from '@common/Common.js';
import { FENCED_CODE_REGEX, ESCAPE_REGEX } from '@core/markdownParser/ParserUtils.js';
import { markComments } from '@core/markdownParser/Properties.js';
import { findEmbedsInLine, resolveEmbedTarget } from '@core/markdownParser/Embeds.js';
import { NODE_TYPE, getNodeType } from '@data/NodeTypes.js';
import { LINK_USAGE_REGEX, LINK_ANCHOR_REGEX, getProjectLinks, getLinkStatus } from '@data/LinkManager.js';
import { findNodeTagIssues, getProjectTags } from '@data/TagManager.js';

// Problems that depend on the whole project (ProblemCheck.js sends them to the console): empty entries,
// broken links, unused anchors, missing files, tag problems. An entry is only read again after its
// text changed.

const INLINE_CODE_REGEX = /(`+)[^\n]*?\1(?!`)/g;
/** Targets that are no file: https:, data:, mailto:, #place */
const NO_FILE_TARGET_REGEX = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;

/**
 * @typedef {Object} EntryScan
 * @property {string} content
 * @property {'blank'|'heading'|null} empty - no text at all / only one heading
 * @property {{ slug: string, line: number }[]} links - 1-based lines
 * @property {{ name: string, line: number }[]} anchors
 * @property {{ target: string, preview: boolean, line: number }[]} files - targets of embeds and links
 */

/** @type {WeakMap<Object, EntryScan>} */
const _scans = new WeakMap();
/** @type {WeakMap<Object, { key: string, issues: Array }>} */
const _tagIssues = new WeakMap();

/** Same length and line breaks, without the text. */
const _blank = text => text.replace(/[^\n]/g, ' ');

/**
 * What the checks need to know about an entry (cached).
 * @param {Object} node
 * @returns {EntryScan}
 */
export function scanEntry(node) {
  const content = node.content ?? '';
  const cached = _scans.get(node);
  if (cached?.content === content)
    return cached;

  const scan = { content, empty: null, links: [], anchors: [], files: [] };
  const visible = markComments(normalizeLineEndings(content)).replace(/\x02/g, '');
  const text = visible.trim();
  if (!text)
    scan.empty = 'blank';
  else if (/^#{1,4} [^\n]*$/.test(text))
    scan.empty = 'heading';

  visible.replace(FENCED_CODE_REGEX, _blank).split('\n').forEach((source, i) => {
    const line = i + 1;
    if (source.includes(']('))
      findEmbedsInLine(source, { links: true })
        .forEach(({ target, preview }) => scan.files.push({ target: target.replace(ESCAPE_REGEX, '$1'), preview, line }));
    if (!source.includes('[[') && !source.includes('{#'))
      return;
    const plain = source.replace(INLINE_CODE_REGEX, _blank).replace(ESCAPE_REGEX, '  ');
    for (const [, slug] of plain.matchAll(LINK_USAGE_REGEX))
      scan.links.push({ slug: slug.trim(), line });
    for (const [, name] of plain.matchAll(LINK_ANCHOR_REGEX))
      scan.anchors.push({ name, line });
  });

  _scans.set(node, scan);
  return scan;
}

/**
 * @param {Object} project
 * @param {Object[]} nodes - all entries of the project
 * @returns {Map<string, import('@data/ConsoleManager.js').ConsoleProblem[]>} nodeId -> problems
 */
export function findProjectProblems(project, nodes) {
  const links = getProjectLinks(project);
  const linkBySlug = new Map(links.map(link => [link.slug, link]));
  const usedAnchors = new Set(links.filter(link => link.target?.anchor).map(link => `${link.target.nodeId}#${link.target.anchor}`));
  const statuses = new Map();
  const statusOf = link => {
    if (!statuses.has(link))
      statuses.set(link, getLinkStatus(project, link));
    return statuses.get(link);
  };
  const tagsKey = getProjectTags(project).map(tag => tag.name).join(' ');

  const result = new Map();
  for (const node of nodes) {
    const scan = scanEntry(node);
    const problems = [];
    const add = (severity, message, line) => problems.push({ severity, message, line });

    if (_isEmpty(node, scan))
      add('info', t('console.checks.emptyEntry'));

    for (const { slug, line } of scan.links) {
      const link = linkBySlug.get(slug);
      const status = link ? statusOf(link) : null;
      if (!link)
        add('error', t('editor.unknownLink', { slug }), line);
      else if (!status.ok)
        add('error', t('editor.brokenLink', { reason: status.reason }), line);
      else if (status.warning)
        add('warning', status.warning, line);
    }

    for (const { target, preview, line } of scan.files) {
      const resolved = resolveEmbedTarget(target, project);
      if (resolved.kind === 'asset' && !resolved.asset)
        add('error', t('console.checks.missingFile', { name: resolved.name }), line);
      else if (resolved.kind === 'other' && preview && !NO_FILE_TARGET_REGEX.test(resolved.href))
        add('error', t('console.checks.fileOutside', { name: resolved.href }), line);
    }

    for (const { name, line } of scan.anchors) {
      if (!usedAnchors.has(`${node.id}#${name}`))
        add('info', t('console.checks.unusedAnchor', { name }), line);
    }

    for (const { line, message } of _getTagIssues(project, node, tagsKey))
      add('warning', message, line ?? undefined);

    if (problems.length)
      result.set(node.id, problems);
  }
  return result;
}

/** Folders have no page of their own; a title alone is fine above child entries. */
function _isEmpty(node, scan) {
  const type = getNodeType(node);
  const hasChildren = (node.children?.length ?? 0) > 0;
  if (!scan.empty || type === NODE_TYPE.FOLDER || (type === NODE_TYPE.MERGED && hasChildren))
    return false;
  return scan.empty === 'blank' || !hasChildren;
}

function _getTagIssues(project, node, tagsKey) {
  const key = `${tagsKey}\n${node.tagExpression ?? ''}\n${node.content ?? ''}`;
  const cached = _tagIssues.get(node);
  if (cached?.key === key)
    return cached.issues;
  const issues = findNodeTagIssues(project, node);
  _tagIssues.set(node, { key, issues });
  return issues;
}
