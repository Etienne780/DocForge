// Setting rows: label (+ description) left, control right. One look for the preferences, the project
// settings and the property modal (CSS `.setting-row*` / `.setting-group*` in main.global.css).

import { toggleCheckBox } from '@common/UIUtils.js';

/**
 * @param {object} options
 * @param {string} options.label - HTML (escaped)
 * @param {string} options.control - HTML of the control(s)
 * @param {string} [options.description] - HTML (escaped), small text below the label
 * @param {string} [options.extra] - more HTML below the label (e.g. a warning)
 * @param {string} [options.forId] - id of the control: the label becomes a <label for>
 * @param {boolean} [options.wide] - wide control (text fields), takes the larger part of the row
 * @param {string} [options.className] - more classes of the row
 * @param {string} [options.attrs] - more attributes of the row (escaped), e.g. ` data-row="x"`
 * @returns {string}
 */
export function settingRowHTML({ label, control, description = '', extra = '', forId = '', wide = false, className = '', attrs = '' }) {
  const tag = forId ? 'label' : 'div';
  const classes = ['setting-row', wide ? 'setting-row--wide' : '', className].filter(Boolean).join(' ');
  return `
    <div class="${classes}"${attrs}>
      <div class="setting-row__text">
        <${tag} class="setting-row__label"${forId ? ` for="${forId}"` : ''}>${label}</${tag}>
        ${description ? `<div class="setting-row__description">${description}</div>` : ''}${extra}
      </div>
      <div class="setting-row__control">${control}</div>
    </div>`;
}

/**
 * Checkbox of the app (UIUtils.js toggles it).
 * @param {boolean} checked
 * @param {string} label - HTML (escaped), for screen readers
 * @param {string} [attrs] - more attributes (escaped), e.g. ` data-check="copy"`
 */
export const checkboxHTML = (checked, label, attrs = '') =>
  `<button type="button" class="checkbox-element" data-checkbox="${checked ? 'true' : 'false'}" aria-label="${label}"${attrs}></button>`;

/**
 * Row with one checkbox: a click on the row toggles it (bindCheckRows).
 * @param {object} options - like settingRowHTML, without control
 * @param {boolean} options.checked
 * @param {string} [options.checkAttrs] - more attributes of the checkbox (escaped), e.g. ` data-check="copy"`
 */
export const checkRowHTML = ({ checked, checkAttrs = '', className = '', ...row }) => settingRowHTML({
  ...row,
  className: ['setting-row--check', className].filter(Boolean).join(' '),
  control: checkboxHTML(checked, row.label, checkAttrs),
});

/**
 * Group of rows with an optional title above and a hint below.
 * @param {string} title - HTML (escaped), '' for none
 * @param {string} rows - HTML of the rows
 * @param {string} [hint] - HTML (escaped)
 * @param {string} [attrs] - more attributes of the group (escaped)
 */
export const settingGroupHTML = (title, rows, hint = '', attrs = '') => `
  <div class="setting-group"${attrs}>
    ${title ? `<div class="section-label setting-group__title">${title}</div>` : ''}
    <div class="setting-group__rows">${rows}</div>
    ${hint ? `<div class="setting-group__hint">${hint}</div>` : ''}
  </div>`;

/**
 * Toggles the checkbox of a check row when the row (not the checkbox itself) is clicked.
 * @param {HTMLElement} container
 * @returns {() => void} removes the listener
 */
export function bindCheckRows(container) {
  const onClick = event => {
    const row = event.target.closest('.setting-row--check');
    if (row && container.contains(row) && !event.target.closest('.checkbox-element'))
      toggleCheckBox(row.querySelector('.checkbox-element'));
  };
  container.addEventListener('click', onClick);
  return () => container.removeEventListener('click', onClick);
}
