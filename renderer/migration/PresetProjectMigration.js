import { wrapEntity, isEnvelope } from '@core/Envelope.js';

const migrationSteps = {
  // presets got `description`, `createdAt` and `projectVersion` (schema of `project`).
  // The project schema of older presets is unknown, so they run every project step.
  2: (presets) => presets.map(preset => ({
    ...preset,
    description: preset.description ?? '',
    createdAt: preset.createdAt ?? Date.now(),
    projectVersion: preset.projectVersion ?? 0,
  })),
  // `project` is stored in its own envelope (wrapEntity('project', ...)), replacing `projectVersion`
  3: (presets) => presets.map(({ projectVersion, ...preset }) => ({
    ...preset,
    project: isEnvelope(preset.project) ? preset.project : wrapEntity('project', projectVersion ?? 0, preset.project ?? {}),
  })),
  // next file format changes ...
};

export function migratePresetProject(raw, storedVersion = 0) {
  let presets = raw ?? [];

  if (!Array.isArray(presets))
    return [];

  for (const version of Object.keys(migrationSteps).map(Number).sort((a, b) => a - b)) {
    if (storedVersion < version)
      presets = migrationSteps[version](presets);
  }

  return presets.map(preset => ({
    ...preset,
    builtIn: false,
  }));
}
