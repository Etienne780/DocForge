import { t } from '@core/i18n/I18n.js';
import { tokenizeFormula } from './FormulaCore.js';
import { formulaCompletion } from './ComplexitySyntax.js';
import { registerDiagramSyntax, tokenizeGroups } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:plot in the doc editor (DiagramSyntax.js).

const FUNCTION_REGEX = /^(\s*)([A-Za-z_]\w*)(\s*\(\s*)(x)(\s*\)\s*=\s*)(.*?)(\s*"[^"]*"?)?(\s*)$/;
const POINT_REGEX = /^(\s*)(point)(\s+)([^,"]*?)(\s*,\s*|$)([^"]*?)(\s*"[^"]*"?)?(\s*)$/i;
const tx = key => t(`editorTools.completions.diagramText.${key}`);

function tokenize(line) {
  const fn = line.match(FUNCTION_REGEX);
  if (fn) {
    const [, indent, name, open, x, close, formula, label = '', end] = fn;
    return [[null, indent], ['name', name], ['operator', open], ['name', x], ['operator', close], ...tokenizeFormula(formula), ['text', label], [null, end]]
      .filter(([, value]) => value);
  }
  const point = /^\s*point\s/i.test(line) && line.match(POINT_REGEX);
  if (point) {
    const [, indent, keyword, gap, x, comma, y, text = '', end] = point;
    return [[null, indent], ['keyword', keyword], [null, gap], ...tokenizeFormula(x), ['operator', comma], ...tokenizeFormula(y), ['text', text], [null, end]]
      .filter(([, value]) => value);
  }
  return [[null, line]];
}

function complete({ before }) {
  const start = before.match(/^\s*([a-z]*)$/i);
  if (start)
    return { query: start[1], minQuery: 1, items: [{ label: 'point', detail: tx('plotPoint'), insert: 'point ' }] };
  const word = before.match(/(?:=|^\s*point\s).*?([A-Za-z_]\w*)$/i);
  return word ? formulaCompletion(word[1], 'x') : null;
}

registerDiagramSyntax('plot', { tokenize, complete });
