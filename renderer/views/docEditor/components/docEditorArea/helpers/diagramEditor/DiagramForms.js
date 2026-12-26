import { escapeHTML } from '@common/Common.js';
import { newEditKey } from '@core/markdownParser/diagrams/Diagrams.js';
import { CHART_TYPES, CHART_VALUE } from '@core/markdownParser/diagrams/ChartDiagram.js';
import { STATE_KINDS } from '@core/markdownParser/diagrams/StateDiagram.js';
import { SCATTER_VALUE_REGEX } from '@core/markdownParser/diagrams/ScatterDiagram.js';
import { STATE_START } from '@core/markdownParser/diagrams/StateEdit.js';
import { t } from '@core/i18n/I18n.js';
import { DiagramList } from './DiagramList.js';

// Lists of the diagram editor per type: createDiagramTypeForm(typeId, model, onChange)
//   -> { element, validate(): HTMLElement|null, propertyFields }
// propertyFields: the type's own properties in the properties part (StructureEditDiagram.js);
// fields next to each other with the same `range` share one row ("from … to").

const tx = key => t(`diagramEditor.${key}`);
const ID_REGEX = /^[\w.]+$/;
const NUMBER_REGEX = /^(?:0x[0-9a-f_]+|0b[01_]+|\d[\d_]*)$/i;
const PALETTE_SIZE = 8;
const CHART_VALUE_REGEX = new RegExp(`^${CHART_VALUE}$`, 'i');

const options = (values, prefix) => values.map(value => ({ value, label: tx(`${prefix}.${value}`) }));
const uniqueId = (items, base, key = 'id') => {
  const taken = new Set(items.map(item => item[key]));
  let n = 1;
  while (taken.has(`${base}${n}`))
    n++;
  return `${base}${n}`;
};
/** valid: a unique id of letters, digits, `_` and `.` */
const validId = items => (value, item) => ID_REGEX.test(value) && !items.some(other => other !== item && other.id === value);
/** valid: the key of one of the items (a select of entries) */
const validKey = items => value => items.some(item => item.key === value);

/**
 * @param {'memory'|'sequence'|'flow'|'chart'|'state'|'scatter'} typeId
 * @param {Object} model - from getDiagramEdit(typeId).read()
 * @param {() => void} onChange
 */
export function createDiagramTypeForm(typeId, model, onChange) {
  return { memory: _memoryForm, sequence: _sequenceForm, flow: _flowForm, chart: _chartForm, state: _stateForm, scatter: _scatterForm }[typeId](model, onChange);
}

/** Section title, list and add buttons. */
function _part(title, list, buttons) {
  const part = document.createElement('div');
  part.className = 'dg-edit__part';
  part.innerHTML = `<div class="setting-group__title">${escapeHTML(title)}</div>`;
  part.append(list.element);
  const row = document.createElement('div');
  row.className = 'dg-edit__add';
  for (const { label, create } of buttons) {
    const button = document.createElement('button');
    button.className = 'button button--secondary';
    button.textContent = `+ ${label}`;
    button.addEventListener('click', () => list.add(create()));
    row.append(button);
  }
  part.append(row);
  return part;
}

/** The lists in one element; a change refreshes the selects of all lists (names of entries). */
function _form(parts, lists, propertyFields) {
  const element = document.createElement('div');
  element.className = 'dg-edit__lists';
  element.append(...parts);
  return {
    element,
    refresh: () => lists.forEach(list => list.refreshOptions()),
    validate: () => lists.map(list => list.validate()).find(Boolean) ?? null,
    propertyFields,
  };
}

function _changeHandler(lists, onChange) {
  return () => {
    lists.forEach(list => list.refreshOptions());
    onChange();
  };
}

// ─── Memory ──────────────────────────────────────────────────────────────────

function _memoryForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  const groupOptions = () => [
    { value: '', label: tx('memory.noGroup') },
    ...model.groups.map(group => ({ value: group.key, label: group.name || '…' })),
  ];
  const newSection = () => ({ key: newEditKey(), start: '', length: '4', group: '', text: '', comments: [] });
  const newGroup = () => ({ key: newEditKey(), name: uniqueId(model.groups, 'group', 'name'), color: '', label: '', comments: [] });

  const sections = new DiagramList({
    items: model.sections,
    empty: tx('memory.noSections'),
    fields: () => [
      { key: 'start', type: 'text', label: tx('memory.start'), placeholder: tx('memory.startAuto'), size: 'short', valid: value => !value.trim() || NUMBER_REGEX.test(value.trim()) },
      { key: 'length', type: 'text', label: tx('memory.length'), size: 'short', valid: value => NUMBER_REGEX.test(value.trim()) && Number(value.replace(/_/g, '')) !== 0 },
      { key: 'group', type: 'select', label: tx('memory.group'), options: groupOptions },
      { key: 'text', type: 'text', label: tx('memory.text'), size: 'grow' },
    ],
    create: newSection,
    onChange: changed,
  });
  const groups = new DiagramList({
    items: model.groups,
    empty: tx('memory.noGroups'),
    fields: () => [
      { key: 'name', type: 'text', label: tx('memory.groupName'), size: 'id', valid: (value, item) => /^[^\s-]\S*$/.test(value) && !model.groups.some(g => g !== item && g.name === value) },
      { key: 'color', type: 'select', label: tx('memory.color'), options: () => [
        { value: '', label: tx('memory.colorAuto') },
        ...Array.from({ length: PALETTE_SIZE }, (_, i) => ({ value: String(i + 1), label: t('diagramEditor.memory.colorN', { n: i + 1 }) })),
      ] },
      { key: 'label', type: 'text', label: tx('memory.legendText'), size: 'grow' },
    ],
    create: newGroup,
    onRemove: group => model.sections.forEach(section => { if (section.group === group.key) section.group = ''; }),
    onChange: changed,
  });
  lists.push(sections, groups);

  return _form([
    _part(tx('memory.sections'), sections, [{ label: tx('memory.section'), create: newSection }]),
    _part(tx('memory.groups'), groups, [{ label: tx('memory.groupItem'), create: newGroup }]),
  ], lists, [
    { name: 'unit', type: 'text', suggestions: ['B', 'bit', 'KB', 'MB', 'word'] },
    { name: 'offsets', type: 'select', values: ['hex', 'dec', 'none'] },
    { name: 'scale', type: 'select', values: ['size', 'equal'] },
    { name: 'legend', type: 'select', values: ['on', 'off'] },
    { name: 'wrap', type: 'text', suggestions: ['8', '16', '32', '64'], valid: value => /^\d+$/.test(value) },
  ]);
}

// ─── Sequence ────────────────────────────────────────────────────────────────

function _sequenceForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  const people = () => model.participants.map(p => ({ value: p.key, label: p.name.trim() || p.id || '…' }));
  const first = () => model.participants[0]?.key ?? '';
  const second = () => model.participants[1]?.key ?? first();
  const step = (kind, extra) => ({ key: newEditKey(), kind, comments: [], ...extra });
  const newMessage = after => step('message', {
    from: after?.kind === 'message' ? after.to : first(),
    to: after?.kind === 'message' ? after.from : second(),
    dashed: false, head: 'filled', text: '',
  });
  const newParticipant = () => ({ key: newEditKey(), id: uniqueId(model.participants, 'p'), name: '', comments: [] });

  const participants = new DiagramList({
    items: model.participants,
    empty: tx('sequence.noParticipants'),
    fields: () => [
      { key: 'id', type: 'text', label: tx('id'), size: 'id', valid: validId(model.participants) },
      { key: 'name', type: 'text', label: tx('sequence.name'), size: 'grow' },
    ],
    create: newParticipant,
    // what uses the participant goes with it
    onRemove: p => {
      for (const s of [...model.steps]) {
        if ((s.kind === 'message' && (s.from === p.key || s.to === p.key)) || (s.kind === 'note' && s.first === p.key))
          model.steps.splice(model.steps.indexOf(s), 1);
        else if (s.kind === 'note' && s.second === p.key)
          s.second = '';
      }
      steps.render();
    },
    onChange: changed,
  });

  const depthOf = index => {
    let depth = 0;
    for (let i = 0; i <= index; i++) {
      const kind = model.steps[i].kind;
      if ((kind === 'end' || kind === 'else') && depth > 0)
        depth--;
      if (i < index && (kind === 'start' || kind === 'else'))
        depth++;
    }
    return depth;
  };
  const textField = { key: 'text', type: 'area', label: tx('text'), size: 'grow' };
  const steps = new DiagramList({
    items: model.steps,
    empty: tx('sequence.noSteps'),
    rowLabel: s => tx(`sequence.kinds.${s.kind === 'start' ? 'frame' : s.kind}`),
    depth: depthOf,
    fields: s => {
      if (s.kind === 'message')
        return [
          { key: 'from', type: 'select', label: tx('sequence.from'), options: people, valid: validKey(model.participants) },
          { key: 'dashed', type: 'select', label: tx('sequence.line'), options: () => [
            { value: 'false', label: tx('sequence.lines.solid') }, { value: 'true', label: tx('sequence.lines.dashed') },
          ] },
          { key: 'head', type: 'select', label: tx('sequence.head'), options: () => options(['filled', 'open', 'cross'], 'sequence.heads') },
          { key: 'to', type: 'select', label: tx('sequence.to'), options: people, valid: validKey(model.participants) },
          textField,
        ];
      if (s.kind === 'note')
        return [
          { key: 'position', type: 'select', label: tx('sequence.position'), options: () => options(['left', 'right', 'over'], 'sequence.positions'), rerender: true },
          { key: 'first', type: 'select', label: tx('sequence.participant'), options: people, valid: validKey(model.participants) },
          ...(s.position === 'over'
            ? [{ key: 'second', type: 'select', label: tx('sequence.toParticipant'), options: () => [{ value: '', label: '—' }, ...people()] }]
            : []),
          textField,
        ];
      if (s.kind === 'start')
        return [{ key: 'type', type: 'select', label: tx('sequence.frameType'), options: () => options(['loop', 'alt', 'opt'], 'sequence.frames') }, textField];
      if (s.kind === 'else')
        return [textField];
      return [];
    },
    create: newMessage,
    // a frame goes with its end (and the other way round), the steps in it stay
    onRemove: s => {
      if (s.kind !== 'start' && s.kind !== 'end')
        return;
      const index = model.steps.indexOf(s);
      const forward = s.kind === 'start';
      let level = 0;
      for (let i = index + (forward ? 1 : -1); i >= 0 && i < model.steps.length; i += forward ? 1 : -1) {
        const kind = model.steps[i].kind;
        if (kind === (forward ? 'start' : 'end')) {
          level++;
        } else if (kind === (forward ? 'end' : 'start')) {
          if (level-- === 0) {
            const partner = model.steps[i];
            // elses of the frame go too
            const [from, to] = forward ? [index, i] : [i, index];
            let inner = 0;
            for (let j = to - 1; j > from; j--) {
              const k = model.steps[j].kind;
              if (k === 'end') inner++;
              else if (k === 'start') inner--;
              else if (k === 'else' && inner === 0) model.steps.splice(j, 1);
            }
            model.steps.splice(model.steps.indexOf(partner), 1);
            return;
          }
        }
      }
    },
    onChange: changed,
  });
  // the select gives 'true' / 'false'
  const originalChange = steps.onChange;
  steps.onChange = change => {
    if (change.key === 'dashed')
      change.item.dashed = change.item.dashed === true || change.item.dashed === 'true';
    originalChange(change);
  };
  lists.push(participants, steps);

  const frame = () => [step('start', { type: 'loop', text: '' }), step('end')];
  return _form([
    _part(tx('sequence.participants'), participants, [{ label: tx('sequence.participantItem'), create: newParticipant }]),
    _part(tx('sequence.steps'), steps, [
      { label: tx('sequence.kinds.message'), create: () => newMessage(model.steps.at(-1)) },
      { label: tx('sequence.kinds.note'), create: () => step('note', { position: 'right', first: first(), second: '', text: '' }) },
      { label: tx('sequence.kinds.frame'), create: frame },
      { label: tx('sequence.kinds.else'), create: () => step('else', { text: '' }) },
    ]),
  ], lists, [
    { name: 'numbered', type: 'check' },
    { name: 'mirror', type: 'check' },
    { name: 'spacing', type: 'text', suggestions: ['8', '12', '16', '24'], valid: value => /^\d+$/.test(value) },
  ]);
}

// ─── Flow ────────────────────────────────────────────────────────────────────

function _flowForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  const nodeOptions = () => model.nodes.map(node => ({ value: node.key, label: node.text.trim().split('\n')[0] || node.id || '…' }));
  const descendants = key => {
    const found = new Set([key]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const group of model.groups) {
        if (!found.has(group.key) && found.has(group.parent)) {
          found.add(group.key);
          grew = true;
        }
      }
    }
    return found;
  };
  const groupPath = group => {
    const names = [];
    for (let g = group, guard = 0; g && guard < 20; g = model.groups.find(o => o.key === g.parent), guard++)
      names.unshift(g.name || '…');
    return names.join(' › ');
  };
  const groupOptions = (exclude = null) => [
    { value: '', label: tx('flow.noGroup') },
    ...model.groups.filter(g => !exclude || !exclude.has(g.key)).map(g => ({ value: g.key, label: groupPath(g) })),
  ];

  const newNode = after => ({ key: newEditKey(), id: uniqueId(model.nodes, 'n'), shape: 'box', text: '', group: after?.group ?? '', comments: [] });
  const newGroup = () => ({ key: newEditKey(), name: t('diagramEditor.flow.groupName', { n: model.groups.length + 1 }), parent: '', comments: [] });
  const newEdge = after => ({
    key: newEditKey(),
    from: after?.to ?? model.nodes.at(-2)?.key ?? model.nodes[0]?.key ?? '',
    to: model.nodes.at(-1)?.key ?? '',
    kind: 'arrow', text: '', comments: [],
  });

  const nodes = new DiagramList({
    items: model.nodes,
    empty: tx('flow.noNodes'),
    fields: () => [
      { key: 'id', type: 'text', label: tx('id'), size: 'id', valid: validId(model.nodes) },
      { key: 'shape', type: 'select', label: tx('flow.shape'), options: () => options(['box', 'round', 'diamond', 'sub', 'db'], 'flow.shapes') },
      { key: 'text', type: 'area', label: tx('text'), size: 'grow' },
      { key: 'group', type: 'select', label: tx('flow.group'), options: () => groupOptions() },
    ],
    create: newNode,
    onRemove: node => {
      for (const edge of [...model.edges]) {
        if (edge.from === node.key || edge.to === node.key)
          model.edges.splice(model.edges.indexOf(edge), 1);
      }
      edges.render();
    },
    onChange: changed,
  });
  const groups = new DiagramList({
    items: model.groups,
    empty: tx('flow.noGroups'),
    fields: group => [
      { key: 'name', type: 'text', label: tx('flow.groupNameLabel'), size: 'grow', valid: value => Boolean(value.trim()) && !/[{}]/.test(value) },
      { key: 'parent', type: 'select', label: tx('flow.parent'), options: () => groupOptions(descendants(group.key)) },
    ],
    create: newGroup,
    // its content moves to the group around it
    onRemove: group => {
      model.nodes.forEach(node => { if (node.group === group.key) node.group = group.parent; });
      model.groups.forEach(other => { if (other.parent === group.key) other.parent = group.parent; });
    },
    onChange: changed,
  });
  const edges = new DiagramList({
    items: model.edges,
    empty: tx('flow.noEdges'),
    fields: () => [
      { key: 'from', type: 'select', label: tx('flow.from'), options: nodeOptions, valid: validKey(model.nodes) },
      { key: 'kind', type: 'select', label: tx('flow.kind'), options: () => options(['arrow', 'dashed', 'thick', 'line', 'both'], 'flow.kinds') },
      { key: 'to', type: 'select', label: tx('flow.to'), options: nodeOptions, valid: validKey(model.nodes) },
      { key: 'text', type: 'area', label: tx('flow.label'), size: 'grow' },
    ],
    create: newEdge,
    onChange: changed,
  });
  lists.push(nodes, groups, edges);

  return _form([
    _part(tx('flow.nodes'), nodes, [{ label: tx('flow.node'), create: () => newNode(null) }]),
    _part(tx('flow.edges'), edges, [{ label: tx('flow.edge'), create: () => newEdge(null) }]),
    _part(tx('flow.groups'), groups, [{ label: tx('flow.groupItem'), create: newGroup }]),
  ], lists, [
    { name: 'direction', type: 'select', values: ['down', 'right'] },
    { name: 'edges', type: 'select', values: ['ortho', 'curved', 'straight'] },
    { name: 'spacing', type: 'text', suggestions: ['16', '24', '32', '48'], valid: value => /^\d+$/.test(value) },
  ]);
}

// ─── State ───────────────────────────────────────────────────────────────────

function _stateForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  const label = state => state.text.trim().split('\n')[0] || state.id || '…';
  const composites = () => model.states.filter(state => state.kind === 'composite');
  // a composite can't lie inside itself or its content
  const inside = key => {
    const found = new Set([key]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const state of model.states) {
        if (!found.has(state.key) && found.has(state.parent)) {
          found.add(state.key);
          grew = true;
        }
      }
    }
    return found;
  };
  const parentOptions = state => [
    { value: '', label: tx('state.noParent') },
    ...composites().filter(c => !inside(state.key).has(c.key)).map(c => ({ value: c.key, label: label(c) })),
  ];
  const stateOptions = () => model.states.map(state => ({ value: state.key, label: label(state) }));
  const validEnd = value => value === STATE_START || model.states.some(state => state.key === value);

  const newState = after => ({ key: newEditKey(), id: uniqueId(model.states, 'S'), kind: 'state', text: '', parent: after?.parent ?? '', comments: [] });
  const newTransition = after => ({
    key: newEditKey(),
    from: after?.to && after.to !== STATE_START ? after.to : model.states.at(-2)?.key ?? STATE_START,
    to: model.states.at(-1)?.key ?? STATE_START,
    kind: 'arrow', text: '', comments: [],
  });
  const newNote = () => ({ key: newEditKey(), state: model.states[0]?.key ?? '', text: '', comments: [] });

  const states = new DiagramList({
    items: model.states,
    empty: tx('state.noStates'),
    fields: state => [
      { key: 'id', type: 'text', label: tx('id'), size: 'id', valid: validId(model.states) },
      { key: 'kind', type: 'select', label: tx('state.kind'), options: () => options(STATE_KINDS, 'state.kinds'), rerender: true },
      ...(['state', 'composite'].includes(state.kind) ? [{ key: 'text', type: 'area', label: tx('text'), size: 'grow' }] : []),
      { key: 'parent', type: 'select', label: tx('state.parent'), options: () => parentOptions(state) },
    ],
    create: newState,
    onRemove: state => {
      for (const t of [...model.transitions]) {
        if (t.from === state.key || t.to === state.key)
          model.transitions.splice(model.transitions.indexOf(t), 1);
      }
      for (const note of [...model.notes]) {
        if (note.state === state.key)
          model.notes.splice(model.notes.indexOf(note), 1);
      }
      // its content moves to the block around it
      model.states.forEach(other => { if (other.parent === state.key) other.parent = state.parent; });
      transitions.render();
      notes.render();
    },
    onChange: changed,
  });
  const transitions = new DiagramList({
    items: model.transitions,
    empty: tx('state.noTransitions'),
    fields: () => [
      { key: 'from', type: 'select', label: tx('state.from'), options: () => [{ value: STATE_START, label: tx('state.start') }, ...stateOptions()], valid: validEnd },
      { key: 'kind', type: 'select', label: tx('state.kind'), options: () => options(['arrow', 'dashed'], 'state.transitionKinds') },
      { key: 'to', type: 'select', label: tx('state.to'), options: () => [{ value: STATE_START, label: tx('state.end') }, ...stateOptions()], valid: validEnd },
      { key: 'text', type: 'area', label: tx('state.label'), size: 'grow' },
    ],
    create: newTransition,
    onChange: changed,
  });
  const notes = new DiagramList({
    items: model.notes,
    empty: tx('state.noNotes'),
    fields: () => [
      { key: 'state', type: 'select', label: tx('state.noteState'), options: stateOptions, valid: validKey(model.states) },
      { key: 'text', type: 'area', label: tx('text'), size: 'grow' },
    ],
    create: newNote,
    onChange: changed,
  });
  lists.push(states, transitions, notes);

  return _form([
    _part(tx('state.states'), states, [{ label: tx('state.stateItem'), create: () => newState(null) }]),
    _part(tx('state.transitions'), transitions, [{ label: tx('state.transition'), create: () => newTransition(null) }]),
    _part(tx('state.notes'), notes, [{ label: tx('state.note'), create: newNote }]),
  ], lists, [
    { name: 'direction', type: 'select', values: ['down', 'right'] },
    { name: 'edges', type: 'select', values: ['ortho', 'curved', 'straight'] },
    { name: 'spacing', type: 'text', suggestions: ['16', '24', '32', '48'], valid: value => /^\d+$/.test(value) },
  ]);
}

// ─── Scatter ─────────────────────────────────────────────────────────────────

function _scatterForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  const number = value => SCATTER_VALUE_REGEX.test(value.trim());
  const colorOptions = () => [
    { value: '', label: tx('memory.colorAuto') },
    ...Array.from({ length: PALETTE_SIZE }, (_, i) => ({ value: String(i + 1), label: t('diagramEditor.memory.colorN', { n: i + 1 }) })),
  ];
  const groupOptions = () => [
    { value: '', label: tx('scatter.noGroup') },
    ...model.groups.map(group => ({ value: group.key, label: group.text.trim() || group.id || '…' })),
  ];
  const newPoint = after => ({ key: newEditKey(), label: '', x: after?.x ?? '0', y: after?.y ?? '0', size: '', group: after?.group ?? '', comments: [] });
  const newGroup = () => ({ key: newEditKey(), id: uniqueId(model.groups, 'g'), color: '', text: '', comments: [] });

  const points = new DiagramList({
    items: model.points,
    empty: tx('scatter.noPoints'),
    fields: () => [
      { key: 'label', type: 'text', label: tx('scatter.label'), size: 'id', valid: value => !!value.trim() && !/^\s*#/.test(value) },
      { key: 'x', type: 'text', label: tx('scatter.x'), size: 'short', valid: number },
      { key: 'y', type: 'text', label: tx('scatter.y'), size: 'short', valid: number },
      { key: 'size', type: 'text', label: tx('scatter.size'), size: 'short', valid: value => !value.trim() || (number(value) && parseFloat(value) > 0) },
      { key: 'group', type: 'select', label: tx('scatter.group'), options: groupOptions },
    ],
    create: newPoint,
    onChange: changed,
  });
  const groups = new DiagramList({
    items: model.groups,
    empty: tx('scatter.noGroups'),
    fields: () => [
      { key: 'id', type: 'text', label: tx('id'), size: 'id', valid: (value, item) => /^[\w.-]+$/.test(value) && !model.groups.some(other => other !== item && other.id === value) },
      { key: 'color', type: 'select', label: tx('memory.color'), options: colorOptions },
      { key: 'text', type: 'text', label: tx('scatter.groupText'), size: 'grow' },
    ],
    create: newGroup,
    onRemove: group => {
      model.points.forEach(point => { if (point.group === group.key) point.group = ''; });
      points.render();
    },
    onChange: changed,
  });
  lists.push(points, groups);

  const numberField = (name, range) => ({ name, range, type: 'text', valid: value => /^-?\d+(\.\d+)?$/.test(value) });
  return _form([
    _part(tx('scatter.points'), points, [{ label: tx('scatter.point'), create: () => newPoint(model.points.at(-1)) }]),
    _part(tx('scatter.groups'), groups, [{ label: tx('scatter.groupItem'), create: newGroup }]),
  ], lists, [
    { name: 'x', type: 'text', grow: true, valid: value => !value.includes('"') },
    { name: 'y', type: 'text', grow: true, valid: value => !value.includes('"') },
    { name: 'quadrants', type: 'text', grow: true, valid: value => !value.includes('"') },
    numberField('min-x', 'x'),
    numberField('max-x', 'x'),
    numberField('min-y', 'y'),
    numberField('max-y', 'y'),
    { name: 'labels', type: 'select', values: ['on', 'off'] },
    { name: 'trend', type: 'check' },
    { name: 'grid', type: 'select', values: ['on', 'off'] },
    { name: 'legend', type: 'select', values: ['bottom', 'right', 'off'] },
    { name: 'format', type: 'select', values: ['full', 'short'] },
    { name: 'height', type: 'text', suggestions: ['200', '300', '400'], valid: value => /^\d+$/.test(value) },
  ]);
}

// ─── Chart ───────────────────────────────────────────────────────────────────

function _chartForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  const newRow = after => ({ key: newEditKey(), label: '', values: after?.values.replace(/[^,]+/g, '0') ?? '0', note: '', comments: [] });
  const newSeries = () => ({ key: newEditKey(), name: `${tx('chart.seriesItem')} ${model.series.length + 1}`, color: '', layer: '', comments: [] });
  const colorOptions = () => [
    { value: '', label: tx('memory.colorAuto') },
    ...Array.from({ length: PALETTE_SIZE }, (_, i) => ({ value: String(i + 1), label: t('diagramEditor.memory.colorN', { n: i + 1 }) })),
  ];
  // the type= of the form decides which properties make sense
  const typeIs = (...types) => props => types.includes(props.type || 'bar');

  const rows = new DiagramList({
    items: model.rows,
    empty: tx('chart.noRows'),
    fields: () => [
      { key: 'label', type: 'text', label: tx('chart.label'), size: 'id', valid: value => !!value.trim() && !/[:"]/.test(value) && !/^\s*(#|series\s)/i.test(value) },
      { key: 'values', type: 'text', label: tx('chart.values'), size: 'grow', valid: value => value.split(',').every(part => !part.trim() || CHART_VALUE_REGEX.test(part.trim())) },
      { key: 'note', type: 'text', label: tx('chart.note'), size: 'short' },
    ],
    create: newRow,
    onChange: changed,
  });
  const series = new DiagramList({
    items: model.series,
    empty: tx('chart.noSeries'),
    fields: () => [
      { key: 'name', type: 'text', label: tx('chart.seriesName'), size: 'grow', valid: value => !!value.trim() && !/[,"]|color=|layer=/i.test(value) },
      { key: 'color', type: 'select', label: tx('memory.color'), options: colorOptions },
      { key: 'layer', type: 'text', label: tx('chart.layer'), placeholder: '0', size: 'short', valid: value => /^\s*(-?\d+)?\s*$/.test(value) },
    ],
    create: newSeries,
    onChange: changed,
  });
  lists.push(rows, series);

  return _form([
    _part(tx('chart.rows'), rows, [{ label: tx('chart.row'), create: () => newRow(model.rows.at(-1)) }]),
    _part(tx('chart.series'), series, [{ label: tx('chart.seriesItem'), create: newSeries }]),
  ], lists, [
    { name: 'type', type: 'select', values: CHART_TYPES },
    { name: 'orientation', type: 'select', values: ['vertical', 'horizontal'], when: typeIs('bar') },
    { name: 'stacked', type: 'select', values: ['on', 'percent'], when: typeIs('bar', 'area') },
    { name: 'curve', type: 'select', values: ['straight', 'smooth'], when: typeIs('line', 'area') },
    { name: 'points', type: 'select', values: ['on', 'off'], when: typeIs('line', 'area') },
    { name: 'donut', type: 'text', suggestions: ['40', '55', '70'], valid: value => /^\d+$/.test(value) && Number(value) <= 90, when: typeIs('pie') },
    { name: 'total', type: 'check', when: typeIs('pie') },
    { name: 'sort', type: 'select', values: ['none', 'desc'], when: typeIs('pie') },
    { name: 'others', type: 'text', suggestions: ['2', '5', '10'], valid: value => /^\d+(\.\d+)?$/.test(value), when: typeIs('pie') },
    { name: 'values', type: 'select', values: ['on', 'off', 'percent'] },
    { name: 'unit', type: 'text', suggestions: ['ms', 's', 'MB', '%', '€'] },
    { name: 'format', type: 'select', values: ['full', 'short'] },
    { name: 'min', range: 'axis', type: 'text', valid: value => /^-?\d+(\.\d+)?$/.test(value), when: typeIs('bar', 'line', 'area', 'radar', 'heatmap') },
    { name: 'max', range: 'axis', type: 'text', valid: value => /^-?\d+(\.\d+)?$/.test(value), when: typeIs('bar', 'line', 'area', 'radar', 'heatmap') },
    { name: 'grid', type: 'select', values: ['on', 'off'], when: typeIs('bar', 'line', 'area', 'radar') },
    { name: 'legend', type: 'select', values: ['bottom', 'right', 'off'], when: typeIs('bar', 'line', 'area', 'pie', 'radar') },
    { name: 'height', type: 'text', suggestions: ['200', '300', '400'], valid: value => /^\d+$/.test(value), when: typeIs('bar', 'line', 'area', 'pie', 'radar') },
  ]);
}
