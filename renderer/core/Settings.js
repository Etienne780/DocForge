import { SETTINGS_SCHEMA_VERSION, SHORTCUTS_SCHEMA_VERSION } from '@core/AppMeta.js';
import { eventBus } from '@core/EventBus.js';
import { wrapEntity, unwrapEntity } from '@core/Envelope.js';
import { DEFAULT_TAB_SIZE, TAB_SIZE_RANGE, clamp } from '@common/Common.js';
import { UI_LANGUAGE_IDS, UI_LANGUAGE_AUTO } from '@core/i18n/Languages.js';
import { migrateSettings, migrateShortcuts } from '@migration/SettingsMigration.js';

/**
 * App settings (Preferences and the user keys of the shortcuts). Stored in their own
 * StorageManager slot 'settings' (desktop: <userData>/data/settings.json), exported as docforge.settings.json.
 * UI state that is no setting stays in @core/State.js.
 *
 * Events: 'settings:change' { key, value, previousValue }, 'settings:change:<key>' { value, previousValue }
 *
 * @typedef {Object} AppSettings
 * @property {string}  colorMode         - 'system' | 'dark' | 'light', resolved into state.isDarkMode (@data/AppThemeManager.js)
 * @property {string}  uiLanguage        - 'auto' (system language) or a language id of core/i18n/Languages.js
 * @property {string}  appThemeId        - selected app theme (@data/AppThemeManager.js), the variant follows isDarkMode
 * @property {string}  colorPickerMode   - 'sv-square' | 'hsl-wheel' | 'hsl-sliders' | 'rgb-sliders', view of every color picker
 * @property {boolean} hideWebProjectLimitWarn - web only: no warning when a new project would exceed the recent project limit
 * @property {string}  projectEditorMode - 'split' | 'editor' | 'preview'
 * @property {boolean} docEditorWordWrapEnabled - word wrap in the doc editor
 * @property {boolean} docEditorLineNumbersEnabled - line numbers left of the doc editor input
 * @property {boolean} docEditorTagOverlayEnabled - tag sections highlighted in the doc editor and its preview
 * @property {boolean} rememberEntryScroll - doc editor: reopening an entry restores its scroll position (session only)
 * @property {number}  historySize - max undo steps of the open project (@data/ProjectHistory.js)
 * @property {number}  defaultTabSize - tab size (project.settings.tabSize) of new projects
 * @property {number}  themePreviewHighlightAmount   - % white mixed into the color under the mouse in the theme editor preview, 0 = off
 * @property {number}  themePreviewHighlightDuration - ms of one pulse step (normal -> brightest) of that color
 * @property {Object}  shortcutOverrides - { "context:name": combo | '' } user keys of the shortcuts (ShortcutManager)
 */
const DEFAULT_SETTINGS = Object.freeze({
  colorMode: 'system',
  uiLanguage: UI_LANGUAGE_AUTO,
  appThemeId: 'docforge',
  colorPickerMode: 'sv-square',
  hideWebProjectLimitWarn: false,
  projectEditorMode: 'split',
  docEditorWordWrapEnabled: false,
  docEditorLineNumbersEnabled: true,
  docEditorTagOverlayEnabled: false,
  rememberEntryScroll: true,
  historySize: 100,
  defaultTabSize: DEFAULT_TAB_SIZE,
  themePreviewHighlightAmount: 10,
  themePreviewHighlightDuration: 1200,
  shortcutOverrides: Object.freeze({}),
});

/** Keys of the settings (also the ones moved out of the app state, see adoptLegacy). */
export const SETTING_KEYS = Object.freeze(Object.keys(DEFAULT_SETTINGS));

/** Keys that only accept a fixed set of values. */
const ALLOWED_VALUES = {
  colorMode: ['system', 'dark', 'light'],
  projectEditorMode: ['split', 'editor', 'preview'],
  colorPickerMode: ['sv-square', 'hsl-wheel', 'hsl-sliders', 'rgb-sliders'],
  uiLanguage: [UI_LANGUAGE_AUTO, ...UI_LANGUAGE_IDS],
};

/**
 * Number keys with a valid range (inclusive). Values outside are clamped when loading,
 * readers use getSettingNumber() so a value set at runtime stays in range too.
 */
export const NUMBER_RANGES = Object.freeze({
  themePreviewHighlightAmount:   { min: 0,   max: 100 },
  themePreviewHighlightDuration: { min: 200, max: 2000 },
  historySize:                   { min: 10,  max: 500 },
  defaultTabSize:                TAB_SIZE_RANGE,
});

const _copy = value => value !== null && typeof value === 'object' ? structuredClone(value) : value;

function _clamp(key, value) {
  const range = NUMBER_RANGES[key];
  return range ? clamp(value, range.min, range.max) : value;
}

/**
 * A valid value for `key` (numbers clamped), undefined if `value` can't be used.
 * @param {string} key
 * @param {*} value
 * @returns {*}
 */
function _normalizeValue(key, value) {
  const defaultValue = DEFAULT_SETTINGS[key];
  if (defaultValue === undefined || value === undefined || value === null)
    return undefined;
  if (key === 'shortcutOverrides')
    return migrateShortcuts(value, SHORTCUTS_SCHEMA_VERSION);
  if (typeof value !== typeof defaultValue)
    return undefined;
  if (typeof value === 'number')
    return Number.isFinite(value) ? _clamp(key, value) : undefined;
  if (ALLOWED_VALUES[key] && !ALLOWED_VALUES[key].includes(value))
    return undefined;
  return value;
}

/** @param {Object<string, string>} overrides @returns {Object} shortcuts envelope */
export function wrapShortcuts(overrides) {
  return wrapEntity('shortcuts', SHORTCUTS_SCHEMA_VERSION, { ...(overrides ?? {}) });
}

/**
 * User keys from a shortcuts envelope (or the plain object of the app state before 3.0.0).
 * @returns {Object<string, string>|null} null if `raw` is no object
 */
export function readShortcutsData(raw) {
  if (!raw || typeof raw !== 'object')
    return null;
  return unwrapEntity(raw, migrateShortcuts, SHORTCUTS_SCHEMA_VERSION);
}

/**
 * Valid values and shortcuts of a settings envelope (stored slot or exported file).
 * @returns {{ values: Object, shortcuts: Object<string, string>|null }|null} shortcuts: null if it has none
 */
export function readSettingsData(raw) {
  const data = unwrapEntity(raw, migrateSettings, SETTINGS_SCHEMA_VERSION);
  if (!data)
    return null;
  return { values: _validValues(data.values), shortcuts: readShortcutsData(data.shortcuts) };
}

function _validValues(raw) {
  const values = {};
  for (const key of SETTING_KEYS) {
    if (key === 'shortcutOverrides')
      continue;
    const value = _normalizeValue(key, raw?.[key]);
    if (value !== undefined)
      values[key] = value;
  }
  return values;
}

class SettingsManager {
  constructor() {
    /** @type {AppSettings} */
    this._values = _copy({ ...DEFAULT_SETTINGS });
    this._loaded = false;   // the 'settings' slot was read
    this._legacy = null;    // settings of the app state before 3.0.0 (adoptLegacy)
  }

  /** @param {string} key */
  get(key) {
    return this._values[key] ?? DEFAULT_SETTINGS[key];
  }

  /** @param {string} key @param {*} value */
  set(key, value) {
    const previousValue = this._values[key];
    this._values[key] = value;
    eventBus.emit('settings:change', { key, value, previousValue });
    eventBus.emit(`settings:change:${key}`, { value, previousValue });
  }

  /**
   * @param {{ withShortcuts?: boolean }} [options]
   * @returns {Object} settings envelope (storage slot, exported file)
   */
  snapshot({ withShortcuts = true } = {}) {
    const { shortcutOverrides, ...values } = this._values;
    return wrapEntity('settings', SETTINGS_SCHEMA_VERSION, {
      values,
      ...(withShortcuts ? { shortcuts: wrapShortcuts(shortcutOverrides) } : {}),
    });
  }

  /** StorageManager: the stored 'settings' slot. */
  load(raw) {
    const data = readSettingsData(raw);
    if (!data)
      return;
    this._values = { ..._copy({ ...DEFAULT_SETTINGS }), ...data.values, shortcutOverrides: data.shortcuts ?? {} };
    this._loaded = true;
  }

  reset() {
    this._values = _copy({ ...DEFAULT_SETTINGS });
  }

  /**
   * The settings were part of the app state before 3.0.0 (@core/State.js hands them over
   * while loading). Used once if there is no 'settings' slot yet, see finishLoad().
   * @param {Object} values - state keys of SETTING_KEYS
   */
  adoptLegacy(values) {
    this._legacy = values;
  }

  /** After StorageManager loaded every slot: takes the legacy settings if there was no slot. */
  finishLoad() {
    if (!this._loaded && this._legacy) {
      this._values = {
        ..._copy({ ...DEFAULT_SETTINGS }),
        ..._validValues(this._legacy),
        shortcutOverrides: readShortcutsData(this._legacy.shortcutOverrides) ?? {},
      };
      this.set('shortcutOverrides', this._values.shortcutOverrides); // saved by the auto-save
    }
    this._legacy = null;
    this._loaded = true;
  }
}

/** Singleton settings instance. */
export const settings = new SettingsManager();

/**
 * Default value of a setting (e.g. for "reset").
 * @param {string} key
 * @returns {*} a copy for objects
 */
export function getSettingDefault(key) {
  return _copy(DEFAULT_SETTINGS[key]);
}

/**
 * Reads a number setting, clamped into its NUMBER_RANGES range.
 * @param {string} key
 * @returns {number}
 */
export function getSettingNumber(key) {
  const value = settings.get(key);
  return typeof value === 'number' && Number.isFinite(value) ? _clamp(key, value) : DEFAULT_SETTINGS[key];
}
