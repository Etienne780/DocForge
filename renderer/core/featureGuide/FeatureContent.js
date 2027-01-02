import { strings } from '@core/i18n/strings/index.js';
import { t, getStringEntry, getUiLanguage } from '@core/i18n/I18n.js';
import { UI_LANGUAGE_IDS, FALLBACK_UI_LANGUAGE } from '@core/i18n/Languages.js';
import { shortcutManager } from '@core/ShortcutManager.js';
import { ELEMENT_PROPERTIES } from '@core/markdownParser/PropertyElements.js';
import { getPropertyValues, isFlagProperty } from '@core/markdownParser/PropertyDefs.js';
import { EMBED_COMMON_PROPERTIES, getAllEmbedProperties } from '@core/markdownParser/EmbedTypes.js';
import { DIAGRAM_COMMON_PROPERTIES, getDiagramType, diagramPropertyTextKey } from '@core/markdownParser/diagrams/Diagrams.js';
import { getPresetLanguages } from '@data/SyntaxDefinitionManager.js';
import { getPresetDocThemes } from '@data/DocThemeManager.js';

// Texts of the feature guide: fills in the placeholders (see FeatureTabs.js) and searches the entries

const PLACEHOLDER = /\{\{([a-zA-Z]+)(?::([^}]+))?\}\}/g;
const EXAMPLE = '{{example}}';

/** Text of a UI string in a language, null if there is none. */
function _uiText(key, language) {
  const entry = getStringEntry(key);
  if (!entry)
    return null;
  return language === getUiLanguage() ? t(key) : entry[language] ?? entry[FALLBACK_UI_LANGUAGE];
}

const _cell = text => String(text ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

/** Inline code, also for text with backticks. */
const _code = text => (text.includes('`') ? `\`\` ${text} \`\`` : `\`${text}\``);

function _table(headers, rows) {
  return [
    `| ${headers.join(' | ')} |`,
    `|${headers.map(() => '---').join('|')}|`,
    ...rows.map(row => `| ${row.map(_cell).join(' | ')} |`),
  ].join('\n');
}

const _header = (name, language) => _uiText(`features.headers.${name}`, language);

// ─── Lists from the code ─────────────────────────────────────────────────────

/** Properties of `table`, `col,row,cell`, `diagram:flow`, … with the key of their description. */
function _getProperties(elements) {
  const [element, type] = elements.split(':');
  if (element === 'diagram') {
    const defs = type ? getDiagramType(type).properties : DIAGRAM_COMMON_PROPERTIES;
    return defs.map(def => ({ def, key: diagramPropertyTextKey(type ?? '', 'completion', def.name) }));
  }

  // the same property of several elements (col, row, cell) is listed once
  const result = new Map();
  for (const name of elements.split(',')) {
    const defs = name === 'embed' ? [...EMBED_COMMON_PROPERTIES, ...getAllEmbedProperties()] : ELEMENT_PROPERTIES[name];
    for (const def of defs) {
      if (!result.has(def.name))
        result.set(def.name, { def, key: `editorTools.completions.${name}.${def.name}` });
    }
  }
  return [...result.values()];
}

function _buildPropertyTable(elements, language) {
  const properties = _getProperties(elements);
  if (!properties.length)
    return '';
  return _table(
    [_header('property', language), _header('values', language), _header('description', language)],
    properties.map(({ def, key }) => {
      const values = getPropertyValues(def) ?? [];
      const written = isFlagProperty(def) ? def.name : `${def.name}=…`;
      return [_code(written), values.map(value => _code(value)).join(' '), _uiText(key, language)];
    }),
  );
}

function _buildSettingsTable(language) {
  const settings = Object.entries(strings.preferences.settings).filter(([, texts]) => texts.label && texts.description);
  return _table(
    [_header('setting', language), _header('description', language)],
    settings.map(([name]) => ['label', 'description'].map(part => _uiText(`preferences.settings.${name}.${part}`, language))),
  );
}

function _buildShortcutTable(context, language) {
  return _table(
    [_header('function', language), _header('key', language)],
    shortcutManager.getAll().filter(shortcut => shortcut.context === context).sort((a, b) => a.order - b.order)
      .map(({ name, displayCombo }) => [_uiText(`hotkeys.shortcuts.${name}`, language), displayCombo ? _code(displayCombo) : '–']),
  );
}

/** Current key of a shortcut; a name can exist in several contexts, the doc editor and global ones win. */
function _buildKey(name, language) {
  const shortcuts = shortcutManager.getAll().filter(shortcut => shortcut.name === name);
  const shortcut = ['docEditor', 'global'].map(context => shortcuts.find(entry => entry.context === context)).find(Boolean) ?? shortcuts[0];
  return shortcut?.displayCombo ? _code(shortcut.displayCombo) : `(${_uiText('features.noKey', language)})`;
}

const _nameList = items => items.map(item => item.name).join(', ');

const PLACEHOLDERS = {
  key: _buildKey,
  props: _buildPropertyTable,
  settings: (_, language) => _buildSettingsTable(language),
  shortcuts: _buildShortcutTable,
  languages: () => _nameList([...getPresetLanguages()].sort((a, b) => a.name.localeCompare(b.name))),
  docThemes: () => _nameList(getPresetDocThemes()),
};

function _expand(text, language) {
  return text.replace(PLACEHOLDER, (match, name, value) => PLACEHOLDERS[name]?.(value, language) ?? match);
}

// ─── Content ─────────────────────────────────────────────────────────────────

/** Source of the example of an entry, '' without one. */
function _getExample(entry, language) {
  return (entry.example?.[language] ?? entry.example ?? []).join('\n');
}

/**
 * Markdown of an entry, split at its example.
 * @param {import('./FeatureTabs.js').FeatureEntry} entry
 * @param {string} [language]
 * @returns {{ kind: 'text'|'example', markdown: string }[]}
 */
export function getFeatureParts(entry, language = getUiLanguage()) {
  const parts = [];
  for (const item of entry.content[language]) {
    const paragraph = [item].flat().join('\n');
    if (paragraph === EXAMPLE)
      parts.push({ kind: 'example', markdown: _getExample(entry, language) });
    else if (parts.at(-1)?.kind === 'text')
      parts.at(-1).markdown += `\n\n${_expand(paragraph, language)}`;
    else
      parts.push({ kind: 'text', markdown: _expand(paragraph, language) });
  }
  return parts;
}

/** Title in the UI language without Markdown. */
export function getFeatureTitle(item) {
  return item.title[getUiLanguage()].replace(/`/g, '');
}

// ─── Search ──────────────────────────────────────────────────────────────────

/** Lower case without accents, every character stays one character (positions are kept for the highlights). */
export function foldText(text) {
  return Array.from({ length: text.length }, (_, i) => {
    const folded = text[i].normalize('NFD')[0].toLowerCase();
    return folded.length === 1 ? folded : text[i];
  }).join('');
}

/** Words of a query; "Ctrl + B" is one word. */
export function getSearchWords(query) {
  return foldText(query).replace(/\s*\+\s*(?=\S)/g, '+').split(/\s+/).filter(Boolean);
}

/** [at the start of a word, inside of one] */
const SCORES = { title: [100, 60], keywords: [50, 25], text: [10, 4] };

const _searchable = text => ` ${foldText(text).replace(/\s*\+\s*(?=\S)/g, '+').replace(/[`*|]/g, ' ')}`;

/**
 * Index for searchFeatures(): the texts of all languages with the lists and keys filled in.
 * @param {import('./FeatureTabs.js').FeatureTab[]} tabs
 */
export function buildFeatureIndex(tabs) {
  const all = getText => _searchable(UI_LANGUAGE_IDS.map(getText).join(' \n '));
  return tabs.flatMap(tab => tab.entries.map(entry => ({
    tab,
    entry,
    title: all(language => entry.title[language]),
    keywords: all(language => `${entry.keywords[language]}, ${tab.title[language]}`),
    text: all(language => getFeatureParts(entry, language).map(part => part.markdown).join('\n')),
  })));
}

/**
 * Entries that contain every word of the query, the best first.
 * @param {ReturnType<typeof buildFeatureIndex>} index
 * @param {string} query
 */
export function searchFeatures(index, query) {
  const words = getSearchWords(query);
  const phrase = words.join(' ');
  const results = [];
  for (const item of index) {
    let score = item.title.includes(` ${phrase}`) ? 50 : 0;
    const found = words.every(word => {
      const best = Math.max(0, ...Object.entries(SCORES).map(([field, [start, inside]]) => _scoreWord(item[field], word, start, inside)));
      score += best;
      return best > 0;
    });
    if (found)
      results.push({ ...item, score });
  }
  return results.sort((a, b) => b.score - a.score);
}

function _scoreWord(text, word, startScore, insideScore) {
  let score = 0;
  for (let i = text.indexOf(word); i !== -1; i = text.indexOf(word, i + 1)) {
    if (!/[\p{L}\p{N}]/u.test(text[i - 1]))
      return startScore;
    score = insideScore;
  }
  return score;
}
