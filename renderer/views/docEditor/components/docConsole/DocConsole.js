import { copyText } from '@core/Clipboard.js';
import { Component } from '@core/Component.js';
import { eventBus } from '@core/EventBus.js';
import { ResizeController } from '@core/ResizeController.js';
import { session } from '@core/SessionState.js';
import { state } from '@core/State.js';
import { t, getUiLanguage } from '@core/i18n/I18n.js';
import { debounce, escapeHTML } from '@common/Common.js';
import { openMenu } from '@common/MenuManager.js';
import { CONSOLE_SEVERITIES, clearConsoleMessages, getConsoleMessages, getConsoleProblems } from '@data/ConsoleManager.js';
import { startProblemChecks } from '@data/ProblemCheck.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { getChevronRightIcon, getErrorIcon, getInfoIcon, getTrashIcon, getWarningIcon } from '@ui/Icon.js';

const BAR_HEIGHT = 28;
const MIN_HEIGHT = 120;
/** Height that always stays for the editor and the preview (also in DocConsole.css). */
const EDITOR_MIN_HEIGHT = 160;

const SEVERITY_ICONS = { error: getErrorIcon, warning: getWarningIcon, info: getInfoIcon };

/**
 * DocConsole - bar below the editor and the preview with the number of problems, pulled or clicked
 * open it lists them (@data/ConsoleManager.js) with a link to their entry and line.
 */
export default class DocConsole extends Component {

  onLoad() {
    /** 'entry' (the open one) or 'project' */
    this._scope = 'project';
    /** @type {string|null} only this severity, null: all */
    this._severity = null;

    this.element('clear').innerHTML = getTrashIcon();
    this.element('toggle_open').innerHTML = getChevronRightIcon();

    this._resize = new ResizeController(this.container, {
      direction: 'top',
      stateName: 'docConsoleHeight',
      initialSize: 200,
      minSize: MIN_HEIGHT,
      maxSize: () => {
        const available = this.container.parentElement?.clientHeight;
        return available ? available - EDITOR_MIN_HEIGHT : Infinity;
      },
      collapsedSize: BAR_HEIGHT,
      keepRatio: false,
      onCollapse: collapsed => {
        state.set('docConsoleOpen', !collapsed);
        this._updateOpen();
      },
    });
    this._resize.setCollapsed(!state.get('docConsoleOpen'));
    this._updateOpen();

    this.element('bar').addEventListener('click', event => this._handleBarClick(event));
    this.element('list').addEventListener('click', event => {
      const row = event.target.closest('[data-node-id]');
      if (row)
        eventBus.emit('editor:open-node', { nodeId: row.dataset.nodeId, line: Number(row.dataset.line) || null });
    });
    this.element('list').addEventListener('contextmenu', event => this._openContextMenu(event));

    this._renderDebounced = debounce(() => this._render(), 50);
    [
      'console:change',
      'session:change:activeNodeId',
      'session:change:openProject:tabs',
      'session:change:openProject:tabs:name',
      'session:change:openProject:tabs:nodes',
      'session:change:openProject:tabs:nodes:name',
    ].forEach(event => this.subscribe(event, this._renderDebounced));
    this.subscribe('console:open', ({ scope }) => this._open({ scope }));
    this.subscribe('state:change:docConsoleOpen', ({ value }) => this._resize.setCollapsed(!value));
    this.subscribe('layout:reset', () => {
      this._resize.reset();
      this._resize.setCollapsed(true);
    });

    this._render();
    this._stopChecks = startProblemChecks();
  }

  onDestroy() {
    this._stopChecks();
    this._renderDebounced.cancel();
    this._resize.destroy();
  }

  // ─── Bar ──────────────────────────────────────────────────────────────────

  _handleBarClick(event) {
    const severity = event.target.closest('[data-console-severity]')?.dataset.consoleSeverity;
    const scope = event.target.closest('[data-console-scope]')?.dataset.consoleScope;

    if (severity) {
      const isOnlyShown = !this._resize.isCollapsed() && this._severity === severity;
      this._open({ severity: isOnlyShown ? null : severity });
    } else if (scope) {
      this._open({ scope, severity: this._severity });
    } else if (this.element('clear').contains(event.target)) {
      clearConsoleMessages();
    } else if (this._resize.isCollapsed()) {
      this._open();
    } else if (this.element('toggle_open').contains(event.target)) {
      this._resize.setCollapsed(true);
    }
  }

  /** Opens the console (if needed) with these filters. */
  _open({ scope = this._scope, severity = null } = {}) {
    this._scope = scope;
    this._severity = severity;
    this._resize.setCollapsed(false);
    this._render();
  }

  _updateOpen() {
    const open = !this._resize || !this._resize.isCollapsed();
    if (!open)
      this._severity = null;
    this.element('console').classList.toggle('doc-console--open', open);

    const toggle = this.element('toggle_open');
    const label = t(open ? 'console.hide' : 'console.show');
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('aria-expanded', String(open));
  }

  // ─── Content ──────────────────────────────────────────────────────────────

  /** Problems in the order of the entries, then the messages (newest last). */
  _getItems() {
    const activeNodeId = session.get('activeNodeId');
    const entries = new Map();
    const items = [];

    const walk = (nodes, path) => nodes?.forEach(node => {
      const nodePath = [...path, node.name];
      entries.set(node.id, { name: node.name, path: nodePath.join(' / ') });
      if (this._scope === 'project' || node.id === activeNodeId) {
        for (const problem of getConsoleProblems(node.id))
          items.push({ ...problem, nodeId: node.id });
      }
      walk(node.children, nodePath);
    });
    getOpenProject()?.tabs?.forEach(tab => walk(tab.nodes, [tab.name]));

    for (const { link, ...message } of getConsoleMessages()) {
      if (this._scope === 'project' || !link || link.nodeId === activeNodeId)
        items.push({ ...message, nodeId: link?.nodeId, line: link?.line });
    }
    // a deleted entry can't be opened anymore
    return items.map(item => ({ ...item, entry: entries.get(item.nodeId) ?? null }));
  }

  _render() {
    const items = this._getItems();

    for (const severity of CONSOLE_SEVERITIES) {
      const count = items.filter(item => item.severity === severity).length;
      const button = this.query(`[data-console-severity="${severity}"]`);
      button.innerHTML = `${SEVERITY_ICONS[severity]()}<span>${count}</span>`;
      button.classList.toggle('doc-console__count--empty', !count);
      button.classList.toggle('doc-console__count--active', this._severity === severity);
      button.setAttribute('aria-pressed', String(this._severity === severity));
    }
    this.queryAll('[data-console-scope]').forEach(button => {
      const active = button.dataset.consoleScope === this._scope;
      button.classList.toggle('doc-console__scope--active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    this.element('clear').classList.toggle('hidden', !getConsoleMessages().length);

    const shown = items.filter(item => !this._severity || item.severity === this._severity);
    // what the context menu copies (the rows know their index)
    this._shown = shown;
    const html = shown.map(_buildRow).join('')
      || `<div class="list-message">${escapeHTML(t('console.empty'))}</div>`;
    // unchanged: keeps the focus and the scroll position
    if (html !== this._listHtml) {
      this._listHtml = html;
      this.element('list').innerHTML = html;
    }
  }

  // ─── Context menu ─────────────────────────────────────────────────────────

  /** Right click on a row: copy it, go to its place; anywhere in the list: copy all shown rows. */
  _openContextMenu(event) {
    event.preventDefault();
    const row = event.target.closest('[data-console-index]');
    const item = row ? this._shown?.[Number(row.dataset.consoleIndex)] : null;
    // opened by keyboard (context menu key): at the row instead of the cursor
    const rect = (row ?? this.element('list')).getBoundingClientRect();
    const position = event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : { x: rect.left + 16, y: rect.bottom };

    const items = [];
    if (item) {
      items.push(
        { name: t('console.menu.copy'), action: () => _copy([item], t('console.copied')) },
        {
          name: t('console.menu.goTo'),
          disabled: !item.entry,
          action: () => eventBus.emit('editor:open-node', { nodeId: item.nodeId, line: Number(item.line) || null }),
        },
        { divider: true },
      );
    }
    items.push({
      name: t('console.menu.copyAll'),
      disabled: !this._shown?.length,
      action: () => _copy(this._shown, t('console.copiedAll', { count: this._shown.length })),
    });
    openMenu(items, position);
  }
}

/** One line per item: severity, message, place (entry path and line), time of a message. */
function _itemText({ severity, message, entry, line, time }) {
  const place = entry ? [entry.path, line ? t('console.line', { line }) : null].filter(Boolean).join(', ') : '';
  const clock = time ? new Date(time).toLocaleTimeString(getUiLanguage(), { timeStyle: 'short' }) : '';
  return [clock, `${t(`console.severity.${severity}`)}: ${message}`, place && `(${place})`].filter(Boolean).join(' ');
}

function _copy(items, done) {
  copyText(items.map(_itemText).join('\n'), done);
}

function _buildRow({ severity, message, entry, nodeId, line, time }, index) {
  const content = `<span class="doc-console__icon doc-console__icon--${severity}">${SEVERITY_ICONS[severity]()}</span>
    <span class="doc-console__message">${escapeHTML(message)}</span>`;
  const timeText = time
    ? `<span class="doc-console__time">${escapeHTML(new Date(time).toLocaleTimeString(getUiLanguage(), { timeStyle: 'short' }))}</span>`
    : '';
  if (!entry)
    return `<div class="doc-console__row" data-console-index="${index}">${content}${timeText}</div>`;

  const place = line ? `${entry.name} : ${line}` : entry.name;
  return `<button type="button" class="doc-console__row doc-console__row--link" data-console-index="${index}" data-node-id="${escapeHTML(nodeId)}" data-line="${Number(line) || ''}">
    ${content}<span class="doc-console__place" title="${escapeHTML(entry.path)}">${escapeHTML(place)}</span>${timeText}</button>`;
}
