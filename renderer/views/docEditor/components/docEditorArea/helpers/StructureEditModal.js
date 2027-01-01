import { buildStandardModal, openModal, closeModal, onModalClose } from '@core/ModalBuilder.js';
import { escapeHTML } from '@common/Common.js';
import { isCheckedBoxActive, toggleCheckBox } from '@common/UIUtils.js';
import { settingRowHTML, settingGroupHTML, checkRowHTML, bindCheckRows } from '@common/SettingRows.js';
import { TABLE_ALIGNS, TOC_STYLES, LIST_BULLETS } from '@core/markdownParser/MarkdownParser.js';
import { TableGridEditor } from './TableGridEditor.js';
import { createEmbedForm } from './StructureEditEmbed.js';
import { createDiagramForm } from './diagramEditor/StructureEditDiagram.js';
import { getTrashIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => escapeHTML(t(`structure.${key}`, vars));
/** Escaped text with `code` as <code> (hints). */
const hint = key => tx(key).replace(/`([^`]+)`/g, '<code>$1</code>');

const TARGET_TYPES = [
  { id: 'col',  placeholder: '0,2-3' },
  { id: 'row',  placeholder: '1-4' },
  { id: 'cell', get placeholder() { return t('structure.table.cellPlaceholder'); } },
].map(type => Object.defineProperty(type, 'name', { get: () => t(`structure.table.types.${type.id}`) }));
const INDEX_REGEX = {
  col:  /^\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*$/,
  row:  /^\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*$/,
  cell: /^\d+(?:-\d+)?,\d+(?:-\d+)?$/,
};
const HOVER_TYPES = ['cell', 'row', 'col'].map(id => ({ id, get name() { return t(`structure.table.types.${id}`); } }));

const STRIPE_TYPES = ['row', 'col'].map(id => ({ id, get name() { return t(`structure.table.stripes.${id}`); } }));

let modalCounter = 0;

/**
 * Edits the properties of a table, code block, tree, [toc], list or section in a modal (the `{...}` block above it).
 * Properties the modal doesn't know are kept.
 *
 * @param {object} options
 * @param {'table'|'code'|'tree'|'toc'|'list'|'section'|'embed'|'diagram'} options.type
 * @param {{ props: Object, targets: Array<{ type: string, index: string, props: Object }> }} options.properties
 * @param {string} [options.lang] - language of a code block
 * @param {string} [options.title] - title of a section
 * @param {string[]} [options.languages] - suggestions for the language field
 * @param {import('./EditorStructures.js').MarkdownTable} [options.table] - content of a table (edited in a grid)
 * @param {{ props: Object, alt: string, target: string, title: string }} [options.embed] - an embed as written (StructureEditEmbed.js)
 * @param {Object} [options.project] - embed: its project (assets); diagram: theme of the preview
 * @param {{ typeId: string, code: string|null }} [options.diagram] - a diagram block (code null: a new one), StructureEditDiagram.js
 * @param {(result: { properties: Object, lang: string|null, title?: string, table: Object|null }) => void} options.onApply
 *   - table is null if the grid wasn't changed; embed: { text }
 */
export function openStructureEditModal({ type, properties, lang = '', title = '', languages = [], table = null, embed = null, project = null, diagram = null, onApply }) {
  const overlayId = `structure-edit-${++modalCounter}`;
  let grid = null;

  const forms = {
    table:   { html: () => _tableHTML(properties),                           read: _readTable },
    code:    { html: () => _codeHTML(properties, lang, languages, overlayId), read: _readCode },
    toc:     { html: () => _tocHTML(properties, overlayId),                  read: _readToc },
    tree:    { html: () => _treeHTML(properties, overlayId),                 read: _readTree },
    list:    { html: () => _listHTML(properties, overlayId),                 read: _readList },
    section: { html: () => _sectionHTML(properties, title, overlayId),       read: _readSection },
    embed:   type === 'embed' ? createEmbedForm({ embed, project, languages, overlayId }) : null,
    diagram: type === 'diagram' ? createDiagramForm({ ...diagram, props: properties.props, project }) : null,
  };
  const form = forms[type];

  const modal = buildStandardModal(overlayId, {
    title: t(`structure.titles.${type === 'embed' && !embed.preview ? 'link' : type === 'diagram' && diagram.code === null ? 'diagramNew' : type}`),
    bodyHTML: `<div class="structure-edit">${form.html()}</div>`,
    primaryLabel: t('structure.apply'),
    wide: type === 'table' || type === 'diagram' ? 'l' : type === 'embed' ? 'm' : 's',
    onPrimary: () => {
      const result = form.read(modal, properties);
      if (!result)
        return;
      closeModal(modal);
      onApply(type === 'embed' || type === 'diagram' ? result : { ...result, table: grid?.isChanged() ? grid.getTable() : null });
    },
  });

  if (type === 'table' && table) {
    grid = new TableGridEditor(modal.querySelector('[data-table-grid]'), table, {
      onReorder: maps => _remapTargets(modal, maps),
    });
  }

  // a click on the text of a checkbox (row) toggles it
  bindCheckRows(modal);
  modal.addEventListener('click', event => {
    const check = event.target.closest('.structure-edit__check');
    if (check && !event.target.closest('.checkbox-element'))
      toggleCheckBox(check.querySelector('.checkbox-element'));
  });

  if (type === 'table')
    _bindTable(modal);
  else if (type === 'code')
    _bindCode(modal);
  form.bind?.(modal);

  onModalClose(modal, () => {
    form.destroy?.();
    setTimeout(() => modal.remove(), 300);
  });
  openModal(modal);
}

// ─── Table of contents ([toc]) ───────────────────────────────────────────────

const TOC_DEPTHS = ['1', '2', '3', '4', '5', '6'].map(value => ({ value, get label() { return t(`structure.toc.depths.${value}`); } }));

function _tocHTML({ props }, overlayId) {
  const style = TOC_STYLES.includes(props.style) ? props.style : TOC_STYLES[0];
  const depth = TOC_DEPTHS.some(d => d.value === props.depth) ? props.depth : '6';
  const title = typeof props.title === 'string' ? props.title : '';

  return settingGroupHTML('', settingRowHTML({
    label: tx('title'), forId: `${overlayId}-title`, wide: true,
    control: `<input id="${overlayId}-title" class="form-input" data-field="title" value="${escapeHTML(title)}"
      placeholder="${tx('toc.noTitle')}" spellcheck="false" autocomplete="off">`,
  }) + settingRowHTML({
    label: tx('toc.look'), forId: `${overlayId}-style`,
    control: `<select id="${overlayId}-style" data-field="style">
      ${TOC_STYLES.map(s => `<option value="${s}"${s === style ? ' selected' : ''}>${tx(`toc.styles.${s}`)}</option>`).join('')}
    </select>`,
  }) + settingRowHTML({
    label: tx('toc.headings'), forId: `${overlayId}-depth`,
    control: `<select id="${overlayId}-depth" data-field="depth">
      ${TOC_DEPTHS.map(d => `<option value="${d.value}"${d.value === depth ? ' selected' : ''}>${escapeHTML(d.label)}</option>`).join('')}
    </select>`,
  })) + settingGroupHTML(tx('display'), _checkRow('numbered', t('structure.toc.numbered'), props.numbered));
}

function _readToc(modal, { props, targets }) {
  const next = { ...props };

  const title = modal.querySelector('[data-field="title"]').value.trim();
  delete next.title;
  if (title)
    next.title = title;

  // defaults are left out: card, all headings
  const style = modal.querySelector('[data-field="style"]').value;
  delete next.style;
  if (style !== TOC_STYLES[0])
    next.style = style;

  const depth = modal.querySelector('[data-field="depth"]').value;
  delete next.depth;
  if (depth !== '6')
    next.depth = depth;

  _setSwitch(next, 'numbered', _isChecked(modal, 'numbered'));
  return { properties: { props: next, targets }, lang: null };
}

// ─── Tree (```tree) ──────────────────────────────────────────────────────────

const TREE_COLLAPSED = ['', '1', '2', '3'].map(value => ({ value, get label() { return t(`structure.tree.collapsed.${value || 'all'}`); } }));

function _treeHTML({ props }, overlayId) {
  const collapsed = props.collapsed === true ? '1' : String(props.collapsed ?? '');
  const selected = TREE_COLLAPSED.some(c => c.value === collapsed) ? collapsed : '';

  return settingGroupHTML(tx('behavior'), _checkRow('collapsible', t('structure.tree.collapsible'), props.collapsible)
    + settingRowHTML({
      label: tx('tree.atStart'), forId: `${overlayId}-collapsed`,
      control: `<select id="${overlayId}-collapsed" data-field="collapsed">
        ${TREE_COLLAPSED.map(c => `<option value="${c.value}"${c.value === selected ? ' selected' : ''}>${escapeHTML(c.label)}</option>`).join('')}
      </select>`,
    }), hint('tree.hint'));
}

function _readTree(modal, { props, targets }) {
  const next = { ...props };
  _setSwitch(next, 'collapsible', _isChecked(modal, 'collapsible'));

  const collapsed = modal.querySelector('[data-field="collapsed"]').value;
  delete next.collapsed;
  if (collapsed)
    next.collapsed = collapsed;

  return { properties: { props: next, targets }, lang: null };
}

// ─── Section (::: Title) ──────────────────────────────────────────────────────

function _sectionHTML({ props }, title, overlayId) {
  return settingGroupHTML('', settingRowHTML({
    label: tx('title'), forId: `${overlayId}-section-title`, wide: true,
    control: `<input id="${overlayId}-section-title" class="form-input" data-field="section-title" value="${escapeHTML(title)}"
      placeholder="${tx('section.titlePlaceholder')}" spellcheck="false" autocomplete="off">`,
  })) + settingGroupHTML(tx('behavior'), _checkRow('open', t('structure.section.open'), props.open), hint('section.hint'));
}

function _readSection(modal, { props, targets }) {
  const input = modal.querySelector('[data-field="section-title"]');
  const title = input.value.trim();
  // without a title the line would close a section instead of opening one
  if (!title) {
    _markInvalid(input);
    return null;
  }

  const next = { ...props };
  _setSwitch(next, 'open', _isChecked(modal, 'open'));
  return { properties: { props: next, targets }, lang: null, title };
}

// ─── List (bullet style) ─────────────────────────────────────────────────────

const LIST_LEVELS = 3;
const DEFAULT_BULLETS = ['disc', 'circle', 'square'];

function _listHTML({ props }, overlayId) {
  const styles = typeof props.bullet === 'string' ? props.bullet.split(',') : [];

  const row = level => {
    const current = LIST_BULLETS.includes(styles[level]) ? styles[level] : '';
    const empty = tx(level === 0 ? 'list.defaultPerLevel' : 'list.likeLevel1');
    return settingRowHTML({
      label: tx('list.level', { level: level + 1 }), forId: `${overlayId}-bullet-${level}`,
      control: `<select id="${overlayId}-bullet-${level}" data-bullet-level="${level}">
        <option value=""${current ? '' : ' selected'}>${empty}</option>
        ${LIST_BULLETS.map(s => `<option value="${s}"${s === current ? ' selected' : ''}>${tx(`list.bulletNames.${s}`)}</option>`).join('')}
      </select>`,
    });
  };

  return settingGroupHTML(tx('list.bullets'), Array.from({ length: LIST_LEVELS }, (_, level) => row(level)).join(''), tx('list.hint'));
}

function _readList(modal, { props, targets }) {
  const next = { ...props };
  const chosen = [...modal.querySelectorAll('[data-bullet-level]')].map(s => s.value);
  delete next.bullet;

  // up to the last chosen level; levels in between without a choice get the default
  const last = chosen.findLastIndex(Boolean);
  if (last >= 0) {
    const first = chosen[0] || DEFAULT_BULLETS[0];
    const styles = chosen.slice(0, last + 1).map((s, level) => s || (chosen[0] ? first : DEFAULT_BULLETS[level]));
    next.bullet = styles.join(',');
  }

  return { properties: { props: next, targets }, lang: null };
}

// ─── Code block ──────────────────────────────────────────────────────────────

function _codeHTML({ props }, lang, languages, overlayId) {
  const label = typeof props.label === 'string' ? props.label : null;
  const tagMode = label === 'none' ? 'none' : label !== null ? 'custom' : 'language';
  const indent = props.indent === true ? '4' : props.indent;
  const indentMode = indent === 'tab' ? 'tab' : /^\d+$/.test(indent ?? '') ? 'spaces' : 'off';

  return settingGroupHTML('', settingRowHTML({
    label: tx('code.language'), forId: `${overlayId}-lang`, wide: true,
    control: `<input id="${overlayId}-lang" class="form-input" data-field="lang" list="${overlayId}-languages"
      value="${escapeHTML(lang)}" placeholder="${tx('code.languagePlaceholder')}" spellcheck="false" autocomplete="off">
    <datalist id="${overlayId}-languages">
      ${languages.map(name => `<option value="${escapeHTML(name)}"></option>`).join('')}
    </datalist>`,
  })) + settingGroupHTML(tx('display'), _checkRow('copy', t('structure.code.copy'), props.copy)
    + _checkRow('numbers', t('structure.code.numbers'), props.numbers)
    + settingRowHTML({
      label: tx('code.tag'), wide: true,
      control: `<select data-field="tag-mode" aria-label="${tx('code.tag')}">
        <option value="language"${tagMode === 'language' ? ' selected' : ''}>${tx('code.tagLanguage')}</option>
        <option value="custom"${tagMode === 'custom' ? ' selected' : ''}>${tx('code.tagCustom')}</option>
        <option value="none"${tagMode === 'none' ? ' selected' : ''}>${tx('code.tagHidden')}</option>
      </select>
      <input class="form-input${tagMode === 'custom' ? '' : ' hidden'}" data-field="label"
        value="${escapeHTML(tagMode === 'custom' ? label : '')}" placeholder="${tx('code.tagText')}">`,
    })
    + settingRowHTML({
      label: tx('code.indent'),
      control: `<select data-field="indent-mode" aria-label="${tx('code.indent')}">
        <option value="off"${indentMode === 'off' ? ' selected' : ''}>${tx('code.indentOff')}</option>
        <option value="spaces"${indentMode === 'spaces' ? ' selected' : ''}>${tx('code.indentSpaces')}</option>
        <option value="tab"${indentMode === 'tab' ? ' selected' : ''}>${tx('code.indentTabs')}</option>
      </select>
      <input class="form-input setting-row__number${indentMode === 'spaces' ? '' : ' hidden'}" data-field="indent" type="number"
        min="1" max="16" value="${indentMode === 'spaces' ? escapeHTML(indent) : '4'}">`,
    }));
}

function _bindCode(modal) {
  const mode = modal.querySelector('[data-field="tag-mode"]');
  const label = modal.querySelector('[data-field="label"]');
  mode.addEventListener('change', () => {
    label.classList.toggle('hidden', mode.value !== 'custom');
    if (mode.value === 'custom')
      label.focus();
  });

  const indentMode = modal.querySelector('[data-field="indent-mode"]');
  const indent = modal.querySelector('[data-field="indent"]');
  indentMode.addEventListener('change', () => {
    indent.classList.toggle('hidden', indentMode.value !== 'spaces');
    if (indentMode.value === 'spaces')
      indent.focus();
  });
}

function _readCode(modal, { props, targets }) {
  const next = { ...props };
  _setSwitch(next, 'copy', _isChecked(modal, 'copy'));
  _setSwitch(next, 'numbers', _isChecked(modal, 'numbers'));

  const mode = modal.querySelector('[data-field="tag-mode"]').value;
  const label = modal.querySelector('[data-field="label"]').value.trim();
  delete next.label;
  if (mode === 'none')
    next.label = 'none';
  else if (mode === 'custom' && label)
    next.label = label;

  const indentMode = modal.querySelector('[data-field="indent-mode"]').value;
  const indentInput = modal.querySelector('[data-field="indent"]');
  delete next.indent;
  if (indentMode === 'tab') {
    next.indent = 'tab';
  } else if (indentMode === 'spaces') {
    const width = indentInput.value.trim();
    if (!/^\d+$/.test(width) || Number(width) < 1 || Number(width) > 16) {
      _markInvalid(indentInput);
      return null;
    }
    next.indent = String(Number(width));
  }

  const lang = modal.querySelector('[data-field="lang"]').value.trim();
  if (lang && !/^[\w#+.-]+(?::[\w#+.-]+)?$/.test(lang)) {
    _markInvalid(modal.querySelector('[data-field="lang"]'));
    return null;
  }

  return { properties: { props: next, targets }, lang };
}

// ─── Table ───────────────────────────────────────────────────────────────────

function _tableHTML({ props, targets }) {
  const hover = props.hover === true
    ? ['cell']
    : String(props.hover ?? '').split(',').map(h => h.trim()).filter(Boolean);
  const striped = props.striped === true
    ? ['row']
    : String(props.striped ?? '').split(',').map(s => s.trim()).filter(Boolean);

  return `
    <div class="section-label setting-group__title">${tx('table.grid')}</div>
    <div class="structure-edit__grid" data-table-grid></div>

    <div class="section-label setting-group__title">${tx('table.properties')}</div>
    <div class="structure-edit__props">
      ${settingGroupHTML('', settingRowHTML({
        label: tx('table.striped'),
        control: STRIPE_TYPES.map(s => _check(`striped-${s.id}`, s.name, striped.includes(s.id))).join(''),
      }) + settingRowHTML({
        label: tx('table.hover'),
        control: HOVER_TYPES.map(h => _check(`hover-${h.id}`, h.name, hover.includes(h.id))).join(''),
      }))}

      <div class="structure-edit__subsection">${tx('table.targets')}</div>
      <div class="structure-edit__hint">${tx('table.targetsHint')}</div>
      <div class="structure-edit__targets" data-targets>
        ${targets.map((target, i) => _targetHTML(target, i)).join('')}
      </div>
      <button class="button button--secondary structure-edit__add" data-add-target>${tx('table.add')}</button>
    </div>`;
}

/**
 * Moves the indices of the col / row / cell targets with moved, inserted or deleted rows and columns.
 * Targets without an index left are removed; cells whose rows or columns are no longer
 * a single range are split into several targets.
 */
function _remapTargets(modal, maps) {
  for (const row of Array.from(modal.querySelectorAll('[data-target]'))) {
    const type = row.querySelector('[data-field="type"]').value;
    const input = row.querySelector('[data-field="index"]');
    const index = input.value.replace(/[ \t]/g, '');
    if (!INDEX_REGEX[type].test(index))
      continue;

    if (type !== 'cell') {
      const runs = _toRuns(_mapIndices(index, type === 'row' ? maps.row : maps.col));
      if (runs.length)
        input.value = runs.join(',');
      else
        row.remove();
      continue;
    }

    const [rows, cols] = index.split(',');
    const rowRuns = _toRuns(_mapIndices(rows, maps.row));
    const colRuns = _toRuns(_mapIndices(cols, maps.col));
    const combos = rowRuns.flatMap(r => colRuns.map(c => `${r},${c}`));
    if (!combos.length) {
      row.remove();
      continue;
    }

    input.value = combos[0];
    let previous = row;
    for (const combo of combos.slice(1)) {
      const clone = _cloneTarget(row);
      clone.querySelector('[data-field="index"]').value = combo;
      previous.after(clone);
      previous = clone;
    }
  }
}

/** '1,3-5' -> mapped, sorted indices without the deleted ones */
function _mapIndices(text, map) {
  const indices = new Set();
  for (const part of text.split(',')) {
    const [from, to = from] = part.split('-').map(Number);
    for (let i = from; i <= to; i++) {
      const mapped = map(i);
      if (mapped !== null)
        indices.add(mapped);
    }
  }
  return [...indices].sort((a, b) => a - b);
}

/** [1, 3, 4, 5] -> ['1', '3-5'] */
function _toRuns(indices) {
  const runs = [];
  for (let i = 0; i < indices.length; i++) {
    const from = indices[i];
    while (i + 1 < indices.length && indices[i + 1] === indices[i] + 1)
      i++;
    runs.push(from === indices[i] ? `${from}` : `${from}-${indices[i]}`);
  }
  return runs;
}

/** Copy of a target row with its current field values (cloneNode doesn't copy changed values). */
function _cloneTarget(row) {
  const clone = row.cloneNode(true);
  const fields = row.querySelectorAll('[data-field]');
  clone.querySelectorAll('[data-field]').forEach((field, i) => {
    field.value = fields[i].value;
  });
  return clone;
}

function _targetHTML(target, key) {
  const { type, index, props } = target;
  const align = TABLE_ALIGNS.includes(props.align) ? props.align : '';

  return `
    <div class="structure-edit__target" data-target="${key}" data-type="${type}">
      <select class="structure-edit__select" data-field="type">
        ${TARGET_TYPES.map(target => `<option value="${target.id}"${target.id === type ? ' selected' : ''}>${escapeHTML(target.name)}</option>`).join('')}
      </select>
      <input class="form-input structure-edit__index" data-field="index" value="${escapeHTML(index)}"
        placeholder="${escapeHTML(TARGET_TYPES.find(target => target.id === type)?.placeholder ?? '')}" spellcheck="false" title="${tx('table.index')}">
      ${_check('hl', t('structure.table.highlight'), props.hl)}
      <select class="structure-edit__select" data-field="align" data-for="col cell" title="${tx('table.alignment')}">
        <option value=""${align ? '' : ' selected'}>${tx('table.align')}</option>
        ${TABLE_ALIGNS.map(a => `<option value="${a}"${a === align ? ' selected' : ''}>${tx(`table.aligns.${a}`)}</option>`).join('')}
      </select>
      <input class="form-input structure-edit__number" data-field="width" data-for="col"
        value="${escapeHTML(props.width ?? '')}" placeholder="${tx('table.width')}" title="${tx('table.widthTitle')}">
      <input class="form-input structure-edit__number" data-field="line" data-for="row col"
        value="${escapeHTML(props.line ?? '')}" placeholder="${tx('table.line')}" title="${tx('table.lineTitle')}">
      <button class="icon-button icon-button--small" data-remove-target title="${tx('table.remove')}" aria-label="${tx('table.remove')}">${getTrashIcon()}</button>
    </div>`;
}

function _bindTable(modal) {
  const list = modal.querySelector('[data-targets]');
  let nextKey = list.children.length;

  const updateFields = row => {
    const type = row.querySelector('[data-field="type"]').value;
    row.dataset.type = type;
    row.querySelector('[data-field="index"]').placeholder = TARGET_TYPES.find(target => target.id === type).placeholder;
    row.querySelectorAll('[data-for]').forEach(field => {
      field.classList.toggle('hidden', !field.dataset.for.split(' ').includes(type));
    });
  };
  Array.from(list.children).forEach(updateFields);

  list.addEventListener('change', event => {
    if (event.target.matches('[data-field="type"]'))
      updateFields(event.target.closest('[data-target]'));
  });
  list.addEventListener('click', event => {
    if (event.target.closest('[data-remove-target]'))
      event.target.closest('[data-target]').remove();
  });

  modal.querySelector('[data-add-target]').addEventListener('click', () => {
    list.insertAdjacentHTML('beforeend', _targetHTML({ type: 'col', index: '', props: {} }, nextKey++));
    const row = list.lastElementChild;
    updateFields(row);
    row.querySelector('[data-field="index"]').focus();
  });
}

function _readTable(modal, { props, targets }) {
  const next = { ...props };
  // only rows: plain `striped` like before
  const striped = STRIPE_TYPES.filter(s => _isChecked(modal, `striped-${s.id}`)).map(s => s.id);
  delete next.striped;
  if (striped.length === 1 && striped[0] === 'row')
    next.striped = true;
  else if (striped.length)
    next.striped = striped.join(',');

  const hover = HOVER_TYPES.filter(h => _isChecked(modal, `hover-${h.id}`)).map(h => h.id);
  delete next.hover;
  if (hover.length)
    next.hover = hover.join(',');

  let valid = true;
  const nextTargets = [];
  for (const row of modal.querySelectorAll('[data-target]')) {
    const type = row.querySelector('[data-field="type"]').value;
    const indexInput = row.querySelector('[data-field="index"]');
    const index = indexInput.value.replace(/[ \t]/g, '');
    if (!INDEX_REGEX[type].test(index)) {
      _markInvalid(indexInput);
      valid = false;
      continue;
    }

    // unknown properties of an existing target stay
    const original = targets[Number(row.dataset.target)]?.props ?? {};
    const targetProps = { ...original };
    _setSwitch(targetProps, 'hl', _isChecked(row, 'hl'));
    for (const field of ['align', 'width', 'line']) {
      const input = row.querySelector(`[data-field="${field}"]`);
      const value = input.classList.contains('hidden') ? '' : input.value.trim();
      delete targetProps[field];
      if (value)
        targetProps[field] = value;
    }
    nextTargets.push({ type, index, props: targetProps });
  }

  return valid ? { properties: { props: next, targets: nextTargets }, lang: null } : null;
}

// ─── Shared ──────────────────────────────────────────────────────────────────

function _check(name, label, checked) {
  return `
    <div class="structure-edit__check">
      <button class="checkbox-element" data-checkbox="${checked ? 'true' : 'false'}" data-check="${name}" aria-label="${escapeHTML(label)}"></button>
      <span>${escapeHTML(label)}</span>
    </div>`;
}

/** Setting row with one checkbox (`data-check`). */
function _checkRow(name, label, checked) {
  return checkRowHTML({ label: escapeHTML(label), checked, checkAttrs: ` data-check="${name}"` });
}

function _isChecked(container, name) {
  return isCheckedBoxActive(container.querySelector(`[data-check="${name}"]`));
}

function _setSwitch(props, name, on) {
  if (on)
    props[name] = true;
  else
    delete props[name];
}

function _markInvalid(input) {
  input.classList.add('structure-edit__invalid');
  input.addEventListener('input', () => input.classList.remove('structure-edit__invalid'), { once: true });
  input.focus();
}
