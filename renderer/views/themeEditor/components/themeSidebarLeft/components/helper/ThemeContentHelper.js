import { state } from '@core/State.js';
import { eventBus } from '@core/EventBus.js';
import { getOpenProject, notifyOpenProjectChange } from '@data/ProjectManager.js';
import { setCheckBox, isCheckedBoxActive, addCheckboxEventListener, _updateCheckboxState } from '@common/UIUtils.js';
import { bindColorSwatch, setSwatchColor } from '@common/ColorPicker.js';
import { 
  resetThemeSettings,
  modifyThemeValue,
  getStoredEntry,
  getThemeValue,
  getEntry,
  getSchemaEntry
} from '@data/DocThemeManager.js';


/**
 * Resets theme values for all keys found in the given content container.
 * @param {HTMLElement} content - Container with elements holding data-key attributes
 * @param {string} themeId - ID of the theme to reset
 * @returns {boolean} True if reset was executed, false if theme not found
 */
export function resetThemeContent(content, theme) {
  if (!theme)
    return false;

  // collect all elements with data-key (deep search)
  const elements = content.querySelectorAll('[data-key]');
  const params = Array.from(elements).map(el => el.dataset.key);

  resetThemeSettings(getOpenProject(), theme, params);

  // show the reset values in the inputs (color swatches, numbers, selects, toggles, active checkboxes)
  elements.forEach(el => {
    if (el.dataset.type)
      _updateThemeElement(el, el.dataset.key, el.dataset.type, theme);
  });
  eventBus.emit('themeEditor:update:display');

  return true;
}

/**
 * The theme field (element with data-key + data-type) at `target`: the field itself or,
 * on the row of an "active" checkbox, the field that checkbox switches. null if none.
 * @param {Element} target
 * @param {HTMLElement} content - container of the fields
 * @returns {HTMLElement|null}
 */
export function findThemeField(target, content) {
  const field = target.closest('[data-key][data-type]');
  if (field && content.contains(field))
    return field;
  const selector = target.closest('.item')?.querySelector(':scope > [data-checkbox-target]')?.dataset.checkboxTarget;
  const switched = selector ? content.querySelector(selector) : null;
  return switched?.matches('[data-key][data-type]') ? switched : null;
}

/** True if the field's value and active state are the defaults. */
export function isThemeFieldDefault(field, theme) {
  const entry = getEntry(theme, field.dataset.key);
  const schema = getSchemaEntry(field.dataset.key);
  return !entry || !schema || (entry.value === schema.value && entry.active === schema.active);
}

/** Resets one theme field (findThemeField) to its default and shows it. */
export function resetThemeField(field, theme) {
  resetThemeSettings(getOpenProject(), theme, [field.dataset.key]);
  _updateThemeElement(field, field.dataset.key, field.dataset.type, theme);
  eventBus.emit('themeEditor:update:display');
}

/**
 * Sets one theme field (findThemeField) to a value (e.g. pasted) and shows it.
 * @param {HTMLElement} field
 * @param {Object} theme
 * @param {{ value?: *, active?: boolean }} change
 */
export function setThemeField(field, theme, change) {
  notifyOpenProjectChange(() => modifyThemeValue(theme, field.dataset.key, change), 'themes:entries');
  _updateThemeElement(field, field.dataset.key, field.dataset.type, theme);
  eventBus.emit('themeEditor:update:display');
}

/**
 * Changes a theme entry of the open project as a tracked change, so the
 * project counts as unsaved. The own extension keeps the listeners of
 * openProject:themes (theme lists, mapping) from re-rendering on every input.
 * @returns {*} the stored value (see modifyThemeValue)
 */
function _modifyThemeValue(theme, key, change) {
  // syncing the inputs when the editor opens sets the same values again
  const stored = getStoredEntry(theme, key);
  const before = stored ? { value: stored.value, active: stored.active } : null;
  const result = modifyThemeValue(theme, key, change);

  if (stored && (stored.value !== before.value || stored.active !== before.active))
    notifyOpenProjectChange(() => {}, 'themes:entries');
  return result;
}

/**
 * Binds the fields of a settings tab to the theme.
 * @returns {() => void} removes the checkbox listeners (per tab: a new editor is built before the old one is destroyed)
 */
export function bindThemeInputs(container, theme) {
  const removeCallbacks = [];
  const inputs = container.querySelectorAll('[data-key][data-type]');
  const checkboxs = container.querySelectorAll('[data-checkbox]');

  // toggle if a var should be active or not
  checkboxs.forEach(el => {
    const cb = addCheckboxEventListener(el, (value) => {
      const target = container.querySelector(el.dataset.checkboxTarget);
      const key = target?.dataset.key;
      if(!target || !key)
        return;

      _modifyThemeValue(theme, key, { active: value });
      eventBus.emit('themeEditor:update:display');
    });

    removeCallbacks.push(cb);
  });

  // evaluates the value of a key
  inputs.forEach(el => {
    const key = el.dataset.key;
    const type = el.dataset.type;

    switch(type) {
      case 'color': {
        const swatch = el.querySelector('.color-swatch');
        if (!swatch)
          break;

        bindColorSwatch(swatch, {
          placement: 'right',
          palette: () => _getThemeColorPalette(container, theme),
          onInput: (value) => {
            const val = _modifyThemeValue(theme, key, { value });
            setSwatchColor(swatch, val);
            eventBus.emit('themeEditor:update:display');
          },
        });
        break;
      }
      case 'number': {
        const input = el.querySelector('input[type="number"]');
        if (!input)
          break;

        input.addEventListener('input', () => {
          const val = _modifyThemeValue(theme, key, { value: Number(input.value) });
          input.value = val;
          eventBus.emit('themeEditor:update:display');
        });
        break;
      }
      case 'select': {
        const select = el.querySelector('select');
        if (!select)
          break;

        select.addEventListener('change', () => {
          const val = _modifyThemeValue(theme, key, { value: select.value });
          select.value = val;
          eventBus.emit('themeEditor:update:display');
        });
        break;
      }
      case 'toggle': {
        const toggle = el.querySelector('button[data-checkbox]');
        if (!toggle)
          break;

        const cb = addCheckboxEventListener(toggle, (value) => {   
          _modifyThemeValue(theme, key, { value: value });
          eventBus.emit('themeEditor:update:display');
        });
        
        removeCallbacks.push(cb);
        break;
      }
    }
  });

  return () => removeCallbacks.forEach(fn => fn?.());
}

/**
 * Collects all theme colors of the container for the color picker palette.
 * The name ("<header>: <label>") is shown as tooltip.
 * @returns {Array<{color: string, name: string}>}
 */
function _getThemeColorPalette(container, theme) {
  const palette = [];
  let group = '';

  container.querySelectorAll('header, [data-key][data-type="color"]').forEach(el => {
    if (el.tagName === 'HEADER') {
      group = el.textContent.trim();
      return;
    }

    const value = getEntry(theme, el.dataset.key)?.value;
    if (!value)
      return;

    const label = el.querySelector('span')?.textContent.trim();
    palette.push({ color: value, name: label ? `${group}: ${label}` : group });
  });

  return palette;
}

/**
 * inits UI inputs inside the given content container with current theme values.
 * @param {HTMLElement} content - Container with elements holding data-key/type attributes
 * @param {string} themeId - ID of the theme to read from
 */
export function initThemeContent(content, theme) {;
  if(!theme)
    return;

  const updateChildren = (element) => {
    Array.from(element.children).forEach(el => {
      const key = el.dataset?.key;
      const type = el.dataset?.type;
      
      if(el.classList.contains('item--sub-container'))
        updateChildren(el);
      
      if(!key || !type)
        return;

      _updateThemeElement(el, key, type, theme);
    });
  };

  updateChildren(content);
}

function _updateThemeElement(el, key, type, theme) {
  const entry = getEntry(theme, key);
  if(!entry)
    return;

  const value = entry.value;

  switch(type) {
    case 'color': {
      const swatch = el.querySelector('.color-swatch');
      if (swatch)
        setSwatchColor(swatch, value ?? '#000000');
      break;
    }
    case 'number': {
      const input = el.querySelector('input[type="number"]');
      if (!input)
        return;
      
      input.value = value ?? 0;

      if (entry.min != null)
        input.min = entry.min;

      if (entry.max != null)
        input.max = entry.max;
      break;
    }
    case 'select': {
      const select = el.querySelector('select');
      if (!select)
        break;

      if (Array.isArray(entry.options)) {
        select.innerHTML = entry.options
          .map(o => `<option value="${o}">${o}</option>`)
          .join('');
      }
      select.value = value;
      break;
    }
    case 'toggle': {
      const toggle = el.querySelector('button[data-checkbox]');
      if (!toggle)
        break;

      setCheckBox(toggle, Boolean(entry.value));
      break;
    }
  }

  _syncCheckbox(el, key, entry);
}

function _syncCheckbox(el, key, entry) {
  if (!entry)
    return;

  const container = el.parentElement;
  if (!container)
    return;

  const checkbox = container.querySelector(
    `[data-checkbox-target="[data-key='${key}']"]`
  );

  if (!checkbox)
    return;

  const isChecked = Boolean(entry.active);
  setCheckBox(checkbox, isChecked);
  // setCheckBox skips an unchanged state, the target's visibility still has to match
  _updateCheckboxState(checkbox);
}