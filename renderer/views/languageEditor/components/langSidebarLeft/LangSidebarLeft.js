import { Component } from '@core/Component.js';
import { eventBus } from '@core/EventBus.js';
import { ResizeController } from '@core/ResizeController.js';
import { t } from '@core/i18n/I18n.js';
import { getOpenProject } from '@data/ProjectManager.js';
import {
  findSyntaxState,
  addSyntaxState,
  removeSyntaxState,
  addSyntaxStateRule,
  removeSyntaxStateRule,
  duplicateSyntaxStateRule,
  moveSyntaxStateRule,
  moveSyntaxState,
  updateSyntaxDefinition,
  getSyntaxStateReferences,
  getFreeSyntaxName,
  updateSyntaxState,
  updateSyntaxStateRule,
  isSyntaxStateNameFree,
  isSyntaxRuleNameFree,
  insertSyntaxStateRule,
  insertSyntaxState,
  remapSyntaxStateReferences,
  RuleType,
} from '@data/SyntaxDefinitionManager.js';
import { openMenu } from '@common/MenuManager.js';
import { CLIPBOARD_TYPE, writeClipboard, readClipboard, peekClipboard, getCutMark, clearCutMark } from '@core/Clipboard.js';
import { buildSyntaxClip, readSyntaxClip } from '@data/ClipboardData.js';
import { askChoice } from '@common/BaseModals.js';
import { DragDropHelper } from '@common/DragDropHelper.js';
import { escapeHTML } from '@common/Common.js';
import { validateName, VALIDATION_TYPE } from '@common/Validations.js';
import {
  getExpandAllIcon,
  getCollapseAllIcon,
  getPlusIcon,
  getStackIcon,
  getGripIcon,
  getChevronRightIcon,
  getMoreIcon,
  getCopyIcon,
  getTrashIcon,
  getEditIcon,
  getArrowUpIcon,
  getArrowDownIcon,
} from '@ui/Icon.js';
import { LANG_EDITOR_EVENTS, getEditedLanguage, getRuleBadge } from '../helpers/LangEditorHelper.js';

const tx = (key, vars) => escapeHTML(t(`languageEditor.tree.${key}`, vars));

export default class LangSidebarLeft extends Component {

  async onLoad() {
    this._langId = this.props.langId;
    this._selection = this.props.getSelection();
    this._query = '';

    const lang = this._lang();
    // root and the state of the selection start open
    this._openStates = new Set([lang?.rootStateId, this._selection.stateId].filter(Boolean));

    this._resize = new ResizeController(this.container, {
      initialSize: 240,
      minSize: 170,
      maxSize: 500,
      keepRatio: false,
      direction: 'right',
    });

    this.element('add-state').innerHTML = getPlusIcon();
    this.element('expand-all').innerHTML = getExpandAllIcon();
    this.element('collapse-all').innerHTML = getCollapseAllIcon();

    this.element('add-state').addEventListener('click', () => this._addState());
    this.element('expand-all').addEventListener('click', () => {
      this._openStates = new Set(this._lang()?.states.map(s => s.id) ?? []);
      this._render();
    });
    this.element('collapse-all').addEventListener('click', () => {
      this._openStates.clear();
      this._render();
    });
    this.element('search').addEventListener('input', event => {
      this._query = event.target.value.trim().toLowerCase();
      this._render();
    });

    const tree = this.element('tree');
    tree.addEventListener('click', event => this._onTreeClick(event));
    tree.addEventListener('contextmenu', event => this._onContextMenu(event));
    tree.addEventListener('keydown', event => this._onKeyDown(event));

    // Shift shows the quick actions of a rule instead of "⋯" (like the doc editor sidebar)
    const root = this.container.querySelector('.lang-sidebar-left');
    this._onShiftKey = event => {
      if (event.key === 'Shift')
        root?.classList.toggle('lang-sidebar-left--shift', event.type === 'keydown');
    };
    this._onShiftReset = () => root?.classList.remove('lang-sidebar-left--shift');
    document.addEventListener('keydown', this._onShiftKey);
    document.addEventListener('keyup', this._onShiftKey);
    window.addEventListener('blur', this._onShiftReset);

    this._dnd = new DragDropHelper(tree, {
      // "Add rule" is a drop target too: the end of the block of an open state
      itemSelector: '.lang-tree__row, .lang-tree__add-rule',
      // a state row (not the root) is dragged by itself, a rule by its grip
      handleSelector: '.lang-tree__grip, .lang-tree__row--state[draggable="true"]',
      idAttribute: 'rowId',
      nestable: true,
      getDropPositions: (target, dragged) => this._dropPositions(target, dragged),
      onReorder: (draggedId, targetId, position) => this._onDrop(draggedId, targetId, position),
    });

    this.subscribe(LANG_EDITOR_EVENTS.selected, selection => {
      this._selection = selection;
      // a selected rule has to be visible; a state opens / closes only by a click on its row
      if (selection.ruleId)
        this._openStates.add(selection.stateId);
      this._render();
      this._scrollToSelection();
    });
    this.subscribe('session:change:openProject:languages', () => this._render());
    this.subscribe('session:change:openProject', () => this._render());
    this.subscribe(LANG_EDITOR_EVENTS.previewStats, ({ ruleHits }) => this._updateHits(ruleHits));
    // debugger: the rule of the current step is marked
    this.subscribe(LANG_EDITOR_EVENTS.debug, ({ active, ruleId }) => {
      this._debugRuleId = active ? ruleId ?? null : null;
      this._markDebugRule();
    });
    // F2 (Edit:rename, InitHotkeys.js): the selected state / rule
    this.subscribe('rename:request', ({ context } = {}) => {
      const { stateId, ruleId } = this._selection ?? {};
      if (context === 'languageEditor' && stateId)
        this._startRename(stateId, ruleId ?? null);
    });
    // Ctrl+C / X / V (Edit:copy / cut / paste): the selected state / rule (cut: only a rule)
    this.subscribe('clipboard:request', ({ action, context } = {}) => {
      const { stateId, ruleId } = this._selection ?? {};
      if (context !== 'languageEditor' || !stateId)
        return;
      if (action === 'paste')
        this._paste(stateId, ruleId ?? null);
      else if (action === 'copy' || ruleId)
        this._copy(stateId, ruleId ?? null, action === 'cut');
    });
    this.subscribe('clipboard:cut:change', () => this._render());

    this._render();
  }

  onDestroy() {
    this._resize.destroy();
    this._dnd.destroy();
    document.removeEventListener('keydown', this._onShiftKey);
    document.removeEventListener('keyup', this._onShiftKey);
    window.removeEventListener('blur', this._onShiftReset);
  }

  _lang() {
    return getEditedLanguage(this._langId);
  }

  _select(stateId, ruleId = null) {
    eventBus.emit(LANG_EDITOR_EVENTS.select, { stateId, ruleId });
  }

  // ─── Rendering ────────────────────────────────────────────────────────────

  _render() {
    const lang = this._lang();
    const tree = this.element('tree');
    if (!lang || !tree)
      return;

    // the inline rename input would be lost: _finishRename renders
    if (this._renaming)
      return;

    const query = this._query;
    let html = '';

    for (const state of this._sortedStates(lang)) {
      const stateMatches = !query || state.name.toLowerCase().includes(query);
      const rules = query && !stateMatches
        ? state.rules.filter(rule => rule.name.toLowerCase().includes(query))
        : state.rules;
      if (query && !stateMatches && !rules.length)
        continue;

      // while searching every state with matches is open
      const open = query ? true : this._openStates.has(state.id);
      html += this._stateRowHTML(lang, state, open);

      if (open) {
        for (const rule of rules)
          html += this._ruleRowHTML(state, rule);
        if (!query)
          html += `<button type="button" class="lang-tree__add-rule" data-add-rule="${escapeHTML(state.id)}" data-row-id="add:${escapeHTML(state.id)}" data-state-id="${escapeHTML(state.id)}">${getPlusIcon()}${tx('addRule')}</button>`;
      }
    }

    // a row with the focus is replaced: give it to the new one (a click selects and re-renders,
    // the keyboard keys like F2 must keep working on the clicked row)
    const active = document.activeElement;
    const focusedRowId = tree.contains(active) ? active.closest('.lang-tree__row')?.dataset.rowId ?? null : null;

    tree.innerHTML = html || `<div class="lang-tree__empty">${tx(query ? 'noMatches' : 'empty')}</div>`;
    this._markDebugRule();

    if (focusedRowId) {
      const target = tree.querySelector(`.lang-tree__row[data-row-id="${CSS.escape(focusedRowId)}"]`)
        ?? tree.querySelector('.lang-tree__row.is-selected');
      target?.focus({ preventScroll: true });
    }
  }

  /** root first, then in their order */
  _sortedStates(lang) {
    const root = findSyntaxState(lang, lang.rootStateId);
    return root ? [root, ...lang.states.filter(s => s !== root)] : [...lang.states];
  }

  _stateRowHTML(lang, state, open) {
    const isRoot = state.id === lang.rootStateId;
    const selected = this._selection.stateId === state.id && !this._selection.ruleId;
    const id = escapeHTML(state.id);
    const move = this._stateNeighbors(lang, state.id);
    return `
      <div class="lang-tree__row lang-tree__row--state ${open ? 'is-open' : ''} ${selected ? 'is-selected' : ''}" ${isRoot ? '' : 'draggable="true"'}
           role="treeitem" aria-expanded="${open}" aria-selected="${selected}" tabindex="${selected ? 0 : -1}"
           data-row-id="state:${id}" data-state-id="${id}">
        <span class="lang-tree__chevron" aria-hidden="true">${getChevronRightIcon()}</span>
        <span class="lang-tree__state-icon" aria-hidden="true">${getStackIcon()}</span>
        <span class="lang-tree__name">${this._highlight(state.name)}</span>
        ${isRoot ? `<span class="lang-tree__root-tag" title="${tx('rootTitle')}">${tx('root')}</span>` : ''}
        <span class="lang-tree__count" title="${tx('ruleCount', { count: state.rules.length })}">${state.rules.length}</span>
        <span class="lang-tree__actions">
          <button type="button" class="icon-button icon-button--small lang-tree__more" data-action="state-menu" tabindex="-1" title="${tx('moreShift')}" aria-label="${escapeHTML(t('common.moreActions'))}">${getMoreIcon()}</button>
          <button type="button" class="icon-button icon-button--small lang-tree__quick-action" data-action="add-rule" tabindex="-1" title="${tx('addRule')}" aria-label="${tx('addRule')}">${getPlusIcon()}</button>
          <button type="button" class="icon-button icon-button--small lang-tree__quick-action" data-action="rename-state" tabindex="-1" title="${tx('rename')}" aria-label="${tx('rename')}">${getEditIcon()}</button>
          <button type="button" class="icon-button icon-button--small lang-tree__quick-action" data-action="state-up" tabindex="-1" title="${tx('moveUp')}" aria-label="${tx('moveUp')}" ${move.up ? '' : 'disabled'}>${getArrowUpIcon()}</button>
          <button type="button" class="icon-button icon-button--small lang-tree__quick-action" data-action="state-down" tabindex="-1" title="${tx('moveDown')}" aria-label="${tx('moveDown')}" ${move.down ? '' : 'disabled'}>${getArrowDownIcon()}</button>
          <button type="button" class="icon-button icon-button--small icon-button--danger lang-tree__quick-action" data-action="delete-state" tabindex="-1" title="${tx(isRoot ? 'rootNoDelete' : 'deleteState')}" aria-label="${tx('deleteState')}" ${isRoot ? 'disabled' : ''}>${getTrashIcon()}</button>
        </span>
      </div>`;
  }

  _ruleRowHTML(state, rule) {
    const badge = getRuleBadge(rule);
    const selected = this._selection.ruleId === rule.id;
    const cut = getCutMark(CLIPBOARD_TYPE.SYNTAX_RULE);
    const isCut = cut?.scope === this._clipScope() && cut.ids[0] === rule.id;
    return `
      <div class="lang-tree__row lang-tree__row--rule ${selected ? 'is-selected' : ''} ${isCut ? 'is-cut' : ''}" draggable="true"
           role="treeitem" aria-selected="${selected}" tabindex="${selected ? 0 : -1}"
           data-row-id="rule:${escapeHTML(state.id)}:${escapeHTML(rule.id)}" data-state-id="${escapeHTML(state.id)}" data-rule-id="${escapeHTML(rule.id)}">
        <span class="lang-tree__grip" title="${tx('drag')}" aria-hidden="true">${getGripIcon()}</span>
        <span class="lang-badge lang-badge--${badge.modifier}" title="${escapeHTML(badge.title)}">${escapeHTML(badge.text)}</span>
        <span class="lang-tree__name">${this._highlight(rule.name)}</span>
        ${this._hitsHTML(rule)}
        <span class="lang-tree__actions">
          <button type="button" class="icon-button icon-button--small lang-tree__more" data-action="rule-menu" tabindex="-1" title="${tx('moreShift')}" aria-label="${escapeHTML(t('common.moreActions'))}">${getMoreIcon()}</button>
          <button type="button" class="icon-button icon-button--small lang-tree__quick-action" data-action="rename-rule" tabindex="-1" title="${tx('rename')}" aria-label="${tx('rename')}">${getEditIcon()}</button>
          <button type="button" class="icon-button icon-button--small lang-tree__quick-action" data-action="move-up" tabindex="-1" title="${tx('moveUp')}" aria-label="${tx('moveUp')}">${getArrowUpIcon()}</button>
          <button type="button" class="icon-button icon-button--small lang-tree__quick-action" data-action="move-down" tabindex="-1" title="${tx('moveDown')}" aria-label="${tx('moveDown')}">${getArrowDownIcon()}</button>
          <button type="button" class="icon-button icon-button--small lang-tree__quick-action" data-action="duplicate-rule" tabindex="-1" title="${tx('duplicate')}" aria-label="${tx('duplicate')}">${getCopyIcon()}</button>
          <button type="button" class="icon-button icon-button--small icon-button--danger lang-tree__quick-action" data-action="delete-rule" tabindex="-1" title="${tx('delete')}" aria-label="${tx('delete')}">${getTrashIcon()}</button>
        </span>
      </div>`;
  }

  /** Matches of a rule in the preview example (not for includes: their rules count). */
  _hitsHTML(rule) {
    if (!this._ruleHits || rule.type === RuleType.INCLUDE)
      return '';
    const count = this._ruleHits[rule.id] ?? 0;
    return `<span class="lang-tree__count lang-tree__hits${count ? '' : ' is-zero'}" data-hits-rule="${escapeHTML(rule.id)}" title="${escapeHTML(t('languageEditor.preview.hits', { count }))}">${count}</span>`;
  }

  /** Marks the row of the rule of the current debugger step (without building the tree again). */
  _markDebugRule() {
    const tree = this.element('tree');
    if (!tree)
      return;
    tree.querySelectorAll('.lang-tree__row.is-debug-now').forEach(row => row.classList.remove('is-debug-now'));
    if (!this._debugRuleId)
      return;
    tree.querySelectorAll(`.lang-tree__row[data-rule-id="${CSS.escape(this._debugRuleId)}"]`)
      .forEach(row => row.classList.add('is-debug-now'));
  }

  /** New counts without building the tree again (they change while typing in the preview). */
  _updateHits(ruleHits) {
    const hadHits = !!this._ruleHits;
    this._ruleHits = ruleHits ?? {};
    if (!hadHits) {
      this._render();
      return;
    }
    this.element('tree')?.querySelectorAll('[data-hits-rule]').forEach(el => {
      const count = this._ruleHits[el.dataset.hitsRule] ?? 0;
      el.textContent = String(count);
      el.classList.toggle('is-zero', !count);
      el.title = t('languageEditor.preview.hits', { count });
    });
  }

  /** index of a rule in its state and the number of rules, for move up / down */
  _ruleIndex(stateId, ruleId) {
    const state = findSyntaxState(this._lang(), stateId);
    return { index: state?.rules.findIndex(r => r.id === ruleId) ?? -1, count: state?.rules.length ?? 0 };
  }

  /** escaped name with the search match marked */
  _highlight(name) {
    const index = this._query ? name.toLowerCase().indexOf(this._query) : -1;
    if (index === -1)
      return escapeHTML(name);
    const end = index + this._query.length;
    return `${escapeHTML(name.slice(0, index))}<span class="lang-tree__match">${escapeHTML(name.slice(index, end))}</span>${escapeHTML(name.slice(end))}`;
  }

  _scrollToSelection() {
    this.element('tree')?.querySelector('.lang-tree__row.is-selected')?.scrollIntoView({ block: 'nearest' });
  }

  // ─── Interaction ──────────────────────────────────────────────────────────

  _toggleState(stateId) {
    if (this._openStates.has(stateId))
      this._openStates.delete(stateId);
    else
      this._openStates.add(stateId);
    this._render();
  }

  _onTreeClick(event) {
    const addRule = event.target.closest('[data-add-rule]');
    if (addRule) {
      this._addRule(addRule.dataset.addRule);
      return;
    }

    const row = event.target.closest('.lang-tree__row');
    if (!row || event.target.closest('.lang-tree__rename'))
      return;
    const { stateId, ruleId } = row.dataset;

    const action = event.target.closest('[data-action]')?.dataset.action;
    switch (action) {
      case 'state-menu':     this._openStateMenu(stateId, { anchor: event.target.closest('button') }); return;
      case 'add-rule':       this._addRule(stateId); return;
      case 'rename-state':   this._startRename(stateId); return;
      case 'state-up':       this._moveStateBy(stateId, -1); return;
      case 'state-down':     this._moveStateBy(stateId, 1); return;
      case 'delete-state':   this._deleteState(stateId); return;
      case 'rule-menu':      this._openRuleMenu(stateId, ruleId, { anchor: event.target.closest('button') }); return;
      case 'rename-rule':    this._startRename(stateId, ruleId); return;
      case 'move-up': {
        const { index } = this._ruleIndex(stateId, ruleId);
        if (index > 0)
          this._moveRule(stateId, ruleId, stateId, index - 1);
        return;
      }
      case 'move-down': {
        const { index, count } = this._ruleIndex(stateId, ruleId);
        if (index !== -1 && index < count - 1)
          this._moveRule(stateId, ruleId, stateId, index + 1);
        return;
      }
      case 'duplicate-rule': this._duplicateRule(stateId, ruleId); return;
      case 'delete-rule':    this._deleteRule(stateId, ruleId); return;
    }

    // a click anywhere on a state row opens / closes it
    if (!ruleId)
      this._toggleState(stateId);
    this._select(stateId, ruleId ?? null);
  }

  async _onContextMenu(event) {
    const row = event.target.closest('.lang-tree__row');
    if (!row)
      return;
    event.preventDefault();
    const { stateId, ruleId } = row.dataset;
    const position = { x: event.clientX, y: event.clientY };
    const clip = await peekClipboard();
    if (ruleId)
      this._openRuleMenu(stateId, ruleId, position, clip);
    else
      this._openStateMenu(stateId, position, clip);
  }

  /** Up / Down move the selection, Left / Right close / open a state, Delete removes a rule */
  _onKeyDown(event) {
    const row = event.target.closest('.lang-tree__row');
    if (!row || event.target.closest('button, input'))
      return;

    const rows = [...this.element('tree').querySelectorAll('.lang-tree__row')];
    const index = rows.indexOf(row);
    const { stateId, ruleId } = row.dataset;
    const go = target => {
      if (!target)
        return;
      event.preventDefault();
      this._select(target.dataset.stateId, target.dataset.ruleId ?? null);
      requestAnimationFrame(() => this.element('tree')?.querySelector('.lang-tree__row.is-selected')?.focus());
    };

    switch (event.key) {
      case 'ArrowDown': go(rows[index + 1]); break;
      case 'ArrowUp':   go(rows[index - 1]); break;
      case 'ArrowRight':
        if (!ruleId && !this._openStates.has(stateId)) {
          event.preventDefault();
          this._toggleState(stateId);
        }
        break;
      case 'ArrowLeft':
        event.preventDefault();
        if (ruleId)
          go(rows.find(r => r.dataset.stateId === stateId && !r.dataset.ruleId));
        else if (this._openStates.has(stateId))
          this._toggleState(stateId);
        break;
      case 'Delete':
        if (ruleId) {
          event.preventDefault();
          this._deleteRule(stateId, ruleId);
        }
        break;
    }
  }

  // ─── Inline rename ────────────────────────────────────────────────────────

  /**
   * Turns the name of a row into an input: Enter / blur saves, Escape cancels.
   * The row is selected first; its actions are hidden while renaming.
   * @param {string} stateId
   * @param {string|null} [ruleId]
   */
  _startRename(stateId, ruleId = null) {
    if (this._renaming)
      this._finishRename(false);

    this._select(stateId, ruleId);
    const lang = this._lang();
    const state = findSyntaxState(lang, stateId);
    const rule = ruleId ? state?.rules.find(r => r.id === ruleId) : null;
    if (!state || (ruleId && !rule))
      return;

    const selector = ruleId
      ? `.lang-tree__row--rule[data-rule-id="${CSS.escape(ruleId)}"]`
      : `.lang-tree__row--state[data-state-id="${CSS.escape(stateId)}"]`;
    const row = this.element('tree')?.querySelector(selector);
    const nameEl = row?.querySelector('.lang-tree__name');
    if (!nameEl)
      return;

    const oldName = rule ? rule.name : state.name;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'lang-tree__rename';
    input.value = oldName;
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', t(rule ? 'languageEditor.props.ruleName' : 'languageEditor.props.stateName'));

    row.classList.add('is-renaming');
    row.draggable = false;
    nameEl.replaceWith(input);
    this._renaming = { stateId, ruleId, oldName, input };

    const isFree = name => rule ? isSyntaxRuleNameFree(state, name, rule.id) : isSyntaxStateNameFree(lang, name, state.id);
    input.addEventListener('input', () => {
      const name = input.value.trim();
      const error = name === oldName ? null : validateName(VALIDATION_TYPE.SYNTAX_NAME, name, { isTaken: n => !isFree(n) });
      input.classList.toggle('is-invalid', !!error);
      input.title = error?.message ?? '';
    });
    input.addEventListener('keydown', event => {
      event.stopPropagation(); // not the tree keys (arrows, Delete, F2)
      if (event.key === 'Enter') {
        event.preventDefault();
        this._finishRename(true, true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this._finishRename(false, true);
      }
    });
    // clicking somewhere else saves, the focus stays where the click went
    input.addEventListener('blur', () => this._finishRename(true, false));

    input.focus();
    input.select();
  }

  /**
   * @param {boolean} save - false (Escape) keeps the old name
   * @param {boolean} refocus - focus the row again (Enter / Escape, not on blur)
   */
  _finishRename(save, refocus = false) {
    const renaming = this._renaming;
    if (!renaming)
      return;
    this._renaming = null; // before the change, so its render is not held back

    const { stateId, ruleId, oldName, input } = renaming;
    const name = input.value.trim();
    const lang = this._lang();
    const state = findSyntaxState(lang, stateId);

    if (save && name !== oldName && state) {
      const error = validateName(VALIDATION_TYPE.SYNTAX_NAME, name, {
        isTaken: n => !(ruleId ? isSyntaxRuleNameFree(state, n, ruleId) : isSyntaxStateNameFree(lang, n, stateId)),
      });
      if (error)
        eventBus.emit('toast:show', { message: error.message, type: 'error' });
      else if (ruleId)
        updateSyntaxStateRule(getOpenProject(), lang.id, stateId, ruleId, { name });
      else
        updateSyntaxState(getOpenProject(), lang.id, stateId, { name });
    }

    // the row with its name instead of the input (and anything held back meanwhile)
    this._render();
    if (refocus)
      this.element('tree')?.querySelector('.lang-tree__row.is-selected')?.focus();
  }

  // ─── Menus ────────────────────────────────────────────────────────────────

  /**
   * Menu position from a button (measured before selecting: the selection re-renders
   * the tree and removes the button) or from the cursor.
   */
  _menuPlace(position) {
    if (!position.anchor)
      return position;
    const rect = position.anchor.getBoundingClientRect();
    return { x: rect.right, y: rect.bottom, align: 'end' };
  }

  /**
   * @param {string} stateId
   * @param {Object} position
   * @param {Object|null|undefined} [clip] - peekClipboard(), undefined: unknown ("Paste" stays enabled)
   */
  _openStateMenu(stateId, position, clip = undefined) {
    const lang = this._lang();
    const isRoot = lang?.rootStateId === stateId;
    const move = this._stateNeighbors(lang, stateId);
    const place = this._menuPlace(position);
    this._select(stateId);
    openMenu([
      { name: t('languageEditor.tree.addRule'), action: () => this._addRule(stateId) },
      { name: t('languageEditor.tree.rename'), action: () => this._startRename(stateId) },
      { name: t('languageEditor.tree.makeRoot'), disabled: isRoot, action: () => this._makeRoot(stateId) },
      { divider: true },
      { name: t('languageEditor.tree.moveUp'), disabled: !move.up, action: () => this._moveStateBy(stateId, -1) },
      { name: t('languageEditor.tree.moveDown'), disabled: !move.down, action: () => this._moveStateBy(stateId, 1) },
      { divider: true },
      ...this._clipboardMenuItems(stateId, null, clip),
      { divider: true },
      { name: t('languageEditor.tree.deleteState'), danger: true, disabled: isRoot,
        description: isRoot ? t('languageEditor.tree.rootNoDelete') : undefined,
        action: () => this._deleteState(stateId) },
    ], place);
  }

  /** @param {Object|null|undefined} [clip] - see _openStateMenu */
  _openRuleMenu(stateId, ruleId, position, clip = undefined) {
    const state = findSyntaxState(this._lang(), stateId);
    const index = state?.rules.findIndex(r => r.id === ruleId) ?? -1;
    const otherStates = this._lang().states.filter(s => s.id !== stateId);
    const place = this._menuPlace(position);
    this._select(stateId, ruleId);
    openMenu([
      { name: t('languageEditor.tree.rename'), action: () => this._startRename(stateId, ruleId) },
      { name: t('languageEditor.tree.duplicate'), action: () => this._duplicateRule(stateId, ruleId) },
      { divider: true },
      { name: t('languageEditor.tree.moveUp'), disabled: index <= 0, action: () => this._moveRule(stateId, ruleId, stateId, index - 1) },
      { name: t('languageEditor.tree.moveDown'), disabled: index === -1 || index >= state.rules.length - 1, action: () => this._moveRule(stateId, ruleId, stateId, index + 1) },
      // no other state: a disabled item (a submenu can't be disabled)
      otherStates.length
        ? { name: t('languageEditor.tree.moveTo'), items: otherStates
          .map(s => ({ name: s.name, action: () => this._moveRule(stateId, ruleId, s.id, s.rules.length) })) }
        : { name: t('languageEditor.tree.moveTo'), disabled: true },
      { divider: true },
      ...this._clipboardMenuItems(stateId, ruleId, clip),
      { divider: true },
      { name: t('languageEditor.tree.delete'), danger: true, action: () => this._deleteRule(stateId, ruleId) },
    ], place);
  }

  /** Copy / cut (only rules) / paste of a menu. */
  _clipboardMenuItems(stateId, ruleId, clip) {
    const types = [CLIPBOARD_TYPE.SYNTAX_RULE, CLIPBOARD_TYPE.SYNTAX_STATE];
    const canPaste = clip === undefined || types.includes(clip?.type) || !!clip?.newer;
    const shortcut = name => ({ shortcut: name, shortcutContext: 'global' });
    return [
      { name: t('common.clipboard.copy'), ...shortcut('Edit:copy'), action: () => this._copy(stateId, ruleId) },
      ...(ruleId ? [{ name: t('common.clipboard.cut'), ...shortcut('Edit:cut'), action: () => this._copy(stateId, ruleId, true) }] : []),
      { name: t('common.clipboard.paste'), ...shortcut('Edit:paste'), disabled: !canPaste, action: () => this._paste(stateId, ruleId) },
    ];
  }

  // ─── Clipboard ────────────────────────────────────────────────────────────

  /** where a cut rule is moved on paste instead of copied: this language */
  _clipScope() {
    return `${getOpenProject()?.id}:${this._langId}`;
  }

  /**
   * Copies a rule, or a state with its rules. Cut (rules) only marks it, a paste in this language moves it.
   * @param {string} stateId
   * @param {string|null} ruleId
   * @param {boolean} [cut]
   */
  async _copy(stateId, ruleId, cut = false) {
    const lang = this._lang();
    const clip = lang ? buildSyntaxClip(lang, stateId, ruleId) : null;
    if (!clip)
      return;

    const type = ruleId ? CLIPBOARD_TYPE.SYNTAX_RULE : CLIPBOARD_TYPE.SYNTAX_STATE;
    const ok = await writeClipboard(type, clip.payload, clip.text, {
      cut: cut && ruleId ? { ids: [ruleId], scope: this._clipScope() } : null,
    });
    const state = findSyntaxState(lang, stateId);
    const name = ruleId ? state?.rules.find(r => r.id === ruleId)?.name : state?.name;
    eventBus.emit('toast:show', ok
      ? { message: t(cut && ruleId ? 'common.clipboard.cutDone' : 'common.clipboard.copied', { name: name ?? '' }), type: 'success' }
      : { message: t('common.clipboard.failed'), type: 'error' });
  }

  /**
   * Pastes a rule after `ruleId` (without one at the end of the state), a state after the
   * state. References to states are matched in this language (see remapSyntaxStateReferences).
   * @param {string} stateId
   * @param {string|null} ruleId
   */
  async _paste(stateId, ruleId) {
    const lang = this._lang();
    if (!lang || !findSyntaxState(lang, stateId))
      return;

    const clip = await readClipboard();
    if (clip?.newer) {
      eventBus.emit('toast:show', { message: t('common.clipboard.newer', { version: clip.appVersion ?? '?' }), type: 'error' });
      return;
    }
    if (clip?.type === CLIPBOARD_TYPE.SYNTAX_RULE && clip.cut?.scope === this._clipScope()
      && this._pasteCutRule(clip.cut.ids[0], stateId, ruleId))
      return;

    const types = [CLIPBOARD_TYPE.SYNTAX_RULE, CLIPBOARD_TYPE.SYNTAX_STATE];
    const data = types.includes(clip?.type) ? readSyntaxClip(clip.payload) : null;
    if (!data) {
      eventBus.emit('toast:show', { message: t('common.clipboard.nothingToPaste'), type: 'error' });
      return;
    }

    const copy = JSON.parse(JSON.stringify(data.rule ?? data.state));
    remapSyntaxStateReferences(copy, data.sourceDef, lang);
    if (data.rule) {
      const created = insertSyntaxStateRule(getOpenProject(), lang.id, stateId, copy, ruleId);
      if (created) {
        this._openStates.add(stateId);
        this._select(stateId, created.id);
      }
    } else {
      const created = insertSyntaxState(getOpenProject(), lang.id, copy, stateId);
      if (created) {
        this._openStates.add(created.id);
        this._select(created.id);
      }
    }
  }

  /**
   * Moves the cut rule after `ruleId` / to the end of the state.
   * @returns {boolean} false if the cut rule no longer exists (then it is pasted as a copy)
   */
  _pasteCutRule(cutRuleId, stateId, ruleId) {
    const from = this._lang().states.find(s => s.rules.some(r => r.id === cutRuleId));
    if (!from)
      return false;

    clearCutMark();
    if (cutRuleId === ruleId)
      return true;
    // index in the target state without the moved rule
    const rules = findSyntaxState(this._lang(), stateId).rules.filter(r => r.id !== cutRuleId);
    const index = ruleId ? rules.findIndex(r => r.id === ruleId) + 1 : rules.length;
    this._moveRule(from.id, cutRuleId, stateId, index);
    return true;
  }

  // ─── Changes ──────────────────────────────────────────────────────────────

  _addState() {
    const lang = this._lang();
    if (!lang)
      return;
    const name = getFreeSyntaxName(t('languageEditor.tree.newStateName'), lang.states.map(s => s.name));
    const created = addSyntaxState(getOpenProject(), lang.id, name);
    if (!created)
      return;
    this._openStates.add(created.id);
    this._startRename(created.id);
  }

  _addRule(stateId) {
    const lang = this._lang();
    const state = findSyntaxState(lang, stateId);
    if (!state)
      return;
    const name = getFreeSyntaxName(t('languageEditor.tree.newRuleName'), state.rules.map(r => r.name));
    const created = addSyntaxStateRule(getOpenProject(), lang.id, stateId, name);
    if (!created)
      return;
    this._openStates.add(stateId);
    this._startRename(stateId, created.id);
  }

  _duplicateRule(stateId, ruleId) {
    const copy = duplicateSyntaxStateRule(getOpenProject(), this._langId, stateId, ruleId,
      name => t('languageEditor.tree.copyName', { name }));
    if (copy)
      this._select(stateId, copy.id);
  }

  _deleteRule(stateId, ruleId) {
    const state = findSyntaxState(this._lang(), stateId);
    const index = state?.rules.findIndex(r => r.id === ruleId) ?? -1;
    if (!removeSyntaxStateRule(getOpenProject(), this._langId, stateId, ruleId))
      return;
    // the next rule (or the previous / the state) gets the selection
    const next = state.rules[index] ?? state.rules[index - 1] ?? null;
    this._select(stateId, next?.id ?? null);
  }

  _moveRule(fromStateId, ruleId, toStateId, toIndex) {
    if (moveSyntaxStateRule(getOpenProject(), this._langId, fromStateId, ruleId, toStateId, toIndex)) {
      this._openStates.add(toStateId);
      this._select(toStateId, ruleId);
    }
  }

  /**
   * The states shown before / after a state, for move up / down. The root is always shown first
   * and doesn't move: it has no neighbors and is no neighbor.
   * @returns {{ up: Object|null, down: Object|null }}
   */
  _stateNeighbors(lang, stateId) {
    const others = (lang?.states ?? []).filter(s => s.id !== lang.rootStateId);
    const index = others.findIndex(s => s.id === stateId);
    if (index === -1)
      return { up: null, down: null };
    return { up: others[index - 1] ?? null, down: others[index + 1] ?? null };
  }

  _moveStateBy(stateId, delta) {
    const { up, down } = this._stateNeighbors(this._lang(), stateId);
    const target = delta < 0 ? up : down;
    if (target)
      this._moveStateNextTo(stateId, target.id, delta < 0 ? 'before' : 'after');
  }

  /** Puts a state before / after another one ('after' the root = the first one below it). */
  _moveStateNextTo(stateId, targetStateId, position) {
    const lang = this._lang();
    if (!lang || stateId === lang.rootStateId || stateId === targetStateId)
      return;
    const remaining = lang.states.filter(s => s.id !== stateId);
    let index;
    if (targetStateId === lang.rootStateId) {
      const first = remaining.findIndex(s => s.id !== lang.rootStateId);
      index = first === -1 ? remaining.length : first;
    } else {
      const targetIndex = remaining.findIndex(s => s.id === targetStateId);
      if (targetIndex === -1)
        return;
      index = position === 'before' ? targetIndex : targetIndex + 1;
    }
    if (moveSyntaxState(getOpenProject(), this._langId, stateId, index))
      this._select(stateId);
  }

  _makeRoot(stateId) {
    updateSyntaxDefinition(getOpenProject(), this._langId, { rootStateId: stateId });
  }

  async _deleteState(stateId) {
    const lang = this._lang();
    const state = findSyntaxState(lang, stateId);
    if (!state || lang.rootStateId === stateId)
      return;

    const refs = getSyntaxStateReferences(lang, stateId).filter(ref => ref.state.id !== stateId);
    const usedBy = [...new Set(refs.map(ref => `${ref.state.name} › ${ref.rule.name}`))];
    const message = [
      t('languageEditor.tree.deleteStateMessage', { name: state.name, count: state.rules.length }),
      usedBy.length ? t('languageEditor.tree.deleteStateRefs', { rules: usedBy.join(', ') }) : '',
    ].filter(Boolean).join(' ');

    const choice = await askChoice({
      title: t('languageEditor.tree.deleteStateTitle'),
      message,
      choices: [
        { id: 'cancel', label: t('common.cancel') },
        { id: 'delete', label: t('common.delete'), style: 'danger' },
      ],
    });
    if (choice === 'delete')
      removeSyntaxState(getOpenProject(), this._langId, stateId);
  }

  /**
   * @param {string} draggedId - 'rule:<stateId>:<ruleId>'
   * @param {string} targetId  - 'rule:…' or 'state:<stateId>'
   * @param {'before'|'after'|'into'} position
   */
  /**
   * Allowed drops: a rule before / after a rule or onto a state / its "Add rule" (to its end).
   * A state goes before / after the whole block of another state (its row, rules and "Add rule"):
   * before = on the state row, after = below the last row of the block (the state row if closed).
   * Nothing goes above the root, it stays first.
   */
  _dropPositions(target, dragged) {
    const { stateId, ruleId, rowId } = target.dataset;
    if (dragged?.dataset.rowId?.startsWith('state:')) {
      const next = target.nextElementSibling;
      const isBlockEnd = !next || next.dataset.stateId !== stateId;
      const isStateRow = rowId?.startsWith('state:');
      const positions = [];
      if (isStateRow && stateId !== this._lang()?.rootStateId)
        positions.push('before');
      if (isBlockEnd)
        positions.push('after');
      return positions;
    }
    return ruleId ? ['before', 'after'] : ['into'];
  }

  _onDrop(draggedId, targetId, position) {
    const [kind, fromStateId, ruleId] = draggedId.split(':');
    if (!targetId || draggedId === targetId)
      return;
    if (kind === 'state') {
      // any row of the target block stands for its state
      const [, targetStateId] = targetId.split(':');
      this._moveStateNextTo(fromStateId, targetStateId, position === 'before' ? 'before' : 'after');
      return;
    }
    if (kind !== 'rule')
      return;

    const lang = this._lang();
    const [targetKind, toStateId, targetRuleId] = targetId.split(':');
    const toState = findSyntaxState(lang, toStateId);
    if (!toState)
      return;

    // onto a state or its "Add rule": at its end
    if (targetKind === 'state' || targetKind === 'add') {
      const length = toState.rules.length - (fromStateId === toStateId ? 1 : 0);
      this._moveRule(fromStateId, ruleId, toStateId, length);
      return;
    }

    // onto a rule: before / after it ('into' counts as after), index without the dragged rule
    const remaining = toState.rules.filter(r => r.id !== ruleId);
    const targetIndex = remaining.findIndex(r => r.id === targetRuleId);
    if (targetIndex === -1)
      return;
    this._moveRule(fromStateId, ruleId, toStateId, position === 'before' ? targetIndex : targetIndex + 1);
  }
}
