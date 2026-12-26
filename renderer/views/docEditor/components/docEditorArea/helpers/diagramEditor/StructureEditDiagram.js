import { escapeHTML, debounce, setIframeContent } from '@common/Common.js';
import { isCheckedBoxActive } from '@common/UIUtils.js';
import { settingRowHTML, settingGroupHTML, checkRowHTML } from '@common/SettingRows.js';
import { buildNodePreview } from '@core/htmlBuilder/HtmlBuilder.js';
import { getCurrentTheme } from '@data/DocThemeManager.js';
import { checkDiagram, getDiagramEdit, getDiagramTypes, getDiagramProperties, DIAGRAM_PREFIX } from '@core/markdownParser/diagrams/Diagrams.js';
import { formatStructureProperties } from '../EditorStructures.js';
import { createDiagramTypeForm } from './DiagramForms.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => escapeHTML(t(`diagramEditor.${key}`, vars));
const PREVIEW_DELAY = 150;

/** Properties of every type in the form (DIAGRAM_COMMON_PROPERTIES). */
const COMMON_FIELDS = [
  { name: 'caption', type: 'text', grow: true },
  { name: 'width', type: 'text', valid: value => /^\d+$/.test(value) },
  { name: 'align', type: 'select', values: ['left', 'center', 'right'] },
  { name: 'source', type: 'check' },
];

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
    // common properties, then those of the type
    const rows = fields => _rowFields(fields).map(group => group.length > 1
      ? _rangeHTML(group, state.props)
      : _propertyHTML(group[0], state.props[group[0].name])).join('');
    modalElement.querySelector('[data-dg-props]').innerHTML = settingGroupHTML(tx('common'), rows(COMMON_FIELDS))
      + (state.form.propertyFields.length ? settingGroupHTML(tx('properties'), rows(state.form.propertyFields)) : '');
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
      const old = state.form.propertyFields.map(field => field.name);
      old.forEach(name => delete state.props[name]);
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

function _propertyHTML(field, value) {
  const label = escapeHTML(t(`diagramEditor.props.${field.name}`));
  const attrs = ` data-prop-field="${field.name}"`;
  if (field.type === 'check')
    return checkRowHTML({ label, attrs, checked: Boolean(value), checkAttrs: ` data-prop="${field.name}"` });

  const current = value === true || value === undefined || value === null ? '' : String(value);
  if (field.type === 'select') {
    return settingRowHTML({
      label, attrs,
      control: `<select data-prop="${field.name}" aria-label="${label}">
        <option value="">${tx('default')}</option>
        ${field.values.map(v => `<option value="${v}"${v === current ? ' selected' : ''}>${escapeHTML(t(`diagramEditor.values.${field.name}.${v}`))}</option>`).join('')}
      </select>`,
    });
  }
  const list = field.suggestions ? `<datalist id="dg-prop-${field.name}">${field.suggestions.map(s => `<option value="${s}"></option>`).join('')}</datalist>` : '';
  return settingRowHTML({
    label, attrs, wide: Boolean(field.grow),
    control: `<input class="form-input${field.grow ? '' : ' setting-row__number'}" data-prop="${field.name}" value="${escapeHTML(current)}" aria-label="${label}"
      placeholder="${tx('default')}"${field.suggestions ? ` list="dg-prop-${field.name}"` : ''} spellcheck="false" autocomplete="off">${list}`,
  });
}

/** Fields of one row each: neighbours with the same `range` together. */
function _rowFields(fields) {
  const groups = [];
  for (const field of fields) {
    const last = groups.at(-1);
    if (field.range && last?.[0].range === field.range)
      last.push(field);
    else
      groups.push([field]);
  }
  return groups;
}

/** One row "from … to" for the fields of a range (text fields; shown or hidden by the first one). */
function _rangeHTML(fields, props) {
  const inputs = fields.map(field => {
    const value = props[field.name];
    const current = value === true || value === undefined || value === null ? '' : String(value);
    return `<input class="form-input setting-row__number" data-prop="${field.name}" value="${escapeHTML(current)}"
      aria-label="${tx(`props.${field.name}`)}" placeholder="${tx('default')}" spellcheck="false" autocomplete="off">`;
  });
  return settingRowHTML({
    label: tx(`ranges.${fields[0].range}`),
    attrs: ` data-prop-field="${fields[0].name}"`,
    control: inputs.join(`<span class="setting-row__unit">${tx('rangeTo')}</span>`),
  });
}

function _fields(state) {
  return [...COMMON_FIELDS, ...state.form.propertyFields];
}

/** Into state.props; empty and hidden fields remove the property, unknown properties stay. */
function _readProperties(modal, state) {
  for (const field of _fields(state)) {
    const input = modal.querySelector(`[data-prop="${field.name}"]`);
    if (!input)
      continue;
    delete state.props[field.name];
    if (!_isShown(field, state))
      continue;
    if (field.type === 'check') {
      if (isCheckedBoxActive(input))
        state.props[field.name] = true;
      continue;
    }
    const value = input.value.trim();
    if (value && (!field.valid || field.valid(value)))
      state.props[field.name] = value;
  }
}

/** `when(props)` of the registered property (DiagramProperty): the field only makes sense for some values of the others. */
function _isShown(field, state) {
  const when = getDiagramProperties(state.typeId).find(property => property.name === field.name)?.when;
  return !when || when(state.props);
}

/** Shows only the fields that make sense with the current properties. */
function _updateFieldVisibility(modal, state) {
  for (const field of _fields(state))
    modal.querySelector(`[data-prop-field="${field.name}"]`)?.classList.toggle('hidden', !_isShown(field, state));
}

function _validateProperties(modal, state) {
  for (const field of _fields(state)) {
    if (!_isShown(field, state))
      continue;
    const input = modal.querySelector(`[data-prop="${field.name}"]`);
    const value = input?.value?.trim();
    if (field.valid && value && !field.valid(value)) {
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
    .map(({ key, vars }) => `<div>${escapeHTML(t(`diagrams.errors.${key}`, vars))}</div>`).join('');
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
