import { escapeHTML, debounce, setIframeContent } from '@common/Common.js';
import { isCheckedBoxActive } from '@common/UIUtils.js';
import { settingRowHTML, settingGroupHTML, checkRowHTML } from '@common/SettingRows.js';
import { buildNodePreview } from '@core/htmlBuilder/HtmlBuilder.js';
import { getCurrentTheme } from '@data/DocThemeManager.js';
import {
  checkDiagram, getDiagramEdit, getDiagramType, getDiagramTypes, getDiagramProperties, diagramErrorText, diagramPropertyTextKey, DIAGRAM_COMMON_PROPERTIES, DIAGRAM_PREFIX,
} from '@core/markdownParser/diagrams/Diagrams.js';
import { getPropertyFieldType, getPropertyValues, checkPropertyValue } from '@core/markdownParser/PropertyDefs.js';
import { formatStructureProperties } from '../EditorStructures.js';
import { createDiagramTypeForm } from './DiagramForms.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => escapeHTML(t(`diagramEditor.${key}`, vars));
const PREVIEW_DELAY = 150;

/**
 * Diagram editor in the structure edit modal: the entries of a ```diagram:<type> block as lists, its
 * properties and a live preview. Applying writes the whole block again (comments stay, lines that
 * couldn't be read are dropped, a hint names them).
 *
 * @param {object} options
 * @param {string} options.typeId
 * @param {string|null} options.code - text of the block; null: a new diagram (the type can be chosen)
 * @param {Object} options.props - its properties (unknown ones are kept)
 * @param {Object} options.project
 * @returns {{ html: () => string, bind: (modal: HTMLElement) => void, read: (modal: HTMLElement) => Object|null, destroy: () => void }}
 *   read: { typeId, code, props }
 */
export function createDiagramForm({ typeId, code, props, project }) {
  const isNew = code === null;
  const state = { typeId, model: null, form: null, props: { ...props }, version: 0 };
  const cache = new Map();

  const load = (id, text) => {
    state.typeId = id;
    const edit = getDiagramEdit(id);
    state.model = text === null ? edit.empty() : edit.read(text);
  };
  load(typeId, code);

  const html = () => `
    <div class="dg-edit">
      ${isNew ? settingGroupHTML('', settingRowHTML({
        label: tx('type'),
        control: `<select data-dg-type aria-label="${tx('type')}">
          ${getDiagramTypes().map(type => `<option value="${type.id}"${type.id === typeId ? ' selected' : ''}>${tx(`types.${type.id}`)}</option>`).join('')}
        </select>`,
      })) : ''}
      <div class="structure-edit__hint dg-edit__warning hidden" data-dg-warning></div>
      <div class="dg-edit__preview" data-dg-preview></div>
      <div class="structure-edit__hint dg-edit__warning hidden" data-dg-problems></div>
      <div data-dg-lists></div>
      <div data-dg-props></div>
    </div>`;

  let modalElement = null;
  const preview = debounce(() => _renderPreview(modalElement, state, project, cache), PREVIEW_DELAY);

  const mountType = () => {
    state.form = createDiagramTypeForm(state.typeId, state.model, preview);
    modalElement.querySelector('[data-dg-lists]').replaceChildren(state.form.element);
    // a field per registered property: common ones, then those of the type
    const rows = defs => _rowFields(defs).map(group => group.length > 1
      ? _rangeHTML(group, state)
      : _propertyHTML(group[0], state)).join('');
    const own = _typeProperties(state);
    modalElement.querySelector('[data-dg-props]').innerHTML = settingGroupHTML(tx('common'), rows(DIAGRAM_COMMON_PROPERTIES))
      + (own.length ? settingGroupHTML(tx('properties'), rows(own)) : '');
    _updateFieldVisibility(modalElement, state);

    const warning = modalElement.querySelector('[data-dg-warning]');
    const lines = [...new Set(state.model.errors.filter(e => e.line > 0).map(e => e.line))];
    warning.textContent = lines.length ? t('diagramEditor.dropped', { lines: lines.join(', ') }) : '';
    warning.classList.toggle('hidden', !lines.length);
  };

  const bind = modal => {
    modalElement = modal;
    mountType();

    const propsChanged = () => {
      _readProperties(modal, state);
      _updateFieldVisibility(modal, state);
      preview();
    };
    modal.querySelector('[data-dg-props]').addEventListener('input', propsChanged);
    modal.querySelector('[data-dg-props]').addEventListener('change', propsChanged);
    // the checkbox toggles after the click
    modal.querySelector('[data-dg-props]').addEventListener('click', () => setTimeout(propsChanged));

    // a new diagram: another type starts empty, its own properties go
    modal.querySelector('[data-dg-type]')?.addEventListener('change', event => {
      _typeProperties(state).forEach(def => delete state.props[def.name]);
      load(event.target.value, null);
      mountType();
      preview();
    });

    _renderPreview(modal, state, project, cache);
  };

  const read = modal => {
    const invalid = state.form.validate() ?? _validateProperties(modal, state);
    if (invalid) {
      invalid.focus();
      return null;
    }
    _readProperties(modal, state);
    return { typeId: state.typeId, code: getDiagramEdit(state.typeId).write(state.model), props: state.props };
  };

  const destroy = () => {
    preview.cancel?.();
    modalElement?.querySelectorAll('iframe').forEach(frame => {
      if (frame.src.startsWith('blob:'))
        URL.revokeObjectURL(frame.src);
    });
  };

  return { html, bind, read, destroy };
}

// ─── Properties ──────────────────────────────────────────────────────────────

// Fields from the registered properties (DiagramProperty, see PropertyDefs.js): the field type from
// getPropertyFieldType, options / suggestions from values, valid as the property check sees it.

/** Own properties of the current type (without the common ones). */
const _typeProperties = state => getDiagramType(state.typeId)?.properties ?? [];

const _currentValue = value => value === true || value === undefined || value === null ? '' : String(value);

/** A value the property takes; `"` can't be written in a property block. */
const _isValid = (def, value) => !value.includes('"') && !checkPropertyValue(def, value);

function _propertyHTML(def, state) {
  const value = state.props[def.name];
  const label = escapeHTML(t(diagramPropertyTextKey(state.typeId, 'label', def.name)));
  const attrs = ` data-prop-field="${def.name}"`;
  const type = getPropertyFieldType(def);
  if (type === 'check')
    return checkRowHTML({ label, attrs, checked: Boolean(value), checkAttrs: ` data-prop="${def.name}"` });

  const current = _currentValue(value);
  const values = getPropertyValues(def) ?? [];
  if (type === 'select') {
    return settingRowHTML({
      label, attrs,
      control: `<select data-prop="${def.name}" aria-label="${label}">
        <option value="">${tx('default')}</option>
        ${values.map(v => `<option value="${v}"${v === current ? ' selected' : ''}>${escapeHTML(t(diagramPropertyTextKey(state.typeId, 'value', def.name, v)))}</option>`).join('')}
      </select>`,
    });
  }
  const grow = Boolean(def.form?.grow);
  const list = values.length ? `<datalist id="dg-prop-${def.name}">${values.map(v => `<option value="${v}"></option>`).join('')}</datalist>` : '';
  return settingRowHTML({
    label, attrs, wide: grow,
    control: `<input class="form-input${grow ? '' : ' setting-row__number'}" data-prop="${def.name}" value="${escapeHTML(current)}" aria-label="${label}"
      placeholder="${tx('default')}"${list ? ` list="dg-prop-${def.name}"` : ''} spellcheck="false" autocomplete="off">${list}`,
  });
}

/** Properties of one row each: neighbours with the same `form.range` together. */
function _rowFields(defs) {
  const groups = [];
  for (const def of defs) {
    const range = def.form?.range;
    if (range && groups.at(-1)?.[0].form?.range === range)
      groups.at(-1).push(def);
    else
      groups.push([def]);
  }
  return groups;
}

/** One row "from … to" for the properties of a range (text fields; shown or hidden by the first one). */
function _rangeHTML(defs, { props, typeId }) {
  const inputs = defs.map(def => `<input class="form-input setting-row__number" data-prop="${def.name}" value="${escapeHTML(_currentValue(props[def.name]))}"
      aria-label="${escapeHTML(t(diagramPropertyTextKey(typeId, 'label', def.name)))}" placeholder="${tx('default')}" spellcheck="false" autocomplete="off">`);
  return settingRowHTML({
    label: tx(`ranges.${defs[0].form.range}`),
    attrs: ` data-prop-field="${defs[0].name}"`,
    control: inputs.join(`<span class="setting-row__unit">${tx('rangeTo')}</span>`),
  });
}

/** Into state.props; empty, invalid and hidden fields remove the property, unknown properties stay. */
function _readProperties(modal, state) {
  for (const def of getDiagramProperties(state.typeId)) {
    const input = modal.querySelector(`[data-prop="${def.name}"]`);
    if (!input)
      continue;
    delete state.props[def.name];
    if (!_isShown(def, state))
      continue;
    if (getPropertyFieldType(def) === 'check') {
      if (isCheckedBoxActive(input))
        state.props[def.name] = true;
      continue;
    }
    const value = input.value.trim();
    if (value && _isValid(def, value))
      state.props[def.name] = value;
  }
}

/** `when(props)` of the property: the field only makes sense for some values of the others. */
function _isShown(def, state) {
  return !def.when || def.when(state.props);
}

/** Shows only the fields that make sense with the current properties. */
function _updateFieldVisibility(modal, state) {
  for (const def of getDiagramProperties(state.typeId))
    modal.querySelector(`[data-prop-field="${def.name}"]`)?.classList.toggle('hidden', !_isShown(def, state));
}

function _validateProperties(modal, state) {
  for (const def of getDiagramProperties(state.typeId)) {
    if (!_isShown(def, state) || getPropertyFieldType(def) === 'check')
      continue;
    const input = modal.querySelector(`[data-prop="${def.name}"]`);
    const value = input?.value?.trim();
    if (value && !_isValid(def, value)) {
      input.classList.add('structure-edit__invalid');
      input.addEventListener('input', () => input.classList.remove('structure-edit__invalid'), { once: true });
      return input;
    }
  }
  return null;
}

// ─── Preview ─────────────────────────────────────────────────────────────────

/** The block as it would be written, in an iframe with the doc theme; the new frame replaces the old one once it is loaded. */
async function _renderPreview(modal, state, project, cache) {
  const box = modal?.querySelector('[data-dg-preview]');
  if (!box)
    return;
  const version = ++state.version;
  const code = getDiagramEdit(state.typeId).write(state.model);
  const problems = modal.querySelector('[data-dg-problems]');
  problems.innerHTML = checkDiagram(state.typeId, code, state.props)
    .map(error => `<div>${escapeHTML(diagramErrorText(error))}</div>`).join('');
  problems.classList.toggle('hidden', !problems.innerHTML);
  const properties = formatStructureProperties({ props: state.props, targets: [] });
  const markdown = `${properties ? `${properties}\n` : ''}\`\`\`${DIAGRAM_PREFIX}${state.typeId}\n${code}\n\`\`\``;
  const html = await buildNodePreview(markdown, cache, getCurrentTheme(project), project, null);
  // closed, or a newer preview is on its way
  if (!box.isConnected || version !== state.version)
    return;

  // setHTML() drops iframes
  const frame = document.createElement('iframe');
  frame.className = 'dg-edit__frame dg-edit__frame--loading';
  frame.title = t('diagramEditor.preview');
  frame.addEventListener('load', () => {
    for (const old of box.querySelectorAll('iframe')) {
      if (old === frame)
        continue;
      if (old.src.startsWith('blob:'))
        URL.revokeObjectURL(old.src);
      old.remove();
    }
    frame.classList.remove('dg-edit__frame--loading');
  }, { once: true });
  box.append(frame);
  setIframeContent(frame, html);
}
