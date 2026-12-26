import { escapeHTML } from '@common/Common.js';
import { newEditKey } from '@core/markdownParser/diagrams/Diagrams.js';
import { CHART_VALUE } from '@core/markdownParser/diagrams/ChartDiagram.js';
import { STATE_KINDS } from '@core/markdownParser/diagrams/StateDiagram.js';
import { SCATTER_VALUE_REGEX } from '@core/markdownParser/diagrams/ScatterDiagram.js';
import { STATE_START } from '@core/markdownParser/diagrams/StateEdit.js';
import { TIMELINE_DATE_REGEX, TIMELINE_MILESTONE } from '@core/markdownParser/diagrams/TimelineDiagram.js';
import { parseDate } from '@core/markdownParser/diagrams/TimeCore.js';
import { GANTT_ID_REGEX, GANTT_START_REGEX, GANTT_LENGTH_REGEX, GANTT_MILESTONE } from '@core/markdownParser/diagrams/GanttDiagram.js';
import { TREE_VALUE_REGEX } from '@core/markdownParser/diagrams/TreeDiagram.js';
import { SANKEY_VALUE_REGEX, SANKEY_ARROW } from '@core/markdownParser/diagrams/SankeyDiagram.js';
import { ER_ID_REGEX, ER_KEYS, ER_CARDS } from '@core/markdownParser/diagrams/ErDiagram.js';
import { CLASS_ID_REGEX, CLASS_KINDS, CLASS_VISIBILITY, CLASS_OPERATORS, CLASS_PROTECTED_REGEX, classOperatorName } from '@core/markdownParser/diagrams/ClassDiagram.js';
import { PLOT_NAME_REGEX } from '@core/markdownParser/diagrams/PlotDiagram.js';
import { parseFormula, constantValue } from '@core/markdownParser/diagrams/FormulaCore.js';
import { t } from '@core/i18n/I18n.js';
import { DiagramList } from './DiagramList.js';

// Lists of the diagram editor per type: createDiagramTypeForm(typeId, model, onChange)
//   -> { element, validate(): HTMLElement|null }
// The property fields come from the registered properties of the type (StructureEditDiagram.js).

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
 * @param {'memory'|'sequence'|'flow'|'chart'|'state'|'scatter'|'timeline'|'gantt'|'tree'|'sankey'|'er'|'class'|'complexity'|'plot'} typeId
 * @param {Object} model - from getDiagramEdit(typeId).read()
 * @param {() => void} onChange
 */
export function createDiagramTypeForm(typeId, model, onChange) {
  return { memory: _memoryForm, sequence: _sequenceForm, flow: _flowForm, chart: _chartForm, state: _stateForm, scatter: _scatterForm, timeline: _timelineForm, gantt: _ganttForm, tree: _treeForm, sankey: _sankeyForm, er: _erForm, class: _classForm, complexity: _complexityForm, plot: _plotForm }[typeId](model, onChange);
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
function _form(parts, lists) {
  const element = document.createElement('div');
  element.className = 'dg-edit__lists';
  element.append(...parts);
  return {
    element,
    refresh: () => lists.forEach(list => list.refreshOptions()),
    validate: () => lists.map(list => list.validate()).find(Boolean) ?? null,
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
  ], lists);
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
  ], lists);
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
  ], lists);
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
  ], lists);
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

  return _form([
    _part(tx('scatter.points'), points, [{ label: tx('scatter.point'), create: () => newPoint(model.points.at(-1)) }]),
    _part(tx('scatter.groups'), groups, [{ label: tx('scatter.groupItem'), create: newGroup }]),
  ], lists);
}

// ─── Timeline ────────────────────────────────────────────────────────────────

function _timelineForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  const date = value => TIMELINE_DATE_REGEX.test(value.trim()) && parseDate(value) !== null;
  // two spaces end the title, a leading # would be a comment
  const plain = value => !/\s{2,}/.test(value.trim()) && !value.trim().startsWith('#');
  const colorOptions = () => [
    { value: '', label: tx('memory.colorAuto') },
    ...Array.from({ length: PALETTE_SIZE }, (_, i) => ({ value: String(i + 1), label: t('diagramEditor.memory.colorN', { n: i + 1 }) })),
  ];
  const groupOptions = () => [
    { value: '', label: tx('timeline.noGroup') },
    ...model.groups.map(group => ({ value: group.key, label: group.text.trim() || group.id || '…' })),
  ];
  const kindOptions = () => [
    { value: '', label: tx('timeline.normal') },
    { value: TIMELINE_MILESTONE, label: tx('timeline.milestone') },
  ];
  const newItem = after => ({ key: newEditKey(), from: after?.from ?? '2026-01', to: '', title: '', text: '', group: after?.group ?? '', milestone: '', comments: [] });
  const newGroup = () => ({ key: newEditKey(), id: uniqueId(model.groups, 'g'), color: '', text: '', comments: [] });

  const items = new DiagramList({
    items: model.items,
    empty: tx('timeline.noItems'),
    fields: () => [
      { key: 'from', type: 'text', label: tx('timeline.from'), size: 'short', valid: date },
      { key: 'to', type: 'text', label: tx('timeline.to'), size: 'short', valid: value => !value.trim() || date(value) },
      { key: 'title', type: 'text', label: tx('timeline.title'), size: 'id', valid: value => !!value.trim() && plain(value) },
      { key: 'text', type: 'text', label: tx('timeline.text'), size: 'grow', valid: plain },
      { key: 'group', type: 'select', label: tx('timeline.group'), options: groupOptions },
      { key: 'milestone', type: 'select', label: tx('timeline.kind'), options: kindOptions },
    ],
    create: newItem,
    onChange: changed,
  });
  const groups = new DiagramList({
    items: model.groups,
    empty: tx('timeline.noGroups'),
    fields: () => [
      { key: 'id', type: 'text', label: tx('id'), size: 'id', valid: (value, item) => /^[\w.-]+$/.test(value) && value !== TIMELINE_MILESTONE && !model.groups.some(other => other !== item && other.id === value) },
      { key: 'color', type: 'select', label: tx('memory.color'), options: colorOptions },
      { key: 'text', type: 'text', label: tx('scatter.groupText'), size: 'grow' },
    ],
    create: newGroup,
    onRemove: group => {
      model.items.forEach(item => { if (item.group === group.key) item.group = ''; });
      items.render();
    },
    onChange: changed,
  });
  lists.push(items, groups);

  return _form([
    _part(tx('timeline.items'), items, [{ label: tx('timeline.item'), create: () => newItem(model.items.at(-1)) }]),
    _part(tx('timeline.groups'), groups, [{ label: tx('timeline.groupItem'), create: newGroup }]),
  ], lists);
}

// ─── Gantt ───────────────────────────────────────────────────────────────────

function _ganttForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  const date = value => TIMELINE_DATE_REGEX.test(value.trim()) && parseDate(value) !== null;
  // a date or after with ids of other tasks
  const start = (value, item) => {
    const text = value.trim();
    if (!GANTT_START_REGEX.test(text))
      return false;
    if (!/^after\s/i.test(text))
      return date(text);
    return text.replace(/^after\s+/i, '').split(',').every(id => model.tasks.some(task => task !== item && task.id === id.trim()));
  };
  const length = value => {
    const text = value.trim();
    return GANTT_LENGTH_REGEX.test(text) && (/^\d+\s*[dw]$/i.test(text) || text.toLowerCase() === GANTT_MILESTONE || date(text));
  };
  const sectionOptions = () => [
    { value: '', label: tx('gantt.noSection') },
    ...model.sections.map(section => ({ value: section.key, label: section.name.trim() || '…' })),
  ];
  const newTask = after => ({
    key: newEditKey(), id: uniqueId(model.tasks, 't'), text: '', start: after ? `after ${after.id}` : '2027-01-04', length: '5d', progress: '', section: after?.section ?? '', comments: [],
  });
  const newSection = () => ({ key: newEditKey(), name: '', comments: [] });
  const newMarker = () => ({ key: newEditKey(), date: model.tasks[0] && date(model.tasks[0].start) ? model.tasks[0].start : '2027-01-04', text: '', comments: [] });

  const tasks = new DiagramList({
    items: model.tasks,
    empty: tx('gantt.noTasks'),
    fields: () => [
      { key: 'id', type: 'text', label: tx('id'), size: 'id', valid: (value, item) => GANTT_ID_REGEX.test(value) && !model.tasks.some(other => other !== item && other.id === value) },
      { key: 'text', type: 'text', label: tx('gantt.text'), size: 'grow', valid: value => !!value.trim() && !value.trim().startsWith('#') },
      { key: 'start', type: 'text', label: tx('gantt.start'), size: 'short', valid: start },
      { key: 'length', type: 'text', label: tx('gantt.length'), size: 'short', valid: length },
      { key: 'progress', type: 'text', label: tx('gantt.progress'), size: 'short', valid: value => !value.trim() || (/^\d+(\.\d+)?$/.test(value.trim()) && Number(value) <= 100) },
      { key: 'section', type: 'select', label: tx('gantt.section'), options: sectionOptions },
    ],
    create: newTask,
    onChange: changed,
  });
  const sections = new DiagramList({
    items: model.sections,
    empty: tx('gantt.noSections'),
    fields: () => [
      { key: 'name', type: 'text', label: tx('gantt.name'), size: 'grow', valid: value => !!value.trim() },
    ],
    create: newSection,
    onRemove: section => {
      model.tasks.forEach(task => { if (task.section === section.key) task.section = ''; });
      tasks.render();
    },
    onChange: changed,
  });
  const markers = new DiagramList({
    items: model.markers,
    empty: tx('gantt.noMarkers'),
    fields: () => [
      { key: 'date', type: 'text', label: tx('gantt.date'), size: 'short', valid: date },
      { key: 'text', type: 'text', label: tx('gantt.text'), size: 'grow', valid: value => !value.includes('"') },
    ],
    create: newMarker,
    onChange: changed,
  });
  lists.push(tasks, sections, markers);

  return _form([
    _part(tx('gantt.tasks'), tasks, [{ label: tx('gantt.task'), create: () => newTask(model.tasks.at(-1)) }]),
    _part(tx('gantt.sections'), sections, [{ label: tx('gantt.sectionItem'), create: newSection }]),
    _part(tx('gantt.markers'), markers, [{ label: tx('gantt.marker'), create: newMarker }]),
  ], lists);
}

// ─── Tree ────────────────────────────────────────────────────────────────────

function _treeForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  const MAX_LEVEL = 6;
  // deeper levels of the text stay selectable
  const levelOptions = item => Array.from({ length: Math.max(MAX_LEVEL, Number(item.level) || 0) + 1 }, (_, n) => ({ value: String(n), label: t('diagramEditor.tree.levelN', { n: n + 1 }) }));
  // at most one level deeper than the item above, the first without indentation
  const validLevel = (value, item) => {
    const index = model.items.indexOf(item);
    return Number(value) <= (index > 0 ? Number(model.items[index - 1].level) + 1 : 0);
  };
  // `: N` at the end would be read as the size, a leading # as a comment
  const validText = value => !!value.trim() && !value.trim().startsWith('#') && !/:\s*\S+$/.test(value.trim());
  const validValue = value => !value.trim() || (TREE_VALUE_REGEX.test(value.trim()) && !value.trim().startsWith('-'));
  const newItem = after => ({ key: newEditKey(), level: after?.level ?? '0', text: '', value: '', comments: [] });

  const items = new DiagramList({
    items: model.items,
    empty: tx('tree.noItems'),
    depth: index => Number(model.items[index]?.level) || 0,
    fields: item => [
      { key: 'level', type: 'select', label: tx('tree.level'), options: () => levelOptions(item), valid: validLevel, rerender: true },
      { key: 'text', type: 'text', label: tx('tree.text'), size: 'grow', valid: validText },
      { key: 'value', type: 'text', label: tx('tree.value'), size: 'short', valid: validValue },
    ],
    create: newItem,
    onChange: changed,
  });
  lists.push(items);

  return _form([
    _part(tx('tree.items'), items, [{ label: tx('tree.item'), create: () => newItem(model.items.at(-1)) }]),
  ], lists);
}

// ─── Sankey ──────────────────────────────────────────────────────────────────

function _sankeyForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  // a name: not empty, no arrow or `:` in it, no comment
  const validName = value => !!value.trim() && !value.includes(SANKEY_ARROW) && !value.includes(':') && !value.trim().startsWith('#');
  const validValue = value => Number(value.trim().match(SANKEY_VALUE_REGEX)?.[1].replace(/_/g, '')) > 0;
  const newFlow = after => ({ key: newEditKey(), from: after?.from ?? '', to: '', value: '10', comments: [] });

  const flows = new DiagramList({
    items: model.flows,
    empty: tx('sankey.noFlows'),
    fields: item => [
      { key: 'from', type: 'text', label: tx('sankey.from'), size: 'grow', valid: validName },
      { key: 'to', type: 'text', label: tx('sankey.to'), size: 'grow', valid: value => validName(value) && value.trim() !== item.from.trim() },
      { key: 'value', type: 'text', label: tx('sankey.value'), size: 'short', valid: validValue },
    ],
    create: newFlow,
    onChange: changed,
  });
  lists.push(flows);

  return _form([
    _part(tx('sankey.flows'), flows, [{ label: tx('sankey.flow'), create: () => newFlow(model.flows.at(-1)) }]),
  ], lists);
}

// ─── ER ──────────────────────────────────────────────────────────────────────

function _erForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  const tableOptions = () => model.tables.map(table => ({ value: table.key, label: table.name || '…' }));
  const cardOptions = () => ER_CARDS.map(value => ({ value, label: value }));
  const validField = value => !value.trim() || ER_ID_REGEX.test(value.trim());
  const newTable = () => ({ key: newEditKey(), name: uniqueId(model.tables, 'Table', 'name'), declared: true, comments: [] });
  const newField = after => ({ key: newEditKey(), table: after?.table ?? model.tables[0]?.key ?? '', name: '', type: '', keys: '', note: '', comments: [] });
  const newRelation = () => ({
    key: newEditKey(), from: model.tables[0]?.key ?? '', to: model.tables[1]?.key ?? model.tables[0]?.key ?? '',
    fromField: '', toField: '', fromCard: '1', toCard: '*', label: '', comments: [],
  });

  const fields = new DiagramList({
    items: model.fields,
    empty: tx('er.noFields'),
    fields: () => [
      { key: 'table', type: 'select', label: tx('er.table'), options: tableOptions, valid: validKey(model.tables) },
      { key: 'name', type: 'text', label: tx('er.name'), size: 'id', valid: value => /^[^\s"#{}]+$/.test(value.trim()) && !ER_KEYS.includes(value.trim().toUpperCase()) },
      { key: 'type', type: 'text', label: tx('er.type'), size: 'short', valid: value => !value.trim() || (/^[^\s"]+$/.test(value.trim()) && !ER_KEYS.includes(value.trim().toUpperCase())) },
      { key: 'keys', type: 'text', label: tx('er.keys'), placeholder: 'PK FK UK', size: 'short', valid: value => value.trim().split(/[\s,]+/).filter(Boolean).every(key => ER_KEYS.includes(key.toUpperCase())) },
      { key: 'note', type: 'text', label: tx('er.note'), size: 'grow', valid: value => !value.includes('"') },
    ],
    create: newField,
    onChange: changed,
  });
  const relations = new DiagramList({
    items: model.relations,
    empty: tx('er.noRelations'),
    fields: () => [
      { key: 'from', type: 'select', label: tx('er.from'), options: tableOptions, valid: validKey(model.tables) },
      { key: 'fromField', type: 'text', label: tx('er.field'), size: 'short', valid: validField },
      { key: 'fromCard', type: 'select', label: tx('er.card'), options: cardOptions },
      { key: 'toCard', type: 'select', label: tx('er.card'), options: cardOptions },
      { key: 'to', type: 'select', label: tx('er.to'), options: tableOptions, valid: validKey(model.tables) },
      { key: 'toField', type: 'text', label: tx('er.field'), size: 'short', valid: validField },
      { key: 'label', type: 'text', label: tx('er.label'), size: 'grow' },
    ],
    create: newRelation,
    onChange: changed,
  });
  const tables = new DiagramList({
    items: model.tables,
    empty: tx('er.noTables'),
    fields: () => [
      { key: 'name', type: 'text', label: tx('er.name'), size: 'grow', valid: (value, item) => ER_ID_REGEX.test(value) && !model.tables.some(other => other !== item && other.name === value) },
    ],
    create: newTable,
    onRemove: table => {
      model.fields.splice(0, model.fields.length, ...model.fields.filter(field => field.table !== table.key));
      model.relations.splice(0, model.relations.length, ...model.relations.filter(relation => relation.from !== table.key && relation.to !== table.key));
      fields.render();
      relations.render();
    },
    onChange: changed,
  });
  lists.push(tables, fields, relations);

  return _form([
    _part(tx('er.tables'), tables, [{ label: tx('er.tableItem'), create: newTable }]),
    _part(tx('er.fields'), fields, [{ label: tx('er.fieldItem'), create: () => newField(model.fields.at(-1)) }]),
    _part(tx('er.relations'), relations, [{ label: tx('er.relation'), create: newRelation }]),
  ], lists);
}

// ─── Class ───────────────────────────────────────────────────────────────────

function _classForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  const classOptions = () => model.classes.map(item => ({ value: item.key, label: item.name || '…' }));
  const kindOptions = () => options(CLASS_KINDS, 'class.kinds');
  const visibilityOptions = () => [{ value: '', label: tx('class.noVisibility') }, ...CLASS_VISIBILITY.map(value => ({ value, label: `${value} ${tx(`class.visibility.${{ '+': 'public', '-': 'private', '#': 'protected', '~': 'package' }[value]}`)}` }))];
  const modifierOptions = () => [{ value: '', label: tx('class.noModifier') }, { value: 'static', label: 'static' }, { value: 'abstract', label: 'abstract' }];
  const operatorOptions = () => CLASS_OPERATORS.map(op => ({ value: op, label: `${op} ${t(`editorTools.completions.diagramText.classOp.${classOperatorName(op)}`)}` }));
  const validCard = value => !value.includes('"');
  const newClass = () => ({ key: newEditKey(), kind: 'class', name: uniqueId(model.classes, 'Class', 'name'), bases: '', declared: true, comments: [] });
  const newMember = after => ({ key: newEditKey(), class: after?.class ?? model.classes[0]?.key ?? '', visibility: '+', modifier: '', text: '', comments: [] });
  const newRelation = () => ({
    key: newEditKey(), from: model.classes[0]?.key ?? '', to: model.classes[1]?.key ?? model.classes[0]?.key ?? '',
    operator: '-->', fromCard: '', toCard: '', label: '', comments: [],
  });

  const members = new DiagramList({
    items: model.members,
    empty: tx('class.noMembers'),
    fields: item => [
      { key: 'class', type: 'select', label: tx('class.class'), options: classOptions, valid: validKey(model.classes) },
      { key: 'visibility', type: 'select', label: tx('class.visibilityLabel'), options: visibilityOptions },
      { key: 'modifier', type: 'select', label: tx('class.modifier'), options: modifierOptions },
      // a protected member must look like one, otherwise the line is a comment
      { key: 'text', type: 'text', label: tx('class.member'), size: 'grow', valid: value => !!value.trim() && value.trim() !== '}' && !value.trim().startsWith('#') && (item.visibility !== '#' || CLASS_PROTECTED_REGEX.test(`# ${item.modifier ? `${item.modifier} ` : ''}${value.trim()}`)) },
    ],
    create: newMember,
    onChange: changed,
  });
  const relations = new DiagramList({
    items: model.relations,
    empty: tx('class.noRelations'),
    fields: () => [
      { key: 'from', type: 'select', label: tx('class.from'), options: classOptions, valid: validKey(model.classes) },
      { key: 'fromCard', type: 'text', label: tx('class.card'), size: 'short', valid: validCard },
      { key: 'operator', type: 'select', label: tx('class.operator'), options: operatorOptions },
      { key: 'toCard', type: 'text', label: tx('class.card'), size: 'short', valid: validCard },
      { key: 'to', type: 'select', label: tx('class.to'), options: classOptions, valid: validKey(model.classes) },
      { key: 'label', type: 'text', label: tx('class.label'), size: 'grow' },
    ],
    create: newRelation,
    onChange: changed,
  });
  const classes = new DiagramList({
    items: model.classes,
    empty: tx('class.noClasses'),
    fields: () => [
      { key: 'kind', type: 'select', label: tx('class.kind'), options: kindOptions },
      { key: 'name', type: 'text', label: tx('class.name'), size: 'id', valid: (value, item) => CLASS_ID_REGEX.test(value) && !model.classes.some(other => other !== item && other.name === value) },
      { key: 'bases', type: 'text', label: tx('class.bases'), size: 'grow', valid: value => value.split(',').map(base => base.trim()).every((base, i, all) => (all.length === 1 && !base) || CLASS_ID_REGEX.test(base)) },
    ],
    create: newClass,
    onRemove: item => {
      model.members.splice(0, model.members.length, ...model.members.filter(member => member.class !== item.key));
      model.relations.splice(0, model.relations.length, ...model.relations.filter(relation => relation.from !== item.key && relation.to !== item.key));
      members.render();
      relations.render();
    },
    onChange: changed,
  });
  lists.push(classes, members, relations);

  return _form([
    _part(tx('class.classes'), classes, [{ label: tx('class.classItem'), create: newClass }]),
    _part(tx('class.members'), members, [{ label: tx('class.memberItem'), create: () => newMember(model.members.at(-1)) }]),
    _part(tx('class.relations'), relations, [{ label: tx('class.relation'), create: newRelation }]),
  ], lists);
}

// ─── Complexity ──────────────────────────────────────────────────────────────

function _complexityForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  // the name ends at the first `:`, a leading # is a comment
  const validName = value => !!value.trim() && !value.includes(':') && !value.trim().startsWith('#');
  const validFormula = value => {
    const inner = value.trim().match(/^O\s*\((.*)\)$/);
    return !parseFormula(inner ? inner[1] : value, { variable: 'n' }).error;
  };
  const newCurve = () => ({ key: newEditKey(), name: uniqueId(model.curves, 'Curve', 'name'), formula: 'n', comments: [] });

  const curves = new DiagramList({
    items: model.curves,
    empty: tx('complexity.noCurves'),
    fields: () => [
      { key: 'name', type: 'text', label: tx('complexity.name'), size: 'grow', valid: validName },
      { key: 'formula', type: 'text', label: tx('complexity.formula'), placeholder: 'n log n', size: 'grow', valid: validFormula },
    ],
    create: newCurve,
    onChange: changed,
  });
  lists.push(curves);

  return _form([
    _part(tx('complexity.curves'), curves, [{ label: tx('complexity.curve'), create: newCurve }]),
  ], lists);
}

// ─── Plot ────────────────────────────────────────────────────────────────────

function _plotForm(model, onChange) {
  const lists = [];
  const changed = _changeHandler(lists, onChange);
  const validText = value => !value.includes('"');
  const validNumber = value => !value.includes('"') && !value.includes(',') && constantValue(value) !== null;
  const newFunction = () => ({ key: newEditKey(), name: uniqueId(model.functions, 'f', 'name'), formula: 'x', label: '', comments: [] });
  const newPoint = () => ({ key: newEditKey(), x: '0', y: '0', text: '', comments: [] });

  const functions = new DiagramList({
    items: model.functions,
    empty: tx('plot.noFunctions'),
    fields: () => [
      { key: 'name', type: 'text', label: tx('plot.name'), size: 'id', valid: (value, item) => PLOT_NAME_REGEX.test(value) && !model.functions.some(other => other !== item && other.name === value) },
      { key: 'formula', type: 'text', label: tx('plot.formula'), placeholder: 'sin x', size: 'grow', valid: value => validText(value) && !parseFormula(value, { variable: 'x', functions: model.functions.map(fn => fn.name.trim()) }).error },
      { key: 'label', type: 'text', label: tx('plot.label'), size: 'short', valid: validText },
    ],
    create: newFunction,
    onChange: changed,
  });
  const points = new DiagramList({
    items: model.points,
    empty: tx('plot.noPoints'),
    fields: () => [
      { key: 'x', type: 'text', label: tx('plot.x'), size: 'short', valid: validNumber },
      { key: 'y', type: 'text', label: tx('plot.y'), size: 'short', valid: validNumber },
      { key: 'text', type: 'text', label: tx('plot.text'), size: 'grow', valid: validText },
    ],
    create: newPoint,
    onChange: changed,
  });
  lists.push(functions, points);

  return _form([
    _part(tx('plot.functions'), functions, [{ label: tx('plot.function'), create: newFunction }]),
    _part(tx('plot.points'), points, [{ label: tx('plot.point'), create: newPoint }]),
  ], lists);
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
  ], lists);
}
