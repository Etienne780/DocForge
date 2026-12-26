import { escapeHTML } from '@common/Common.js';
import { registerDiagramType, px, unquote } from './DiagramCore.js';

// ─── Sequence (```diagram:sequence) ───────────────────────────────────────────
// Calls between participants over time, one statement per line:
//   participant api "API Server"     a participant (id + shown name); else created on first use, in order
//   client -> api: GET /items        call          -->  reply (dashed)
//   client ->> api: event            async (open)  ->x  lost (cross), also -->> / -->x
//   api -> api: cache                call to itself
//   note left of a: text             note right of a / note over a / note over a, b
//   loop every 5 s / alt ok / else error / opt cached / end     frames around the lines between
// `\n` in a text breaks the line, `#` starts a comment line.
// Properties: numbered, mirror (participants also below), spacing=N (px between the lines).

const ID = '[\\w.]+';
const PARTICIPANT_REGEX = new RegExp(`^participant\\s+(${ID})(?:\\s+(?:as\\s+)?(.+))?$`, 'i');
const MESSAGE_REGEX = new RegExp(`^(${ID})\\s*(-->>|-->x|-->|->>|->x|->)\\s*(${ID})\\s*(?::\\s*(.*))?$`);
const NOTE_REGEX = new RegExp(`^note\\s+(left of|right of|over)\\s+(${ID})(?:\\s*,\\s*(${ID}))?\\s*:\\s*(.*)$`, 'i');
const BLOCK_REGEX = /^(loop|alt|opt)\b\s*(.*)$/i;
const ELSE_REGEX = /^else\b\s*(.*)$/i;
const END_REGEX = /^end$/i;

const BOX_PADDING = 12;
const MIN_BOX_WIDTH = 72;
const COLUMN_GAP = 28;      // between two participant boxes
const LABEL_MARGIN = 14;    // space left and right of a message text
const ARROW = 8;            // arrow head length
const SELF_WIDTH = 26;      // loop of a call to itself
const NOTE_PADDING = 7;
const NOTE_GAP = 10;        // note next to its lifeline
const FRAME_PADDING = 14;   // frame around the lifelines it covers (+ per nested frame)
const FRAME_NESTED = 8;
const LIFELINE_TAIL = 16;   // lifeline below the last line

/** Lines of a text (`\n` breaks it). */
const textLines = text => (text ? unquote(text).split('\\n').map(line => line.trim()) : []);

/**
 * @returns {{ participants: Object[], events: Object[], blocks: Object[], errors: Object[] }}
 *   events: { kind: 'message'|'note'|'start'|'else'|'end', line, ... } in order
 */
export function parseSequence(code) {
  const participants = [];
  const byId = new Map();
  const events = [];
  const blocks = [];
  const errors = [];
  const open = [];

  const participant = (id, line, name = null) => {
    if (!byId.has(id)) {
      const entry = { id, name: name ?? id, index: participants.length, line };
      participants.push(entry);
      byId.set(id, entry);
    }
    return byId.get(id);
  };

  code.split('\n').forEach((raw, i) => {
    const text = raw.trim();
    const line = i + 1;
    if (!text || text.startsWith('#'))
      return;

    let match = text.match(PARTICIPANT_REGEX);
    if (match) {
      if (byId.has(match[1]) && byId.get(match[1]).declared)
        errors.push({ line, key: 'seqParticipant', vars: { name: match[1] } });
      const entry = participant(match[1], line, match[2] ? unquote(match[2]) : null);
      if (match[2])
        entry.name = unquote(match[2]);
      entry.declared = true;
      return;
    }

    match = text.match(MESSAGE_REGEX);
    if (match) {
      const [, from, arrow, to, label] = match;
      events.push({
        kind: 'message',
        from: participant(from, line),
        to: participant(to, line),
        dashed: arrow.startsWith('--'),
        head: arrow.endsWith('>>') ? 'open' : arrow.endsWith('x') ? 'cross' : 'filled',
        lines: textLines(label),
        line,
      });
      return;
    }

    match = text.match(NOTE_REGEX);
    if (match) {
      const [, position, first, second, label] = match;
      const targets = [participant(first, line)];
      if (second)
        targets.push(participant(second, line));
      events.push({ kind: 'note', position: position.toLowerCase().split(' ')[0], targets, lines: textLines(label), line });
      return;
    }

    match = text.match(BLOCK_REGEX);
    if (match) {
      const block = { type: match[1].toLowerCase(), depth: open.length, nested: 0, line };
      blocks.push(block);
      open.forEach(outer => { outer.nested = Math.max(outer.nested, open.length - outer.depth); });
      open.push(block);
      events.push({ kind: 'start', block, lines: textLines(match[2]), line });
      return;
    }

    match = text.match(ELSE_REGEX);
    if (match) {
      const block = open[open.length - 1];
      if (block?.type !== 'alt')
        errors.push({ line, key: 'seqElse' });
      else
        events.push({ kind: 'else', block, lines: textLines(match[1]), line });
      return;
    }

    if (END_REGEX.test(text)) {
      const block = open.pop();
      if (!block)
        errors.push({ line, key: 'seqEnd' });
      else
        events.push({ kind: 'end', block, line });
      return;
    }

    errors.push({ line, key: 'seqLine' });
  });

  // frames left open end after the last line
  while (open.length) {
    const block = open.pop();
    errors.push({ line: block.line, key: 'seqUnclosed', vars: { type: block.type }, severity: 'warning' });
    events.push({ kind: 'end', block, line: 0 });
  }

  return { participants, events, blocks, errors };
}

// ─── Layout ───────────────────────────────────────────────────────────────────

/**
 * x of the lifelines: boxes next to each other, wider where a text needs the room
 * (message texts between their lifelines, notes and calls to itself beside one).
 */
function layoutColumns(participants, events, { measure, numberWidth }) {
  const boxWidths = participants.map(p => Math.max(MIN_BOX_WIDTH, measure(p.name) + BOX_PADDING * 2));
  const centers = [];
  participants.forEach((p, i) => {
    centers.push(i === 0 ? boxWidths[0] / 2 : centers[i - 1] + boxWidths[i - 1] / 2 + COLUMN_GAP + boxWidths[i] / 2);
  });

  const textWidth = lines => Math.max(0, ...lines.map(line => measure(line)));
  const needs = []; // { from, to, need }: centers[to] - centers[from] >= need
  let extraLeft = 0;
  let extraRight = 0;
  const last = participants.length - 1;

  for (const event of events) {
    if (event.kind === 'message') {
      const a = event.from.index;
      const b = event.to.index;
      const width = textWidth(event.lines) + (event.number ? numberWidth : 0);
      if (a === b) {
        const need = SELF_WIDTH + width + LABEL_MARGIN;
        if (a < last)
          needs.push({ from: a, to: a + 1, need });
        else
          extraRight = Math.max(extraRight, need - boxWidths[a] / 2);
      } else {
        needs.push({ from: Math.min(a, b), to: Math.max(a, b), need: width + LABEL_MARGIN * 2 + ARROW });
      }
    } else if (event.kind === 'note') {
      const width = textWidth(event.lines) + NOTE_PADDING * 2;
      const [first, second] = event.targets.map(t => t.index);
      if (event.position === 'over' && second != null && second !== first) {
        needs.push({ from: Math.min(first, second), to: Math.max(first, second), need: width - NOTE_GAP * 2 });
      } else if (event.position === 'right') {
        if (first < last)
          needs.push({ from: first, to: first + 1, need: width + NOTE_GAP * 2 });
        else
          extraRight = Math.max(extraRight, width + NOTE_GAP - boxWidths[first] / 2);
      } else if (event.position === 'left') {
        if (first > 0)
          needs.push({ from: first - 1, to: first, need: width + NOTE_GAP * 2 });
        else
          extraLeft = Math.max(extraLeft, width + NOTE_GAP - boxWidths[first] / 2);
      }
    }
  }

  // short spans first, a wider span pushes everything right of it
  needs.sort((x, y) => (x.to - x.from) - (y.to - y.from));
  for (let pass = 0; pass < 2; pass++) {
    for (const { from, to, need } of needs) {
      const missing = need - (centers[to] - centers[from]);
      if (missing > 0) {
        for (let i = to; i < centers.length; i++)
          centers[i] += missing;
      }
    }
  }

  return { centers, boxWidths, extraLeft: Math.max(0, extraLeft), extraRight: Math.max(0, extraRight) };
}

// ─── Render ───────────────────────────────────────────────────────────────────

function renderSequence(code, props, env) {
  const { participants, events, errors } = parseSequence(code);
  if (!participants.length) {
    if (!errors.length)
      errors.push({ line: 0, key: 'seqEmpty', severity: 'warning' });
    return { svg: null, errors };
  }

  const { fontSize, measure } = env;
  const lineHeight = Math.round(fontSize * 1.3);
  const boxHeight = Math.round(fontSize * 2.4);
  const spacing = /^\d+$/.test(props.spacing ?? '') ? Number(props.spacing) : Math.round(fontSize * 1.1);
  const selfHeight = Math.round(fontSize * 1.5);
  const tabHeight = Math.round(fontSize * 1.6);

  let number = 0;
  if (props.numbered) {
    for (const event of events) {
      if (event.kind === 'message')
        event.number = ++number;
    }
  }
  const numberWidth = measure(`${number}. `);

  const columns = layoutColumns(participants, events, { measure, numberWidth });
  const { boxWidths } = columns;
  const offset = columns.extraLeft;
  const x = i => columns.centers[i] + offset;

  // ─── vertical pass: y of every event ───
  let y = boxHeight + spacing;
  for (const event of events) {
    if (event.kind === 'message') {
      y += spacing;
      event.textTop = y;
      y += event.lines.length * lineHeight + 3;
      event.y = y;
      if (event.from === event.to)
        y += selfHeight;
    } else if (event.kind === 'note') {
      y += spacing;
      event.y = y;
      event.height = event.lines.length * lineHeight + NOTE_PADDING * 2;
      y += event.height;
    } else if (event.kind === 'start') {
      y += spacing;
      event.block.top = y;
      y += tabHeight;
    } else if (event.kind === 'else') {
      y += spacing;
      event.y = y;
      y += event.lines.length ? tabHeight : spacing;
    } else {
      y += spacing;
      event.block.bottom = y;
    }
  }
  const lifelineEnd = y + spacing + LIFELINE_TAIL;
  const mirrorTop = lifelineEnd;
  const H = Math.ceil((props.mirror ? mirrorTop + boxHeight : lifelineEnd) + 1);

  // ─── frames: the lifelines of what is inside, wider for every frame in it ───
  const stack = [];
  for (const event of events) {
    if (event.kind === 'start') {
      event.block.columns = new Set();
      event.block.selfRight = 0;
      stack.push(event.block);
    } else if (event.kind === 'end') {
      stack.pop();
    } else if (event.kind === 'message' || event.kind === 'note') {
      const indices = event.kind === 'message' ? [event.from.index, event.to.index] : event.targets.map(t => t.index);
      for (const block of stack) {
        indices.forEach(i => block.columns.add(i));
        if (event.kind === 'message' && event.from === event.to)
          block.selfRight = Math.max(block.selfRight, SELF_WIDTH + measure(event.lines[0] ?? '') + LABEL_MARGIN);
      }
    }
  }

  const backParts = [];
  const parts = [];
  let minX = 0;
  let maxX = x(participants.length - 1) + boxWidths[participants.length - 1] / 2 + columns.extraRight;

  for (const event of events) {
    if (event.kind !== 'start')
      continue;
    const block = event.block;
    const cols = block.columns.size ? [...block.columns] : participants.map(p => p.index);
    const lo = Math.min(...cols);
    const hi = Math.max(...cols);
    const pad = FRAME_PADDING + block.nested * FRAME_NESTED;
    const label = block.type;
    const labelWidth = measure(label) + 16;
    const condition = event.lines.length ? `[${event.lines.join(' ')}]` : '';
    const left = x(lo) - pad;
    const right = Math.max(x(hi) + pad + (block.columns.has(hi) ? block.selfRight : 0), left + labelWidth + measure(condition) + 20);
    minX = Math.min(minX, left);
    maxX = Math.max(maxX, right);
    block.left = left;
    block.right = right;

    const tab = `M${px(left)} ${px(block.top)} h${px(labelWidth)} v${px(tabHeight - 6)} l-6 6 h${px(-labelWidth + 6)} z`;
    backParts.push(`<g class="dg-seq-block">`
      + `<rect class="dg-seq-frame" x="${px(left)}" y="${px(block.top)}" width="${px(right - left)}" height="${px(block.bottom - block.top)}"/>`
      + `<path class="dg-seq-tab" d="${tab}"/>`
      + `<text class="dg-seq-block-type" x="${px(left + 8)}" y="${px(block.top + tabHeight / 2 + fontSize * 0.35)}">${escapeHTML(label)}</text>`
      + (condition ? `<text class="dg-seq-block-text" x="${px(left + labelWidth + 8)}" y="${px(block.top + tabHeight / 2 + fontSize * 0.35)}">${escapeHTML(condition)}</text>` : '')
      + `</g>`);
  }
  for (const event of events) {
    if (event.kind !== 'else')
      continue;
    const { left, right } = event.block;
    const condition = event.lines.length ? `[${event.lines.join(' ')}]` : '';
    backParts.push(`<g class="dg-seq-block">`
      + `<line class="dg-seq-else" x1="${px(left)}" y1="${px(event.y)}" x2="${px(right)}" y2="${px(event.y)}"/>`
      + (condition ? `<text class="dg-seq-block-text" x="${px(left + 8)}" y="${px(event.y + tabHeight / 2 + fontSize * 0.35)}">${escapeHTML(condition)}</text>` : '')
      + `</g>`);
  }

  // ─── participants and lifelines ───
  const box = (p, top) => {
    const left = x(p.index) - boxWidths[p.index] / 2;
    const title = p.name !== p.id ? `<title>${escapeHTML(p.id)}</title>` : '';
    return `<g class="dg-seq-participant" data-dg-key="p${p.index}">${title}`
      + `<rect x="${px(left)}" y="${px(top)}" width="${px(boxWidths[p.index])}" height="${boxHeight}" rx="4"/>`
      + `<text x="${px(x(p.index))}" y="${px(top + boxHeight / 2 + fontSize * 0.35)}">${escapeHTML(p.name)}</text></g>`;
  };
  for (const p of participants) {
    backParts.push(`<line class="dg-seq-lifeline" data-dg-key="p${p.index}" x1="${px(x(p.index))}" y1="${boxHeight}" x2="${px(x(p.index))}" y2="${px(lifelineEnd)}"/>`);
    parts.push(box(p, 0));
    if (props.mirror)
      parts.push(box(p, mirrorTop));
  }

  // ─── notes ───
  for (const event of events) {
    if (event.kind !== 'note')
      continue;
    const width = Math.max(...event.lines.map(line => measure(line)), 0) + NOTE_PADDING * 2;
    const [first, second] = event.targets.map(t => t.index);
    let left;
    let noteWidth = width;
    if (event.position === 'over' && second != null && second !== first) {
      const lo = x(Math.min(first, second)) - NOTE_GAP;
      const hi = x(Math.max(first, second)) + NOTE_GAP;
      noteWidth = Math.max(width, hi - lo);
      left = (lo + hi) / 2 - noteWidth / 2;
    } else if (event.position === 'over') {
      left = x(first) - width / 2;
    } else if (event.position === 'right') {
      left = x(first) + NOTE_GAP;
    } else {
      left = x(first) - NOTE_GAP - width;
    }
    minX = Math.min(minX, left);
    maxX = Math.max(maxX, left + noteWidth);
    const of = event.targets.map(t => `p${t.index}`).join(' ');
    const texts = event.lines.map((line, i) =>
      `<text x="${px(left + NOTE_PADDING)}" y="${px(event.y + NOTE_PADDING + i * lineHeight + fontSize * 0.95)}">${escapeHTML(line)}</text>`).join('');
    parts.push(`<g class="dg-seq-note" data-dg-of="${of}"><rect x="${px(left)}" y="${px(event.y)}" width="${px(noteWidth)}" height="${px(event.height)}" rx="3"/>${texts}</g>`);
  }

  // ─── messages ───
  events.forEach((event, i) => {
    if (event.kind !== 'message')
      return;
    const a = x(event.from.index);
    const b = x(event.to.index);
    const lines = event.number ? [`${event.number}. ${event.lines[0] ?? ''}`, ...event.lines.slice(1)] : event.lines;
    const classes = `dg-seq-msg${event.dashed ? ' dg-seq-msg--dashed' : ''}`;
    const of = `p${event.from.index} p${event.to.index}`;
    let body;
    let texts;
    if (a === b) {
      const bottom = event.y + selfHeight;
      const path = `M${px(a)} ${px(event.y)} h${SELF_WIDTH} V${px(bottom)} H${px(a + ARROW)}`;
      body = `<path class="dg-seq-hit" d="${path}"/><path class="dg-seq-line" d="${path}"/>`
        + arrowHead(a, bottom, -1, event.head);
      texts = lines.map((line, n) =>
        `<text class="dg-seq-msg-text dg-seq-msg-text--self" x="${px(a + 6)}" y="${px(event.textTop + n * lineHeight + fontSize * 0.95)}">${escapeHTML(line)}</text>`).join('');
      maxX = Math.max(maxX, a + SELF_WIDTH + Math.max(0, ...lines.map(l => measure(l))) + 6);
    } else {
      const dir = b > a ? 1 : -1;
      body = `<line class="dg-seq-hit" x1="${px(a)}" y1="${px(event.y)}" x2="${px(b)}" y2="${px(event.y)}"/>`
        + `<line class="dg-seq-line" x1="${px(a)}" y1="${px(event.y)}" x2="${px(b - dir * (event.head === 'filled' ? ARROW - 1 : 1))}" y2="${px(event.y)}"/>`
        + arrowHead(b, event.y, dir, event.head);
      texts = lines.map((line, n) =>
        `<text class="dg-seq-msg-text" x="${px((a + b) / 2)}" y="${px(event.textTop + n * lineHeight + fontSize * 0.95)}">${escapeHTML(line)}</text>`).join('');
    }
    parts.push(`<g class="${classes}" data-dg-key="m${i}" data-dg-of="${of}">${body}${texts}</g>`);
  });

  // everything moved right if notes / frames reach left of 0
  const shift = minX < 0 ? -minX + 1 : 1;
  const W = Math.ceil(maxX + shift + 1);
  const content = [...backParts, ...parts].join('');
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><g transform="translate(${px(shift)} 0)">${content}</g></svg>`,
    errors,
  };
}

/** Arrow head at (x, y) pointing in dir (1 right, -1 left). */
function arrowHead(x, y, dir, head) {
  const back = x - dir * ARROW;
  if (head === 'filled')
    return `<path class="dg-seq-head" d="M${px(x)} ${px(y)} L${px(back)} ${px(y - 4)} L${px(back)} ${px(y + 4)} z"/>`;
  if (head === 'open')
    return `<path class="dg-seq-head-open" d="M${px(back)} ${px(y - 4.5)} L${px(x)} ${px(y)} L${px(back)} ${px(y + 4.5)}"/>`;
  const c = x - dir * 5;
  return `<path class="dg-seq-head-open" d="M${px(c - 4)} ${px(y - 4)} L${px(c + 4)} ${px(y + 4)} M${px(c - 4)} ${px(y + 4)} L${px(c + 4)} ${px(y - 4)}"/>`;
}

registerDiagramType({
  id: 'sequence',
  properties: [
    { name: 'numbered' },
    { name: 'mirror' },
    { name: 'spacing', hasValue: true, values: ['8', '12', '16', '24'], valid: value => /^\d+$/.test(value) },
  ],
  render: renderSequence,
});
