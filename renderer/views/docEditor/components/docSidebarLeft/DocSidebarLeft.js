import { buildStandardModal, buildDoneModal, openModal, closeModal, onModalClose, isModalOpen } from '@core/ModalBuilder.js';
import { shortcutManager } from '@core/ShortcutManager.js';
import { addModalEnterAction } from '@common/BaseModals.js';
import { Component } from '@core/Component.js';
import { session } from '@core/SessionState.js'
import { eventBus } from '@core/EventBus.js';
import { inputManager } from '@core/InputManager.js';
import { ResizeController } from '@core/ResizeController.js';
import { buildConfirmationDeleteModal } from '@common/BaseModals.js';
import { escapeHTML, debounce } from '@common/Common.js'
import { getCreateNodeIcon, getExpandAllIcon, getCollapseAllIcon } from '@ui/Icon.js';
import { openMenu, toggleMenu } from '@common/MenuManager.js';
import {
  getActiveTab,
  createNode,
  findNodeContext, findNode,
  removeNodeById, removeTabById, findTab,
  createTab, notifyOpenProjectChange,
  renameNodeById, renameTabById,
  moveNodeToTab, flattenNodes, getOpenProject,
} from '@data/ProjectManager.js';
import { renderTree, setupDragAndDrop, findAdjacentTreeNode } from './helpers/TreeHelper.js';
import { TabManager } from './helpers/TabManagerHelper.js';
import { NodeSettingsModal } from './helpers/NodeSettingsModalHelper.js';
import { EntryPicker } from '@common/EntryPicker.js';
import { findNodeInProject, rebuildLinkUsages } from '@data/LinkManager.js';
import { CLIPBOARD_TYPE, writeClipboard, readClipboard, peekClipboard, getCutMark, clearCutMark } from '@core/Clipboard.js';
import { buildNodeClip, readNodeClip, readNodeClipAssets, nodeFromText } from '@data/ClipboardData.js';
import { rememberCopiedAssets, addPastedNodeAssets } from '@data/AssetImport.js';
import { t } from '@core/i18n/I18n.js';

/**
 * DocSidebarLeft - tab selector and documentation tree.
 *
 * Responsibilities:
 *   - Tab selector dropdown (switch active tab)
 *   - Node tree rendering with collapse/expand
 *   - Node selection
 *   - Drag & drop reordering + reparenting within the same tab
 *   - Modals: Tab Manager, Rename (tabs & nodes), Delete confirm
 *   - Search filtering via session.projectTreeSearchQuery
 */
export default class DocSidebarLeft extends Component {

  onLoad() {
    this._activeProject = this.props.project;

    session.set('projectTreeSearchQuery', '');

    this._teardownDragAndDrop = null;
    this._tabManager = null;
    this._resize = new ResizeController(this.container, {
      initialSize: 200,
      minSize: 150,
      maxSize: 500,
      keepRatio: false,
      direction: 'right',
    });

    this._buildModals();
    this._setupElementEvents();

    this._refreshTabSelector();
    this._refreshTree();

    // ── State subscriptions ───────────────────────────────────────────────────
    const refresh = () => {
      this._ensureActiveTab();
      this._refreshTabSelector();
      this._refreshTree();
    };

    // Actual project switch -> reset selection, then refresh everything
    this.subscribe('session:change:openProject', ({ value, previousValue }) => {
      this._activeProject = value;
      if (value?.id !== previousValue?.id) {
        session.set('activeTabId', null);
        session.set('activeNodeId', null);
      }
      refresh();
    });

    // Mutations of the currently open projects tabs/nodes
    this.subscribe('session:change:openProject:tabs',              refresh);
    this.subscribe('session:change:openProject:tabs:name', () => {
      this._refreshTabSelector();
      this._tabManager?.render();
    });
    this.subscribe('session:change:openProject:tabs:nodes',         refresh);
    this.subscribe('session:change:openProject:tabs:nodes:name',    () => this._refreshTree());
    this.subscribe('session:change:openProject:tabs:nodes:type',    () => this._refreshTree());
    this.subscribe('session:change:openProject:settings',           () => this._refreshTree()); // tag list
    this.subscribe('session:change:previewTagFilter',         () => this._refreshTree());

    this.subscribe('session:change:activeTabId',              refresh);
    this.subscribe('session:change:activeNodeId',             () => this._refreshTree());
    this.subscribe('session:change:projectTreeSearchQuery',   () => this._refreshTree());
    this.subscribe('session:change:collapsedNodes',           () => this._refreshTree());
    this.subscribe('editor:tree-step', options => this._stepTree(options));
    // Tab:manager / Tab:next / Tab:previous shortcuts
    this.subscribe('editor:tab-manager:open', () => this._openTabManagerModal());
    // Tab:new (Ctrl+Shift+N) / command: create dialog, then the new tab opens
    this.subscribe('editor:new-tab', () => this._openTabCreation(true));
    this.subscribe('editor:tab-step', ({ direction }) => this._stepTab(direction));
    // Entry:new (Ctrl+N): child of the open entry, top level of the tab without one
    this.subscribe('editor:new-entry', () => {
      const activeNodeId = session.get('activeNodeId');
      this._createNode({ parentId: activeNodeId && findNode(activeNodeId) ? activeNodeId : null });
    });
    // F2 (Edit:rename): the open entry, or the open tab while the tab manager is open
    this.subscribe('rename:request', ({ context } = {}) => {
      if (context === 'tabManager') {
        const tabId = session.get('activeTabId');
        if (tabId)
          this._tabManager?.startRename(tabId);
      } else if (context === 'docEditor') {
        const nodeId = session.get('activeNodeId');
        if (nodeId && findNode(nodeId))
          this._startRenameNode(nodeId);
      }
    });
    // Ctrl+C / X / V (Edit:copy / cut / paste): the open entry
    this.subscribe('clipboard:request', ({ action, context } = {}) => {
      if (context !== 'docEditor')
        return;
      const nodeId = session.get('activeNodeId');
      const node = nodeId ? findNode(nodeId) : null;
      if (action === 'paste')
        this._pasteNode(node ? nodeId : null);
      else if (node)
        this._copyNode(nodeId, action === 'cut');
    });
    this.subscribe('clipboard:cut:change', () => this._refreshTree());
  }

  onDestroy() {
    this._resize.destroy();
    this._teardownDragAndDrop?.();
    this._tabManager?.destroy();
    this._nodeSettingsModal?.destroy();
    document.removeEventListener('keydown', this._onShiftKey);
    document.removeEventListener('keyup', this._onShiftKey);
    window.removeEventListener('blur', this._onShiftReset);
    this._movePicker?.destroy();
    [this._deleteModal, this._tabManagerModal, this._tabCreationModal, this._moveModal]
      .forEach(m => m?.remove());
  }

  _setupElementEvents() {
    // ── Tab selector ─────────────────────────────────────────────────────
    this.element('tab-selector').addEventListener('change', event => {
      session.set('activeTabId', event.target.value);
      session.set('activeNodeId', null);
    });

    this.element('tab-manager-button').addEventListener('click', () => {
      this._openTabManagerModal();
    });

    // ── Search ───────────────────────────────────────────────────────────────
    this.element('search-input').addEventListener('input', event => {
      session.set('projectTreeSearchQuery', event.target.value);
    });

    const toolbarAdd = this.element('toolbar-add');
    toolbarAdd.innerHTML = getCreateNodeIcon(); 
    toolbarAdd.addEventListener('click', () => {
      if (!getActiveTab()) {
        eventBus.emit('toast:show', { message: t('sidebar.noTabSelected'), type: 'error' });
        return;
      }
      this._createNode({ parentId: null });
    });

    const setAllCollapsedNodes = (state) => {
      const tab = getActiveTab();
      if (!tab)
        return;

      this._setCollapsedNodes(this._getAllChildNodeIds(tab.nodes), state);
    };

    const toolbarExpand = this.element('toolbar-expand');
    toolbarExpand.innerHTML = getExpandAllIcon();
    toolbarExpand.addEventListener('click', () => setAllCollapsedNodes(false));

    const toolbarCollapse = this.element('toolbar-collapse');
    toolbarCollapse.innerHTML = getCollapseAllIcon();
    toolbarCollapse.addEventListener('click', () => setAllCollapsedNodes(true));

    // ── Tree event delegation ─────────────────────────────────────────────────
    const treeContainer = this.element('tree-container');
    const handleSelectNode = debounce(
      (nodeId) => {
        this._selectNode(nodeId)
      }, 200
    );

    treeContainer.addEventListener('click', event => {
      if (event.detail >= 2 || event.target.closest('.project-manager-tree-node__rename'))
        return;

      const target = event.target.closest('[data-action]');
      if (!target)
        return;

      event.stopPropagation();
      const { action, nodeId } = target.dataset;
      if (!nodeId)
        return;

      switch (action) {
        case 'select': handleSelectNode(nodeId); break;
        case 'toggle': this._toggleNode(nodeId); break;
        case 'add-child': this._createNode({ parentId: nodeId }); break;
        case 'rename': this._startRenameNode(nodeId); break;
        case 'settings': this._openNodeSettingsModal(nodeId); break;
        case 'delete': this._confirmDeleteNode(nodeId); break;
        case 'more': toggleMenu(target, () => this._nodeMenuItems(nodeId), 'end', 'dropdown--compact'); break;
      }
    });

    treeContainer.addEventListener('contextmenu', async event => {
      const nodeEl = event.target.closest('.project-manager-tree-node[data-node-id]');
      if (!nodeEl)
        return;

      event.preventDefault();
      // no menu while a name is edited
      if (nodeEl.classList.contains('is-renaming'))
        return;
      const position = { x: event.clientX, y: event.clientY };
      const clip = await peekClipboard();
      openMenu(this._nodeMenuItems(nodeEl.dataset.nodeId, clip), position, { className: 'dropdown--compact' });
    });

    // ── Shift shows all node actions instead of "⋯" ──────────────────────────
    const sidebar = this.element('sidebar');
    this._onShiftKey = event => {
      if (event.key === 'Shift')
        sidebar.classList.toggle('doc-sidebar-left--shift', event.type === 'keydown');
    };
    this._onShiftReset = () => sidebar.classList.remove('doc-sidebar-left--shift');
    document.addEventListener('keydown', this._onShiftKey);
    document.addEventListener('keyup', this._onShiftKey);
    window.addEventListener('blur', this._onShiftReset);

    treeContainer.addEventListener('dblclick', event => {
      handleSelectNode.cancel();
      // double click in the rename input selects a word, no toggle
      if (event.target.closest('.project-manager-tree-node__rename'))
        return;
      // Do not toggle when double-clicking an action button that is not select.
      const actionTarget = event.target.closest('[data-action]');
      if (!actionTarget)
        return;
    
      const { action, nodeId } = actionTarget.dataset;
      if (!nodeId || action !== 'select')
        return;
    
      event.stopPropagation();
      this._toggleNode(nodeId);
    });
  }

  /**
   * Actions of a tree node for the "⋯" and right click menu.
   * @param {string} nodeId
   * @param {Object|null|undefined} [clip] - peekClipboard(), undefined: unknown ("Paste" stays enabled)
   */
  _nodeMenuItems(nodeId, clip = undefined) {
    const canPaste = clip === undefined || clip?.type === CLIPBOARD_TYPE.NODES || !!clip?.text || !!clip?.newer;
    const shortcut = name => ({ shortcut: name, shortcutContext: 'global' });
    return [
      { name: t('sidebar.menu.addChild'), action: () => this._createNode({ parentId: nodeId }) },
      { name: t('sidebar.menu.settings'), action: () => this._openNodeSettingsModal(nodeId) },
      { name: t('sidebar.menu.moveToTab'), action: () => this._openMoveNodeModal(nodeId) },
      { name: t('sidebar.menu.rename'), action: () => this._startRenameNode(nodeId) },
      { divider: true },
      { name: t('common.clipboard.copy'), ...shortcut('Edit:copy'), action: () => this._copyNode(nodeId) },
      { name: t('common.clipboard.cut'), ...shortcut('Edit:cut'), action: () => this._copyNode(nodeId, true) },
      { name: t('common.clipboard.paste'), ...shortcut('Edit:paste'), disabled: !canPaste, action: () => this._pasteNode(nodeId) },
      { name: t('sidebar.menu.pasteAsChild'), disabled: !canPaste, action: () => this._pasteNode(nodeId, { asChild: true }) },
      { divider: true },
      { name: t('sidebar.menu.delete'), danger: true, action: () => this._confirmDeleteNode(nodeId) },
    ];
  }

  // ─── Clipboard ────────────────────────────────────────────────────────────

  /**
   * Copies an entry with its children. Cut only marks it, a paste in this project moves it.
   * @param {string} nodeId
   * @param {boolean} [cut]
   */
  async _copyNode(nodeId, cut = false) {
    const node = findNode(nodeId);
    if (!node)
      return;

    const { payload, text, assets } = buildNodeClip(node, this._activeProject);
    await rememberCopiedAssets(this._activeProject, assets);
    const ok = await writeClipboard(CLIPBOARD_TYPE.NODES, payload, text, {
      cut: cut ? { ids: [nodeId], scope: this._activeProject?.id } : null,
    });
    eventBus.emit('toast:show', ok
      ? { message: t(cut ? 'common.clipboard.cutDone' : 'common.clipboard.copied', { name: node.name }), type: 'success' }
      : { message: t('common.clipboard.failed'), type: 'error' });
  }

  /**
   * Pastes after `nodeId` (or as its last child), without one at the end of the tab.
   * Copied entries get new ids; plain text becomes a new entry; the cut entry is moved.
   * @param {string|null} nodeId
   * @param {object} [options]
   * @param {boolean} [options.asChild]
   */
  async _pasteNode(nodeId, { asChild = false } = {}) {
    const project = this._activeProject;
    const tab = getActiveTab();
    if (!project || !tab)
      return;

    const clip = await readClipboard();
    if (clip?.newer) {
      eventBus.emit('toast:show', { message: t('common.clipboard.newer', { version: clip.appVersion ?? '?' }), type: 'error' });
      return;
    }

    const context = nodeId ? findNodeContext(nodeId, tab.nodes) : null;
    const parentId = asChild ? nodeId : context?.parentNode?.id ?? null;
    const afterId = asChild ? null : (context ? nodeId : null);

    if (clip?.type === CLIPBOARD_TYPE.NODES && clip.cut?.scope === project.id
      && findNodeInProject(project, clip.cut.ids[0])) {
      this._pasteCutNode(clip.cut.ids[0], tab, parentId, afterId);
      return;
    }

    let nodes = [];
    if (clip?.type === CLIPBOARD_TYPE.NODES)
      nodes = readNodeClip(clip.payload);
    else if (clip?.text)
      nodes = [nodeFromText(clip.text)];
    if (!nodes.length) {
      eventBus.emit('toast:show', { message: t('common.clipboard.nothingToPaste'), type: 'error' });
      return;
    }
    // the linked assets come along (another project: added, links fixed if renamed)
    if (clip?.type === CLIPBOARD_TYPE.NODES)
      await addPastedNodeAssets(project, readNodeClipAssets(clip.payload), nodes);

    notifyOpenProjectChange(() => {
      const list = parentId ? findNode(parentId, tab.nodes)?.children : tab.nodes;
      if (!list)
        return;
      const after = afterId ? list.findIndex(n => n.id === afterId) : -1;
      list.splice(after === -1 ? list.length : after + 1, 0, ...nodes);
    }, 'tabs:nodes');
    rebuildLinkUsages(project);

    this._revealPasted(parentId, nodes[0].id);
  }

  /** Moves the cut entry to the paste position (keeps its id, so links to it keep working). */
  _pasteCutNode(nodeId, tab, parentId, afterId) {
    if (nodeId === afterId) {
      clearCutMark();
      return;
    }
    if (!moveNodeToTab(this._activeProject, nodeId, tab.id, parentId, { afterNodeId: afterId })) {
      eventBus.emit('toast:show', { message: t('sidebar.moveFailed'), type: 'error' });
      return;
    }
    clearCutMark();
    this._revealPasted(parentId, nodeId);
  }

  _revealPasted(parentId, nodeId) {
    if (parentId)
      session.set('collapsedNodes', { ...session.get('collapsedNodes'), [parentId]: false });
    session.set('activeNodeId', nodeId);
  }

  _ensureActiveTab() {
    const project = this._activeProject;
    if (!project || project.tabs.length === 0)
      return;

    const activeId = session.get('activeTabId');
    const tabExists = project.tabs.some(t => t.id === activeId);
    if (!tabExists) {
      session.set('activeTabId', project.tabs[0].id);
    }
  }

  // ─── Tree ─────────────────────────────────────────────────────────────────

  _refreshTree() {
    // the inline rename input would be lost: _finishRenameNode refreshes
    if (this._renaming)
      return;

    const treeContainer = this.element('tree-container');
    let tab = getActiveTab();

    this._teardownDragAndDrop?.();
    this._teardownDragAndDrop = null;

    if (!tab) {
      const project = this._activeProject;

      if (!project) {
        treeContainer.innerHTML = `<div class="project-manager-tree-empty">${escapeHTML(t('sidebar.empty.noProject'))}</div>`;
        return;
      }

      if (project.tabs.length <= 0) {
        treeContainer.innerHTML = `<div class="project-manager-tree-empty">${escapeHTML(t('sidebar.empty.noTab'))}</div>`;
        return;
      }

      tab = getActiveTab();
    }

    if (!tab) {
      treeContainer.innerHTML = `<div class="project-manager-tree-empty">${escapeHTML(t('sidebar.empty.noContent'))}</div>`;
      return;
    }

    let activeNodeId = session.get('activeNodeId');
    if (!activeNodeId && tab.nodes.length > 0) {
      activeNodeId = tab.nodes[0].id;
      session.set('activeNodeId', activeNodeId);
    }

    treeContainer.innerHTML = renderTree(tab.nodes, {
      activeNodeId: activeNodeId,
      collapsedNodes: session.get('collapsedNodes'),
      searchQuery: session.get('projectTreeSearchQuery').toLowerCase(),
      project: this._activeProject,
      activeTags: session.get('previewTagFilter')?.tags ?? null,
      cutNodeId: this._getCutNodeId(),
    });

    this._teardownDragAndDrop = setupDragAndDrop(treeContainer, (draggedId, targetId, position) => {
      this._reorderNodes(draggedId, targetId, position);
    });
  }

  /**
   * Opens the entry above / below the open one in the tree (Navigate:treeUp / treeDown).
   * `all` also steps into collapsed entries and expands them.
   * @param {{ direction: -1|1, all: boolean }} options
   */
  _stepTree({ direction, all }) {
    const tab = getActiveTab();
    if (!tab)
      return;

    const collapsedNodes = session.get('collapsedNodes') ?? {};
    const target = findAdjacentTreeNode(tab.nodes, session.get('activeNodeId'), direction, {
      collapsedNodes,
      searchQuery: (session.get('projectTreeSearchQuery') ?? '').toLowerCase(),
      includeCollapsed: all,
    });
    if (!target)
      return;

    if (target.ancestorIds.some(id => collapsedNodes[id]))
      this._setCollapsedNodes(target.ancestorIds, false);
    this._selectNode(target.id);

    const row = this.element('tree-container').querySelector(`[data-node-id="${CSS.escape(target.id)}"][data-action="select"]`);
    row?.scrollIntoView({ block: 'nearest' });
  }

  /** @returns {string|null} the cut entry of this project */
  _getCutNodeId() {
    const cut = getCutMark(CLIPBOARD_TYPE.NODES);
    return cut && cut.scope === this._activeProject?.id ? cut.ids[0] : null;
  }

  _selectNode(nodeId) {
    session.set('activeNodeId', nodeId);
  }

  _setCollapsedNodes(nodeIds, state) {  
    const collapsed = { ...session.get('collapsedNodes') };
  
    nodeIds.forEach(nodeId => {
      collapsed[nodeId] = state;
    });
  
    session.set('collapsedNodes', collapsed);
  };

  _toggleNode(nodeId) {
    const collapsed = { ...session.get('collapsedNodes') };
    const newState = !collapsed[nodeId];
  
    if (inputManager.isKeyPressed('ctrl')) {
      const node = findNode(nodeId);
      const ids = [nodeId, ...this._getAllChildNodeIds(node?.children ?? [])];
      this._setCollapsedNodes(ids, newState);
    } else {
      collapsed[nodeId] = newState;
      session.set('collapsedNodes', collapsed);
    }
  }

  /**
   * Returns true if `id` is `node` itself or anywhere in its subtree.
   * Used to refuse drops that would nest a node inside itself.
   * @param {Object} node
   * @param {string} id
   */
  _isSelfOrDescendant(node, id) {
    if (node.id === id)
      return true;
    if (!node.children)
      return false;
    return node.children.some(child => this._isSelfOrDescendant(child, id));
  }

  /**
   * Moves `draggedId` relative to `targetId`.
   *   position === 'into'            -> draggedId becomes the last child of targetId
   *   position === 'before'/'after'  -> draggedId becomes a sibling of targetId,
   *                                     in targetId's own parent
   *
   * Safety: refuses the move entirely (no-op) if targetId is the dragged
   * node itself, or anywhere inside the dragged node's own subtree - doing
   * that move would detach the dragged node's whole subtree from the tree
   * (it'd end up nested inside itself), which is what made nodes vanish.
   * The check happens before anything is removed from any list, so a
   * refused drop never touches the data at all.
   *
   * @param {string} draggedId
   * @param {string} targetId
   * @param {'before'|'after'|'into'} position
   */
  _reorderNodes(draggedId, targetId, position) {
    if (!draggedId || !targetId || draggedId === targetId)
      return;

    notifyOpenProjectChange(() => {
      const tab = getActiveTab();
      if (!tab)
        return;

      const draggedNode = findNode(draggedId);
      const targetNode = findNode(targetId);
      if (!draggedNode || !targetNode)
        return;

      if (this._isSelfOrDescendant(draggedNode, targetId))
        return; // refused: would nest the node inside itself

      const draggedCtx = findNodeContext(draggedId, tab.nodes);
      if (!draggedCtx)
        return;

      const dragParent = draggedCtx.parentNode;
      const fromList = dragParent ? dragParent.children : tab.nodes;

      const from = fromList.findIndex(n => n.id === draggedId);
      if (from < 0)
        return;

      const [removed] = fromList.splice(from, 1);

      if (position === 'into') {
        if (!targetNode.children)
          targetNode.children = [];
        targetNode.children.push(removed);

        // Auto-expand the new parent so the node doesn't seem to disappear.
        const collapsed = { ...session.get('collapsedNodes'), [targetId]: false };
        session.set('collapsedNodes', collapsed);
        return;
      }

      // 'before' / 'after': sibling of targetId, inside targetId's own parent.
      const targetCtx = findNodeContext(targetId, tab.nodes);
      if (!targetCtx) {
        // Shouldn't happen (target existed a moment ago), but if it does,
        // put the dragged node back rather than losing it.
        fromList.splice(from, 0, removed);
        return;
      }

      const tarParent = targetCtx.parentNode;
      const toList = tarParent ? tarParent.children : tab.nodes;
      const targetIndex = toList.findIndex(n => n.id === targetId);
      const insertAt = position === 'after' ? targetIndex + 1 : targetIndex;

      toList.splice(insertAt, 0, removed);
    }, 'tabs:nodes');
  }

  // ─── Tab Selector ────────────────────────────────────────────────────

  _refreshTabSelector() {
    const selector = this.element('tab-selector');
    const project = this._activeProject;
    const activeTabID = session.get('activeTabId');

    if (!project)
      return;

    selector.innerHTML = project.tabs
      .map(t => `<option value="${t.id}"${t.id === activeTabID ? ' selected' : ''}>${escapeHTML(t.name)}</option>`)
      .join('');
  }

  /**
   * Creates a new node. The dialog starts at the tab root (parentId = null) or
   * under `parentId`; its location picker can change the tab and the parent.
   * @param {Object} options
   * @param {string|null} options.parentId
   */
  _createNode({ parentId }) {
    const tab = getActiveTab();
    if (!tab)
      return;

    this._nodeSettingsModal.open({
      title: t(parentId ? 'sidebar.newChild' : 'sidebar.newEntry'),
      primaryLabel: t('common.create'),
      showName: true,
      name: t('sidebar.newEntryName'),
      location: { tabId: tab.id, nodeId: parentId },
      onSubmit: ({ name: newName, location, ...settings }) => {
        const project = this._activeProject;
        const targetTab = findTab(location?.tabId, project?.tabs);
        const parent = location?.nodeId ? findNode(location.nodeId, targetTab?.nodes ?? []) : null;
        const targetList = location?.nodeId ? parent?.children : targetTab?.nodes;
        if (!targetList)
          return;

        const node = createNode(newName, `# ${newName}\n\n`, [], settings);
        notifyOpenProjectChange(() => targetList.push(node), 'tabs:nodes');

        if (parent)
          session.set('collapsedNodes', { ...session.get('collapsedNodes'), [parent.id]: false });
        if (session.get('activeTabId') !== targetTab.id)
          session.set('activeTabId', targetTab.id);
        session.set('activeNodeId', node.id);

        eventBus.emit('toast:show', { message: t('sidebar.entryCreated'), type: 'success' });
      },
    });
  }

  _openNodeSettingsModal(nodeId) {
    const node = findNode(nodeId);
    if (!node)
      return;

    this._nodeSettingsModal.open({
      title: t('sidebar.settingsOf', { name: node.name }),
      primaryLabel: t('common.save'),
      showName: false,
      node,
      onSubmit: ({ type, mergeDescendants, tagExpression, inheritTags, propagateTags }) => {
        notifyOpenProjectChange(() => {
          const target = findNode(nodeId);
          if (!target)
            return;
          Object.assign(target, { type, mergeDescendants, tagExpression, inheritTags, propagateTags });
        }, 'tabs:nodes:type');
      },
    });
  }

  _openMoveNodeModal(nodeId) {
    const project = this._activeProject;
    const found = findNodeInProject(project, nodeId);
    if (!found)
      return;

    this._moveNodeId = nodeId;
    this._moveModal.querySelector('.modal__title').textContent = t('sidebar.moveTitle', { name: found.node.name });

    // another tab is the usual target
    const otherTab = project.tabs.find(tab => tab.id !== found.tab.id) ?? found.tab;
    this._movePicker.setValue({ tabId: otherTab.id, nodeId: null });
    openModal(this._moveModal);
  }

  _submitMoveNode() {
    const project = this._activeProject;
    const nodeId = this._moveNodeId;
    const target = this._movePicker.getValue();
    if (!project || !nodeId || !target)
      return;

    const moving = findNodeInProject(project, nodeId)?.node;
    const movesActive = !!moving && flattenNodes([moving]).some(n => n.id === session.get('activeNodeId'));

    if (!moveNodeToTab(project, nodeId, target.tabId, target.nodeId)) {
      eventBus.emit('toast:show', { message: t('sidebar.moveFailed'), type: 'error' });
      return;
    }

    closeModal(this._moveModal);
    // the open entry stays open in its new tab, the new parent is expanded
    if (target.nodeId)
      session.set('collapsedNodes', { ...session.get('collapsedNodes'), [target.nodeId]: false });
    if (movesActive && session.get('activeTabId') !== target.tabId)
      session.set('activeTabId', target.tabId);

    const tab = findTab(target.tabId, project.tabs);
    eventBus.emit('toast:show', { message: t('sidebar.moved', { name: tab?.name ?? t('sidebar.tabFallback') }), type: 'success' });
  }

  _getAllChildNodeIds(nodes) {
    const ids = [];

    const visit = (nodeList) => {
      for (const node of nodeList) {
        ids.push(node.id);

        if (node.children?.length)
          visit(node.children);
      }
    };

    visit(nodes);

    return ids;
  }

  // ─── Modals ───────────────────────────────────────────────────────────────

  _buildModals() {
    // Create entry / entry settings
    this._nodeSettingsModal = new NodeSettingsModal(localName => this.elementId(localName), {
      getProject: () => this._activeProject,
    });

    // Shared delete modal (used for tabs and nodes)
    this._deleteModal = buildConfirmationDeleteModal(this.elementId('delete-modal'), {
      title: t('sidebar.deleteTitle'),
      message: t('sidebar.deleteMessage'),
      zIndex: '1001',
      onConfirm: () => {
        this._deleteCallback?.();
        this._deleteCallback = null;
        closeModal(this._deleteModal);
      }
    });

    // Tab creation modal
    const tabInputId = this.elementId('tab-creation-input');
    this._tabCreationModal = buildStandardModal(this.elementId('tab-creation-modal'), {
      title: t('sidebar.createTab'),
      bodyHTML:
      `<div class="form-group">
        <label class="form-label" for="${tabInputId}">${escapeHTML(t('common.name'))}</label>
        <input type="text" class="form-input" id="${tabInputId}" autocomplete="off" placeholder="${escapeHTML(t('sidebar.tabName'))}">
      </div>`,
      primaryLabel: t('common.create'),
      secondaryLabel: t('common.cancel'),
      onPrimary: () => {
        const value = document.getElementById(tabInputId).value.trim();
        const project = this._activeProject;
        if (!value || !project)
          return;

        let created = null;
        notifyOpenProjectChange((p) => {
          created = createTab(value, p);
        }, 'tabs');
        closeModal(this._tabCreationModal);
        this._tabManager?.render();
        // Tab:new / command: open the new tab (the tab manager keeps the current one)
        if (this._openCreatedTab && created) {
          session.set('activeTabId', created.id);
          session.set('activeNodeId', null);
        }
        eventBus.emit('toast:show', { message: t('sidebar.tabCreated', { name: value }), type: 'success' });
      }
    });

    addModalEnterAction(this._tabCreationModal, { targetId: tabInputId });
    this._tabCreationModal.style.zIndex = '1001';

    // Move an entry to another tab (or another parent)
    const movePickerId = this.elementId('move-target');
    this._moveModal = buildStandardModal(this.elementId('move-modal'), {
      title: t('sidebar.moveToTab'),
      bodyHTML: `
        <div class="form-group">
          <label class="form-label" for="${movePickerId}">${escapeHTML(t('sidebar.moveTo'))}</label>
          <div data-role="move-picker"></div>
          <span class="node-type-modal_hint">${escapeHTML(t('sidebar.moveHint'))}</span>
        </div>`,
      primaryLabel: t('sidebar.move'),
      zIndex: '1001',
      onPrimary: () => this._submitMoveNode(),
    });
    this._movePicker = new EntryPicker(this._moveModal.querySelector('[data-role="move-picker"]'), {
      getProject: () => this._activeProject,
      selectTabs: true,
      id: movePickerId,
      // the entry can't go into itself or its children
      excludeIds: () => {
        const moving = findNodeInProject(this._activeProject, this._moveNodeId)?.node;
        return new Set(moving ? flattenNodes([moving]).map(n => n.id) : []);
      },
    });

    // Tab manager
    const contentId = this.elementId('tab-manager-content');
    const createBtnId = this.elementId('tab-manager-create-btn');

    this._tabManagerModal = buildDoneModal(this.elementId('tab-manager-modal'), {
      title: t('sidebar.tabManagerTitle'),
      bodyHTML: `
        <div class="project-manager-tab-element_header">
          <button id="${createBtnId}" class="icon-button icon-button--small" title="${escapeHTML(t('sidebar.createTabTitle'))}" aria-label="${escapeHTML(t('sidebar.createTabLabel'))}">+</button>
        </div>
        <div id="${contentId}" class="tab-manager-list"></div>`,
      wide: 'm',
      doneCallback: () => { eventBus.emit('save:request'); },
    });

    document.getElementById(createBtnId)?.addEventListener('click', () => this._openTabCreation(false));

    // Create TabManager once the container exists in the DOM
    const contentEl = document.getElementById(contentId);
    if (contentEl) {
      this._tabManager = new TabManager(contentEl, {
        onRenameTab: (tabId, name) => this._renameTab(tabId, name),
        onDeleteTab: (tabId) => this._confirmDeleteTab(tabId),
      });
    }

    // keys of the tab manager (shortcut context 'tabManager' while it is open, see InitHotkeys.js).
    // The list holds the focus: the editor input behind it (e.g. focused again by the command bar)
    // and the inputs of closed dialogs (only hidden) would otherwise get the keys.
    this._tabManagerContent = contentEl;
    contentEl?.setAttribute('tabindex', '-1');
    for (const dialog of [this._deleteModal, this._tabCreationModal]) {
      onModalClose(dialog, () => {
        if (isModalOpen(this._tabManagerModal))
          this._focusTabManager();
      });
    }
    onModalClose(this._tabManagerModal, () => {
      if (shortcutManager.getContext() === 'tabManager')
        shortcutManager.setContext(this._contextBeforeTabManager ?? 'docEditor');
    });
    this.subscribe('tabManager:step', ({ direction }) => this._stepTabInManager(direction));
    this.subscribe('tabManager:move', ({ direction }) => this._moveActiveTab(direction));
    this.subscribe('tabManager:delete', () => {
      const tabId = session.get('activeTabId');
      if (tabId)
        this._confirmDeleteTab(tabId);
    });
    // like the + button: the tab manager stays open with the current tab
    this.subscribe('tabManager:create', () => this._openTabCreation(false));
    this.subscribe('tabManager:done', () => this._tabManagerModal.querySelector('[data-modal-primary]')?.click());
  }

  /** Asks before deleting a tab (delete button / Delete key of the tab manager). */
  _confirmDeleteTab(tabId) {
    const tab = findTab(tabId);
    if (!tab)
      return;

    this._openDeleteConfirmationModal(
      t('sidebar.deleteTabTitle', { name: tab.name }),
      t('sidebar.deleteTabMessage', { name: tab.name }),
      () => {
        const project = this._activeProject;
        if (!project)
          return;

        notifyOpenProjectChange(() => {
          removeTabById(tabId, project);
        }, 'tabs');

        this._tabManager.render();
        this._refreshTabSelector();
      }
    );
  }

  /** Up / Down in the tab manager: the tab above / below becomes the active one, stops at the ends. */
  _stepTabInManager(direction) {
    const tabs = getOpenProject()?.tabs ?? [];
    if (!tabs.length)
      return;
    const index = tabs.findIndex(tab => tab.id === session.get('activeTabId'));
    const next = index === -1 ? 0 : index + direction;
    if (next < 0 || next >= tabs.length || next === index)
      return;
    session.set('activeTabId', tabs[next].id);
    session.set('activeNodeId', null);
    this._tabManager.render();
  }

  /** Alt+Up / Down in the tab manager: moves the active tab one place, stops at the ends. */
  _moveActiveTab(direction) {
    const tabs = getOpenProject()?.tabs ?? [];
    const index = tabs.findIndex(tab => tab.id === session.get('activeTabId'));
    const target = index + direction;
    if (index === -1 || target < 0 || target >= tabs.length)
      return;
    notifyOpenProjectChange(project => {
      const [moved] = project.tabs.splice(index, 1);
      project.tabs.splice(target, 0, moved);
    }, 'tabs');
    this._tabManager.render();
    this._refreshTabSelector();
  }

  _openDeleteConfirmationModal(title, message, callback) {
    const titleEl = this._deleteModal.querySelector('.modal__title');
    if (titleEl)
      titleEl.textContent = title;

    const messageEl = this._deleteModal.querySelector('.modal__confirm-message');
    if (messageEl)
      messageEl.textContent = message;

    this._deleteCallback = callback;
    openModal(this._deleteModal);
  }

  /**
   * Opens the create tab dialog.
   * @param {boolean} openCreated - switch to the new tab afterwards (Tab:new), not from the tab manager
   */
  _openTabCreation(openCreated) {
    if (!this._activeProject)
      return;
    this._openCreatedTab = openCreated;
    const input = document.getElementById(this.elementId('tab-creation-input'));
    if (input)
      input.value = '';
    openModal(this._tabCreationModal);
    input?.focus();
  }

  _openTabManagerModal() {
    this._tabManager?.render();
    if (shortcutManager.getContext() !== 'tabManager') {
      this._contextBeforeTabManager = shortcutManager.getContext();
      shortcutManager.setContext('tabManager');
    }
    openModal(this._tabManagerModal);
    this._focusTabManager();
  }

  _focusTabManager() {
    this._tabManagerContent?.focus({ preventScroll: true });
  }

  /** Opens the next (1) / previous (-1) tab of the project, wraps around. Like the tab selector. */
  _stepTab(direction) {
    const tabs = getOpenProject()?.tabs ?? [];
    if (tabs.length < 2)
      return;
    const index = tabs.findIndex(tab => tab.id === session.get('activeTabId'));
    const next = tabs[(index + direction + tabs.length) % tabs.length];
    session.set('activeTabId', next.id);
    session.set('activeNodeId', null);
  }

  // ─── Inline rename ────────────────────────────────────────────────────────

  /**
   * Turns the name of an entry into an input: Enter / blur saves, Escape cancels.
   * The entry is opened first; its actions and the right click menu are off while renaming.
   * @param {string} nodeId
   */
  _startRenameNode(nodeId) {
    if (this._renaming)
      this._finishRenameNode(false);

    const node = findNode(nodeId);
    if (!node) {
      eventBus.emit('toast:show', { message: t('sidebar.renameNodeFailed'), type: 'error' });
      return;
    }

    // a hidden parent would leave no row to rename in
    const tab = getActiveTab();
    const parentIds = this._getAncestorIds(tab?.nodes ?? [], nodeId) ?? [];
    if (parentIds.some(id => session.get('collapsedNodes')?.[id]))
      this._setCollapsedNodes(parentIds, false);
    if (session.get('activeNodeId') !== nodeId)
      this._selectNode(nodeId);

    const row = this.element('tree-container')
      ?.querySelector(`.project-manager-tree-node[data-node-id="${CSS.escape(nodeId)}"]`);
    const label = row?.querySelector('.project-manager-tree-node__label');
    if (!label)
      return;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'project-manager-tree-node__rename';
    input.value = node.name;
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', t('sidebar.renameEntry'));

    row.classList.add('is-renaming');
    row.draggable = false;
    label.replaceWith(input);
    this._renaming = { nodeId, oldName: node.name, input };

    input.addEventListener('input', () => input.classList.toggle('is-invalid', !input.value.trim()));
    input.addEventListener('keydown', event => {
      event.stopPropagation(); // not the editor shortcuts
      if (event.key === 'Enter') {
        event.preventDefault();
        this._finishRenameNode(true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this._finishRenameNode(false);
      }
    });
    // clicking somewhere else saves
    input.addEventListener('blur', () => this._finishRenameNode(true));

    input.focus();
    input.select();
  }

  /** @param {boolean} save - false (Escape) keeps the old name; an empty name keeps it too */
  _finishRenameNode(save) {
    const renaming = this._renaming;
    if (!renaming)
      return;
    this._renaming = null; // before the change, so its refresh is not held back

    const { nodeId, oldName, input } = renaming;
    const name = input.value.trim();

    if (save && name && name !== oldName) {
      notifyOpenProjectChange((project) => {
        const tab = getActiveTab();
        if (!tab)
          return;

        const ok = renameNodeById(nodeId, tab.nodes, project, tab.folderName ?? tab.name, name);
        if (!ok)
          eventBus.emit('toast:show', { message: t('sidebar.renameEntryFailed'), type: 'error' });
      }, 'tabs:nodes:name');
    }

    // the row with its name instead of the input (and anything held back meanwhile)
    this._refreshTree();
  }

  /** Ids of the parents of `nodeId` (outermost first), null if it is not in `nodes`. */
  _getAncestorIds(nodes, nodeId, parents = []) {
    for (const node of nodes) {
      if (node.id === nodeId)
        return parents;
      const found = this._getAncestorIds(node.children ?? [], nodeId, [...parents, node.id]);
      if (found)
        return found;
    }
    return null;
  }

  /** Saves the name of the inline rename in the tab manager. */
  _renameTab(tabId, name) {
    notifyOpenProjectChange((project) => {
      if (!renameTabById(tabId, project, name))
        eventBus.emit('toast:show', { message: t('sidebar.renameTabFailed'), type: 'error' });
    }, 'tabs:name');
  }

  _confirmDeleteNode(nodeId) {
    const node = findNode(nodeId);
    if (!node)
      return;

    this._openDeleteConfirmationModal(
      t('sidebar.deleteEntryTitle', { name: node.name }),
      t('sidebar.deleteEntryMessage', { name: node.name }),
      () => {
        notifyOpenProjectChange((project) => {
          const tab = getActiveTab();
          if (!tab)
            return;
          
          removeNodeById(nodeId, tab.nodes, project, tab.folderName ?? tab.name);
          const activeNodeID = session.get('activeNodeId');
          if (activeNodeID === nodeId || !findNode(activeNodeID)) {
            session.set('activeNodeId', null);
          }
        }, 'tabs:nodes');

        eventBus.emit('toast:show', { message: t('sidebar.entryDeleted'), type: 'success' });
      }
    );
  }
}