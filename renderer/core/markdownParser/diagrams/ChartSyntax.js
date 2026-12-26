import { t } from '@core/i18n/I18n.js';
import { CHART_VALUE } from './ChartDiagram.js';
import { PALETTE_SIZE } from './MemoryDiagram.js';
import { registerDiagramSyntax, otherLines } from './DiagramSyntax.js';

// Highlighting and completion of ```diagram:chart in the doc editor (DiagramSyntax.js).

const SERIES_REGEX = /^(\s*)(series)(\s+)(.*)$/i;
const ROW_REGEX = /^(\s*)([^:]+?)(\s*)(:)(.*)$/;
const VALUE_REGEX = new RegExp(`^\\s*${CHART_VALUE}\\s*$`, 'i');

/** `Name color=2 layer=1` of a series line. */
function seriesPart(part) {
  return part.split(/(\b(?:color|layer)=\S*)/i).flatMap(piece => {
    const option = piece.match(/^(\w+)(=)(.*)$/);
    if (!option)
      return piece ? [['name', piece]] : [];
    return [['keyword', option[1]], ['operator', option[2]], [/^-?\d+$/.test(option[3]) ? 'number' : null, option[3]]];
  });
}

/** `120, 340 "note"`: numbers, commas and the note. */
function valueTokens(text) {
  const tokens = [];
  const note = text.match(/^(.*?)(\s*"[^"]*"\s*)$/);
  const values = note ? note[1] : text;
  values.split(/(,)/).forEach(part => {
    if (part === ',')
      tokens.push(['operator', part]);
    else if (part)
      tokens.push([VALUE_REGEX.test(part) ? 'number' : null, part]);
  });
  if (note)
    tokens.push(['text', note[2]]);
  return tokens;
}

function tokenize(line) {
  const series = line.match(SERIES_REGEX);
  if (series) {
    const [, indent, keyword, space, rest] = series;
    const parts = rest.split(/(,)/).flatMap(part => (part === ',' ? [['operator', part]] : seriesPart(part)));
    return [[null, indent], ['keyword', keyword], [null, space], ...parts];
  }
  const row = line.match(ROW_REGEX);
  if (!row)
    return [[null, line]];
  const [, indent, label, space, colon, rest] = row;
  return [[null, indent], ['name', label], [null, space], ['operator', colon], ...valueTokens(rest)];
}

function complete(context) {
  const { before } = context;

  const start = before.match(/^\s*(\w*)$/);
  if (start) {
    if (/^\s*series\s/im.test(otherLines(context)))
      return null;
    return { query: start[1], minQuery: 1, items: [{ label: 'series', detail: t('editorTools.completions.diagramText.chartSeries'), insert: 'series ', reopen: true }] };
  }

  const color = before.match(/^\s*series\s.*\bcolor=(\d*)$/i);
  if (color) {
    const colors = Array.from({ length: PALETTE_SIZE }, (_, i) => String(i + 1));
    return { query: color[1], minQuery: 0, items: colors.map(n => ({ label: n, detail: t('diagramEditor.memory.colorN', { n }), insert: n })) };
  }

  // series A |: color / layer of the series (not twice in one series)
  const option = before.match(/^\s*series\s(?:.*,)?\s*([^,\s][^,]*\s)(\w*)$/i);
  if (option && !/^\s*\w*=/.test(context.after)) {
    const part = option[1] + (context.after.split(',')[0] ?? '');
    const items = [
      { label: 'color', detail: t('diagramEditor.memory.color'), insert: 'color=', reopen: true },
      { label: 'layer', detail: t('diagramEditor.chart.layer'), insert: 'layer=' },
    ].filter(item => !new RegExp(`\\b${item.label}=`, 'i').test(part));
    if (items.length)
      return { query: option[2], minQuery: 0, items };
  }

  return null;
}

registerDiagramSyntax('chart', { tokenize, complete });
