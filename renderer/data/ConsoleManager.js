import { eventBus } from '@core/EventBus.js';
import { getOpenProject } from '@data/ProjectManager.js';

// Content of the console (DocConsole) for the open project. It is filled only by events:
//   console:problems { source, nodeId, items } - what is wrong with an entry right now. Replaces the
//     last list of the same source and entry, so a fixed problem goes away by itself ([] = none).
//   console:message { severity, message, link? } - something that happened once, stays until cleared.
// Every change emits console:change. Another project starts with an empty console.

export const CONSOLE_SEVERITIES = Object.freeze(['error', 'warning', 'info']);

/** The oldest messages go first. */
const MAX_MESSAGES = 200;

/**
 * @typedef {Object} ConsoleLink
 * @property {string} nodeId
 * @property {number} [line] - 1-based line in the entry
 */

/**
 * @typedef {Object} ConsoleProblem
 * @property {'error'|'warning'|'info'} severity
 * @property {string} message - UI text, no HTML
 * @property {number} [line]  - 1-based line in the entry
 */

/**
 * @typedef {Object} ConsoleMessage
 * @property {'error'|'warning'|'info'} severity
 * @property {string} message - UI text, no HTML
 * @property {number} time
 * @property {ConsoleLink|null} link
 */

/** @type {Map<string, Map<string, ConsoleProblem[]>>} nodeId -> source -> problems */
const _problems = new Map();
/** @type {ConsoleMessage[]} */
let _messages = [];
let _project = null;

const _change = () => eventBus.emit('console:change', {});

const _severity = value => (CONSOLE_SEVERITIES.includes(value) ? value : 'info');

export function initConsole() {
  eventBus.on('session:change:openProject', () => {
    if (getOpenProject() === _project)
      return;
    _project = getOpenProject();
    _problems.clear();
    _messages = [];
    _change();
  });

  eventBus.on('console:problems', ({ source, nodeId, items = [] }) => {
    const sources = _problems.get(nodeId) ?? new Map();
    if (!items.length && !sources.has(source))
      return;

    if (items.length)
      sources.set(source, items.map(item => ({ ...item, severity: _severity(item.severity) })));
    else
      sources.delete(source);

    if (sources.size)
      _problems.set(nodeId, sources);
    else
      _problems.delete(nodeId);
    _change();
  });

  eventBus.on('console:message', ({ severity, message, link = null }) => {
    _messages.push({ severity: _severity(severity), message, link, time: Date.now() });
    _messages = _messages.slice(-MAX_MESSAGES);
    _change();
  });
}

/**
 * Problems of an entry of all sources, sorted by line.
 * @param {string} nodeId
 * @returns {ConsoleProblem[]}
 */
export function getConsoleProblems(nodeId) {
  return [...(_problems.get(nodeId)?.values() ?? [])].flat()
    .sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
}

/** @returns {ConsoleMessage[]} oldest first */
export function getConsoleMessages() {
  return _messages;
}

export function clearConsoleMessages() {
  if (!_messages.length)
    return;
  _messages = [];
  _change();
}
