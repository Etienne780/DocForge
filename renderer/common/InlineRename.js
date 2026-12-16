import { eventBus } from '@core/EventBus.js';

/**
 * Inline rename like in a file explorer: the name element becomes an input.
 * Enter / blur saves, Escape cancels. While renaming the row has the class `is-renaming`
 * (hide its actions with it), is not draggable and opens no context menu.
 * Clicks and keys in the input don't reach the row / the shortcuts.
 *
 * @param {HTMLElement} nameEl - element with the name, replaced by the input
 * @param {Object} options
 * @param {HTMLElement} [options.row] - the entry (card, list row), default the parent of nameEl
 * @param {string} options.value - current name
 * @param {string} [options.ariaLabel]
 * @param {(name: string) => ({ message: string }|null)} [options.validate] - validateName() of the name: replaces
 *   isValid / invalidMessage, its message is the input's tooltip and the toast
 * @param {(name: string) => boolean} [options.isValid] - default: not empty
 * @param {string} [options.invalidMessage] - toast when an invalid name is confirmed (else the old name stays silently)
 * @param {(name: string) => void} options.onSave - only with a valid, changed name
 * @param {(saved: boolean) => void} [options.onEnd] - after saving / canceling (e.g. render again)
 * @returns {{ finish: (save: boolean) => void }}
 */
export function startInlineRename(nameEl, { row = nameEl.parentElement, value, ariaLabel = '', validate = null, isValid = name => !!name, invalidMessage = '', onSave, onEnd }) {
  const errorOf = name => (validate ? validate(name)?.message ?? null : isValid(name) ? null : invalidMessage || ' ');
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'inline-rename';
  input.value = value ?? '';
  input.spellcheck = false;
  input.autocomplete = 'off';
  if (ariaLabel)
    input.setAttribute('aria-label', ariaLabel);

  const wasDraggable = row.draggable;
  row.classList.add('is-renaming');
  row.draggable = false;
  nameEl.replaceWith(input);

  // no context menu of the row while renaming (capture: before the row's own handler)
  const blockMenu = event => {
    if (!row.classList.contains('is-renaming'))
      return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  row.addEventListener('contextmenu', blockMenu, true);

  let done = false;
  const finish = save => {
    if (done)
      return;
    done = true;

    const name = input.value.trim();
    const changed = name !== (value ?? '').trim();
    const error = errorOf(name);
    const valid = !error;
    if (save && changed && error?.trim())
      eventBus.emit('toast:show', { message: error, type: 'error' });

    // back to the name (the caller may render the row again anyway)
    row.classList.remove('is-renaming');
    row.draggable = wasDraggable;
    if (input.isConnected)
      input.replaceWith(nameEl);
    // the old row may have been rendered away: keep blocking its menu until then
    setTimeout(() => row.removeEventListener('contextmenu', blockMenu, true), 0);

    const saved = save && changed && valid;
    if (saved)
      onSave?.(name);
    onEnd?.(saved);
  };

  input.addEventListener('input', () => {
    const error = errorOf(input.value.trim());
    input.classList.toggle('is-invalid', !!error);
    input.title = error?.trim() ?? '';
  });
  input.addEventListener('keydown', event => {
    event.stopPropagation(); // not the shortcuts / list keys
    if (event.key === 'Enter') {
      event.preventDefault();
      finish(true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      finish(false);
    }
  });
  for (const type of ['click', 'dblclick', 'mousedown'])
    input.addEventListener(type, event => event.stopPropagation()); // no open / select of the row
  input.addEventListener('blur', () => finish(true));

  input.focus();
  input.select();
  return { finish };
}
