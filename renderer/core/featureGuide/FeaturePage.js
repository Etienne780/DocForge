import featurePageCss from './FeaturePage.css?raw';
import { buildPreviewPage, buildLanguageCssForContent } from '@core/htmlBuilder/HtmlBuilder.js';
import { parseMarkdownAsync } from '@core/markdownParser/MarkdownParser.js';
import { getPresetDocThemes } from '@data/DocThemeManager.js';
import { state } from '@core/State.js';
import { getUiLanguage } from '@core/i18n/I18n.js';
import { MIME_TYPE } from '@core/MimeTypes.js';
import { escapeHTML } from '@common/Common.js';
import { getFeatureParts } from './FeatureContent.js';

// Page of one chapter of the feature guide, rendered like an entry in the doc editor preview

/** './images/a.de.png' -> function that loads it (data URL) */
const IMAGES = import.meta.glob('./images/**/*.{png,webp,svg}', { query: '?inline', import: 'default' });
const IMAGE_LINK = /(!\[[^\]\n]*\]\()features\//g;

const _codeBlockCache = new Map();
/** path -> { url, width, height } */
const _images = new Map();
let _pageStyleUrl = null;

export const getFeatureSectionId = entryId => `feature-${entryId}`;

/**
 * @param {import('./FeatureTabs.js').FeatureTab} tab
 * @returns {Promise<string>} HTML document
 */
export async function buildFeaturePage(tab) {
  const [dark, light] = ['Dark', 'Light'].map(name => getPresetDocThemes().find(theme => theme.name === name));
  const theme = (state.get('isDarkMode') ? dark : light) ?? getPresetDocThemes()[0];
  const context = { theme, ...await _loadImages(tab), sources: [] };

  const sections = [];
  for (const entry of tab.entries)
    sections.push(await _buildSection(entry, context));

  _pageStyleUrl ??= URL.createObjectURL(new Blob([featurePageCss], { type: MIME_TYPE.css }));
  return buildPreviewPage({
    bodyHTML: `<h1>${_titleHTML(tab)}</h1>\n${sections.join('\n')}`,
    theme,
    headHTML: `${buildLanguageCssForContent(context.project, context.sources.join('\n'), theme)}
    <link rel="stylesheet" href="${_pageStyleUrl}">`,
  });
}

const _titleHTML = item => escapeHTML(item.title[getUiLanguage()]).replace(/`([^`]+)`/g, '<code>$1</code>');

async function _buildSection(entry, context) {
  const parts = [];
  for (const [i, { kind, markdown }] of getFeatureParts(entry).entries()) {
    // every part is parsed on its own: an example has its own headings, footnotes and [toc]
    const parse = source => _parse(source, `${entry.id}-${i}`, context);
    parts.push(kind === 'text' ? await parse(markdown) : `<div class="feature-example">
      ${await parse(_sourceBlock(markdown))}
      <div class="feature-example__result">${await parse(markdown)}</div>
    </div>`);
  }
  return `<section class="feature" id="${getFeatureSectionId(entry.id)}">
    <h2>${_titleHTML(entry)}</h2>
    ${parts.join('\n')}
  </section>`;
}

/** Code block around Markdown, with more backticks than its content. */
function _sourceBlock(markdown) {
  const longest = Math.max(2, ...(markdown.match(/`+/g) ?? []).map(ticks => ticks.length));
  const fence = '`'.repeat(longest + 1);
  return `{label=none}\n${fence}\n${markdown}\n${fence}`;
}

async function _parse(markdown, nodeId, { theme, project, assets, sources }) {
  sources.push(markdown);
  return parseMarkdownAsync(markdown.replace(IMAGE_LINK, '$1assets/'), theme, project, {
    codeBlockCache: _codeBlockCache, nodeId, assets,
  });
}

// ─── Images ──────────────────────────────────────────────────────────────────

/** Images of a chapter as assets of a project that only exists for the parser. */
async function _loadImages(tab) {
  const language = getUiLanguage();
  const text = tab.entries.flatMap(entry => entry.content[language]).flat().join('\n');
  const names = new Set([...text.matchAll(/\]\(features\/([^)\s]+)\)/g)].map(match => match[1]));
  const loaded = new Map();
  await Promise.all([...names].map(async name => {
    const image = await _loadImage(name, language);
    if (image)
      loaded.set(name, image);
  }));

  return {
    project: {
      id: 'feature-guide', name: '', settings: {}, tabs: [], themes: [], languages: [], languagesStyles: [],
      assets: [...loaded].map(([name, { mime, size, width, height }]) => ({ id: name, name, mime, size, width, height })),
    },
    assets: {
      getUrl: id => loaded.get(id)?.url ?? null,
      isMissing: id => !loaded.has(id),
      load: async id => loaded.get(id) ?? null,
      getLink: () => null,
    },
  };
}

async function _loadImage(name, language) {
  const path = [`./images/${name.replace(/(\.\w+)$/, `.${language}$1`)}`, `./images/${name}`].find(file => IMAGES[file]);
  if (!path) {
    console.warn(`[FeaturePage]: image ${name} is missing`);
    return null;
  }
  if (!_images.has(path)) {
    const blob = _dataUrlToBlob(await IMAGES[path]());
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {});
    _images.set(path, { url, blob, mime: blob.type, size: blob.size, width: image.naturalWidth, height: image.naturalHeight });
  }
  return _images.get(path);
}

// no fetch(): the CSP has no data: for it
function _dataUrlToBlob(dataUrl) {
  const [, mime, base64, data] = dataUrl.match(/^data:([^;,]+)[^,]*?(;base64)?,(.*)$/s);
  const bytes = base64 ? Uint8Array.from(atob(data), char => char.charCodeAt(0)) : decodeURIComponent(data);
  return new Blob([bytes], { type: mime });
}
