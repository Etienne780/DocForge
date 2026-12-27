import { buildDoneModal, openModal, closeModal, isModalOpen } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { getProjectStatistics } from '@data/ProjectStatistics.js';
import { applyTreeDepth } from '@common/UIUtils.js';
import { escapeHTML, formatTimeString } from '@common/Common.js';
import { t, getUiLanguage } from '@core/i18n/I18n.js';

const tx = key => escapeHTML(t(`projectModals.statistics.${key}`));

/** Columns; `compare` sorts the entries of all tabs, null: tree order grouped by tab. */
const COLUMNS = [
  { id: 'entry', compare: null },
  { id: 'words', compare: (a, b) => b.words - a.words },
  { id: 'lastChanged', compare: (a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0) },
];

/**
 * Words and last change of every entry and tab of the open project, a click opens the entry.
 * Event `show:modal:projectStatistics`.
 */
export function buildProjectStatisticsModal() {
  let sortId = 'entry';
  const collapsedTabs = new Set();

  const modal = buildDoneModal('application-project_statistics-modal', {
    title: t('projectModals.statistics.title'),
    doneLabel: t('common.close'),
    wide: 'l',
    bodyHTML: '<div class="project-statistics" data-statistics></div>',
  });
  const container = modal.querySelector('[data-statistics]');

  const render = () => {
    const project = getOpenProject();
    if (!project) {
      closeModal(modal);
      return;
    }
    const scrollTop = container.querySelector('.project-statistics__table')?.scrollTop ?? 0;
    container.innerHTML = _buildHTML(getProjectStatistics(project), sortId, collapsedTabs);
    applyTreeDepth(container);
    container.querySelector('.project-statistics__table').scrollTop = scrollTop;
  };

  container.addEventListener('click', event => {
    const column = event.target.closest('[data-sort]');
    if (column) {
      sortId = column.dataset.sort;
      render();
      container.querySelector('.project-statistics__table').scrollTop = 0;
      container.querySelector(`[data-sort="${sortId}"]`).focus();
      return;
    }

    const tab = event.target.closest('[data-toggle-tab]');
    if (tab) {
      const tabId = tab.dataset.toggleTab;
      if (!collapsedTabs.delete(tabId))
        collapsedTabs.add(tabId);
      render();
      container.querySelector(`[data-toggle-tab="${CSS.escape(tabId)}"]`)?.focus();
      return;
    }

    const row = event.target.closest('[data-open-node]');
    if (row) {
      closeModal(modal);
      eventBus.emit('editor:open-node', { nodeId: row.dataset.openNode });
    }
  });

  // undo / redo and other changes while open
  eventBus.on('session:change', ({ key }) => {
    if (key === 'openProject' && isModalOpen(modal))
      render();
  });

  eventBus.on('show:modal:projectStatistics', () => {
    if (!getOpenProject()) {
      eventBus.emit('toast:show', { message: t('projectModals.settings.noProject'), type: 'error' });
      return;
    }
    sortId = 'entry';
    collapsedTabs.clear();
    openModal(modal);
    render();
  });

  return modal;
}

// ─── HTML ─────────────────────────────────────────────────────────────────────

function _buildHTML(statistics, sortId, collapsedTabs) {
  const summary = [
    ['entries', _number(statistics.entryCount)],
    ['words', _number(statistics.words)],
    ['lastChanged', _timeHTML(statistics.updatedAt)],
  ].map(([key, value]) => `
    <div class="project-statistics__total">
      <span class="project-statistics__total-value">${value}</span>
      <span class="project-statistics__total-label">${tx(key)}</span>
    </div>`).join('');

  const header = COLUMNS.map(({ id }) => `
    <button class="project-statistics__sort${id === sortId ? ' project-statistics__sort--active' : ''}" data-sort="${id}" aria-pressed="${id === sortId}">${tx(id)}</button>`).join('');

  return `
    <div class="project-statistics__totals">${summary}</div>
    <div class="project-statistics__table">
      <div class="project-statistics__header">${header}</div>
      ${statistics.entryCount ? _rowsHTML(statistics.tabs, sortId, collapsedTabs) : `<div class="list-message list-message--center">${tx('empty')}</div>`}
    </div>`;
}

function _rowsHTML(tabs, sortId, collapsedTabs) {
  const { compare } = COLUMNS.find(column => column.id === sortId);
  if (compare) {
    return tabs
      .flatMap(tab => tab.entries.map(entry => ({ ...entry, depth: 0, tabName: tab.name })))
      .sort(compare)
      .map(_entryHTML)
      .join('');
  }

  return tabs.map(tab => {
    const open = !collapsedTabs.has(tab.id);
    const count = escapeHTML(t('projectModals.statistics.entryCount', { count: tab.entries.length }));
    return `
    <button class="project-statistics__row project-statistics__row--tab" data-toggle-tab="${escapeHTML(tab.id)}" aria-expanded="${open}">
      <span class="project-statistics__name">${escapeHTML(tab.name)}<span class="project-statistics__tab">${count}</span></span>
      ${_valuesHTML(tab)}
    </button>
    ${open ? tab.entries.map(entry => _entryHTML({ ...entry, depth: entry.depth + 1 })).join('') : ''}`;
  }).join('');
}

function _entryHTML(entry) {
  const tab = entry.tabName !== undefined ? `<span class="project-statistics__tab">${escapeHTML(entry.tabName)}</span>` : '';
  return `
    <button class="project-statistics__row project-statistics__row--entry" data-open-node="${escapeHTML(entry.id)}">
      <span class="project-statistics__name" data-depth="${entry.depth}">${escapeHTML(entry.name)}${tab}</span>
      ${_valuesHTML(entry)}
    </button>`;
}

function _valuesHTML({ words, updatedAt }) {
  return `<span class="project-statistics__value">${_number(words)}</span><span class="project-statistics__value">${_timeHTML(updatedAt)}</span>`;
}

const _number = value => value.toLocaleString(getUiLanguage());

/** "5 minutes ago", the exact time as tooltip. */
function _timeHTML(time) {
  const text = escapeHTML(formatTimeString(time));
  if (!time)
    return `<span class="text-muted">${text}</span>`;
  const exact = new Date(time).toLocaleString(getUiLanguage(), { dateStyle: 'medium', timeStyle: 'short' });
  return `<span title="${escapeHTML(exact)}">${text}</span>`;
}
