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
    // own functions in the keyword color, like their calls (tokenizeFormula)
    return [[null, indent], ['keyword', name], ['operator', open], [null, x], ['operator', close], ...tokenizeFormula(formula, { ownFunctions: true }), ['text', label], [null, end]]
      .filter(([, value]) => value);
  }
  const point = /^\s*point\s/i.test(line) && line.match(POINT_REGEX);
  if (point) {
    const [, indent, keyword, gap, x, comma, y, text = '', end] = point;
    return [[null, indent], ['keyword', keyword], [null, gap], ...tokenizeFormula(x, { variable: null }), ['operator', comma], ...tokenizeFormula(y, { variable: null }), ['text', text], [null, end]]
      .filter(([, value]) => value);
  }
  return [[null, line]];
}

function complete({ before, lines }) {
  const start = before.match(/^\s*([a-z]*)$/i);
  if (start)
    return { query: start[1], minQuery: 1, items: [{ label: 'point', detail: tx('plotPoint'), insert: 'point ' }] };
  const word = before.match(/(?:=|^\s*point\s).*?([A-Za-z_]\w*)$/i);
  // the functions of the block can be called
  const own = [...new Set(lines.map(line => line.match(FUNCTION_REGEX)?.[2]).filter(Boolean))];
  return word ? formulaCompletion(word[1], 'x', own) : null;
}

registerDiagramSyntax('plot', { tokenize, complete });
