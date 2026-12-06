import { escapeHTML, setHTML } from "@common/Common.js";
import { eventBus } from '@core/EventBus.js';
import { t } from '@core/i18n/I18n.js';

/**
 * ModalBuilder - reusable modal factory.
 *
 * Layered API:
 *   buildModal()          - low-level base: accepts raw HTML for header/body/footer
 *   buildStandardModal()  - preset: title + Cancel + primary action button
 *   buildDoneModal()      - preset: title + single Done button (settings, info)
 *   buildConfirmModal()   - preset: title + message + Cancel + destructive confirm
 *
 * All modals are appended to document.body to avoid z-index / overflow clipping issues.
 * Call the returned element's remove() in the component's onDestroy() to clean up.
 *
 * Opening / closing / checks:
 *   openModal(overlay)   - makes the overlay visible
 *   closeModal(overlay)  - hides the overlay
 *   isModalOpen(overlay) - checks if the modal is visible
 *   onModalClose(overlay, cb)  - runs cb whenever the modal closes (e.g. abort async work) *
 * Modal sizes:
 * - s: 400px;
 * - m: 560px;
 * - l: 720px;
 * - xl: 980px;
 * 
 * Wiring (handled automatically inside buildModal):
 *   - Any element with [data-modal-close]   -> calls closeModal on click
 *   - Any element with [data-modal-primary] -> calls onPrimary on click (if provided)
 *   - Clicking the backdrop                 -> calls closeModal
 */

/**
 * Creates a modal overlay with arbitrary header / body / footer HTML.
 * Wires up backdrop-click, [data-modal-close] buttons, and the [data-modal-primary] button.
 *
 * @param {string}   overlayId           - Unique DOM id for the overlay element
 * @param {Object}   options
 * @param {string}   options.headerHTML   - Full HTML for the modal header section
 * @param {string}   options.bodyHTML     - Full HTML for the modal body section
 * @param {string}   options.footerHTML   - Full HTML for the modal footer section
 * @param {Function} [options.onPrimary]  - Callback fired when [data-modal-primary] is clicked
 * @param {string}   [options.extraClass] - Extra CSS class on .modal (e.g. "modal--wide-s")
 * @param {string}   [options.zIndex]     - z-Index of the modal
 * @returns {HTMLElement} The overlay element (already appended to document.body)
 */
export function buildModal(overlayId, {
  headerHTML,
  bodyHTML,
  footerHTML,
  onPrimary   = null,
  extraClass  = '',
  zIndex      = null,
}) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = overlayId;

  const modal = document.createElement('div');
  modal.className = ['modal', extraClass].filter(Boolean).join(' ');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');

  const header = document.createElement('div');
  header.className = 'modal__header';
  setHTML(header, headerHTML);

  const body = document.createElement('div');
  body.className = 'modal__body';
  setHTML(body, bodyHTML);

  const footer = document.createElement('div');
  footer.className = 'modal__footer';
  setHTML(footer, footerHTML);

  modal.append(header, body, footer);
  overlay.appendChild(modal);

  // Wire close buttons
  overlay.querySelectorAll('[data-modal-close]').forEach(btn => {
    btn.addEventListener('click', () => requestCloseModal(overlay));
  });

  // Wire backdrop click
  overlay.addEventListener('click', e => {
    if (e.target === overlay) requestCloseModal(overlay);
  });

  // Wire primary action
  if (onPrimary) {
    overlay.querySelector('[data-modal-primary]')
      ?.addEventListener('click', onPrimary);
  }

  if (zIndex !== null)
    overlay.style.zIndex = zIndex;
  
  // In main.js is defined to close every modal with the 'escape' key
  document.body.appendChild(overlay);
  return overlay;
}

/**
 * Makes a modal overlay visible.
 * @param {HTMLElement} overlay
 */
export function openModal(overlay) {
  if (!overlay)
    return;
  overlay.classList.add('modal-overlay--open');
  // e.g. popovers in the top layer (editor suggestions) would stay above the modal
  eventBus.emit('modal:open', { overlay });
}

/** @returns {boolean} any modal is open */
export function isAnyModalOpen() {
  return Boolean(document.querySelector('.modal-overlay--open'));
}

/**
 * Hides a modal overlay.
 * @param {HTMLElement} overlay
 */
export function closeModal(overlay) {
  overlay?.classList.remove('modal-overlay--open');
}

const _closeGuards = new WeakMap();
const _pendingCloses = new WeakMap();

/**
 * Asks before the user closes the modal (close buttons, backdrop, Escape). closeModal() itself is not guarded.
 * @param {HTMLElement} overlay
 * @param {() => boolean|Promise<boolean>} guard - true: may close
 */
export function setModalCloseGuard(overlay, guard) {
  _closeGuards.set(overlay, guard);
}

/**
 * Closes the modal like the user would: its close guard decides first.
 * @param {HTMLElement} overlay
 * @returns {Promise<boolean>} closed
 */
export function requestCloseModal(overlay) {
  const guard = _closeGuards.get(overlay);
  if (!guard) {
    closeModal(overlay);
    return Promise.resolve(true);
  }

  // one question at a time
  if (!_pendingCloses.has(overlay)) {
    _pendingCloses.set(overlay, Promise.resolve(guard()).then(ok => {
      if (ok)
        closeModal(overlay);
      return Boolean(ok);
    }).finally(() => _pendingCloses.delete(overlay)));
  }
  return _pendingCloses.get(overlay);
}

const _saveHandlers = new WeakMap();

/**
 * What the save shortcut (SaveOpenProject) does while this modal is the top one, instead of
 * saving the project (e.g. the export dialog saves its profile).
 * @param {HTMLElement} overlay
 * @param {() => void} handler
 */
export function setModalSaveHandler(overlay, handler) {
  _saveHandlers.set(overlay, handler);
}

/** @returns {boolean} the top open modal handled the save shortcut */
export function runModalSaveHandler() {
  const top = [...document.querySelectorAll('.modal-overlay--open')].pop();
  const handler = top ? _saveHandlers.get(top) : null;
  if (!handler)
    return false;
  handler();
  return true;
}

/**
 * Escape: closes the open modals. Guarded ones only when nothing else is open (a dialog on top,
 * e.g. their own question, closes first).
 */
export function requestCloseModals() {
  const open = [...document.querySelectorAll('.modal-overlay--open')];
  const unguarded = open.filter(overlay => !_closeGuards.has(overlay));
  (unguarded.length ? unguarded : open).forEach(overlay => requestCloseModal(overlay));
}

/**
 * @brief Closes all modals matching the given selector.
 *
 * Iterates over all elements that match the selector and removes the
 * 'modal-overlay--open' class, effectively closing them.
 *
 * @param {string} [query='.modal-overlay--open']  CSS selector for open modals. Defaults to '.modal-overlay--open'.
 */
export function closeModals(query = '.modal-overlay--open') {
  document.querySelectorAll(query).forEach(el => {
    el.classList.remove('modal-overlay--open');
  });
}

/**
 * Checks if the given modal is open
 * @param {HTMLElement} overlay
 * @returns true if the modal is open
 */
export function isModalOpen(overlay) {
  return overlay ? overlay.classList.contains('modal-overlay--open') : false;
}

/**
 * Calls `callback` whenever the modal closes, however it was closed
 * (close button, backdrop, Escape, closeModals()).
 * Typical use: abort async work the modal started.
 *
 * @param {HTMLElement} overlay
 * @param {Function} callback
 * @returns {Function} Stops watching
 */
export function onModalClose(overlay, callback) {
  let wasOpen = isModalOpen(overlay);
  const observer = new MutationObserver(() => {
    const open = isModalOpen(overlay);
    if (wasOpen && !open)
      callback();
    wasOpen = open;
  });
  observer.observe(overlay, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

/**
 * Preset: standard dialog with a title, a secondary Cancel button, and a primary action button.
 * Use for: rename, create, edit dialogs.
 *
 * @param {string}   overlayId
 * @param {Object}   options
 * @param {string}   options.title
 * @param {string}   options.bodyHTML
 * @param {string}   [options.primaryLabel="Save"]
 * @param {string}   [options.secondaryLabel="Cancel"]
 * @param {string}   [options.wide="s"]
 * @param {Function} [options.onPrimary]
 * @param {Function} [options.zIndex]
 * @returns {HTMLElement}
 */
export function buildStandardModal(overlayId, {
  title,
  bodyHTML,
  footerHTML      = null,
  primaryLabel    = t('common.save'),
  secondaryLabel  = t('common.cancel'),
  wide            = 's',
  onPrimary       = null,
  zIndex          = null,
}) {
  const titleId = `${overlayId}-title`;

  return buildModal(overlayId, {
    headerHTML: `
      <span class="modal__title" id="${titleId}">${escapeHTML(title)}</span>
      <button class="icon-button" data-modal-close>✕</button>`,
    bodyHTML,
    footerHTML: `
      ${footerHTML ? footerHTML : ''}
      <button class="button button--secondary" data-modal-close>${escapeHTML(secondaryLabel)}</button>
      <button class="button button--primary"   data-modal-primary>${escapeHTML(primaryLabel)}</button>`,
    onPrimary,
    extraClass: wide ? `modal--wide-${wide}` : '',
    zIndex: zIndex,
  });
}

/**
 * Preset: single Done button - no cancel, just close.
 * Use for: settings panels, info dialogs, theme customization.
 *
 * @param {string}   overlayId
 * @param {Object}   options
 * @param {string}   options.title
 * @param {string}   options.bodyHTML
 * @param {string}   [options.doneLabel="Done"]
 * @param {boolean}  [options.wide='s']   - Applies "modal--wide-${wide}" class for wider content
 * @param {Function} [options.doneCallback] - Callback fired when Done is clicked (after closing)
 * @param {Function} [options.zIndex] - z-Index of the modal
 * @returns {HTMLElement}
 */
export function buildDoneModal(overlayId, {
  title,
  bodyHTML,
  footerHTML    = null,
  doneLabel     = t('common.done'),
  wide          = 's',
  doneCallback  = null,
  zIndex          = null,
}) {
  const titleId = `${overlayId}-title`;

  return buildModal(overlayId, {
    headerHTML: `
      <span class="modal__title" id="${titleId}" data-modal-title>${escapeHTML(title)}</span>
      <button class="icon-button" data-modal-close>✕</button>`,
    bodyHTML,
    footerHTML: `
      ${footerHTML ? footerHTML : ''}
      <button class="button button--primary" data-modal-primary data-modal-close>
        ${escapeHTML(doneLabel)}
      </button>`,
    extraClass: wide ? `modal--wide-${wide}` : '',
    zIndex: zIndex,
    onPrimary: doneCallback,
  });
}

/**
 * Preset: confirmation dialog with a message and a destructive confirm button.
 * Use for: delete confirmations, irreversible actions.
 *
 * @param {string}   overlayId
 * @param {Object}   options
 * @param {string}   options.title
 * @param {string}   options.message        - Plain text message shown in the body
 * @param {string}   [options.confirmLabel="Delete"]
 * @param {string}   [options.cancelLabel="Cancel"]
 * @param {Function} [options.onConfirm]
 * @param {Function} [options.zIndex]
 * @returns {HTMLElement}
 */
export function buildConfirmModal(overlayId, {
  title,
  message,
  footerHTML   = null,
  confirmLabel = t('common.delete'),
  cancelLabel  = t('common.cancel'),
  wide         = 's',
  onConfirm    = null,
  zIndex       = null,
}) {
  const titleId = `${overlayId}-title`;

  return buildModal(overlayId, {
    headerHTML: `
      <span class="modal__title" id="${titleId}">${escapeHTML(title)}</span>
      <button class="icon-button" data-modal-close>✕</button>`,
    bodyHTML: `<p class="modal__confirm-message">${escapeHTML(message)}</p>`,
    footerHTML: `
      ${footerHTML ? footerHTML : ''}
      <button class="button button--secondary" data-modal-close>${escapeHTML(cancelLabel)}</button>
      <button class="button button--danger"    data-modal-primary>${escapeHTML(confirmLabel)}</button>`,
    extraClass: wide ? `modal--wide-${wide}` : '',
    zIndex: zIndex,
    onPrimary: onConfirm,
  });
}