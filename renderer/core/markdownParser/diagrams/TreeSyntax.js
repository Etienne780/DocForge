import { DATA_VALUE } from './DataCore.js';
import { registerDiagramSyntax } from './DiagramSyntax.js';

// Highlighting of ```diagram:tree in the doc editor (DiagramSyntax.js): text, shape brackets, `: value`.

const VALUE_REGEX = new RegExp(`^(.*?)(\\s*:\\s*)(${DATA_VALUE.replace(/\((?!\?)/g, '(?:')})(\\s*)$`, 'i');
// shape brackets, the longer ones first
const SHAPES = [['[[', ']]'], ['[(', ')]'], ['[', ']'], ['(', ')'], ['<', '>']];

/** [text before, open, inner, close] of a shape at the end of a text (a text before needs a space), or null. */
function _shape(body) {
  if (!body.endsWith(']') && !body.endsWith(')') && !body.endsWith('>'))
    return null;
  for (let start = 0; start < body.length; start++) {
    if (start && !/\s/.test(body[start - 1]))
      continue;
    const pair = SHAPES.find(([open, close]) => body.startsWith(open, start) && body.endsWith(close) && body.length - start >= open.length + close.length);
    if (pair)
      return [body.slice(0, start), pair[0], body.slice(start + pair[0].length, body.length - pair[1].length), pair[1]];
  }
  return null;
}

function tokenize(line) {
  const indent = line.match(/^\s*/)[0];
  let body = line.slice(indent.length);
  let value = [];
  const valueMatch = body.match(VALUE_REGEX);
  if (valueMatch && valueMatch[1].trim()) {
    body = valueMatch[1];
    value = [['operator', valueMatch[2]], ['number', valueMatch[3]], [null, valueMatch[4]]];
  }
  const shape = _shape(body);
  const text = shape
    ? [['name', shape[0]], ['operator', shape[1]], [shape[0] ? 'text' : 'name', shape[2]], ['operator', shape[3]]]
    : [['name', body]];
  return [[null, indent], ...text, ...value].filter(([, part]) => part);
}

registerDiagramSyntax('tree', { tokenize, complete: () => null });
