import { APP_VERSION, FILE_EXTENSION_SETTINGS, FILE_EXTENSION_SHORTCUTS } from '@core/AppMeta.js';
import { eventBus } from '@core/EventBus.js';
import { assertFileNotNewer, NewerFileVersionError } from '@core/Envelope.js';
import { exportWithSaveDialog, pickImportFile } from '@core/PlatformFiles.js';
import { settings, readSettingsData, readShortcutsData, wrapShortcuts } from '@core/Settings.js';
import { shortcutManager } from '@core/ShortcutManager.js';
import { getAppTheme } from '@data/AppThemeManager.js';
import { t } from '@core/i18n/I18n.js';
import { MIME_TYPE } from '@core/MimeTypes.js';

/*
 * Settings and shortcut files: .dfsettings (settings envelope, shortcuts optional inside)
 * and .dfshortcuts (shortcuts envelope). See FILE_FORMATS.md.
 */


const _toast = (key, type = 'error') => eventBus.emit('toast:show', { message: t(`preferences.transfer.${key}`), type });

/** @param {{ withShortcuts: boolean }} options @returns {Promise<boolean>} written */
export function exportSettingsFile({ withShortcuts }) {
  const content = JSON.stringify({ ...settings.snapshot({ withShortcuts }), appVersion: APP_VERSION }, null, 2);
  return exportWithSaveDialog(content, t('preferences.transfer.settingsFileName'), FILE_EXTENSION_SETTINGS, MIME_TYPE.json);
}

/** @returns {Promise<boolean>} written */
export function exportShortcutsFile() {
  const content = JSON.stringify({ ...wrapShortcuts(settings.get('shortcutOverrides')), appVersion: APP_VERSION }, null, 2);
  return exportWithSaveDialog(content, t('preferences.transfer.shortcutsFileName'), FILE_EXTENSION_SHORTCUTS, MIME_TYPE.json);
}

/** Parsed envelope of a picked file, null (with a toast) if it can't be used. */
async function _pickEnvelope(extensions, kinds) {
  const result = await pickImportFile(extensions.map(extension => extension.slice(1)));
  if (result.canceled || !result.data)
    return null;
  let raw;
  try {
    raw = JSON.parse(result.data);
  } catch {
    raw = null;
  }
  if (!raw || typeof raw !== 'object' || !kinds.includes(raw.kind)) {
    _toast('invalidFile');
    return null;
  }
  try {
    assertFileNotNewer(raw);
  } catch (error) {
    if (!(error instanceof NewerFileVersionError))
      throw error;
    eventBus.emit('toast:show', { message: error.message, type: 'error' });
    return null;
  }
  return raw;
}

/**
 * Asks for a .dfsettings file.
 * @returns {Promise<{ values: Object, shortcuts: Object<string, string>|null }|null>}
 */
export async function pickSettingsFile() {
  const raw = await _pickEnvelope([FILE_EXTENSION_SETTINGS], ['settings']);
  return raw ? readSettingsData(raw) : null;
}

/**
 * Asks for a .dfshortcuts file (or the shortcuts of a .dfsettings file).
 * @returns {Promise<Object<string, string>|null>}
 */
export async function pickShortcutsFile() {
  const raw = await _pickEnvelope([FILE_EXTENSION_SHORTCUTS, FILE_EXTENSION_SETTINGS], ['shortcuts', 'settings']);
  if (!raw)
    return null;
  const shortcuts = raw.kind === 'settings' ? readSettingsData(raw)?.shortcuts : readShortcutsData(raw);
  if (!shortcuts) {
    _toast('fileHasNoShortcuts');
    return null;
  }
  return shortcuts;
}

/**
 * Takes the values of a settings file; an app theme that doesn't exist here is skipped.
 * @param {{ values: Object, shortcuts: Object<string, string>|null }} data
 * @param {{ withShortcuts: boolean }} options
 */
export function applySettingsData({ values, shortcuts }, { withShortcuts }) {
  for (const [key, value] of Object.entries(values)) {
    if (key === 'appThemeId' && !getAppTheme(value))
      continue;
    if (JSON.stringify(settings.get(key)) !== JSON.stringify(value))
      settings.set(key, value);
  }
  if (withShortcuts && shortcuts)
    applyShortcuts(shortcuts);
}

/** Replaces the user keys of the shortcuts. @param {Object<string, string>} overrides */
export function applyShortcuts(overrides) {
  shortcutManager.setOverrides(overrides);
  settings.set('shortcutOverrides', shortcutManager.getOverrides());
}
