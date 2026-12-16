import { buildModal, buildStandardModal, buildConfirmModal, isModalOpen, openModal, closeModal, onModalClose } from '@core/ModalBuilder.js';
import { escapeHTML } from './Common.js'
import { addCheckboxEventListener, isCheckedBoxActive } from './UIUtils.js';
import { t } from '@core/i18n/I18n.js';

/**
 * @brief Binds an "Enter" key action to a modal input or element.
 *
 * Triggers a click on the configured action element when Enter is pressed
 * inside the target element, if the modal is open.
 *
 * @param {HTMLElement} overlay - Modal root element
 * @param {Object} options
 * @param {string|null} [options.targetId=null]        - ID of the input element
 * @param {string|null} [options.targetSelector=null]  - Selector of the input element
 * @param {string|null} [options.actionId=null]        - ID of the action element
 * @param {string}      [options.actionSelector='[data-modal-primary]']
 * @param {function}    [options.actionFunc=(action) => { action?.click() }]
 * @returns {void}
 */
export function addModalEnterAction(overlay, {
  targetId = null,
  targetSelector = null,
  actionId = null,
  actionSelector = '[data-modal-primary]',
  actionFunc = (action) => { action?.click() },
} = {}) {
  if (!targetId && !targetSelector) {
    console.error('addModalEnterAction: missing target');
    return;
  }

  const target = targetId
    ? overlay.querySelector(`[id="${targetId}"]`)
    : overlay.querySelector(targetSelector);

  if (!target) {
    console.warn('addModalEnterAction: target not found');
    return;
  }

  target.addEventListener('keydown', e => {
    if (e.key === 'Enter' && isModalOpen(overlay)) {
      e.preventDefault();

      const action = actionId
        ? overlay.querySelector(`[id="${actionId}"]`)
        : overlay.querySelector(actionSelector);

      actionFunc?.(action);
    }
  });
}

/**
 * Builds a standardized "rename" modal dialog.
 *
 * Creates a modal containing a labeled text input field and primary/secondary actions.
 *
 * DOM structure notes:
 * - The label element is marked with `data-role="rename-label"`.
 * - The input element is marked with `data-role="rename-input"`.
 * - The error element is marked with `data-role="error-msg"`. Exists only with `validate`
 *   These attributes allow stable querying without relying on global IDs.
 *
 * Behavior:
 * - Pressing the Enter key inside the input triggers the primary action.
 *
 * @param {string} modalId - Unique DOM id for the modal container.
 * @param {Object} options - Configuration object.
 * @param {string} options.inputId - Unique DOM id for the input element.
 * @param {string} [options.title='Rename'] - Title displayed in the modal header.
 * @param {string} [options.placeholder='name...'] - Placeholder text for the input field (HTML-escaped).
 * @param {string|number} [options.zIndex='1000'] - z-index applied to the modal element.
 * @param {Function|null} [options.onPrimary=null] - Callback executed when the primary action is triggered.
 * @param {((name: string) => ({ message: string }|null))|null} [options.validate=null] - validateName() of the
 *   trimmed name, shown live below the input (see bindNameValidation); check it again in onPrimary
 *
 * @returns {HTMLElement} The constructed modal DOM element.
 *
 * @example
 * const modal = buildRenameModal('rename-modal', {
 *   inputId: 'rename-input',
 *   title: 'Rename Tab',
 *   placeholder: 'Tab name...',
 *   onPrimary: () => {
 *     const input = modal.querySelector('[data-role="rename-input"]');
 *     const value = input.value.trim();
 *     if (!value) {
 *       return;
 *     }
 *
 *     closeModal(modal);
 *     handleRename(value);
 *   }
 * });
 */
export function buildRenameModal(modalId, { inputId, title = t('common.rename'), placeholder = t('common.namePlaceholder'), zIndex = '1000', onPrimary = null, validate = null }) {
  const element = buildStandardModal(modalId, {
    title: title,
    bodyHTML: 
    `<div class="form-group">
      <label class="form-label" data-role="rename-label" for="${inputId}">${escapeHTML(t('common.name'))}</label>
      <input type="text" class="form-input" id="${inputId}" autocomplete="off" data-role="rename-input" placeholder="${escapeHTML(placeholder)}">
      ${validate ? '<span class="body-label text-error invisible" data-role="error-msg"></span>' : ''}
    </div>`,
    primaryLabel:   t('common.save'),
    secondaryLabel: t('common.cancel'),
    onPrimary: onPrimary,
  });

  if (validate)
    bindNameValidation(element.querySelector('[data-role="rename-input"]'), element.querySelector('[data-role="error-msg"]'), validate, { hideClass: 'invisible' });

  addModalEnterAction(element, { targetSelector: '[data-role="rename-input"]'});
  element.style.zIndex = zIndex;

  return element;
}

/**
 * Shows the validateName() error of a name input live: the message in errorEl (hidden while valid)
 * and `is-invalid` on the input. Checks on every input and when called.
 * @param {HTMLInputElement} input
 * @param {HTMLElement|null} errorEl
 * @param {(name: string) => ({ message: string }|null)} validate - gets the trimmed value
 * @param {{ hideClass?: string }} [options] - class that hides errorEl ('invisible' keeps its space)
 * @returns {() => ({ message: string }|null)} checks now (e.g. on open or before saving)
 */
export function bindNameValidation(input, errorEl, validate, { hideClass = 'hidden' } = {}) {
  const check = () => {
    const error = validate(input.value.trim());
    input.classList.toggle('is-invalid', !!error);
    if (errorEl) {
      errorEl.textContent = error?.message ?? '';
      errorEl.classList.toggle(hideClass, !error);
    }
    return error;
  };
  input.addEventListener('input', check);
  return check;
}

/**
 * Builds a standardized confirmation modal for delete actions.
 *
 * Creates a modal with a message and confirm/cancel buttons.
 * The confirm action is typically used for destructive operations.
 *
 * @param {string} modalId - Unique DOM id for the modal container.
 * @param {Object} options - Configuration object.
 * @param {string} [options.title='Delete item'] - Title displayed in the modal header.
 * @param {string} [options.message='Are you sure you want to delete this item?'] - Confirmation message shown in the modal body.
 * @param {string|number} [options.zIndex='1000'] - z-index applied to the modal element.
 * @param {Function|null} [options.onConfirm=null] - Callback executed when the confirm action is triggered.
 *
 * @returns {HTMLElement} The constructed modal DOM element.
 *
 * @example
 * const modal = buildConfirmationDeleteModal('delete-modal', {
 *   title: 'Delete',
 *   message: 'Are you sure?',
 *   onConfirm: () => {
 *     performDelete();
 *     closeModal(modal);
 *   }
 * });
 */
export function buildConfirmationDeleteModal(modalId, { title = t('common.deleteItemTitle'), message = t('common.deleteItemMessage'), zIndex = '1000',  onConfirm = null }) {
    const element = buildConfirmModal(modalId, {
      title: title,
      message: message,
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      onConfirm: onConfirm,
    });

    element.style.zIndex = zIndex;
    return element;
}

/**
 * @brief Shows a dialog with several choices and waits for one.
 *
 * The modal is built on call and removed again once it closes. Closing it
 * without a choice (✕, backdrop, Escape) resolves with `cancelId`.
 *
 * @example
 * const choice = await askChoice({
 *   title: 'Unsaved changes',
 *   message: 'Save your changes?',
 *   choices: [
 *     { id: 'discard', label: "Don't save" },
 *     { id: 'cancel',  label: 'Cancel' },
 *     { id: 'save',    label: 'Save', style: 'primary' },
 *   ],
 * });
 *
 * @param {Object} options
 * @param {string} options.title
 * @param {string} options.message - plain text
 * @param {{ id: string, label: string, style?: 'primary'|'secondary'|'danger' }[]} options.choices - in footer order
 * @param {string} [options.cancelId='cancel']
 * @param {string} [options.zIndex='1100'] - above other modals, the dialog can open on top of one
 * @returns {Promise<string>} the id of the chosen button
 */
export async function askChoice({ title, message, choices, cancelId = 'cancel', zIndex = '1100' }) {
  const { choice } = await askChoiceWithChecks({ title, message, checks: [], choices, cancelId, zIndex });
  return choice;
}

/**
 * @brief askChoice with a list of checkboxes below the message (e.g. what to save).
 *
 * @param {Object} options - as askChoice, plus:
 * @param {{ id: string, label: string, checked?: boolean, disabled?: boolean }[]} options.checks - disabled: greyed out, can't be changed
 * @param {string[]} [options.needsCheck] - ids of the choices that are disabled while nothing is checked
 * @returns {Promise<{ choice: string, checked: string[] }>} the chosen button and the ids checked at that moment
 */
export function askChoiceWithChecks({ title, message, checks, choices, needsCheck = [], cancelId = 'cancel', zIndex = '1100' }) {
  return new Promise(resolve => {
    const checksHTML = checks.length
      ? `<div class="modal__confirm-options">${checks.map(check => `
          <div class="modal__confirm-option${check.disabled ? ' modal__confirm-option--disabled' : ''}" data-check-row>
            <button type="button" class="checkbox-element${check.checked === false ? '' : ' checked'}${check.disabled ? ' checkbox-element--disabled' : ''}" data-checkbox="${check.checked === false ? 'false' : 'true'}" data-check="${escapeHTML(check.id)}"${check.disabled ? ' disabled' : ''}></button>
            <span>${escapeHTML(check.label)}</span>
          </div>`).join('')}
        </div>`
      : '';

    const overlay = buildModal(`ask-choice-modal-${Date.now()}`, {
      headerHTML: `
        <span class="modal__title">${escapeHTML(title)}</span>
        <button class="icon-button" data-modal-close>✕</button>`,
      bodyHTML: `<p class="modal__confirm-message">${escapeHTML(message)}</p>${checksHTML}`,
      footerHTML: choices.map(choice =>
        `<button class="button button--${choice.style ?? 'secondary'}" data-choice="${escapeHTML(choice.id)}">${escapeHTML(choice.label)}</button>`
      ).join(''),
      extraClass: 'modal--wide-s',
      zIndex,
    });

    const boxes = [...overlay.querySelectorAll('[data-check]')];
    const getChecked = () => boxes.filter(box => isCheckedBoxActive(box)).map(box => box.dataset.check);
    const updateChoices = () => {
      const none = getChecked().length === 0;
      needsCheck.forEach(id => {
        const button = overlay.querySelector(`[data-choice="${CSS.escape(id)}"]`);
        if (button)
          button.disabled = none;
      });
    };

    boxes.forEach(box => addCheckboxEventListener(box, updateChoices));
    // the label toggles too
    overlay.querySelectorAll('[data-check-row]:not(.modal__confirm-option--disabled) span').forEach(label => {
      label.addEventListener('click', () => label.previousElementSibling?.click());
    });

    let result = cancelId;
    let checked = [];
    overlay.querySelectorAll('[data-choice]').forEach(button => {
      button.addEventListener('click', () => {
        result = button.dataset.choice;
        checked = getChecked();
        closeModal(overlay);
      });
    });

    openModal(overlay);
    updateChoices();
    const stopWatching = onModalClose(overlay, () => {
      stopWatching();
      overlay.remove();
      resolve({ choice: result, checked });
    });
  });
}