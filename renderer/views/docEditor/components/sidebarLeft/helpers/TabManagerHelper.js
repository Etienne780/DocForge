import { state } from '@core/State.js';
import { session } from '@core/SessionState.js';
import { getOpenProject, notifyOpenProjectChange } from '@data/ProjectManager.js';
import { DragDropHelper } from '@common/DragDropHelper.js';
import { escapeHTML } from '@common/Common.js'
import { t } from '@core/i18n/I18n.js';

export class TabManager {
  /**
   * @param {HTMLElement} containerEl
   * @param {object}      callbacks
   * @param {Function}    callbacks.onRenameTab  (tabId: string) => void
   * @param {Function}    callbacks.onDeleteTab  (tabId: string) => void
   */
  constructor(containerEl, { onRenameTab, onDeleteTab } = {}) {
    this._container = containerEl;
    this._onRenameTab = onRenameTab;
    this._onDeleteTab = onDeleteTab;
    this._dnd = null;

    this._onClick = this._handleClick.bind(this);
    this._container.addEventListener('click', this._onClick);
  }

  // ─── Public ───────────────────────────────────────────────────────────────

  render() {
    const project = getOpenProject();
    const activeTabID = session.get('activeTabId');

    // DragDropHelper listeners are on the container which persists,
    // but the inner list is replaced on every render -> re-init DnD
    this._dnd?.destroy();
    this._dnd = null;

    if (!project) {
      this._container.innerHTML = `<span class="project-manager-tab-element_scroll-no_tabs">${escapeHTML(t('sidebar.empty.noProject'))}</span>`;
      return;
    }

    if (!project.tabs.length) {
      this._container.innerHTML = `<span class="project-manager-tab-element_scroll-no_tabs">${escapeHTML(t('sidebar.empty.noTabs'))}</span>`;
      return;
    }

    const items = project.tabs.map(tab => {
      const active = tab.id === activeTabID;
      return `
        <div class="project-manager-tab-element${active ? ' project-manager-tab-element--active' : ''}"
             draggable="true" data-tab-id="${tab.id}">
          <div class="project-manager-tab-element__Drag${active ? ' project-manager-tab-element__Drag--active' : ''}">||</div>
          <span class="project-manager-tab-element__name">${escapeHTML(tab.name)}</span>
          <div class="project-manager-tab-element__actions">
            <button class="action-button action-button--danger"
                    data-action="delete" data-tab-id="${tab.id}" title="${escapeHTML(t('sidebar.menu.delete'))}">✕</button>
            <button class="action-button"
                    data-action="rename" data-tab-id="${tab.id}" title="${escapeHTML(t('sidebar.menu.rename'))}">✎</button>
          </div>
        </div>`;
    }).join('');

    this._container.innerHTML = `<div class="tab-element_scroll">${items}</div>`;
    // Up / Down keys: keep the active tab in view
    this._container.querySelector('.project-manager-tab-element--active')?.scrollIntoView({ block: 'nearest' });

    // Attach DnD to the freshly rendered list
    const list = this._container.querySelector('.tab-element_scroll');
    this._dnd = new DragDropHelper(list, {
      itemSelector:   '.project-manager-tab-element[data-tab-id]',
      handleSelector: '.project-manager-tab-element__Drag',
      idAttribute:    'tabId',
      placeHolderClass: 'project-manager-tab-element-placeholder',
      onReorder: (from, to, fromId, toId) => {

        notifyOpenProjectChange((project) => {
          const [removed] = project.tabs.splice(from, 1);
          project.tabs.splice(to, 0, removed);
        }, 'tabs');

        this.render();
      },
    });
  }

  destroy() {
    this._dnd?.destroy();
    this._container.removeEventListener('click', this._onClick);  }

  // ─── Click delegation ─────────────────────────────────────────────────────

  _handleClick(e) {
    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      e.stopPropagation();
      const { action, tabId } = actionBtn.dataset;
      if (action === 'rename') 
        this._onRenameTab?.(tabId);
      if (action === 'delete') 
        this._onDeleteTab?.(tabId);
      return;
    }

    this._selectTab(e);
  }

  _selectTab(e) {
    const tabEl = e.target.closest('.project-manager-tab-element[data-tab-id]');
    if (!tabEl) 
      return;

    session.set('activeTabId', tabEl.dataset.tabId);
    session.set('activeNodeId', null);
    this.render();
  }
}