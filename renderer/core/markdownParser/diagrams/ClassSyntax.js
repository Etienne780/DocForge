import { t } from '@core/i18n/I18n.js';
import { parseClass, CLASS_OPERATORS, CLASS_PROTECTED_REGEX, classOperatorName } from './ClassDiagram.js';
import { registerDiagramSyntax, tokenizeGroups, otherLines } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:class in the doc editor (DiagramSyntax.js).

const ID = '[A-Za-z_]\\w*';
const OPERATOR = CLASS_OPERATORS.map(op => op.replace(/[|*.]/g, '\\$&')).join('|');
const HEADER_REGEX = new RegExp(`^(\\s*)((?:abstract\\s+)?(?:class|interface|enum))(\\s+)(${ID})(?:(\\s*:\\s*)(${ID}(?:\\s*,\\s*${ID})*))?(\\s*)(\\{?)(\\s*)$`, 'i');
const RELATION_REGEX = new RegExp(`^(\\s*)(${ID})(\\s*)("[^"]*")?(\\s*)(${OPERATOR})(\\s*)("[^"]*")?(\\s*)(${ID})(?:(\\s*:\\s*)(.*))?$`);
const MEMBER_REGEX = /^(\s*)([+\-#~]?)(\s*)((?:static|abstract)?)(.*)$/;

const tx = key => t(`editorTools.completions.diagramText.${key}`);

function tokenize(line) {
  const header = tokenizeGroups(line, HEADER_REGEX, [null, 'keyword', null, 'name', 'operator', 'name', null, 'operator', null]);
  if (header)
    return header.filter(([, value]) => value);
  const relation = tokenizeGroups(line, RELATION_REGEX, [null, 'name', null, 'number', null, 'operator', null, 'number', null, 'name', 'operator', 'text']);
  if (relation)
    return relation.filter(([, value]) => value);
  if (line.trim() === '}')
    return [[null, line.match(/^\s*/)[0]], ['operator', '}'], [null, line.match(/\s*$/)[0]]].filter(([, value]) => value);
  return tokenizeGroups(line, MEMBER_REGEX, [null, 'operator', null, 'keyword', 'text']).filter(([, value]) => value);
}

function complete(context) {
  const { before, indent } = context;
  const names = () => parseClass(otherLines(context)).classes.map(item => ({ label: item.name, insert: item.name }));

  // bases after `class Name :` and the class after an operator
  const base = before.match(new RegExp(`^\\s*(?:abstract\\s+)?(?:class|interface|enum)\\s+${ID}\\s*:\\s*(?:${ID}\\s*,\\s*)*(\\w*)$`, 'i'))
    ?? before.match(new RegExp(`(?:${OPERATOR})\\s*(?:"[^"]*"\\s*)?(\\w*)$`));
  if (base)
    return { query: base[1], minQuery: 0, items: names() };
  // operator after the first class
  const operator = !indent && before.match(new RegExp(`^${ID}\\s+(?:"[^"]*"\\s*)?([<|*o.\\-]*)$`));
  if (operator && !/^(class|interface|enum|abstract)\s/i.test(before))
    return { query: operator[1], minQuery: 0, items: CLASS_OPERATORS.map(op => ({ label: op, detail: tx(`classOp.${classOperatorName(op)}`), insert: `${op} ` })) };
  // keywords and classes at the start of a line outside a class
  const start = !indent && before.match(/^(\w*)$/);
  if (start) {
    const keywords = ['class', 'interface', 'enum', 'abstract class'].map(word => ({ label: word, detail: tx(`classKind.${word.split(' ')[0]}`), insert: `${word} ` }));
    return { query: start[1], minQuery: 1, items: [...keywords, ...names()] };
  }
  return null;
}

registerDiagramSyntax('class', { tokenize, complete, notComment: line => CLASS_PROTECTED_REGEX.test(line) });
