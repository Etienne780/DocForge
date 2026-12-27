import { escapeHTML } from '@common/Common.js';

/**
 * Markup of a search field (.search-wrapper in main.global.css); the views use the same markup in their HTML.
 * @param {Object} options
 * @param {string} options.placeholder - plain text, also the label for screen readers
 * @param {string} [options.label] - other text for screen readers
 * @param {string} [options.className] - extra class of the wrapper
 * @param {string} [options.attributes] - escaped attributes of the input, e.g. `data-search`
 * @returns {string}
 */
export function buildSearchFieldHTML({ placeholder, label = placeholder, className = '', attributes = '' }) {
  return `
    <div class="search-wrapper ${className}">
      <span class="search-wrapper__icon" aria-hidden="true">⌕</span>
      <input type="search" class="search-input" placeholder="${escapeHTML(placeholder)}" aria-label="${escapeHTML(label)}"
        autocomplete="off" spellcheck="false" ${attributes}>
    </div>`;
}

/** Escape clears a filled search field first, only an empty one lets the key through (e.g. to close the modal). */
export function initSearchFields() {
  document.addEventListener('keydown', event => {
    const input = event.target;
    if (event.key !== 'Escape' || !input.matches?.('.search-input') || !input.value)
      return;
    event.preventDefault();
    event.stopPropagation();
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);
}
