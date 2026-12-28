import {
  PROJECT_SCHEMA_VERSION,
  THEME_SCHEMA_VERSION,
  SYNTAX_DEFINITION_SCHEMA_VERSION,
  LANGUAGE_STYLE_SCHEMA_VERSION,
  APP_THEME_SCHEMA_VERSION,
  EXPORT_PROFILE_SCHEMA_VERSION,
  CLIPBOARD_SCHEMA_VERSION,
  SETTINGS_SCHEMA_VERSION,
  SHORTCUTS_SCHEMA_VERSION,
} from '@core/AppMeta.js';
import { t } from '@core/i18n/I18n.js';

/**
 * Every persisted type with its own schema version is stored in its own envelope,
 * also when it sits inside another file (e.g. the themes / languages / styles of a
 * .dfproj), so it can always be migrated on its own. See FILE_FORMATS.md.
 */

/**
 * Newest version this app can read, per envelope kind that can appear in a user file.
 * @type {Object<string, number>}
 */
const FILE_KIND_VERSIONS = {
  project:        PROJECT_SCHEMA_VERSION,
  theme:          THEME_SCHEMA_VERSION,
  language:       SYNTAX_DEFINITION_SCHEMA_VERSION,
  languageStyle:  LANGUAGE_STYLE_SCHEMA_VERSION,  // .dflangstyle package / style entry of a .dflang
  highlightStyle: LANGUAGE_STYLE_SCHEMA_VERSION,  // bare style inside a project
  appTheme:       APP_THEME_SCHEMA_VERSION,
  exportProfile:  EXPORT_PROFILE_SCHEMA_VERSION,   // profile inside a project
  exportProfiles: EXPORT_PROFILE_SCHEMA_VERSION,   // docforge.exports.json
  clipboard:      CLIPBOARD_SCHEMA_VERSION,        // copied items (@core/Clipboard.js)
  settings:       SETTINGS_SCHEMA_VERSION,         // app settings, docforge.settings.json (@core/Settings.js)
  shortcuts:      SHORTCUTS_SCHEMA_VERSION,        // user keys, docforge.shortcuts.json / inside settings
};

export function wrapEntity(kind, entityVersion, data) {
  return { kind, storageVersion: entityVersion, data };
}

export function unwrapEntity(raw, migrateFn, currentVersion) {
  if (!raw || typeof raw !== 'object')
    return null;

  const version = raw.storageVersion ?? 0;
  const data = 'data' in raw ? raw.data : raw;

  return migrateFn ? migrateFn(data, version, currentVersion) : raw;
}

/**
 * @param {*} raw
 * @returns {boolean} true if raw has the shape of wrapEntity()
 */
export function isEnvelope(raw) {
  return !!raw
    && typeof raw === 'object'
    && !Array.isArray(raw)
    && typeof raw.kind === 'string'
    && typeof raw.storageVersion === 'number'
    && 'data' in raw;
}

/**
 * Unwraps an entry that is nested in another file. Entries without an envelope are
 * runtime data (already in the current shape) and only get their defaults filled in.
 * @param {*} entry
 * @param {Function} migrateFn - (data, storedVersion) => migrated data
 * @param {number} currentVersion
 * @returns {*}
 */
export function unwrapNestedEntity(entry, migrateFn, currentVersion) {
  return isEnvelope(entry)
    ? unwrapEntity(entry, migrateFn, currentVersion)
    : migrateFn(entry, currentVersion);
}

/**
 * Looks through a parsed user file (incl. all nested envelopes) for an envelope
 * that is newer than this app can read.
 * @param {*} raw
 * @returns {{ kind: string, storageVersion: number, supportedVersion: number } | null}
 */
export function findNewerEnvelope(raw) {
  const stack = [raw];
  while (stack.length) {
    const value = stack.pop();
    if (!value || typeof value !== 'object')
      continue;

    if (isEnvelope(value)) {
      const supportedVersion = FILE_KIND_VERSIONS[value.kind];
      if (supportedVersion !== undefined && value.storageVersion > supportedVersion)
        return { kind: value.kind, storageVersion: value.storageVersion, supportedVersion };
    }

    for (const child of Array.isArray(value) ? value : Object.values(value)) {
      if (child && typeof child === 'object')
        stack.push(child);
    }
  }
  return null;
}

/** A user file (or an entry nested in it) comes from a newer app version. */
export class NewerFileVersionError extends Error {
  /** @param {{ kind: string, storageVersion: number, supportedVersion: number }} info */
  constructor(info) {
    super(t('common.newerFileVersion'));
    this.name = 'NewerFileVersionError';
    this.info = info;
  }
}

/**
 * Rejects a parsed user file that is, or contains, an envelope newer than this app.
 * Only for files of the user (projects, .dftheme, .dflang, ...), not for the app's own storage.
 * @param {*} raw
 * @throws {NewerFileVersionError}
 */
export function assertFileNotNewer(raw) {
  const newer = findNewerEnvelope(raw);
  if (newer)
    throw new NewerFileVersionError(newer);
}
