import {
  UI_STATE_SCHEMA_VERSION,
  RECENT_PROJECT_SCHEMA_VERSION,
  PRESET_PROJECT_SCHEMA_VERSION,
  PRESET_THEME_SCHEMA_VERSION,
  THEME_SCHEMA_VERSION
} from '@core/AppMeta.js'
import { eventBus } from '@core/EventBus.js';
import { cleanSaveProject, wrapStoredProject } from '@data/ProjectManager.js';
import { wrapEntity, unwrapEntity } from '@core/Envelope.js';
import { migrateRecentProject } from '@migration/RecentProjectMigration.js';
import { migratePresetProject } from '@migration/PresetProjectMigration.js';
import { migratePresetTheme } from '@migration/PresetThemeMigration.js';
import { removeUnknownProperties } from '@common/Common.js';
import { settings, SETTING_KEYS } from '@core/Settings.js';

/**
 * Default state shape. All keys use full camelCase. Settings (Preferences, shortcuts) are in @core/Settings.js.
 *
 * @typedef {Object} AppState
 * @property {Array}    recentProjects    -  Array of on web project it self and on desktop path to project with last opend date
 * @property {Array}    projectPresets    -  Array of { id, name, project: <Project-Snapshot> }
 * @property {Array}    themePresets      -  Array of { id, name, theme: <Theme-Snapshot> }
 * @property {boolean}  isDarkMode        - runtime only: dark colors are active (settings.colorMode resolved, @data/AppThemeManager.js)
 * @property {Object}   editorColors      - legacy: doc editor colors before app themes, moved into a custom app theme on start (AppThemeManager)
 * @property {Object}   languageEditorPreviewStyles - { "<projectId>:<langId>": styleId } style of the language editor preview
 * @property {boolean}  languageEditorPreviewWrap - word wrap in the language editor preview
 * @property {boolean}  languageEditorPreviewWhitespace - whitespace markers in the language editor preview
 * @property {Object}   tutorialsSeen - { [viewId]: true } tutorials that were started once (@common/tutorial/TutorialManager.js)
 * @property {boolean}  assetImportInsert - last choice of "Insert at the cursor" in the asset import dialog
 * @property {boolean}  docConsoleOpen - the console of the doc editor is open (otherwise only its bar)
 * @property {number}   docConsoleHeight - px, height of the open console
 * @property {boolean}  docSidebarLeftOpen - left sidebar of the doc editor is open (otherwise only a narrow bar)
 * @property {number}   docSidebarLeftWidth - px, width of the open left sidebar
 * @property {boolean}  docSidebarRightOpen - like docSidebarLeftOpen
 * @property {number}   docSidebarRightWidth - like docSidebarLeftWidth
 * @property {boolean}  langSidebarLeftOpen - the same for the sidebars of the language editor
 * @property {number}   langSidebarLeftWidth
 * @property {boolean}  langSidebarRightOpen
 * @property {number}   langSidebarRightWidth
 * @property {string|null} latestKnownVersion - newest app version the auto-updater reported (info modal shows it if newer than APP_VERSION)
*/
const DEFAULT_STATE = {
  isFirstLaunch: true,
  recentProjects: [],
  projectPresets: [],
  themePresets: [],
  isDarkMode: true,
  appereanceSortAction: 'none',
  skippedUpdateVersion: null,
  editorColors: { dark: {}, light: {} },
  languageEditorPreviewStyles: {},
  latestKnownVersion: null,
  languageEditorPreviewWrap: false,
  languageEditorPreviewWhitespace: false,
  tutorialsSeen: {},
  assetImportInsert: false,
  docConsoleOpen: false,
  docConsoleHeight: 200,
  docSidebarLeftOpen: true,
  docSidebarLeftWidth: 200,
  docSidebarRightOpen: true,
  docSidebarRightWidth: 200,
  langSidebarLeftOpen: true,
  langSidebarLeftWidth: 240,
  langSidebarRightOpen: true,
  langSidebarRightWidth: 320,
};

/**
 * Value type for keys whose DEFAULT_STATE value is null (null is always allowed too)
 */
const NULLABLE_TYPES = {
  skippedUpdateVersion: 'string',
  latestKnownVersion: 'string',
};

/**
 * Steps of the stored UI state, keyed by the target UI_STATE_SCHEMA_VERSION.
 */
const UI_STATE_MIGRATION_STEPS = {
  // isDarkMode (bool) -> colorMode ('dark' | 'light'), isDarkMode is runtime only now
  // (colorMode and the other settings then move to @core/Settings.js, see _migrateUIState)
  2: raw => {
    const { isDarkMode, ...rest } = raw;
    return typeof isDarkMode === 'boolean' && rest.colorMode === undefined
      ? { ...rest, colorMode: isDarkMode ? 'dark' : 'light' }
      : rest;
  },
};

/**
 * Returns the type of a value like typeof, but separates 'array' and 'null' from 'object'
 * @param {*} value
 * @returns {string}
 */
function getValueType(value) {
  if (value === null)
    return 'null';
  if (Array.isArray(value))
    return 'array';
  return typeof value;
}

/**
 * marks the vars that should be saved in the state save
 */
const PERSISTED_KEYS = [
  'isFirstLaunch',
  'appereanceSortAction',
  'skippedUpdateVersion',
  'editorColors',
  'languageEditorPreviewStyles',
  'latestKnownVersion',
  'languageEditorPreviewWrap',
  'languageEditorPreviewWhitespace',
  'tutorialsSeen',
  'assetImportInsert',
  'docConsoleOpen',
  'docConsoleHeight',
  'docSidebarLeftOpen',
  'docSidebarLeftWidth',
  'docSidebarRightOpen',
  'docSidebarRightWidth',
  'langSidebarLeftOpen',
  'langSidebarLeftWidth',
  'langSidebarRightOpen',
  'langSidebarRightWidth',
];

/**
 * StateManager - central state store with EventBus change notifications.
 *
 * Events emitted when a value changes:
 *   'state:change'           - { key, value, previousValue }
 *   'state:change:<key>'     - { value, previousValue }
 *
 * Example:
 *   state.set('appereanceSortAction', 'name');
 *   // -> emits 'state:change' and 'state:change:appereanceSortAction'
 */
class StateManager {
  constructor() {
    /** @type {AppState} */
    this._state = { ...DEFAULT_STATE };
  }

  /**
   * Get a value from state.
   * @param {string} key
   * @returns {*}
   */
  get(key) {
    return this._state[key] ?? DEFAULT_STATE[key];
  }

  /**
   * Set a value in state and emit change events.
   * @param {string} key
   * @param {*} value
   */
  set(key, value) {
    const previousValue = this._state[key];
    this._state[key] = value;

    this.notify(key, { value, previousValue });
  }

  /**
   * Emit a change event for a given state key, optionally scoped to a sub-property.
   * @param {string} key - The state key to notify.
   * @param {{value: *, previousValue: *}} payload - Object containing current and previous values.
   * @param {string|null} [extension=null] - Optional sub-property identifier.
   */
  notify(key, { value, previousValue }, extension = null) {
    const eventPayload = { key, value, previousValue };
    eventBus.emit('state:change', eventPayload);
    eventBus.emit(`state:change:${key}${(extension ? ':' + extension : '')}`, { value, previousValue });
  }

  /**
   * Returns a shallow copy of the entire state object.
   * @returns {AppState}
   */
  snapshot() {
    return { ...this._state };
  }

  uiStateSnapshot() {
    const snapshot = {};

    for (const key of PERSISTED_KEYS) {
      snapshot[key] = this._state[key];
    }

    return wrapEntity('state', UI_STATE_SCHEMA_VERSION, snapshot);
  }

  /**
   * Returns a shallow copy of the recent projects object with the current storage version
   * @returns {WrapEntity}
   */
  recentProjectsSnapshot() {
    const recentProjects = this._state.recentProjects.map(recent => {
      const snapshot = { ...recent };

      // in web, projects are stored inside of recentProjects so they need to be wrapped separately
      if (snapshot.project)
        snapshot.project = wrapStoredProject(cleanSaveProject(snapshot.project));

      return snapshot;
    })
    
    return wrapEntity('recentProject', RECENT_PROJECT_SCHEMA_VERSION, recentProjects); 
  }

  /**
   * Returns a shallow copy of the project presets object with the current storage version
   * @returns {WrapEntity}
   */
  projectPresetsSnapshot() {
    const projectPresets = this._state.projectPresets;

    return wrapEntity('projectPresets', PRESET_PROJECT_SCHEMA_VERSION, projectPresets);
  }

  /**
   * Returns a shallow copy of the theme presets object with the current storage version
   * @returns {WrapEntity}
   */
  themePresetsSnapshot() {
    // every theme in its own envelope, see PresetThemeMigration
    const themePresets = this._state.themePresets.map(theme => wrapEntity('theme', THEME_SCHEMA_VERSION, theme));

    return wrapEntity('themePresets', PRESET_THEME_SCHEMA_VERSION, themePresets);
  }

  /**
   * Resets the session state to its default values.
   */
  reset() {
    this._state = { ...DEFAULT_STATE };
  }

  uiStateReset() {
    for (const key of PERSISTED_KEYS) {
      this._state[key] = DEFAULT_STATE[key];
    }
  }

  resetRecentProjects() {
    this._state.recentProjects = [];
  }

  resetProjectPresets() {
    this._state.projectPresets = [];
  }

  resetThemePresets() {
    this._state.themePresets = [];
  }

  /**
   * Load state vaia storag manager subscription. Merges with defaults to handle missing keys.
   * If no stored state is found, sets DEFAULT_STATE
   */
  load(rawData) {
    const data = unwrapEntity(rawData, this._migrateUIState, UI_STATE_SCHEMA_VERSION);
    if (!data) {
      this.uiStateReset();
      return;
    }

    for (const key of PERSISTED_KEYS) {
      this._state[key] = data[key];
    }
    this._repairInvalidValues();
  }

  loadRecentProjects(rawData) {
    const data = unwrapEntity(rawData, migrateRecentProject, RECENT_PROJECT_SCHEMA_VERSION);
    if (!data) {
      this.resetRecentProjects();
      return;
    }

    if (!Array.isArray(data)) {
      this.resetRecentProjects();
      return;
    }

    this._state.recentProjects = data;
  }

  loadProjectPresets(rawPresetData) {
    const presetData = unwrapEntity(rawPresetData, migratePresetProject, PRESET_PROJECT_SCHEMA_VERSION);
    if (!presetData)
      return;

    if (!Array.isArray(presetData)) {
      this.resetProjectPresets();
      return;
    }

    this._state.projectPresets = presetData;
  }

  loadThemePresets(rawPresetData) {
    const presetData = unwrapEntity(rawPresetData, migratePresetTheme, PRESET_THEME_SCHEMA_VERSION);
    if (!presetData) {
      return;
    }

    if (!Array.isArray(presetData)) {
      this.resetThemePresets();
      return;
    }

    this._state.themePresets = presetData;
  }

  _migrateUIState(raw, version, currentVersion) {
    let migrated = raw ?? {};
    for (const v of Object.keys(UI_STATE_MIGRATION_STEPS).map(Number).sort((a, b) => a - b)) {
      if (version < v)
        migrated = UI_STATE_MIGRATION_STEPS[v](migrated);
    }

    // the settings were stored here before 3.0.0: handed over, used if there is no settings slot yet
    const legacy = Object.fromEntries(SETTING_KEYS.filter(key => key in migrated).map(key => [key, migrated[key]]));
    if (Object.keys(legacy).length)
      settings.adoptLegacy(legacy);

    let state = {
      ...DEFAULT_STATE,
      ...migrated,
    };

    removeUnknownProperties(state, DEFAULT_STATE);
    return state;
  }

  /**
   * Ensures all state values match the type of their DEFAULT_STATE value after loading from storage.
   * Keys with a null default take their type from NULLABLE_TYPES.
   * Invalid values are replaced with the default.
   */
  _repairInvalidValues() {
    for (const key of Object.keys(DEFAULT_STATE)) {
      const value = this._state[key];
      const defaultValue = DEFAULT_STATE[key];

      const isValid = defaultValue === null
        ? value === null || getValueType(value) === NULLABLE_TYPES[key]
        : getValueType(value) === getValueType(defaultValue);

      if (!isValid)
        this._state[key] = Array.isArray(defaultValue) ? structuredClone(defaultValue) : defaultValue;
    }
    this._state.editorColors = this._repairEditorColors(this._state.editorColors);
  }

  /** Keeps only { dark: { token: string }, light: { ... } }. */
  _repairEditorColors(colors) {
    const repaired = { dark: {}, light: {} };
    for (const mode of Object.keys(repaired)) {
      const source = colors?.[mode];
      if (!source || typeof source !== 'object')
        continue;
      for (const [token, value] of Object.entries(source)) {
        if (typeof value === 'string' && value)
          repaired[mode][token] = value;
      }
    }
    return repaired;
  }
}

/** Singleton StateManager instance. */
export const state = new StateManager();

/**
 * Default value of a state key.
 * @param {string} key
 * @returns {*} a copy for objects and arrays
 */
export function getStateDefault(key) {
  const value = DEFAULT_STATE[key];
  return value !== null && typeof value === 'object' ? structuredClone(value) : value;
}
