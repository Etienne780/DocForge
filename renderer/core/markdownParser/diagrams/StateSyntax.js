import { t } from '@core/i18n/I18n.js';
import { parseState, splitTransition } from './StateDiagram.js';
import { registerDiagramSyntax, tokenizeGroups, otherLines } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:state in the doc editor (DiagramSyntax.js).

const ID = '[\\w.]+';
const STATE_REGEX = new RegExp(`^(\\s*)(state)(\\s+)(${ID})?(\\s*)("[^"]*"?)?(\\s*)(\\{)?(.*)$`, 'i');
const PSEUDO_REGEX = new RegExp(`^(\\s*)(choice|fork|join)(\\s+)(${ID})?(.*)$`, 'i');
const NOTE_REGEX = new RegExp(`^(\\s*)(note)(\\s+)(${ID})?(\\s*)(:)?(.*)$`, 'i');
const KEYWORDS = ['state', 'choice', 'fork', 'join', 'note'];

const tx = key => t(`editorTools.completions.diagramText.${key}`);

function tokenize(line) {
  // like the parser: a line with an arrow (outside of a text) is a transition, a note keeps arrows in its text
  const transition = /->/.test(line.replace(/"[^"]*"?/g, ''));
  const declared = (transition ? null : tokenizeGroups(line, STATE_REGEX, [null, 'keyword', null, 'name', null, 'text', null, 'operator', null])
    ?? tokenizeGroups(line, PSEUDO_REGEX, [null, 'keyword', null, 'name', null]))
    ?? (transition && !new RegExp(`^\\s*note\\s+${ID}\\s*:`, 'i').test(line) ? null
      : tokenizeGroups(line, NOTE_REGEX, [null, 'keyword', null, 'name', null, 'operator', 'text']));
  if (declared)
    return declared;
  if (/^\s*\}\s*$/.test(line))
    return [['operator', line]];

  const { labelAt } = splitTransition(line);
  const head = labelAt === null ? line : line.slice(0, labelAt);
  const tokens = head.split(/(-->|->)/).flatMap((piece, i) => {
    if (i % 2)
      return [['operator', piece]];
    const part = piece.match(/^(\s*)(.*?)(\s*)$/);
    const type = part[2] === '[*]' ? 'keyword' : new RegExp(`^${ID}$`).test(part[2]) ? 'name' : null;
    return [[null, part[1]], [type, part[2]], [null, part[3]]].filter(([, text]) => text);
  });
  if (labelAt !== null)
    tokens.push(['operator', ':'], ['text', line.slice(labelAt + 1)]);
  return tokens;
}

function complete(context) {
  const { before, indent } = context;
  const states = () => parseState(otherLines(context)).states;
  const stateItems = () => states().map(state => ({ label: state.id, detail: state.text ? state.text.replace(/\\n/g, ' ') : t(`diagramEditor.state.kinds.${state.kind}`), insert: state.id }));
  const startItem = { label: '[*]', detail: tx('stateStart'), insert: '[*]' };

  // start of a line: states, [*] and the keywords
  const start = before.match(/^\s*([\w.]*|\[\*?\]?)$/);
  if (start) {
    const name = tx('name');
    const keywords = KEYWORDS.map(keyword => (keyword === 'state'
      ? { label: 'state', detail: tx('stateComposite'), insert: `state ${name} {\n${indent}  \n${indent}}`, select: [6, 6 + name.length] }
      : { label: keyword, detail: t(`diagramEditor.state.keywords.${keyword}`), insert: `${keyword} `, reopen: true }));
    return { query: start[1], minQuery: 1, items: [...stateItems(), startItem, ...keywords] };
  }

  // the state of a note
  const note = before.match(new RegExp(`^\\s*note\\s+(${ID})?$`, 'i'));
  if (note)
    return { query: note[1] ?? '', minQuery: 0, items: stateItems() };
  if (/^\s*(state|choice|fork|join|note)\s/i.test(before))
    return null;

  const { parts, operators, labelAt } = splitTransition(before);
  if (labelAt !== null)
    return null;
  // after a state and a space: the arrows
  const arrow = before.match(/^(.*\S\s+)(-{0,2}>?)$/);
  if (arrow && /(?:\[\*\]|[\w.])\s+$/.test(arrow[1]) && (!operators.length || parts.at(-1))) {
    return {
      query: arrow[2],
      minQuery: 0,
      items: [
        { label: '->', detail: t('diagramEditor.state.transitionKinds.arrow'), insert: '-> ', reopen: true },
        { label: '-->', detail: t('diagramEditor.state.transitionKinds.dashed'), insert: '--> ', reopen: true },
      ],
    };
  }
  // a state after an arrow
  const target = before.match(/(?:>\s*)([\w.]*|\[\*?\]?)$/);
  if (target && operators.length)
    return { query: target[1], minQuery: 0, items: [...stateItems(), startItem] };
  return null;
}

registerDiagramSyntax('state', { tokenize, complete });
