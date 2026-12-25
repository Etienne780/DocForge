import { t } from '@core/i18n/I18n.js';
import { parseFlow, splitStatement } from './FlowDiagram.js';
import { registerDiagramSyntax, tokenizeGroups, otherLines } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:flow in the doc editor (DiagramSyntax.js).

const ID = '[\\w.]+';
const GROUP_OPEN_REGEX = /^(\s*)(group)(\s+)(.+?)(\s*)(\{)(\s*)$/i;
const GROUP_LIST_REGEX = new RegExp(`^(\\s*)(group)(\\s+)(.+?)(\\s*:)(\\s*(?:${ID}(?:\\s*,\\s*(?:${ID})?)*)?\\s*)$`, 'i');
const GROUP_START_REGEX = /^(\s*)(group)(\s.*)$/i;
const NODE_REGEX = new RegExp(`^(\\s*)(${ID})(\\s*)(\\[\\[|\\[\\(|\\[|\\(|<)?(.*?)(\\]\\]|\\)\\]|\\]|\\)|>)?(\\s*)$`);
const GROUP_MEMBER_REGEX = new RegExp(`^\\s*group\\s+.+?\\s*:\\s*(?:${ID}\\s*,\\s*)*(${ID})?$`, 'i');

const ARROWS = [
  { label: '->', kind: 'arrow' },
  { label: '-->', kind: 'dashed' },
  { label: '==>', kind: 'thick' },
  { label: '--', kind: 'line' },
  { label: '<->', kind: 'both' },
];
const SHAPES = [
  { shape: 'box', open: '[', close: ']' },
  { shape: 'round', open: '(', close: ')' },
  { shape: 'diamond', open: '<', close: '>' },
  { shape: 'sub', open: '[[', close: ']]' },
  { shape: 'db', open: '[(', close: ')]' },
];

const tx = key => t(`editorTools.completions.diagramText.${key}`);

function tokenize(line) {
  const group = tokenizeGroups(line, GROUP_OPEN_REGEX, [null, 'keyword', null, 'text', null, 'operator', null])
    ?? tokenizeGroups(line, GROUP_LIST_REGEX, [null, 'keyword', null, 'text', 'operator', 'name'])
    ?? (/->|--|==>/.test(line) ? null : tokenizeGroups(line, GROUP_START_REGEX, [null, 'keyword', 'text']));
  if (group)
    return group;
  if (/^\s*\}\s*$/.test(line))
    return [['operator', line]];

  // the same split as the parser, so an arrow in a text isn't one here either
  const { segments, labelAt } = splitStatement(line);
  const tokens = segments.flatMap(({ operator, start, end }) => {
    const text = line.slice(start, end);
    return operator ? [['operator', text]] : tokenizeGroups(text, NODE_REGEX, [null, 'name', null, 'operator', 'text', 'operator', null]) ?? [[null, text]];
  });
  if (labelAt !== null)
    tokens.push(['operator', line.slice(labelAt, labelAt + 1)], ['text', line.slice(labelAt + 1)]);
  return tokens;
}

function complete(context) {
  const { before, indent } = context;
  const nodes = () => [...parseFlow(otherLines(context)).nodes.values()];
  const nodeItems = () => nodes().map(node => {
    const text = node.lines.join(' ');
    return { label: node.id, detail: text === node.id ? '' : text, insert: node.id };
  });

  const start = before.match(/^\s*([\w.]*)$/);
  if (start) {
    const name = tx('name');
    return {
      query: start[1],
      minQuery: 1,
      items: [
        ...nodeItems(),
        {
          label: 'group',
          detail: tx('flowGroup'),
          insert: `group ${name} {\n${indent}  \n${indent}}`,
          select: [6, 6 + name.length],
        },
      ],
    };
  }

  if (/^\s*group\s/i.test(before)) {
    const member = before.match(GROUP_MEMBER_REGEX);
    return member && { query: member[1] ?? '', minQuery: 0, items: nodeItems() };
  }

  // an arrow being written (after a space) or the end of a node: arrows, for a bare id also shapes
  const arrow = before.match(/^(.*\s)([-=.<>]*)$/);
  const head = arrow && splitStatement(arrow[1]);
  if (head && !head.open && head.labelAt === null && head.parts.at(-1)) {
    const node = head.parts.at(-1).match(new RegExp(`^(${ID})(.*)$`));
    if (!node)
      return null;
    const items = ARROWS.map(({ label, kind }) => ({ label, detail: t(`diagramEditor.flow.kinds.${kind}`), insert: `${label} `, reopen: true }));
    if (!node[2] && !nodes().some(other => other.id === node[1] && other.explicit)) {
      const text = tx('text');
      items.push(...SHAPES.map(({ shape, open, close }) => ({
        label: `${open}${text}${close}`,
        detail: t(`diagramEditor.flow.shapes.${shape}`),
        insert: `${open}${text}${close}`,
        select: [open.length, open.length + text.length],
      })));
    }
    return { query: arrow[2], minQuery: 0, items };
  }

  // a node after an arrow
  const target = before.match(/(?:\s|[->])([\w.]*)$/);
  const statement = splitStatement(before);
  if (target && !statement.open && statement.labelAt === null && statement.operators.length && statement.parts.at(-1) === target[1])
    return { query: target[1], minQuery: /\s[\w.]*$/.test(before) ? 0 : 1, items: nodeItems() };

  return null;
}

registerDiagramSyntax('flow', { tokenize, complete });
