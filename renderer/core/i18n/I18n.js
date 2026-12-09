import { eventBus } from '@core/EventBus.js';
import { strings } from './strings/index.js';
import { UI_LANGUAGE_IDS, FALLBACK_UI_LANGUAGE, UI_LANGUAGE_AUTO } from './Languages.js';

/**
 * Texts of the app UI.
 *
 * An entry in core/i18n/strings has one text per language (Languages.js):
 *
 *   title: {
 *     en: 'Recent projects',
 *     de: 'Zuletzt geöffnet'
 *   },
 *
 *   lastOpened: {
 *     vars: ['name'],                 // every {placeholder} of the texts, can be left out if there are none
 *     en: '{name} was opened',
 *     de: '{name} wurde geöffnet'
 *   },
 *
 *   A backslash before { escapes it: '\\p\\{L}' is the text \p{L} (no placeholder), '\\\\{name}'
 *   a backslash and the value of name (see PLACEHOLDER_REGEX).
 *
 *   count: {
 *     vars: ['count'],
 *     plural: 'count',                // the var that picks the form (Intl.PluralRules)
 *     en: { one: '{count} project', other: '{count} projects' },
 *     de: { one: '{count} Projekt', other: '{count} Projekte' }
 *   },
 *
 * Dev builds check all entries on start (I18nValidator.js, AppLoaderView).
 *
 * Few imports on purpose: almost every module uses t(), also the ones the syntax highlight
 * worker loads (no State, Platform or Common here).
 */

/**
 * Matches {name} placeholders with the backslashes right before them (group 1), name in group 2.
 * Escape: an odd number of backslashes before { makes {name} plain text ('\\{L}' -> {L}); of
 * the backslashes half are kept ('\\\\{p}' -> a backslash and the value of p). Backslashes
 * anywhere else stay as they are.
 */
export const PLACEHOLDER_REGEX = /(\\*)\{([A-Za-z_$][\w$]*)\}/g;

/**
 * Names of the real (not escaped) placeholders of a text.
 * @param {string} text
 * @returns {string[]}
 */
export function getPlaceholderNames(text) {
  const names = [];
  for (const [, slashes, name] of text.matchAll(PLACEHOLDER_REGEX)) {
    if (slashes.length % 2 === 0)
      names.push(name);
  }
  return names;
}

let _language = FALLBACK_UI_LANGUAGE;
const _pluralRules = new Map();
const _warned = new Set();

/**
 * True for an object that holds the texts of one entry (and not a group of entries).
 * @param {*} value
 */
export function isStringEntry(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
    && (UI_LANGUAGE_IDS.some(id => id in value) || 'vars' in value || 'plural' in value);
}

/**
 * Language that is used for a value of settings.uiLanguage.
 * @param {string} setting - 'auto' or a language id
 * @returns {string} language id
 */
export function resolveUiLanguage(setting) {
  if (UI_LANGUAGE_IDS.includes(setting))
    return setting;

  if (setting === UI_LANGUAGE_AUTO) {
    const systemLanguages = typeof navigator !== 'undefined'
      ? (navigator.languages?.length ? navigator.languages : [navigator.language])
      : [];
    for (const tag of systemLanguages) {
      const id = String(tag ?? '').toLowerCase().split('-')[0];
      if (UI_LANGUAGE_IDS.includes(id))
        return id;
    }
  }
  return FALLBACK_UI_LANGUAGE;
}

/**
 * Sets the language from settings.uiLanguage and follows its changes.
 * Call once after the settings are loaded. A change emits 'i18n:change' { language }.
 * @param {{ get: (key: string) => * }} settings - @core/Settings.js (passed in, see the imports above)
 */
export function initI18n(settings) {
  _setLanguage(resolveUiLanguage(settings.get('uiLanguage')));

  eventBus.on('settings:change:uiLanguage', ({ value }) => {
    const language = resolveUiLanguage(value);
    if (language === _language)
      return;
    _setLanguage(language);
    eventBus.emit('i18n:change', { language });
  });
}

function _setLanguage(language) {
  _language = language;
  if (typeof document !== 'undefined')
    document.documentElement.setAttribute('lang', language);
}

/** @returns {string} id of the current UI language */
export function getUiLanguage() {
  return _language;
}

/**
 * Entry of a key ('preferences.settings.colorMode.label'), null if there is none.
 * @param {string} key
 */
export function getStringEntry(key) {
  let value = strings;
  for (const part of String(key).split('.')) {
    if (!value || typeof value !== 'object' || !(part in value))
      return null;
    value = value[part];
  }
  return isStringEntry(value) ? value : null;
}

/** @param {string} key */
export function hasString(key) {
  return getStringEntry(key) !== null;
}

/**
 * Text of a key in the current language, with its placeholders replaced.
 * Missing text -> English text, missing entry -> the key itself.
 *
 * @param {string} key - e.g. 'preferences.title'
 * @param {Object<string, *>} [vars] - values of the placeholders, e.g. { count: 3 }
 * @returns {string}
 */
export function t(key, vars = {}) {
  const entry = getStringEntry(key);
  if (!entry) {
    _devWarn(`missing:${key}`, `[i18n] ${key}: no entry with this key`);
    return key;
  }

  let text = entry[_language] ?? entry[FALLBACK_UI_LANGUAGE];
  if (entry.plural) {
    const count = Number(vars[entry.plural]);
    const form = _getPluralRules(_language).select(Number.isFinite(count) ? count : 0);
    text = text?.[form] ?? text?.other;
  }

  if (typeof text !== 'string') {
    _devWarn(`invalid:${key}:${_language}`, `[i18n] ${key} (${_language}): no text`);
    return key;
  }

  return text.replace(PLACEHOLDER_REGEX, (match, slashes, name) => {
    // escape (see PLACEHOLDER_REGEX): half of the backslashes stay, an odd count keeps {name} as text
    const kept = slashes.slice(0, Math.floor(slashes.length / 2));
    if (slashes.length % 2 === 1)
      return `${kept}{${name}}`;
    if (vars[name] === undefined || vars[name] === null) {
      _devWarn(`var:${key}:${name}`, `[i18n] ${key}: no value for {${name}}`);
      return `${kept}{${name}}`;
    }
    return kept + String(vars[name]);
  });
}

/**
 * Replaces {{t:key}} in an HTML template with the escaped text (also inside attributes).
 * Used for the templates of views (BaseView) and components (ComponentLoader).
 * @param {string} html
 * @returns {string}
 */
export function translateTemplate(html) {
  return String(html).replace(/\{\{t:([^}]+)\}\}/g, (_, key) => _escapeHTML(t(key.trim())));
}

/** Same as escapeHTML() of @common/Common.js (not imported, see the imports above). */
function _escapeHTML(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function _getPluralRules(language) {
  if (!_pluralRules.has(language))
    _pluralRules.set(language, new Intl.PluralRules(language));
  return _pluralRules.get(language);
}

function _devWarn(id, message) {
  if (!import.meta.env?.DEV || _warned.has(id))
    return;
  _warned.add(id);
  console.warn(message);
}
