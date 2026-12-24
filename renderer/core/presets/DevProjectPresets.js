// Dev-only project presets. Imported only in dev (InitPresets), so they are not in the release build.

import { createDevTestProject } from '@core/presets/DevTestProjectPreset.js';
import { createStressTestProject, STRESS_TAB_COUNT, STRESS_NODES_PER_TAB } from '@core/presets/StressTestProjectPreset.js';

export const DEV_PROJECT_PRESETS = [
  {
    id: 'dev-test',
    name: 'DocForge Test Project',
    description: 'Dev only: uses every feature of DocForge',
    devOnly: true,
    factory: createDevTestProject,
  },
  {
    id: 'stress-test',
    name: 'DocForge Stress Test',
    description: `Dev only: ${STRESS_TAB_COUNT} tabs, ${STRESS_TAB_COUNT * STRESS_NODES_PER_TAB} generated entries`,
    devOnly: true,
    factory: createStressTestProject,
  },
];
