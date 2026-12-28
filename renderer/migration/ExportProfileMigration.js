import { normalizeExportProfile } from '@data/ExportProfileManager.js';

// Steps of a single export profile (project.exportProfiles, docforge.exports.json).
const migrationSteps = {

};

/**
 * Migrates a single export profile to the current schema (EXPORT_PROFILE_SCHEMA_VERSION).
 * @param {Object} raw
 * @param {number} storedVersion
 * @returns {Object}
 */
export function migrateExportProfile(raw, storedVersion = 0) {
  let profile = raw ?? {};

  for (const v of Object.keys(migrationSteps).map(Number).sort((a, b) => a - b)) {
    if (storedVersion < v)
      profile = migrationSteps[v](profile);
  }

  return normalizeExportProfile(profile);
}
