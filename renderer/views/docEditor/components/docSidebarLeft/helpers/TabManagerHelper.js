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
    // the inline rename input would be lost: _finishRename renders
    if (this._renaming)
      return;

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

  /**
   * Turns the name of a tab into an input: Enter / blur saves (onRenameTab(tabId, name)),
   * Escape cancels. The tab is opened first, its actions are hidden while renaming.
   * @param {string} tabId
   */
  startRename(tabId) {
    if (this._renaming)
      this._finishRename(false);

    if (session.get('activeTabId') !== tabId) {
      session.set('activeTabId', tabId);
      session.set('activeNodeId', null);
      this.render();
    }

    const row = this._container.querySelector(`.project-manager-tab-element[data-tab-id="${CSS.escape(tabId)}"]`);
    const nameEl = row?.querySelector('.project-manager-tab-element__name');
    if (!nameEl)
      return;

    const oldName = nameEl.textContent;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'project-manager-tab-element__rename';
    input.value = oldName;
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', t('sidebar.renameTab'));

    row.classList.add('is-renaming');
    row.draggable = false;
    nameEl.replaceWith(input);
    this._renaming = { tabId, oldName, input };

    input.addEventListener('input', () => input.classList.toggle('is-invalid', !input.value.trim()));
    input.addEventListener('click', event => event.stopPropagation()); // no tab select
    input.addEventListener('keydown', event => {
      event.stopPropagation(); // not the tab manager keys (arrows, Delete, Enter)
      if (event.key === 'Enter') {
        event.preventDefault();
        this._finishRename(true, true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this._finishRename(false, true);
      }
    });
    input.addEventListener('blur', () => this._finishRename(true, false));

    input.focus();
    input.select();
  }

  /**
   * @param {boolean} save - false (Escape) keeps the old name; an empty name keeps it too
   * @param {boolean} refocus - the list gets the focus back (its keys work again)
   */
  _finishRename(save, refocus) {
    const renaming = this._renaming;
    if (!renaming)
      return;
    this._renaming = null;

    const name = renaming.input.value.trim();
    if (save && name && name !== renaming.oldName)
      this._onRenameTab?.(renaming.tabId, name);

    this.render();
    if (refocus)
      this._container.focus({ preventScroll: true });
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