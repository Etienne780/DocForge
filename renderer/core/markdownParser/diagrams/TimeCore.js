// ─── Shared time axis of the time diagrams (timeline, gantt) ──────────────────
// Dates are whole days (UTC day numbers), written as YYYY, YYYY-MM or YYYY-MM-DD: a date stands for its
// whole period (a month, a year). Axis labels are short English like the rest of the diagram text.

/** A date as written (regex source, no groups). */
export const DATE = '\\d{4}(?:-\\d{1,2}(?:-\\d{1,2})?)?';
export const TIME_SCALES = Object.freeze(['day', 'week', 'month', 'year']);

const DAY_MS = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// steps of the axis ticks, finest first (days per unit roughly, to skip ones with far too many ticks)
const STEPS = [
  ['day', 1], ['day', 2], ['week', 1], ['week', 2], ['month', 1], ['month', 2], ['month', 3], ['month', 6],
  ['year', 1], ['year', 2], ['year', 5], ['year', 10], ['year', 25], ['year', 50], ['year', 100],
];
const UNIT_DAYS = { day: 1, week: 7, month: 30.44, year: 365.25 };

export const dayOf = (y, m = 1, d = 1) => Math.round(Date.UTC(y, m - 1, d) / DAY_MS);

/** First day after the last date that can be written (9999-12-31). */
export const MAX_DAY = dayOf(10000);

/** @returns {{ y: number, m: number, d: number, weekday: number }} weekday 0 = Monday */
export function dateOf(day) {
  const date = new Date(day * DAY_MS);
  return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate(), weekday: (date.getUTCDay() + 6) % 7 };
}

/**
 * @param {string} text - YYYY, YYYY-MM or YYYY-MM-DD
 * @returns {{ start: number, end: number, precision: 'year'|'month'|'day' }|null} end: first day after the period
 */
export function parseDate(text) {
  const match = String(text ?? '').trim().match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/);
  if (!match)
    return null;
  const y = Number(match[1]);
  const m = match[2] === undefined ? null : Number(match[2]);
  const d = match[3] === undefined ? null : Number(match[3]);
  if (m !== null && (m < 1 || m > 12))
    return null;
  if (d !== null) {
    const start = dayOf(y, m, d);
    return dateOf(start).d === d ? { start, end: start + 1, precision: 'day' } : null;
  }
  if (m !== null)
    return { start: dayOf(y, m), end: dayOf(y, m + 1), precision: 'month' };
  return { start: dayOf(y), end: dayOf(y + 1), precision: 'year' };
}

/** Day as text: 15 Jan 2026 / Jan 2026 / 2026. */
export function formatDay(day, precision = 'day') {
  const { y, m, d } = dateOf(day);
  if (precision === 'year')
    return String(y);
  return precision === 'month' ? `${MONTHS[m - 1]} ${y}` : `${d} ${MONTHS[m - 1]} ${y}`;
}

/** The local date of today. */
export function todayDay() {
  const now = new Date();
  return dayOf(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** `today` property: alone / `on` = today, a date = that day. @returns {number|null} */
export function todayProp(value) {
  if (value === true || value === 'on')
    return todayDay();
  return parseDate(value)?.start ?? null;
}

/** Valid value of `today` (PropertyDef.valid). */
export const isTodayProp = value => value === 'on' || parseDate(value) !== null;

function _monthIndex(day) {
  const { y, m } = dateOf(day);
  return y * 12 + m - 1;
}

const _dayOfMonthIndex = index => dayOf(Math.floor(index / 12), (index % 12) + 1);
const _floorStep = (value, step) => Math.floor(value / step) * step;

/** Start of the step that contains `day`. */
function _floor(day, unit, step) {
  if (unit === 'day')
    return _floorStep(day, step);
  if (unit === 'week') {
    const monday = day - dateOf(day).weekday;
    // weeks counted from a Monday (1970-01-05)
    return 4 + _floorStep(monday - 4, 7 * step);
  }
  if (unit === 'month')
    return _dayOfMonthIndex(_floorStep(_monthIndex(day), step));
  return dayOf(_floorStep(dateOf(day).y, step));
}

function _add(day, unit, step) {
  if (unit === 'day')
    return day + step;
  if (unit === 'week')
    return day + 7 * step;
  if (unit === 'month')
    return _dayOfMonthIndex(_monthIndex(day) + step);
  return dayOf(dateOf(day).y + step);
}

function _label(day, unit, first) {
  const { y, m, d } = dateOf(day);
  if (unit === 'year')
    return String(y);
  if (unit === 'month')
    return m === 1 || first ? `${MONTHS[m - 1]} ${y}` : MONTHS[m - 1];
  return `${d} ${MONTHS[m - 1]}`;
}

/**
 * Time axis from `lo` to `hi` (days, hi exclusive), widened to whole steps.
 * @param {number} length - px of the axis
 * @param {(label: string) => number} space - px a tick needs (label width or height plus a gap)
 * @param {string} [scale] - one of TIME_SCALES, else the finest step that fits
 * @returns {{ from: number, to: number, unit: string, ticks: { day: number, label: string }[] }}
 */
export function timeAxis(lo, hi, length, space, scale = 'auto') {
  if (!(hi > lo))
    hi = lo + 1;
  // a chosen scale: a tick per unit, only every n-th labeled (far too many ticks: the finest that fits)
  if (TIME_SCALES.includes(scale) && (hi - lo) / UNIT_DAYS[scale] <= length / 3)
    return _unitAxis(lo, hi, length, space, scale);
  let axis = null;
  for (const [i, [unit, step]] of STEPS.entries()) {
    // far too many ticks for the length: not even worth trying (the coarsest step always)
    if ((hi - lo) / (UNIT_DAYS[unit] * step) > length / 4 && i < STEPS.length - 1)
      continue;
    const from = _floor(lo, unit, step);
    let to = from;
    const ticks = [];
    while (to < hi) {
      ticks.push({ day: to, label: _label(to, unit, !ticks.length) });
      to = _add(to, unit, step);
    }
    ticks.push({ day: to, label: _label(to, unit, false) });
    axis = { from, to, unit, ticks };
    const perDay = length / (to - from);
    const fits = ticks.every((tick, i) => i === 0 || (tick.day - ticks[i - 1].day) * perDay >= Math.max(space(tick.label), space(ticks[i - 1].label)));
    if (fits)
      break;
  }
  return axis;
}

/**
 * Labels of ticks along a horizontal axis: kept inside [min, max] (anchor start / end at the edges), a label that
 * would overlap the one before it is left out.
 * @param {(label: string) => number} width
 * @returns {{ label: string, x: number, anchor: 'start'|'middle'|'end' }[]}
 */
export function placeTickLabels(ticks, toX, min, max, width) {
  const placed = [];
  let right = -Infinity;
  for (const tick of ticks) {
    if (!tick.label)
      continue;
    const x = toX(tick.day);
    const w = width(tick.label);
    const anchor = x - w / 2 < min ? 'start' : x + w / 2 > max ? 'end' : 'middle';
    const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
    if (left < right + 4)
      continue;
    right = left + w;
    placed.push({ label: tick.label, x, anchor });
  }
  return placed;
}

/** Axis with a tick per unit, labels on every n-th tick so they fit. */
function _unitAxis(lo, hi, length, space, unit) {
  const from = _floor(lo, unit, 1);
  const ticks = [];
  let to = from;
  while (to < hi) {
    ticks.push({ day: to, label: _label(to, unit, !ticks.length) });
    to = _add(to, unit, 1);
  }
  ticks.push({ day: to, label: _label(to, unit, false) });
  const perDay = length / (to - from);
  const widest = Math.max(...ticks.map(tick => space(tick.label)));
  const gap = Math.min(...ticks.slice(1).map((tick, i) => tick.day - ticks[i].day)) * perDay;
  const every = Math.max(1, Math.ceil(widest / Math.max(gap, 1)));
  return { from, to, unit, ticks: ticks.map((tick, i) => (i % every ? { ...tick, label: '' } : tick)) };
}
