import { eventBus } from '@core/EventBus.js';
import { askChoice, askChoiceWithChecks } from '@common/BaseModals.js';
import { t } from '@core/i18n/I18n.js';
import {
  exportSettingsFile,
  exportShortcutsFile,
  pickSettingsFile,
  pickShortcutsFile,
  applySettingsData,
  applyShortcuts,
} from '@data/SettingsTransfer.js';

/*
 * Dialogs of the settings / shortcut files (Preferences -> General and Hotkeys).
 * Export asks whether the shortcuts go into the settings file, import whether to take
 * them (greyed out if the file has none).
 */

const tx = (key, vars) => t(`preferences.transfer.${key}`, vars);

export async function exportSettings() {
  const { choice, checked } = await askChoiceWithChecks({
    title: tx('exportTitle'),
    message: tx('exportText'),
    checks: [{ id: 'shortcuts', label: tx('withShortcuts') }],
    choices: [
      { id: 'cancel', label: t('common.cancel') },
      { id: 'export', label: tx('export'), style: 'primary' },
    ],
  });
  if (choice === 'export')
    await exportSettingsFile({ withShortcuts: checked.includes('shortcuts') });
}

export async function importSettings() {
  const data = await pickSettingsFile();
  if (!data)
    return;
  const hasShortcuts = !!data.shortcuts;
  const { choice, checked } = await askChoiceWithChecks({
    title: tx('importTitle'),
    message: hasShortcuts ? tx('importText') : `${tx('importText')}\n\n${tx('fileHasNoShortcuts')}`,
    checks: [{ id: 'shortcuts', label: tx('takeShortcuts'), checked: hasShortcuts, disabled: !hasShortcuts }],
    choices: [
      { id: 'cancel', label: t('common.cancel') },
      { id: 'import', label: tx('import'), style: 'primary' },
    ],
  });
  if (choice !== 'import')
    return;
  applySettingsData(data, { withShortcuts: checked.includes('shortcuts') });
  eventBus.emit('toast:show', { message: tx('settingsImported'), type: 'success' });
}

export async function exportShortcuts() {
  await exportShortcutsFile();
}

export async function importShortcuts() {
  const shortcuts = await pickShortcutsFile();
  if (!shortcuts)
    return;
  const choice = await askChoice({
    title: tx('importShortcutsTitle'),
    message: tx('importShortcutsMessage'),
    choices: [
      { id: 'cancel', label: t('common.cancel') },
      { id: 'import', label: tx('import'), style: 'primary' },
    ],
  });
  if (choice !== 'import')
    return;
  applyShortcuts(shortcuts);
  eventBus.emit('toast:show', { message: tx('shortcutsImported'), type: 'success' });
}
