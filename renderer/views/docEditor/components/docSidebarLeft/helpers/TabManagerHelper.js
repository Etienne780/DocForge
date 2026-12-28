import { session } from '@core/SessionState.js';
import { getOpenProject, notifyOpenProjectChange } from '@data/ProjectManager.js';
import { DragDropHelper } from '@common/DragDropHelper.js';
import { escapeHTML } from '@common/Common.js'
import { startInlineRename } from '@common/InlineRename.js';
import { getGripIcon, getEditIcon, getTrashIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';

export class TabManager {
  /**
   * @param {HTMLElement} containerEl
   * @param {object}      callbacks
   * @param {Function}    callbacks.onRenameTab  (tabId: string, name: string) => void, after the inline rename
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
    // the inline rename input would be lost: its end renders
    if (this._renaming)
      return;

    const project = getOpenProject();
    const activeTabID = session.get('activeTabId');

    // DragDropHelper listeners are on the container which persists,
    // but the inner list is replaced on every render -> re-init DnD
    this._dnd?.destroy();
    this._dnd = null;

    if (!project) {
      this._container.innerHTML = `<span class="list-message">${escapeHTML(t('sidebar.empty.noProject'))}</span>`;
      return;
    }

    if (!project.tabs.length) {
      this._container.innerHTML = `<span class="list-message">${escapeHTML(t('sidebar.empty.noTabs'))}</span>`;
      return;
    }

    const items = project.tabs.map(tab => {
      const active = tab.id === activeTabID;
      return `
        <div class="project-manager-tab-element${active ? ' project-manager-tab-element--active' : ''}"
             draggable="true" data-tab-id="${tab.id}">
          <div class="project-manager-tab-element__Drag${active ? ' project-manager-tab-element__Drag--active' : ''}" title="${escapeHTML(t('sidebar.drag'))}"><span class="drag-grip" aria-hidden="true">${getGripIcon()}</span></div>
          <span class="project-manager-tab-element__name">${escapeHTML(tab.name)}</span>
          <div class="project-manager-tab-element__actions">
            <button class="action-button action-button--icon action-button--danger"
                    data-action="delete" data-tab-id="${tab.id}" title="${escapeHTML(t('sidebar.menu.delete'))}">${getTrashIcon()}</button>
            <button class="action-button action-button--icon"
                    data-action="rename" data-tab-id="${tab.id}" title="${escapeHTML(t('sidebar.menu.rename'))}">${getEditIcon()}</button>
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

  /**
   * Turns the name of a tab into an input: Enter / blur saves (onRenameTab(tabId, name)),
   * Escape cancels. The tab is opened first, its actions are hidden while renaming.
   * @param {string} tabId
   */
  startRename(tabId) {
    this._renaming?.finish(false);

    if (session.get('activeTabId') !== tabId) {
      session.set('activeTabId', tabId);
      session.set('activeNodeId', null);
      this.render();
    }

    const row = this._container.querySelector(`.project-manager-tab-element[data-tab-id="${CSS.escape(tabId)}"]`);
    const nameEl = row?.querySelector('.project-manager-tab-element__name');
    if (!nameEl)
      return;

    this._renaming = startInlineRename(nameEl, {
      row,
      value: nameEl.textContent,
      ariaLabel: t('sidebar.renameTab'),
      onSave: name => this._onRenameTab?.(tabId, name),
      onEnd: () => {
        this._renaming = null;
        this.render();
      },
      refocus: () => this._container.focus({ preventScroll: true }), // the list keys work again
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
        this.startRename(tabId);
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