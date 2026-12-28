import { buildDoneModal, openModal, closeModal } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { exportWithSaveDialog } from '@core/PlatformFiles.js';
import { MIME_TYPE } from '@core/MimeTypes.js';
import { normalizeFileName, escapeHTML } from '@common/Common.js';
import { isCheckedBoxActive } from '@common/UIUtils.js';
import { t } from '@core/i18n/I18n.js';
const tx = (key, vars) => escapeHTML(t(`exportModals.${key}`, vars));

/**
 * Export modal for one entity file (doc theme, language, style): file name (+ extension) and own content;
 * "Export" writes the JSON via the save dialog. An empty name keeps the modal open.
 * Opened by `show:modal:<event>` with `{ project, ... }`.
 * Texts: exportModals.<entity>.{ title, notFound, untitled, failed, exported, failedError }.
 *
 * @param {Object} config
 * @param {string} config.modalId
 * @param {string} config.event - e.g. 'exportDocTheme'
 * @param {'theme'|'language'|'style'} config.entity
 * @param {string} config.extension - e.g. FILE_EXTENSION_DOCTHEME
 * @param {string} [config.bodyHTML] - below the file name
 * @param {(payload: Object) => Object|null} config.find - the item to export, null: not found
 * @param {(modal: HTMLElement, ctx: Object) => void} [config.onOpen] - fill the own content;
 *   ctx = payload + item, may get own fields
 * @param {(modal: HTMLElement, ctx: Object) => Object} config.buildFile - the object written to the file
 * @returns {HTMLElement}
 */
export function buildExportEntityModal(config) {
  const { modalId, event, entity, extension, bodyHTML = '', find, onOpen, buildFile } = config;
  const text = (key, vars) => t(`exportModals.${entity}.${key}`, vars);
  let ctx = null; // while open

  const modal = buildDoneModal(modalId, {
    title: text('title'),
    bodyHTML: `
    <div class="form-top-row form-group--spaced">
      <div class="form-group">
        <span>${tx('fileName')} </span>
        <div class="form-row">
          <div class="form-group">
            <input class="form-input" type="text" placeholder="${tx('namePlaceholder')}" data-export-name />
            <span class="body-label text-error invisible" data-export-name-error>${tx('invalidName')}</span>
          </div>
          <span class="text-muted">${extension}</span>
        </div>
      </div>
    </div>
    ${bodyHTML}`,
    doneLabel: t('exportModals.export'),
    wide: 'm',
    zIndex: 1002,
    doneCallback: async () => {
      if (!checkName())
        return;
      await exportFile(nameInput.value.trim());
      ctx = null;
      closeModal(modal);
    },
  });

  const nameInput = modal.querySelector('[data-export-name]');
  const nameError = modal.querySelector('[data-export-name-error]');
  const checkName = () => {
    const ok = !!nameInput.value.trim();
    nameError.classList.toggle('invisible', ok);
    nameInput.classList.toggle('is-invalid', !ok);
    return ok;
  };
  nameInput.addEventListener('input', checkName);

  const exportFile = async name => {
    const item = ctx?.item;
    if (!item) {
      eventBus.emit('toast:show', { message: text('failed'), type: 'error' });
      return;
    }
    try {
      const json = JSON.stringify(buildFile(modal, ctx), null, 2);
      const ok = await exportWithSaveDialog(json, normalizeFileName(name), extension, MIME_TYPE.json);
      if (ok)
        eventBus.emit('toast:show', { message: text('exported', { name: item.name }), type: 'success' });
    } catch (error) {
      eventBus.emit('toast:show', { message: text('failedError', { name: item.name, error }), type: 'error' });
    }
  };

  eventBus.on(`show:modal:${event}`, (payload = {}) => {
    const item = find(payload);
    if (!item) {
      eventBus.emit('toast:show', { message: text('notFound'), type: 'error' });
      return;
    }
    ctx = { ...payload, item };
    nameInput.value = item.name ?? text('untitled');
    checkName();
    onOpen?.(modal, ctx);
    openModal(modal);
  });

  return modal;
}

/**
 * Checkbox rows to choose items (all checked), in a `.form-tabel`.
 * @param {Array<{ id: string, name: string }>} items
 * @param {string} attr - data attribute of the checkboxes, e.g. 'export-language'
 * @param {(item: Object) => string} [rowAttrs] - extra attributes of a row (e.g. for a filter)
 * @returns {string}
 */
export function buildExportCheckRowsHTML(items, attr, rowAttrs = () => '') {
  return items.map(item => `
    <div class="row" ${rowAttrs(item)}>
      <span>${escapeHTML(item.name)}</span>
      <button class="checkbox-element checked" data-checkbox="true" data-${attr}="${escapeHTML(item.id)}"></button>
    </div>`).join('');
}

/**
 * The items whose checkbox (see buildExportCheckRowsHTML) is checked.
 * @param {HTMLElement} modal
 * @param {Array<{ id: string }>} items
 * @param {string} attr
 * @returns {Object[]}
 */
export function getCheckedExportItems(modal, items, attr) {
  return items.filter(item => isCheckedBoxActive(modal.querySelector(`[data-${attr}="${CSS.escape(item.id)}"]`)));
}
