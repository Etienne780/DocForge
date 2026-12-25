import { t } from '@core/i18n/I18n.js';
import { parseSequence } from './SequenceDiagram.js';
import { registerDiagramSyntax, tokenizeGroups, otherLines } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:sequence in the doc editor (DiagramSyntax.js).

const ID = '[\\w.]+';
const ARROW = '-->>|-->x|-->|->>|->x|->';

/** Statements in the order of the parser: [regex, token types of its groups]. */
const LINES = [
  [new RegExp(`^(\\s*)(participant)(\\s+)(${ID})(?:(\\s+)(as\\s+)?(.+))?$`, 'i'), [null, 'keyword', null, 'name', null, 'keyword', 'text']],
  [new RegExp(`^(\\s*)(${ID})(\\s*)(${ARROW})(\\s*)(${ID})?(\\s*)(?:(:)(.*))?$`), [null, 'name', null, 'operator', null, 'name', null, 'operator', 'text']],
  [new RegExp(`^(\\s*)(note\\s+(?:left of|right of|over))(\\s+)(${ID})(?:(\\s*,\\s*)(${ID})?)?(\\s*)(?:(:)(.*))?$`, 'i'), [null, 'keyword', null, 'name', 'operator', 'name', null, 'operator', 'text']],
  [/^(\s*)((?:loop|alt|opt|else)\b)(.*)$/i, [null, 'keyword', 'text']],
  [/^(\s*)(end|note|participant)(\s*)$/i, [null, 'keyword', null]],
];

const ARROW_REGEX = new RegExp(`^\\s*(${ID})\\s+([-<>x]*)$`);
const TARGET_REGEX = new RegExp(`^\\s*${ID}\\s*(?:${ARROW})(?:\\s+|(?=[\\w.]))(${ID})?$`);
const NOTE_TARGET_REGEX = new RegExp(`^\\s*note\\s+(?:(?:left of|right of|over)\\s+|over\\s+${ID}\\s*,\\s*)(${ID})?$`, 'i');

const ARROWS = [
  { label: '->', key: 'call' },
  { label: '-->', key: 'reply' },
  { label: '->>', key: 'async' },
  { label: '-->>', key: 'asyncReply' },
  { label: '->x', key: 'lost' },
  { label: '-->x', key: 'lostReply' },
];

const tx = key => t(`editorTools.completions.diagramText.${key}`);

function tokenize(line) {
  for (const [regex, types] of LINES) {
    const tokens = tokenizeGroups(line, regex, types);
    if (tokens)
      return tokens;
  }
  return [[null, line]];
}

/** `loop Text` + empty line + `end`, the text selected. */
function frameItem(type, indent) {
  const text = tx('text');
  const head = `${type} ${text}`;
  return {
    label: type,
    detail: t(`diagramEditor.sequence.frames.${type}`),
    insert: `${head}\n${indent}  \n${indent}end`,
    select: [type.length + 1, head.length],
  };
}

function complete(context) {
  const { before, lines, index, indent } = context;
  const participants = () => parseSequence(otherLines(context)).participants;
  const participantItems = (list = participants()) =>
    list.map(p => ({ label: p.id, detail: p.name === p.id ? '' : p.name, insert: p.id }));

  const start = before.match(/^\s*([\w.]*)$/);
  if (start) {
    // frames still open above: `end`, in an `alt` also `else`
    const open = parseSequence(lines.slice(0, index).join('\n')).errors.filter(error => error.key === 'seqUnclosed');
    return {
      query: start[1],
      minQuery: 1,
      items: [
        ...participantItems(),
        { label: 'participant', detail: t('diagramEditor.sequence.participant'), insert: 'participant ', reopen: true },
        { label: 'note', detail: t('diagramEditor.sequence.kinds.note'), insert: 'note ', reopen: true },
        ...['loop', 'alt', 'opt'].map(type => frameItem(type, indent)),
        ...(open[0]?.vars.type === 'alt' ? [{ label: 'else', detail: t('diagramEditor.sequence.kinds.else'), insert: 'else ' }] : []),
        ...(open.length ? [{ label: 'end', detail: t('diagramEditor.sequence.kinds.end'), insert: 'end' }] : []),
      ],
    };
  }

  const declared = before.match(/^\s*participant\s+([\w.]*)$/i);
  if (declared)
    return { query: declared[1], minQuery: 0, items: participantItems(participants().filter(p => !p.declared)) };
  if (/^\s*(?:participant|loop|alt|opt|else|end)\s/i.test(before))
    return null;

  const noteTarget = before.match(NOTE_TARGET_REGEX);
  if (noteTarget)
    return { query: noteTarget[1] ?? '', minQuery: 0, items: participantItems() };
  const note = before.match(/^\s*note\s+([a-z ]*)$/i);
  if (note) {
    return {
      query: note[1],
      minQuery: 0,
      items: [['left of', 'left'], ['right of', 'right'], ['over', 'over']]
        .map(([label, key]) => ({ label, detail: t(`diagramEditor.sequence.positions.${key}`), insert: `${label} `, reopen: true })),
    };
  }

  const target = before.match(TARGET_REGEX);
  if (target)
    return { query: target[1] ?? '', minQuery: 0, items: participantItems() };

  const arrow = before.match(ARROW_REGEX);
  if (arrow)
    return { query: arrow[2], minQuery: 0, items: ARROWS.map(({ label, key }) => ({ label, detail: tx(`arrows.${key}`), insert: `${label} `, reopen: true })) };

  return null;
}

registerDiagramSyntax('sequence', { tokenize, complete });
