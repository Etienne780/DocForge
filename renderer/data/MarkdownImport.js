// Import of existing Markdown files and folders (e.g. a repository or an Obsidian vault).
//
//   const plan = await prepareMarkdownImport(source);            // reads the files, changes nothing
//   await addMarkdownImport(project, plan, { tabName });         // open project: new tab (or tabId)
//   await createMarkdownProject(projectName, plan, tabName);     // new project, not saved yet
//
// Folder: subfolders become entries with children, their README.md / index.md is the content of
// that entry. Frontmatter is removed (its `title` names the entry), linked local files become
// assets, links between the files (also [[wikilinks]]) become reference links. `[Text][label]`
// links become normal ones.

import { PROJECT_ASSETS_DIR } from '@core/AppMeta.js';
import { combinePath, getFileExtension, getLastSegment } from '@core/Path.js';
import { getMimeTypeByFileName } from '@core/MimeTypes.js';
import { isMarkdownFile, pathExists, sourceFileFromPath } from '@core/PlatformFiles.js';
import { createNode, createProject, createTab, flattenNodes, getOpenProject, notifyOpenProjectChange } from '@data/ProjectManager.js';
import { NODE_TYPE } from '@data/NodeTypes.js';
import { setAssetBlob, encodeAssetName, decodeAssetName } from '@data/AssetManager.js';
import { prepareAssetImport, createImportedAssets } from '@data/AssetImport.js';
import {
  generateLinkId, slugifyLinkName, isLinkAnchorValid, findAnchorsInContent, getProjectLinks, rebuildLinkUsages,
  LINK_ANCHOR_REGEX,
} from '@data/LinkManager.js';

/**
 * @typedef {Object} MarkdownSource
 * @property {string} name        - folder name, name of the file
 * @property {string|null} path   - shown path, null on web
 * @property {boolean} isFolder
 * @property {import('@core/PlatformFiles.js').SourceFile[]} files - paths relative to the folder, `/`
 * @property {((path: string) => Promise<Object|null>)|null} [findFile] - loose files: looks up a linked file next to them
 */

/**
 * @typedef {Object} MarkdownDoc
 * @property {string} path
 * @property {string} content - without frontmatter
 * @property {Object} node    - the entry
 * @property {{ text: string, slug: string, anchor: string|null }[]} headings
 * @property {Set<string>} anchors
 */

/**
 * @typedef {Object} MarkdownImportPlan
 * @property {Object[]} nodes    - entries (content as in the files until the import)
 * @property {MarkdownDoc[]} docs
 * @property {Map<string, Object>} files - all files by path
 * @property {string[]} assets   - paths that become assets
 * @property {number} linkCount  - links between the entries
 * @property {string[]} missing  - linked files that weren't found
 */

const INDEX_NAMES = ['readme', 'index'];
const READ_BATCH = 16;
const MAX_LABEL_LENGTH = 2000;

// ─── Sources ─────────────────────────────────────────────────────────────────

/**
 * Source of picked or dropped files (no folder). Desktop: files they link to are taken
 * from their folder, but not from outside of it.
 * @param {(import('@core/PlatformFiles.js').SourceFile & { absolutePath: string|null })[]} files
 * @returns {MarkdownSource}
 */
export function createLooseSource(files) {
  const folders = new Set(files.map(file => file.absolutePath?.replace(/[\\/][^\\/]*$/, '') ?? null));
  const folder = folders.size === 1 ? [...folders][0] : null;
  const markdown = files.filter(file => isMarkdownFile(file.path));
  return {
    name: markdown.length === 1 ? markdown[0].path : (folder && getLastSegment(folder)) || 'Markdown',
    path: files.length === 1 ? files[0].absolutePath : folder,
    isFolder: false,
    files,
    findFile: !folder ? null : async path => {
      if (path.startsWith('/') || path.split('/').some(part => part.startsWith('.')) || isMarkdownFile(path))
        return null;
      const absolutePath = combinePath(folder, path);
      return await pathExists(absolutePath) ? sourceFileFromPath(absolutePath, path) : null;
    },
  };
}

// ─── Prepare ─────────────────────────────────────────────────────────────────

/**
 * Reads the Markdown files and builds the entries. Changes no project.
 * @param {MarkdownSource} source
 * @returns {Promise<MarkdownImportPlan>}
 */
export async function prepareMarkdownImport(source) {
  const files = new Map(source.files.map(file => [file.path, file]));
  const markdown = source.files.filter(file => isMarkdownFile(file.path));

  const docs = [];
  const unreadable = [];
  for (let i = 0; i < markdown.length; i += READ_BATCH) {
    const batch = markdown.slice(i, i + READ_BATCH);
    const texts = await Promise.all(batch.map(file => Promise.resolve(file.read()).catch(() => null)));
    texts.forEach((text, n) => typeof text === 'string' ? docs.push(_createDoc(batch[n].path, text)) : unreadable.push(batch[n].path));
  }

  const plan = { nodes: _buildTree(docs), docs, files, assets: [], linkCount: 0, missing: [] };

  let run = _convertDocs(plan);
  if (source.findFile) {
    const found = await Promise.all([...run.missing].map(path => source.findFile(path)));
    found.filter(Boolean).forEach(file => files.set(file.path, file));
    run = _convertDocs(plan);
  }

  // loose files next to the Markdown files were picked on purpose
  const loose = source.isFolder ? [] : [...files.keys()].filter(path => !isMarkdownFile(path));
  plan.assets = [...new Set([...run.assets, ...loose])];
  plan.linkCount = run.usageCount;
  plan.missing = [...run.missing, ...unreadable];
  return plan;
}

function _createDoc(path, text) {
  const { title, content: source } = splitFrontmatter(text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'));
  const content = _inlineLabelLinks(source);
  const fileName = path.split('/').pop();
  const node = createNode(title || fileName.replace(/\.[^.]+$/, ''), content);
  node.updatedAt = Date.now();
  return { path, content, title, node, headings: _findHeadings(content), anchors: new Set(findAnchorsInContent(content)) };
}

/**
 * Splits the YAML block at the start of a file off.
 * @param {string} text - with \n
 * @returns {{ title: string|null, content: string }}
 */
export function splitFrontmatter(text) {
  const match = /^---[ \t]*\n([\s\S]*?)(?:^|\n)(?:---|\.\.\.)[ \t]*(?:\n|$)/.exec(text);
  // a `---` line with text below is a horizontal rule
  const first = match?.[1].split('\n').find(line => line.trim());
  if (!match || (first && !/^(?:#|[\w"'-][^\n:]*:(?:\s|$))/.test(first)))
    return { title: null, content: text };

  const raw = /^title:[ \t]*(.+)$/m.exec(match[1])?.[1].trim() ?? '';
  const quoted = /^(["'])(.*)\1(?:\s+#.*)?$/.exec(raw);
  const title = quoted ? quoted[2].replace(/\\"/g, '"').replace(/''/g, "'") : raw.replace(/\s+#.*$/, '');
  return {
    title: /^[|>][+-]?\d*$/.test(title) ? null : title.trim() || null,
    content: text.slice(match[0].length).replace(/^\n+/, ''),
  };
}

// ─── Tree ────────────────────────────────────────────────────────────────────

/** Entries of the files: files first, then folders, both by name; README / index at the top. */
function _buildTree(docs) {
  const root = { name: '', docs: [], folders: new Map() };
  for (const doc of docs) {
    let folder = root;
    for (const name of doc.path.split('/').slice(0, -1)) {
      if (!folder.folders.has(name))
        folder.folders.set(name, { name, docs: [], folders: new Map() });
      folder = folder.folders.get(name);
    }
    folder.docs.push(doc);
  }
  return _buildChildren(root, null);
}

function _buildChildren(folder, indexDoc) {
  const compare = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  const rank = doc => INDEX_NAMES.includes(_baseName(doc.path)) ? 0 : 1;
  const docs = folder.docs.filter(doc => doc !== indexDoc)
    .sort((a, b) => rank(a) - rank(b) || compare(a.path, b.path));
  const folders = [...folder.folders.values()].sort((a, b) => compare(a.name, b.name));
  return [...docs.map(doc => doc.node), ...folders.map(_buildFolderNode)];
}

function _buildFolderNode(folder) {
  const index = INDEX_NAMES.map(name => folder.docs.find(doc => _baseName(doc.path) === name)).find(Boolean) ?? null;
  let node;
  if (index) {
    node = index.node;
    node.name = index.title || folder.name;
  } else {
    node = createNode(folder.name, '', [], { type: NODE_TYPE.FOLDER });
    node.updatedAt = Date.now();
  }
  node.children = _buildChildren(folder, index);
  return node;
}

/** 'docs/README.md' -> 'readme' */
function _baseName(path) {
  return path.split('/').pop().replace(/\.[^.]+$/, '').toLowerCase();
}

// ─── Headings ────────────────────────────────────────────────────────────────

// fenced code | inline code | comment | escape: no links or headings in there
const _FENCE = String.raw`^[ \t>]*(\`{3,}|~{3,})[^\`\n]*(?:\n[\s\S]*?)??(?:\n[ \t>]*\1[\`~]*[ \t]*$|(?![\s\S]))`;
const _INLINE_CODE = '(?<!`)(`+)(?!`)[^\\n]*?(?<!`)\\2(?!`)';
const _COMMENT = '<!--[\\s\\S]*?-->';
const _HEADING_REGEX = /^(#{1,6})[ \t]+(.+?)[ \t]*$/gm;

function _findHeadings(content) {
  const masked = content.replace(new RegExp(`${_FENCE}|${_COMMENT}`, 'gm'), match => match.replace(/[^\n]/g, '\x01'));
  const used = new Map();
  return [...masked.matchAll(_HEADING_REGEX)].map(match => {
    const text = match[2]
      .replace(LINK_ANCHOR_REGEX, '')
      .replace(/\s+#+\s*$/, '')
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]*>|[`*~\x01]/g, '')
      .trim();
    // like GitHub: a second heading with the same text gets -1
    const slug = text.toLowerCase().replace(/[^\p{L}\p{N}\p{M} _-]/gu, '').replace(/ /g, '-');
    const count = used.get(slug) ?? 0;
    used.set(slug, count + 1);
    const own = [...match[2].matchAll(LINK_ANCHOR_REGEX)].map(m => m[1]).find(isLinkAnchorValid) ?? null;
    return { text, slug: count ? `${slug}-${count}` : slug, anchor: own };
  });
}

const _collapse = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');

/** Heading or anchor a fragment (`#...`) points to. */
function _findFragment(doc, fragment) {
  const wanted = fragment.toLowerCase();
  const index = [
    heading => heading.slug === wanted,
    heading => heading.anchor === wanted,
    heading => _collapse(heading.text) === _collapse(fragment),
  ].map(test => doc.headings.findIndex(test)).find(i => i !== -1) ?? -1;
  if (index !== -1)
    return { index, text: doc.headings[index].text };
  return doc.anchors.has(wanted) ? { index: -1, anchor: wanted, text: wanted } : null;
}

/** Writes the anchors of the linked headings into the content ({#anchor} at the end of the line). */
function _insertAnchors(content, anchors) {
  if (!anchors?.size)
    return content;
  const ends = [];
  const masked = content.replace(new RegExp(`${_FENCE}|${_COMMENT}`, 'gm'), match => match.replace(/[^\n]/g, '\x01'));
  for (const match of masked.matchAll(_HEADING_REGEX))
    ends.push(match.index + match[0].trimEnd().length);

  let result = content;
  [...anchors].sort((a, b) => b[0] - a[0]).forEach(([index, anchor]) => {
    result = `${result.slice(0, ends[index])} {#${anchor}}${result.slice(ends[index])}`;
  });
  return result;
}

// ─── Finding links ───────────────────────────────────────────────────────────

const _SCAN_SOURCE = `${_FENCE}|${_INLINE_CODE}|${_COMMENT}|\\\\[^\\n]|(!?\\[)`;
const _WIKI_REGEX = /!?\[\[([^[\]\n]+)\]\](?!\()/y;
const _TARGET_REGEX = /\(\s*(?:<([^<>\n]*)>|((?:\\.|[^\s()\\]|\((?:\\.|[^\s()\\])*\))+))(\s+(?:"[^"\n]*"|'[^'\n]*'))?\s*\)/y;

/**
 * Links and embeds of a text, outside of code and comments (not the ones inside a link text).
 * @returns {{ start: number, end: number, embed: boolean, wiki: boolean, label: string, target: string, tail?: string, title: string }[]}
 */
function _findLinks(text) {
  const links = [];
  const scan = new RegExp(_SCAN_SOURCE, 'gm');
  let match;
  while ((match = scan.exec(text))) {
    if (!match[3])
      continue;
    const start = match.index;
    const link = _readWikiLink(text, start) ?? _readLink(text, start, start + match[3].length);
    if (link) {
      links.push({ start, embed: match[3][0] === '!', ...link });
      scan.lastIndex = link.end;
    }
  }
  return links;
}

function _readWikiLink(text, start) {
  _WIKI_REGEX.lastIndex = start;
  const match = _WIKI_REGEX.exec(text);
  if (!match)
    return null;
  // in tables the pipe is escaped
  const [target, ...labels] = match[1].split(/\\?\|/);
  return { end: start + match[0].length, wiki: true, target: target.trim(), label: labels.join('|').trim(), title: '' };
}

function _readLink(text, start, labelStart) {
  const end = _findLabelEnd(text, labelStart);
  if (end === -1)
    return null;
  _TARGET_REGEX.lastIndex = end + 1;
  const match = _TARGET_REGEX.exec(text);
  return match && {
    end: end + 1 + match[0].length,
    wiki: false,
    label: text.slice(labelStart, end),
    target: (match[1] ?? match[2]).replace(/\\([!-/:-@[-`{-~])/g, '$1'),
    tail: text.slice(end + 1, end + 1 + match[0].length),
    title: match[3] ? ` "${match[3].trim().slice(1, -1).replace(/"/g, "'")}"` : '',
  };
}

/** Index of the `]` that closes a link text, -1 if there is none in the paragraph. */
function _findLabelEnd(text, start) {
  let depth = 1;
  const limit = Math.min(text.length, start + MAX_LABEL_LENGTH);
  for (let i = start; i < limit; i++) {
    const char = text[i];
    if (char === '\\')
      i++;
    else if (char === '\n' && /^[ \t]*(?:\n|$)/.test(text.slice(i + 1, i + 100)))
      return -1;
    else if (char === '[')
      depth++;
    else if (char === ']' && --depth === 0)
      return i;
  }
  return -1;
}

// ─── Label links ─────────────────────────────────────────────────────────────

// `[label]: url "title"` in lines of its own, title and url can be in the next line
const _DEFINITION = String.raw`^(?: {0,3}>)* {0,3}\[(?!\^)((?:\\.|[^[\]\\\n])+)\]:[ \t]*\n?[ \t]*(?:<([^<>\n]*)>|([^\s<]\S*))`
  + String.raw`(?:(?:[ \t]+|[ \t]*\n[ \t]*)("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\((?:\\.|[^()\\\n])*\)))?[ \t]*(?:\n|(?![\s\S]))`;
// a definition can't be in the middle of a paragraph: what the line above can be
const _BEFORE_DEFINITION = /^(?:[ \t>]*|[ \t>]*(?:#{1,6}[ \t].*|`{3,}.*|~{3,}.*|([-*_])(?:[ \t]*\1){2,}[ \t]*)|.*-->[ \t]*)$/;
const _LABEL_REGEX = /\[((?:\\.|[^[\]\\])*)\]/y;
const _TASK_START_REGEX = /^[ \t>]*(?:[-*+]|\d+[.)])[ \t]+$/;

const _normalizeLabel = label => label.trim().replace(/\s+/g, ' ').toLowerCase();

/** `[Text][label]`, `[label][]`, `[label]` and images -> `[Text](url)`; removes the definitions. */
function _inlineLabelLinks(text) {
  const { content, definitions } = _takeDefinitions(text);
  return definitions.size ? _replaceLabelLinks(content, definitions) : content;
}

function _takeDefinitions(text) {
  const definitions = new Map();
  const scan = new RegExp(`${_FENCE}|${_COMMENT}|(${_DEFINITION})`, 'gm');
  let content = '';
  let pos = 0;
  let match;
  while ((match = scan.exec(text))) {
    const [all, , definition, label, bracketUrl, url, quotedTitle] = match;
    if (!definition)
      continue;
    const start = match.index;
    const lineBefore = text.slice(text.lastIndexOf('\n', start - 2) + 1, Math.max(0, start - 1));
    if (start !== pos && !_BEFORE_DEFINITION.test(lineBefore)) {
      scan.lastIndex = text.indexOf('\n', start) + 1 || text.length;
      continue;
    }

    const target = bracketUrl ?? url;
    const title = quotedTitle?.slice(1, -1) ?? '';
    content += text.slice(pos, start);
    pos = start + all.length;
    if (target === '#' && title) {
      // `[//]: # (text)` is used as a comment
      content += `<!-- ${title.replace(/-->/g, '')} -->\n`;
    } else {
      const key = _normalizeLabel(label);
      if (!definitions.has(key))
        definitions.set(key, { target, title });
      // no double blank line where it was
      while (/(?:^|\n\n)$/.test(content.slice(-2)) && text[pos] === '\n')
        pos++;
    }
    scan.lastIndex = pos;
  }
  if (!pos)
    return { content: text, definitions };
  content += text.slice(pos);
  return { content: pos === text.length ? content.trimEnd() : content, definitions };
}

/** @param {boolean} [onlyEmbeds] - inside of a link text: no links in links */
function _replaceLabelLinks(text, definitions, onlyEmbeds = false) {
  const scan = new RegExp(_SCAN_SOURCE, 'gm');
  let result = '';
  let pos = 0;
  let match;
  while ((match = scan.exec(text))) {
    if (!match[3])
      continue;
    const start = match.index;
    const embed = match[3][0] === '!';
    const link = _readLabelLink(text, start, start + match[3].length, definitions);
    if (!link || (onlyEmbeds && !embed))
      continue;
    if (link.keep) {
      scan.lastIndex = link.end;
      continue;
    }
    let label = embed ? link.label : _replaceLabelLinks(link.label, definitions, true);
    // `[[1]][1]`: brackets in a link text must be escaped, not in code
    if (link.definition && !/!\[[^\]]*\]\(/.test(label))
      label = label.replace(/(`+)[^\n]*?\1|\\.|[[\]]/g, part => part.length === 1 ? `\\${part}` : part);
    result += `${text.slice(pos, start)}${match[3]}${label}]${link.tail ?? _buildTarget(link.definition, embed)}`;
    pos = scan.lastIndex = link.end;
  }
  return result + text.slice(pos);
}

/** @returns {Object|null} `tail`: a normal link, `definition`: a label link, `keep`: a [[wikilink]] */
function _readLabelLink(text, start, labelStart, definitions) {
  const labelEnd = _findLabelEnd(text, labelStart);
  const label = labelEnd === -1 ? null : text.slice(labelStart, labelEnd);
  _LABEL_REGEX.lastIndex = labelEnd + 1;
  const second = label === null ? null : _LABEL_REGEX.exec(text);
  const definition = second && definitions.get(_normalizeLabel(second[1] || label));
  if (definition)
    return { end: labelEnd + 1 + second[0].length, label, definition };

  const wiki = _readWikiLink(text, start);
  if (wiki)
    return { end: wiki.end, keep: true };
  const link = _readLink(text, start, labelStart);
  if (link || label === null)
    return link;

  const own = second?.[1] ? null : definitions.get(_normalizeLabel(label));
  // `- [x]` is a task
  const isTask = /^x$/i.test(label) && _TASK_START_REGEX.test(text.slice(text.lastIndexOf('\n', start - 1) + 1, start));
  return own && !isTask ? { end: labelEnd + 1, label, definition: own } : null;
}

/** `(url)`, images with their title */
function _buildTarget({ target, title }, embed) {
  const url = target.replace(/\\([!-/:-@[-`{-~])/g, '$1').replace(/[\s()<>]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  return `(${url}${embed && title ? ` "${title.replace(/\\(["'()])/g, '$1').replace(/"/g, "'")}"` : ''})`;
}

// ─── Resolving targets ───────────────────────────────────────────────────────

/** 'docs/a/../b.md' -> 'docs/b.md', null above the root */
function _normalize(path) {
  const parts = [];
  for (const part of path.split('/')) {
    if (part === '..') {
      if (!parts.length)
        return null;
      parts.pop();
    } else if (part && part !== '.') {
      parts.push(part);
    }
  }
  return parts.join('/');
}

/** Finds files by their path as written in a link (not case-sensitive, extension optional). */
class _FileIndex {
  constructor(files) {
    this._files = files;
    this._lower = new Map();
    this._byName = new Map();
    for (const path of files.keys()) {
      const lower = path.toLowerCase();
      if (!this._lower.has(lower))
        this._lower.set(lower, path);
      const name = lower.split('/').pop();
      this._byName.set(name, [...(this._byName.get(name) ?? []), path]);
    }
  }

  _exact(path) {
    return this._files.has(path) ? path : this._lower.get(path.toLowerCase()) ?? null;
  }

  _lookup(path) {
    if (path === null)
      return null;
    const inFolder = INDEX_NAMES.map(name => `${path ? `${path}/` : ''}${name}.md`);
    return [path, `${path}.md`, `${path}.markdown`, ...inFolder].map(p => this._exact(p)).find(Boolean) ?? null;
  }

  /** The one file with this name (wiki: the nearest one), wherever it is. */
  _findByName(path, dir, wiki) {
    const lower = path.toLowerCase();
    const name = lower.split('/').pop();
    const matches = [name, `${name}.md`].flatMap(n => this._byName.get(n) ?? [])
      .filter(candidate => [lower, `${lower}.md`].some(end => `/${candidate.toLowerCase()}`.endsWith(`/${end}`)));
    if (!wiki)
      return matches.length === 1 ? matches[0] : null;
    const rank = candidate => (candidate.startsWith(dir) ? 0 : 1000) + candidate.length;
    return matches.sort((a, b) => rank(a) - rank(b))[0] ?? null;
  }

  find(path, docPath, wiki) {
    const dir = docPath.slice(0, docPath.lastIndexOf('/') + 1);
    const fromRoot = _normalize(path);
    const relative = path.startsWith('/') ? fromRoot : _normalize(dir + path);
    return this._lookup(relative)
      ?? (wiki && fromRoot ? this._lookup(fromRoot) : null)
      ?? (fromRoot && (wiki || !path.includes('/')) ? this._findByName(fromRoot, dir, wiki) : null);
  }
}

// ─── Converting ──────────────────────────────────────────────────────────────

/**
 * Converts the links of all files. Without `assetNames` only a test run that finds out what is linked.
 * @param {MarkdownImportPlan} plan
 * @param {{ assetNames?: Map<string, string>|null, takenSlugs?: Set<string> }} [options] - assetNames: path -> asset name
 * @returns {{ contents: Map<MarkdownDoc, string>, links: Object[], assets: Set<string>, missing: Set<string>, usageCount: number }}
 */
function _convertDocs(plan, { assetNames = null, takenSlugs = new Set() } = {}) {
  const run = {
    assetNames, takenSlugs,
    index: new _FileIndex(plan.files),
    docs: new Map(plan.docs.map(doc => [doc.path, doc])),
    links: new Map(),      // nodeId#anchor -> link
    newAnchors: new Map(), // doc -> Map(heading index -> anchor)
    assets: new Set(),
    missing: new Set(),
    usageCount: 0,
  };
  const contents = new Map(plan.docs.map(doc => [doc, _convertText(doc.content, doc, run)]));
  for (const [doc, anchors] of run.newAnchors)
    contents.set(doc, _insertAnchors(contents.get(doc), anchors));
  return { ...run, contents, links: [...run.links.values()] };
}

function _convertText(text, doc, run) {
  let result = '';
  let pos = 0;
  for (const link of _findLinks(text)) {
    const replacement = _convertLink(link, doc, run);
    if (replacement === null)
      continue;
    result += text.slice(pos, link.start) + replacement;
    pos = link.end;
  }
  return result + text.slice(pos);
}

/** @returns {string|null} null: stays as it is */
function _convertLink(link, doc, run) {
  const label = link.embed || link.wiki ? link.label : _convertText(link.label, doc, run);
  const unchanged = label === link.label ? null : `[${label}]${link.tail}`;
  const { path, fragment } = _splitTarget(link);
  if (path === null)
    return unchanged;

  if (!path)
    return _buildReference(link, label, doc, fragment, doc, run) ?? unchanged;

  const found = run.index.find(path, doc.path, link.wiki);
  const targetDoc = found && run.docs.get(found);
  if (targetDoc)
    return _buildReference(link, label, targetDoc, fragment, doc, run);

  const assetName = found && !isMarkdownFile(found) ? _getAssetName(found, run) : null;
  if (!assetName) {
    // a [[name]] without extension is a note that doesn't exist (yet)
    if (!link.wiki || getFileExtension(path))
      run.missing.add(path.startsWith('/') ? path : _normalize(doc.path.slice(0, doc.path.lastIndexOf('/') + 1) + path) ?? path);
    return unchanged;
  }

  const target = `${PROJECT_ASSETS_DIR}/${encodeAssetName(assetName)}`;
  if (!link.wiki)
    return link.embed ? `![${label}](${target}${link.title})` : `[${label}](${target})`;
  return _buildWikiAsset(link, found, target);
}

/** `![[photo.png|Alt|300x200]]` -> `{width=300 height=200}![Alt](assets/photo.png)` */
function _buildWikiAsset(link, path, target) {
  const parts = link.label ? link.label.split('|').map(part => part.trim()) : [];
  const size = link.embed ? /^(\d+)(?:x(\d+))?$/.exec(parts.at(-1) ?? '') : null;
  if (size)
    parts.pop();
  const text = parts.join(' ') || path.split('/').pop().replace(link.embed ? /\.[^.]+$/ : '', '');
  const props = size ? `{width=${size[1]}${size[2] ? ` height=${size[2]}` : ''}}` : '';
  return `${props}${link.embed ? '!' : ''}[${text.replace(/[[\]\\]/g, '\\$&')}](${target})`;
}

/** @returns {{ path: string|null, fragment: string }} path null: not a local file, '': the file itself */
function _splitTarget({ target, wiki }) {
  if (!wiki && (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('//')))
    return { path: null, fragment: '' };
  const hash = target.indexOf('#');
  const path = (hash === -1 ? target : target.slice(0, hash)).trim();
  const fragment = hash === -1 ? '' : target.slice(hash + 1);
  if (wiki)
    return { path: path.replace(/\\/g, '/'), fragment: fragment.split('#').pop().trim() };
  return { path: decodeAssetName(path.replace(/\?.*$/, '')).replace(/\\/g, '/'), fragment: decodeAssetName(fragment) };
}

function _getAssetName(path, run) {
  run.assets.add(path);
  return run.assetNames ? run.assetNames.get(path) ?? null : path.split('/').pop();
}

/** `[[slug|Text]]` to an entry or one of its headings. Null: link inside the same file without a target. */
function _buildReference(link, label, targetDoc, fragment, doc, run) {
  const place = fragment ? _findFragment(targetDoc, fragment) : null;
  if (!place && targetDoc === doc && !_splitTarget(link).path)
    return null;

  const reference = _getLink(targetDoc, place, run);
  run.usageCount++;
  // an image as link text can't be inside of [[...]]
  if (/!\[[^\]]*\]\(/.test(label))
    return `${label} [[${reference.slug}]]`;

  const text = label.replace(/\\?\[/g, '(').replace(/\\?\]/g, ')').replace(/\s*\n\s*/g, ' ').trim();
  return text && text !== reference.name ? `[[${reference.slug}|${text}]]` : `[[${reference.slug}]]`;
}

/** The reference link of an entry / heading, each one is created once. */
function _getLink(doc, place, run) {
  const anchor = place ? _getAnchor(doc, place, run) : null;
  const key = `${doc.node.id}#${anchor ?? ''}`;
  if (!run.links.has(key)) {
    const base = slugifyLinkName(anchor ? `${doc.node.name}-${anchor}` : doc.node.name) || 'entry';
    const slug = _unique(base, candidate => run.takenSlugs.has(candidate));
    run.takenSlugs.add(slug);
    run.links.set(key, {
      id: generateLinkId(), slug,
      name: place?.text || doc.node.name,
      target: { nodeId: doc.node.id, anchor },
      refs: [],
    });
  }
  return run.links.get(key);
}

function _getAnchor(doc, place, run) {
  if (place.index === -1)
    return place.anchor;
  const heading = doc.headings[place.index];
  if (heading.anchor)
    return heading.anchor;

  if (!run.newAnchors.has(doc))
    run.newAnchors.set(doc, new Map());
  const anchors = run.newAnchors.get(doc);
  if (!anchors.has(place.index)) {
    const taken = new Set([...doc.anchors, ...anchors.values()]);
    anchors.set(place.index, _unique(slugifyLinkName(heading.text) || 'section', candidate => taken.has(candidate)));
  }
  return anchors.get(place.index);
}

function _unique(base, isTaken) {
  let candidate = base;
  for (let n = 2; isTaken(candidate); n++)
    candidate = `${base}-${n}`;
  return candidate;
}

// ─── Import ──────────────────────────────────────────────────────────────────

/** Loads the assets and writes the converted texts into the entries of the plan. */
async function _buildImport(project, plan) {
  const files = [];
  const paths = [];
  for (const path of plan.assets) {
    const bytes = await Promise.resolve(plan.files.get(path).readBytes()).catch(() => null);
    if (!bytes)
      continue;
    const name = path.split('/').pop();
    files.push({ name, blob: new Blob([bytes], { type: getMimeTypeByFileName(name) }) });
    paths.push(path);
  }

  const items = await prepareAssetImport(project, files);
  const created = await createImportedAssets(items);
  const run = _convertDocs(plan, {
    assetNames: new Map(items.map((item, i) => [paths[i], item.name])),
    takenSlugs: new Set(getProjectLinks(project).map(link => link.slug)),
  });
  for (const [doc, content] of run.contents)
    doc.node.content = content;
  return { links: run.links, created };
}

function _addToProject(project, { links, created }) {
  project.links = [...getProjectLinks(project), ...links];
  project.assets = [...(project.assets ?? []), ...created.values()];
}

function _keepAssetBytes(project, created) {
  for (const [item, asset] of created)
    setAssetBlob(project, asset.id, item.blob);
}

/**
 * Adds the import to the open project (one undo step).
 * @param {Object} project - the open project
 * @param {MarkdownImportPlan} plan
 * @param {{ tabId?: string|null, tabName?: string, label?: string, isCanceled?: () => boolean }} options -
 *   tabId: into this tab, else a new one; label: undo description; isCanceled: asked before the project changes
 * @returns {Promise<{ tabId: string, nodeId: string|null }|null>} the tab and its first new entry, null if nothing was added
 */
export async function addMarkdownImport(project, plan, { tabId = null, tabName = '', label, isCanceled = () => false }) {
  const result = await _buildImport(project, plan);
  if (isCanceled() || project !== getOpenProject())
    return null;

  _keepAssetBytes(project, result.created);
  let tab = null;
  notifyOpenProjectChange(p => {
    tab = p.tabs.find(t => t.id === tabId) ?? createTab(tabName, p);
    tab.nodes.push(...plan.nodes);
    _addToProject(p, result);
  }, 'tabs', { history: { label } });
  // also texts of the project can use a new link name
  rebuildLinkUsages(project);
  return { tabId: tab.id, nodeId: plan.nodes[0]?.id ?? null };
}

/**
 * A new project with the import in its only tab.
 * @param {string} name
 * @param {MarkdownImportPlan} plan
 * @param {string} tabName
 * @returns {Promise<Object>} the project, not saved yet
 */
export async function createMarkdownProject(name, plan, tabName) {
  const project = createProject(name);
  const result = await _buildImport(project, plan);
  project.tabs = [];
  createTab(tabName, project).nodes = plan.nodes;
  _addToProject(project, result);
  _keepAssetBytes(project, result.created);
  return project;
}

/** @returns {number} entries of the plan, also the ones of folders without a file */
export function countMarkdownEntries(plan) {
  return flattenNodes(plan.nodes).length;
}
