import { escapeHTML } from '@common/Common.js';
import { registerDiagramType, px, unquote, fitText, paletteClass } from './DiagramCore.js';
import { SMALL, title, svgOf } from './DataCore.js';
import { DATE, MAX_DAY, TIME_SCALES, parseDate, formatDay, dateOf, timeAxis, placeTickLabels, todayProp, isTodayProp } from './TimeCore.js';

// ─── Gantt (```diagram:gantt) ─────────────────────────────────────────────────
// A project plan: tasks with start and length in rows, sections as colored row groups:
//   section Planning                                   section: the tasks below it, own palette color
//   concept  Concept  2027-01-04     5d   100%         task: id, text, start, length, progress
//   review   Review   after concept  2d                start: a date or after <id>[, <id>] (the latest end)
//   release  Release  after review   milestone         length: Nd / Nw, an end date, or milestone (a diamond)
//   marker   2027-02-01 "Feature freeze"               marker: a vertical line with a text
// Dependencies (after) are drawn as arrows. `#` starts a comment line.
// Properties: scale=day|week|month|year|auto, weekends=skip|show, today, progress=on|off.

const ID = '[\\w.-]+';
const SECTION_REGEX = /^section(?:\s+(.*))?$/i;
const MARKER_REGEX = new RegExp(`^marker\\s+(${DATE})(?:\\s+(.*))?$`, 'i');
const START = `${DATE}|after\\s+${ID}(?:\\s*,\\s*${ID})*`;
const LENGTH = `\\d+\\s*[dw]|${DATE}|milestone`;
const TASK_REGEX = new RegExp(`^(${ID})\\s+(.+?)\\s+(${START})\\s+(${LENGTH})(?:\\s+(\\d+(?:\\.\\d+)?)\\s*%)?$`, 'i');
export const GANTT_ID_REGEX = new RegExp(`^${ID}$`);
export const GANTT_START_REGEX = new RegExp(`^(?:${START})$`, 'i');
export const GANTT_LENGTH_REGEX = new RegExp(`^(?:${LENGTH})$`, 'i');
export const GANTT_MILESTONE = 'milestone';
export const GANTT_KEYWORDS = Object.freeze(['section', 'marker', 'after', GANTT_MILESTONE]);

const DIAMOND = 7;
const ARROW = 5;

const isWeekend = day => dateOf(day).weekday >= 5;
const nextWorkday = day => {
  while (isWeekend(day))
    day++;
  return day;
};

/** End (exclusive) of `count` days / weeks from `start`; skip: only Monday to Friday count. */
function addLength(start, count, unit, skip) {
  if (!skip)
    return start + count * (unit === 'w' ? 7 : 1);
  const first = nextWorkday(start);
  const workdays = count * (unit === 'w' ? 5 : 1);
  if (!workdays)
    return first;
  // the last work day, counted from the Monday of the first one
  const { weekday } = dateOf(first);
  const last = weekday + workdays - 1;
  return first - weekday + Math.floor(last / 5) * 7 + (last % 5) + 1;
}

/**
 * @param {string} code
 * @param {{ skip?: boolean }} [options] - skip: lengths count work days (weekends=skip)
 * @returns {{ tasks: Object[], sections: Object[], markers: Object[], errors: Object[] }}
 *   tasks: { id, text, start, end (exclusive, null = unknown), milestone, progress (0-100 or null), after (ids),
 *     section (or null), index, line, raw: { start, length, progress } (as written) },
 *   sections: { name, index, line }, markers: { day, text, line, raw }
 */
export function parseGantt(code, { skip = false } = {}) {
  const tasks = [];
  const sections = [];
  const markers = [];
  const errors = [];
  const byId = new Map();
  let section = null;

  code.split('\n').forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || text.startsWith('#'))
      return;

    let match = text.match(SECTION_REGEX);
    if (match) {
      section = { name: unquote(match[1] ?? ''), index: sections.length, line };
      sections.push(section);
      return;
    }
    match = text.match(MARKER_REGEX);
    if (match) {
      const date = parseDate(match[1]);
      if (!date)
        errors.push({ line, key: 'dateInvalid', vars: { value: match[1] } });
      else
        markers.push({ day: date.start, text: unquote(match[2] ?? ''), line, raw: match[1] });
      return;
    }
    match = text.match(TASK_REGEX);
    if (!match) {
      errors.push({ line, key: 'ganttLine' });
      return;
    }
    const [, id, name, start, length, progress] = match;
    if (byId.has(id)) {
      errors.push({ line, key: 'ganttTwice', vars: { id } });
      return;
    }
    const isAfter = /^after\s/i.test(start);
    const isCount = /^\d+\s*[dw]$/i.test(length);
    const milestone = length.toLowerCase() === GANTT_MILESTONE;
    const startDate = isAfter ? null : parseDate(start);
    const lengthDate = isCount || milestone ? null : parseDate(length);
    const wrong = !isAfter && !startDate ? start : !isCount && !milestone && !lengthDate ? length : null;
    if (wrong) {
      errors.push({ line, key: 'dateInvalid', vars: { value: wrong } });
      return;
    }
    let value = progress === undefined ? null : Number(progress);
    if (value !== null && value > 100) {
      errors.push({ line, key: 'ganttProgress', vars: { value: progress }, severity: 'warning' });
      value = 100;
    }
    const task = {
      id,
      text: unquote(name.trim()),
      start: startDate ? startDate.start : null,
      end: null,
      length: length.toLowerCase(),
      lengthDate,
      milestone,
      progress: value,
      after: startDate ? [] : start.replace(/^after\s+/i, '').split(',').map(part => part.trim()),
      section,
      index: tasks.length,
      line,
      raw: { start: start.replace(/\s+/g, ' '), length: length.replace(/\s+/g, ''), progress: progress ?? '' },
    };
    byId.set(id, task);
    tasks.push(task);
  });

  // dates: a task after others starts at their latest end (in the order of the dependencies)
  const resolving = new Set();
  const resolve = task => {
    if (task.end !== null || task.failed)
      return;
    if (resolving.has(task)) {
      errors.push({ line: task.line, key: 'ganttCycle', vars: { id: task.id } });
      task.failed = true;
      return;
    }
    resolving.add(task);
    if (task.after.length) {
      let start = -Infinity;
      for (const id of task.after) {
        const other = byId.get(id);
        if (!other) {
          errors.push({ line: task.line, key: 'ganttUnknown', vars: { id } });
          continue;
        }
        resolve(other);
        if (other.end !== null)
          start = Math.max(start, other.milestone ? other.start : other.end);
      }
      task.start = Number.isFinite(start) ? start : null;
    }
    resolving.delete(task);
    if (task.start === null) {
      task.failed = true;
      return;
    }
    if (skip && !task.milestone)
      task.start = nextWorkday(task.start);
    if (task.milestone)
      task.end = task.start;
    else if (task.lengthDate)
      task.end = task.lengthDate.end;
    else {
      const [, count, unit] = task.length.match(/^(\d+)\s*([dw])$/);
      task.end = addLength(task.start, Number(count), unit, skip);
      // also NaN from an endless number
      if (!(task.end <= MAX_DAY)) {
        errors.push({ line: task.line, key: 'ganttLength', vars: { id: task.id } });
        task.end = null;
        task.failed = true;
        return;
      }
    }
    if (task.end < task.start) {
      errors.push({ line: task.line, key: 'ganttEnd', vars: { id: task.id }, severity: 'warning' });
      task.end = task.start + 1;
    }
  };
  tasks.forEach(resolve);
  return { tasks, sections, markers, errors };
}

function renderGantt(code, props, env) {
  const skip = props.weekends === 'skip';
  const { tasks: all, sections, markers, errors } = parseGantt(code, { skip });
  const tasks = all.filter(task => task.end !== null);
  if (!tasks.length) {
    if (!all.length && !errors.length)
      errors.push({ line: 0, key: 'ganttEmpty', severity: 'warning' });
    return { svg: null, errors };
  }

  const { width: W, fontSize, measure } = env;
  const small = fontSize * SMALL;
  const lineHeight = Math.round(fontSize * 1.35);
  const rowHeight = Math.round(lineHeight * 1.6);
  const barHeight = Math.round(rowHeight * 0.6);
  const today = todayProp(props.today);
  const showProgress = props.progress !== 'off';
  const scale = TIME_SCALES.includes(props.scale) ? props.scale : 'auto';
  const sectionColor = section => paletteClass(section.index);
  const color = task => (task.section ? sectionColor(task.section) : 'dg-plain');

  // rows: the tasks without section, then per section its header and tasks
  const rows = [];
  for (const task of tasks.filter(task => !task.section))
    rows.push({ task });
  for (const section of sections) {
    const own = tasks.filter(task => task.section === section);
    if (!own.length)
      continue;
    rows.push({ section });
    own.forEach(task => rows.push({ task }));
  }

  const labelWidth = Math.min(W * 0.35, Math.max(...rows.map(row => (row.section ? measure(row.section.name || ' ') : measure(row.task.text) + 8))) + 12);
  const x0 = labelWidth;
  const x1 = W - 4;
  const lo = Math.min(...tasks.map(task => task.start), ...markers.map(marker => marker.day), today ?? Infinity);
  const hi = Math.max(...tasks.map(task => Math.max(task.end, task.start + 1)), ...markers.map(marker => marker.day + 1), today === null ? -Infinity : today + 1);
  const axis = timeAxis(lo, hi, x1 - x0, label => measure(label, SMALL) + 12, scale);
  const toX = day => x0 + ((day - axis.from) / (axis.to - axis.from)) * (x1 - x0);
  const perDay = (x1 - x0) / (axis.to - axis.from);

  const markerRoom = markers.some(marker => marker.text) ? lineHeight : 0;
  const top = 2 + small + 6;
  const rowsTop = top + markerRoom;
  const rowsBottom = rowsTop + rows.length * rowHeight;
  const H = rowsBottom + 4;
  const parts = [];
  const rowY = new Map();

  // section bands and weekends
  rows.forEach((row, n) => {
    const y = rowsTop + n * rowHeight;
    if (row.task)
      rowY.set(row.task, y + rowHeight / 2);
    if (row.section) {
      const end = rows.findIndex((other, m) => m > n && other.section);
      const count = (end === -1 ? rows.length : end) - n;
      parts.push(`<rect class="dg-gantt-band ${sectionColor(row.section)}" data-dg-key="s${row.section.index}" x="0" y="${px(y)}" width="${W}" height="${px(count * rowHeight)}"/>`);
    }
  });
  if (skip && perDay >= 3) {
    for (let day = axis.from; day < axis.to; day++) {
      if (isWeekend(day))
        parts.push(`<rect class="dg-gantt-weekend" x="${px(toX(day))}" y="${px(rowsTop)}" width="${px(perDay)}" height="${px(rowsBottom - rowsTop)}"/>`);
    }
  }

  // ticks and grid
  for (const tick of axis.ticks) {
    const x = toX(tick.day);
    parts.push(`<line class="dg-chart-grid" x1="${px(x)}" y1="${px(rowsTop)}" x2="${px(x)}" y2="${px(rowsBottom)}"/>`);
  }
  for (const { label, x, anchor } of placeTickLabels(axis.ticks, toX, x0, W, text => measure(text, SMALL)))
    parts.push(`<text class="dg-chart-tick" x="${px(x)}" y="${px(top - 6)}" text-anchor="${anchor}" font-size="${px(small)}">${escapeHTML(label)}</text>`);
  parts.push(`<line class="dg-chart-axis" x1="${px(x0)}" y1="${px(rowsTop)}" x2="${px(x1)}" y2="${px(rowsTop)}"/>`);

  // labels
  rows.forEach((row, n) => {
    const y = rowsTop + n * rowHeight + rowHeight / 2 + fontSize * 0.35;
    if (row.section)
      parts.push(`<text class="dg-gantt-section ${sectionColor(row.section)}" data-dg-of="s${row.section.index}" x="4" y="${px(y)}">${escapeHTML(fitText(row.section.name, W - 8, measure))}</text>`);
    else
      parts.push(`<text class="dg-gantt-label" data-dg-of="t${row.task.index}" x="12" y="${px(y)}">${escapeHTML(fitText(row.task.text, labelWidth - 16, measure))}</text>`);
  });

  // dependencies: from the end of the earlier task to the start of the later one
  for (const task of tasks) {
    for (const id of task.after) {
      const other = tasks.find(candidate => candidate.id === id);
      if (!other)
        continue;
      const from = { x: toX(other.milestone ? other.start : other.end), y: rowY.get(other) };
      const to = { x: toX(task.start) - (task.milestone ? DIAMOND : 0), y: rowY.get(task) };
      const down = to.y > from.y ? 1 : -1;
      const path = to.x - from.x >= 12
        ? `M${px(from.x)},${px(from.y)}H${px(from.x + 6)}V${px(to.y)}H${px(to.x)}`
        : `M${px(from.x)},${px(from.y)}h6V${px(to.y - (down * rowHeight) / 2)}H${px(to.x - 8)}V${px(to.y)}H${px(to.x)}`;
      parts.push(`<g class="dg-gantt-dependency" data-dg-of="t${other.index} t${task.index}"><path d="${path}"/>`
        + `<path class="dg-gantt-arrow" d="M${px(to.x)},${px(to.y)}l${-ARROW},${-ARROW * 0.7}v${ARROW * 1.4}Z"/></g>`);
    }
  }

  // bars, milestones
  for (const task of tasks) {
    const y = rowY.get(task);
    const of = task.section ? ` data-dg-of="s${task.section.index}"` : '';
    const days = task.end - task.start;
    const tip = title([
      task.text,
      task.milestone ? formatDay(task.start) : `${formatDay(task.start)} – ${formatDay(task.end - 1)} (${days} d)`,
      task.progress !== null ? `${task.progress} %` : '',
      task.section?.name ?? '',
    ]);
    const cls = `${color(task)}`;
    if (task.milestone) {
      const x = toX(task.start);
      parts.push(`<g class="dg-gantt-milestone ${cls}" data-dg-key="t${task.index}"${of}>`
        + `<path d="M${px(x)},${px(y - DIAMOND)}L${px(x + DIAMOND)},${px(y)}L${px(x)},${px(y + DIAMOND)}L${px(x - DIAMOND)},${px(y)}Z"/>${tip}</g>`);
      continue;
    }
    const bx = toX(task.start);
    const bw = Math.max(2, toX(task.end) - bx);
    const by = y - barHeight / 2;
    const done = showProgress && task.progress !== null
      ? `<rect class="dg-gantt-progress" x="${px(bx)}" y="${px(by)}" width="${px((bw * task.progress) / 100)}" height="${barHeight}" rx="3"/>`
      : '';
    // inside the bar at its end, behind it when the bar is too short (an arrow may start there)
    const percentWidth = measure(`${task.progress} %`, SMALL) + 8;
    const inside = percentWidth <= bw;
    const percent = showProgress && task.progress !== null && (inside || percentWidth <= W - bx - bw)
      ? `<text class="dg-gantt-percent" x="${px(inside ? bx + bw - 4 : bx + bw + 4)}" y="${px(y + small * 0.35)}" text-anchor="${inside ? 'end' : 'start'}" font-size="${px(small)}">${task.progress} %</text>`
      : '';
    parts.push(`<g class="dg-gantt-task ${cls}" data-dg-key="t${task.index}"${of}>`
      + `<rect class="dg-gantt-bar" x="${px(bx)}" y="${px(by)}" width="${px(bw)}" height="${barHeight}" rx="3"/>${done}${percent}${tip}</g>`);
  }

  // markers and today: lines over the rows, the marker text above them
  for (const marker of markers) {
    const x = toX(marker.day);
    const anchor = x + measure(marker.text) / 2 > W ? 'end' : x - measure(marker.text) / 2 < x0 ? 'start' : 'middle';
    parts.push(`<g class="dg-gantt-marker"><line x1="${px(x)}" y1="${px(rowsTop - (marker.text ? 4 : 0))}" x2="${px(x)}" y2="${px(rowsBottom)}"/>`
      + (marker.text ? `<text x="${px(x)}" y="${px(rowsTop - 6)}" text-anchor="${anchor}">${escapeHTML(marker.text)}</text>` : '')
      + `${title([marker.text, formatDay(marker.day)])}</g>`);
  }
  if (today !== null) {
    const x = toX(today);
    parts.push(`<line class="dg-timeline-today" x1="${px(x)}" y1="${px(rowsTop)}" x2="${px(x)}" y2="${px(rowsBottom)}">${title([formatDay(today)])}</line>`);
  }
  return { svg: svgOf(W, H, parts), errors };
}

registerDiagramType({
  id: 'gantt',
  properties: [
    { name: 'scale', values: ['auto', ...TIME_SCALES] },
    { name: 'weekends', values: ['show', 'skip'] },
    { name: 'today', flag: true, hasValue: true, values: ['on'], valid: isTodayProp },
    { name: 'progress', values: ['on', 'off'] },
  ],
  render: renderGantt,
});
