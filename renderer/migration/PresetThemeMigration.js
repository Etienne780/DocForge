import { migrateTheme } from './ThemeMigration.js';
import { THEME_SCHEMA_VERSION } from '@core/AppMeta.js';
import { wrapEntity, isEnvelope, unwrapNestedEntity } from '@core/Envelope.js';

const migrationSteps = {
  // every theme is stored in its own envelope (wrapEntity('theme', ...)).
  // Themes without one have theme schema 2.
  2: (presets) => presets.map(pre => isEnvelope(pre) ? pre : wrapEntity('theme', 2, pre)),
  // next file format changes ...
};

export function migratePresetTheme(raw, storedVersion = 0) {
  let presets = raw ?? [];

  if (!Array.isArray(presets))
    return [];

  for (const version of Object.keys(migrationSteps).map(Number).sort((a, b) => a - b)) {
    if (storedVersion < version)
      presets = migrationSteps[version](presets);
  }

  return presets.map(entry => {
    // stored themes get new theme entries (with their defaults)
    const data = isEnvelope(entry) ? entry.data : entry;
    const theme = Array.isArray(data?.settings?.entries)
      ? unwrapNestedEntity(entry, migrateTheme, THEME_SCHEMA_VERSION)
      : data;
    return {
      ...theme,
      builtIn: false,
    };
  });
}
