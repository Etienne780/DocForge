import { migrateProject } from '@migration/ProjectMigration.js';
import { migrateTheme } from '@migration/ThemeMigration.js';
import { t } from '@core/i18n/I18n.js';

export function importProject(jsonObj) {
  if (!_validJSONObject(jsonObj) || !jsonObj?.data)
    throw Error(t('common.invalidProjectStructure'));

  // also migrates the nested themes / languages / styles
  return migrateProject(jsonObj.data, jsonObj.storageVersion ?? 0);
}

export function importTheme(jsonObj, project) {
  if (!_validJSONObject(jsonObj) || !jsonObj.data)
    throw Error(t('common.invalidProjectStructure'));

  const theme = migrateTheme(jsonObj.data, jsonObj.storageVersion ?? 0);
  project.themes.push(theme);
}

function _validJSONObject(jsonObj) {
  return jsonObj && typeof jsonObj === 'object';
}
