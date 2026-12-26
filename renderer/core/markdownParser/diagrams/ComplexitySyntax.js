import { t } from '@core/i18n/I18n.js';
import { tokenizeFormula, FORMULA_FUNCTIONS, FORMULA_CONSTANTS } from './FormulaCore.js';
import { registerDiagramSyntax } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:complexity in the doc editor (DiagramSyntax.js).

const LINE_REGEX = /^(\s*)([^:]*?)(\s*:\s*)(.*)$/;
const tx = key => t(`editorTools.completions.diagramText.${key}`);

function tokenize(line) {
  const match = line.match(LINE_REGEX);
  if (!match)
    return [[null, line]];
  return [[null, match[1]], ['name', match[2]], ['operator', match[3]], ...tokenizeFormula(match[4], { variable: 'n' })].filter(([, value]) => value);
}

/** Names in a formula: the functions, the variable, the constants. */
export function formulaCompletion(word, variable, own = []) {
  return {
    query: word,
    minQuery: 1,
    items: [
      ...FORMULA_FUNCTIONS.map(name => ({ label: name, detail: tx('formulaFunction'), insert: name })),
      ...own.map(name => ({ label: name, detail: tx('formulaOwnFunction'), insert: name })),
      { label: variable, detail: tx('formulaVariable'), insert: variable },
      ...Object.keys(FORMULA_CONSTANTS).map(name => ({ label: name, detail: tx('formulaConstant'), insert: name })),
    ],
  };
}

function complete({ before }) {
  const word = before.match(/:.*?([A-Za-z_]\w*)$/);
  return word ? formulaCompletion(word[1], 'n') : null;
}

registerDiagramSyntax('complexity', { tokenize, complete });
