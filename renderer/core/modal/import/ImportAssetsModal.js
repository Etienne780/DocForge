import { buildStandardModal, openModal, closeModal, onModalClose } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { getEmbedTypeIds } from '@core/markdownParser/MarkdownParser.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { getPresetLanguages } from '@data/SyntaxDefinitionManager.js';
import { escapeHTML } from '@common/Common.js';
import { t, hasString } from '@core/i18n/I18n.js';

const tx = key => escapeHTML(t(`importModals.assetsModal.${key}`));

const modalId = 'application-import_assets-modal';

/**
 * Files that become assets (@data/AssetImport.js): shows the detected preview type
 * of each new file and, for text, its syntax definition; both can be changed.
 * Event `show:modal:importAssets` { items: AssetImportItem[], resolve(ok: boolean) }:
 * the items are changed in place, resolve(false) when the dialog is closed otherwise.
 */
export function buildImportAssetsModal() {
  let pending = null; // { items, resolve }

  const modal = buildStandardModal(modalId, {
    title: t('importModals.assetsModal.title'),
    bodyHTML: `
      <div class="form-group">
        <span class="body-label">${tx('intro')}</span>
        <div class="asset-import-list" data-asset-import-list></div>
      </div>`,
    primaryLabel: t('importModals.import'),
    wide: 'm',
    onPrimary: () => {
      if (!pending)
        return;
      const { items, resolve } = pending;
      pending = null;
      _readChoices(modal, items);
      closeModal(modal);
      resolve(true);
    },
  });

  onModalClose(modal, () => {
    if (!pending)
      return;
    const { resolve } = pending;
    pending = null;
    resolve(false);
  });

  eventBus.on('show:modal:importAssets', ({ items, resolve }) => {
    pending?.resolve(false);
    pending = { items, resolve };
    _render(modal, items);
    openModal(modal);
  });

  return modal;
}

/** Name of a preview type, its id for types without a text. */
function _typeLabel(id) {
  const key = `importModals.assetsModal.types.${id}`;
  return hasString(key) ? t(key) : id;
}

function _languageNames() {
  const project = getOpenProject();
  const names = [...(project?.languages ?? []), ...getPresetLanguages()].map(lang => lang.name).filter(Boolean);
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}

function _render(modal, items) {
  const list = modal.querySelector('[data-asset-import-list]');
  const types = getEmbedTypeIds();
  const languages = _languageNames();

  const rows = items.map((item, i) => {
    if (item.existing) {
      return `<div class="asset-import-row" data-index="${i}">
        <span class="asset-import-row__name" title="${escapeHTML(item.name)}">${escapeHTML(item.name)}</span>
        <span class="asset-import-row__note text-muted">${tx('existing')}</span>
      </div>`;
    }

    const typeOptions = types.map(id =>
      `<option value="${escapeHTML(id)}"${id === item.previewType ? ' selected' : ''}>${escapeHTML(_typeLabel(id))}${id === item.detectedType ? ` (${tx('detected')})` : ''}</option>`).join('');
    const langOptions = [`<option value="">${tx('noSyntax')}</option>`, ...languages.map(name =>
      `<option value="${escapeHTML(name)}"${name === item.lang ? ' selected' : ''}>${escapeHTML(name)}</option>`)].join('');

    return `<div class="asset-import-row" data-index="${i}">
      <span class="asset-import-row__name" title="${escapeHTML(item.name)}">${escapeHTML(item.name)}</span>
      <select data-asset-type aria-label="${tx('type')}">${typeOptions}</select>
      <select data-asset-lang aria-label="${tx('syntax')}"${item.previewType === 'text' ? '' : ' class="hidden"'}>${langOptions}</select>
    </div>`;
  });

  list.innerHTML = `<div class="asset-import-row asset-import-row--head text-muted">
      <span>${tx('name')}</span><span>${tx('type')}</span><span>${tx('syntax')}</span>
    </div>${rows.join('')}`;

  // the syntax definition only matters for text
  list.querySelectorAll('[data-asset-type]').forEach(select => {
    select.addEventListener('change', () => {
      select.closest('.asset-import-row').querySelector('[data-asset-lang]')
        ?.classList.toggle('hidden', select.value !== 'text');
    });
  });
}

function _readChoices(modal, items) {
  modal.querySelectorAll('.asset-import-row[data-index]').forEach(row => {
    const item = items[Number(row.dataset.index)];
    const type = row.querySelector('[data-asset-type]');
    if (!item || item.existing || !type)
      return;
    item.previewType = type.value;
    item.lang = row.querySelector('[data-asset-lang]')?.value || null;
  });
}
