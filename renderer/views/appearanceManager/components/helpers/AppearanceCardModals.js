import { escapeHTML } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';
import { eventBus } from '@core/EventBus.js';
import { validateName } from '@common/Validations.js';
import { buildStandardModal, openModal, closeModal } from '@core/ModalBuilder.js';
import { addModalEnterAction, buildRenameModal, buildConfirmationDeleteModal, bindNameValidation } from '@common/BaseModals.js';
import { bindNoWhitespaceInput } from '@common/UIUtils.js';

/**
 * Create / rename / delete modals of an appearance card list (doc themes, languages, styles).
 * Texts are i18n keys, `{name}` is passed to created / deleteMessage.
 *
 * @param {import('@core/Component.js').Component} component - element ids
 * @param {Object} config
 * @param {string} config.validationType - VALIDATION_TYPE of the names
 * @param {boolean} [config.noWhitespace] - names without whitespace (language names are code block tags)
 * @param {(id: string) => Object|null} config.find - entity with `name`
 * @param {{ createTitle, renameTitle, deleteTitle, newName, created, renamed, renameFailed?, deleteMessage, deleted, deleteFailed, namePlaceholder? }} config.keys
 * @param {(name: string, modal: HTMLElement) => boolean|void} config.create - false keeps the modal open
 * @param {(id: string, name: string) => boolean|void} config.rename - false: failed
 * @param {(id: string) => boolean} config.remove
 * @param {string} [config.createExtraHTML] - more fields below the name
 * @param {(modal: HTMLElement) => void} [config.onCreateOpen]
 * @returns {{ createModal: HTMLElement, openCreate: () => void, openRename: (id: string) => void, openDelete: (id: string) => void, destroy: () => void }}
 */
export function buildAppearanceCardModals(component, config) {
  const { keys, find } = config;
  const validate = name => validateName(config.validationType, name);
  const placeholder = keys.namePlaceholder ? t(keys.namePlaceholder) : undefined;
  let renameId = null;
  let deleteId = null;

  // ─── Create ───
  const nameId = component.elementId('create-name');
  const createModal = buildStandardModal(component.elementId('create-modal'), {
    title: t(keys.createTitle),
    bodyHTML: `
      <div class="form-group">
        <label class="form-label" for="${nameId}">${escapeHTML(t('common.name'))}</label>
        <input type="text" class="form-input" id="${nameId}" autocomplete="off" data-create-name${placeholder ? ` placeholder="${escapeHTML(placeholder)}"` : ''}>
        <span class="body-label text-error hidden" data-create-name-error></span>
      </div>${config.createExtraHTML ?? ''}`,
    primaryLabel: t('common.create'),
    secondaryLabel: t('common.cancel'),
    onPrimary: () => {
      const name = createInput.value.trim();
      if (checkCreateName() || config.create(name, createModal) === false)
        return;
      closeModal(createModal);
      eventBus.emit('save:request');
      eventBus.emit('toast:show', { message: t(keys.created, { name }), type: 'success' });
    },
  });
  const createInput = createModal.querySelector('[data-create-name]');
  if (config.noWhitespace)
    bindNoWhitespaceInput(createInput);
  const checkCreateName = bindNameValidation(createInput, createModal.querySelector('[data-create-name-error]'), validate);
  addModalEnterAction(createModal, { targetId: nameId });

  // ─── Rename ───
  const renameModal = buildRenameModal(component.elementId('rename-modal'), {
    inputId: component.elementId('rename-input'),
    title: t(keys.renameTitle),
    placeholder,
    validate,
    onPrimary: () => {
      const name = renameInput.value.trim();
      if (validate(name))
        return;
      closeModal(renameModal);
      // unchanged: no write (it would count as unsaved change of the project)
      if (find(renameId)?.name === name)
        return;
      const ok = config.rename(renameId, name) !== false;
      eventBus.emit('toast:show', ok || !keys.renameFailed
        ? { message: t(keys.renamed), type: 'success' }
        : { message: t(keys.renameFailed), type: 'error' });
    },
  });
  const renameInput = renameModal.querySelector('[data-role="rename-input"]');
  if (config.noWhitespace)
    bindNoWhitespaceInput(renameInput);

  // ─── Delete ───
  const deleteModal = buildConfirmationDeleteModal(component.elementId('delete-modal'), {
    title: t(keys.deleteTitle),
    onConfirm: () => {
      closeModal(deleteModal);
      const ok = config.remove(deleteId);
      eventBus.emit('toast:show', ok
        ? { message: t(keys.deleted), type: 'success' }
        : { message: t(keys.deleteFailed), type: 'error' });
    },
  });

  return {
    createModal,
    openCreate() {
      createInput.value = t(keys.newName);
      createModal.querySelectorAll('.text-error').forEach(el => el.classList.add('hidden'));
      checkCreateName();
      config.onCreateOpen?.(createModal);
      openModal(createModal);
      createInput.focus();
      createInput.select();
    },
    openRename(id) {
      const entity = find(id);
      if (!entity)
        return;
      renameId = id;
      renameInput.value = entity.name ?? '';
      renameInput.dispatchEvent(new Event('input'));
      openModal(renameModal);
      setTimeout(() => { renameInput.focus(); renameInput.select(); }, 80);
    },
    openDelete(id) {
      const entity = find(id);
      if (!entity)
        return;
      deleteId = id;
      deleteModal.querySelector('.modal__confirm-message').textContent = t(keys.deleteMessage, { name: entity.name });
      openModal(deleteModal);
    },
    destroy() {
      createModal.remove();
      renameModal.remove();
      deleteModal.remove();
    },
  };
}
