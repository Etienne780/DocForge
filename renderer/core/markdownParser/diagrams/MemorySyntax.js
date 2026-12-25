import { t } from '@core/i18n/I18n.js';
import { parseMemory, MEMORY_NUMBER, PALETTE_SIZE } from './MemoryDiagram.js';
import { registerDiagramSyntax, tokenizeGroups, otherLines } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:memory in the doc editor (DiagramSyntax.js).

const LENGTH = `\\+${MEMORY_NUMBER}|\\.\\.${MEMORY_NUMBER}`;
const SECTION_REGEX = new RegExp(`^(\\s*)(${MEMORY_NUMBER}(?=\\s))?(\\s*)(${LENGTH})(?:(\\s+)(\\S+)?(\\s+)?(.*))?$`, 'i');
const GROUP_REGEX = /^(\s*)(group)(\s+)(\S+)(.*)$/i;
const COLOR_REGEX = /^(.*?\s)(color)(=)(\d*)(?=\s|$)(.*)$/i;
const AFTER_LENGTH_REGEX = new RegExp(`^\\s*(?:${MEMORY_NUMBER}\\s+)?(?:${LENGTH})\\s+(\\S*)$`, 'i');

function tokenize(line) {
  const section = tokenizeGroups(line, SECTION_REGEX, [null, 'number', null, 'number', null, 'name', null, 'text']);
  if (section)
    return section;

  const group = line.match(GROUP_REGEX);
  if (!group)
    return [[null, line]];
  const [, indent, keyword, space, name, rest] = group;
  return [
    [null, indent], ['keyword', keyword], [null, space], ['name', name],
    ...(tokenizeGroups(rest, COLOR_REGEX, ['text', 'keyword', 'operator', 'number', 'text']) ?? [['text', rest]]),
  ];
}

function complete(context) {
  const { before } = context;

  const start = before.match(/^\s*(\w*)$/);
  if (start)
    return { query: start[1], minQuery: 1, items: [{ label: 'group', detail: t('editorTools.completions.diagramText.memoryGroup'), insert: 'group ', reopen: true }] };

  const groups = () => [...parseMemory(otherLines(context)).groups.values()];
  const items = list => list.map(group => ({ label: group.name, detail: group.label ?? '', insert: group.name }));

  const section = before.match(AFTER_LENGTH_REGEX);
  if (section) {
    const list = items(groups());
    if (list.length)
      list.push({ label: '-', detail: t('diagramEditor.memory.noGroup'), insert: '-' });
    return { query: section.at(-1), minQuery: 0, items: list };
  }

  // group |: groups the sections use, without their own line yet
  const name = before.match(/^\s*group\s+(\S*)$/i);
  if (name)
    return { query: name[1], minQuery: 0, items: items(groups().filter(group => !group.line)) };

  const color = before.match(/^\s*group\s+\S+(?:\s.*)?\scolor=(\d*)$/i);
  if (color) {
    const colors = Array.from({ length: PALETTE_SIZE }, (_, i) => String(i + 1));
    return { query: color[1], minQuery: 0, items: colors.map(n => ({ label: n, detail: t('diagramEditor.memory.colorN', { n }), insert: n })) };
  }

  const option = before.match(/^\s*group\s+\S+\s+(\w*)$/i);
  if (option && !/\scolor=/i.test(context.after))
    return { query: option[1], minQuery: 0, items: [{ label: 'color', detail: t('diagramEditor.memory.color'), insert: 'color=', reopen: true }] };

  return null;
}

registerDiagramSyntax('memory', { tokenize, complete });
