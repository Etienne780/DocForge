import { strings } from '@core/i18n/strings/index.js';
import { CONTEXT_ORDER } from '@common/HotkeysModal.js';

// Feature guide: keyboard shortcuts, one entry per area (format: see ../FeatureTabs.js)
export default {
  id: 'shortcuts',
  title: { en: 'Keyboard shortcuts', de: 'Tastenkürzel' },
  entries: CONTEXT_ORDER.map(context => ({
    id: `shortcuts-${context}`,
    title: strings.hotkeys.contexts[context],
    content: { en: [`{{shortcuts:${context}}}`], de: [`{{shortcuts:${context}}}`] },
    keywords: { en: 'keys, hotkeys, keybinds, shortcuts', de: 'Tasten, Hotkeys, Tastenkombination, Shortcuts' },
  })),
};
