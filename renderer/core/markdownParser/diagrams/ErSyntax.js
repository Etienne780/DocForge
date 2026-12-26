import { t } from '@core/i18n/I18n.js';
import { parseEr, ER_KEYS, ER_CARDS, ER_CARD_NAMES } from './ErDiagram.js';
import { registerDiagramSyntax, tokenizeGroups, otherLines } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:er in the doc editor (DiagramSyntax.js).

const ID = '[A-Za-z_]\\w*';
const CARD = '0\\.\\.1|1\\.\\.\\*|0\\.\\.\\*|1|\\*';
const RELATION_REGEX = new RegExp(`^(\\s*)(${ID})((?:\\.${ID})?)(\\s+)(${CARD})(\\s*--\\s*)(${CARD})(\\s+)(${ID})((?:\\.${ID})?)(?:(\\s*:\\s*)(.*))?$`);
const TABLE_REGEX = new RegExp(`^(\\s*)(${ID})(\\s*)(\\{)(\\s*)$`);

const tx = key => t(`editorTools.completions.diagramText.${key}`);

function tokenize(line) {
  const relation = tokenizeGroups(line, RELATION_REGEX, [null, 'name', 'text', null, 'number', 'operator', 'number', null, 'name', 'text', 'operator', 'text']);
  if (relation)
    return relation.filter(([, value]) => value);
  const table = tokenizeGroups(line, TABLE_REGEX, [null, 'name', null, 'operator', null]);
  if (table)
    return table.filter(([, value]) => value);
  if (line.trim() === '}')
    return [[null, line.match(/^\s*/)[0]], ['operator', '}'], [null, line.match(/\s*$/)[0]]].filter(([, value]) => value);
  // field: name, words (keys / type), "note"
  const tokens = [];
  let first = true;
  for (const part of line.match(/"[^"]*"?|\s+|[^\s"]+/g) ?? []) {
    if (/^\s/.test(part))
      tokens.push([null, part]);
    else if (part.startsWith('"'))
      tokens.push(['text', part]);
    else if (first) {
      tokens.push(['name', part]);
      first = false;
    } else
      tokens.push([ER_KEYS.includes(part.toUpperCase()) ? 'keyword' : 'text', part]);
  }
  return tokens;
}

function complete(context) {
  const { before, indent } = context;
  const er = () => parseEr(otherLines(context));

  // Table.field
  const field = before.match(new RegExp(`(${ID})\\.(\\w*)$`));
  if (field) {
    const table = er().tables.find(item => item.name === field[1]);
    return table ? { query: field[2], minQuery: 0, items: table.fields.map(f => ({ label: f.name, detail: f.type, insert: f.name })) } : null;
  }
  // the table at the other end
  const other = before.match(new RegExp(`(?:${CARD})\\s*--\\s*(?:${CARD})\\s+(\\w*)$`));
  if (other)
    return { query: other[1], minQuery: 0, items: er().tables.map(table => ({ label: table.name, insert: table.name })) };
  // cardinality behind --
  const card = before.match(new RegExp(`^\\s*${ID}(?:\\.${ID})?\\s+(?:${CARD})\\s*--$`));
  if (card)
    return { query: '', minQuery: 0, items: ER_CARDS.map(value => ({ label: value, detail: tx(`erCard.${ER_CARD_NAMES[value]}`), insert: value })) };
  // keys of a field (indented line, after its name)
  const key = indent && before.match(/^\s+\S+\s+(?:\S+\s+)*([A-Za-z]*)$/);
  if (key)
    return { query: key[1], minQuery: 1, items: ER_KEYS.map(value => ({ label: value, detail: tx(`erKey.${value}`), insert: value })) };
  // a table at the start of a relation
  const start = !indent && before.match(new RegExp(`^(${ID}|)$`));
  if (start)
    return { query: start[1], minQuery: 1, items: er().tables.map(table => ({ label: table.name, insert: table.name })) };
  return null;
}

registerDiagramSyntax('er', { tokenize, complete });
