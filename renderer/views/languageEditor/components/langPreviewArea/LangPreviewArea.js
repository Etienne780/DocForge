import { Component } from '@core/Component.js';
import { eventBus } from '@core/EventBus.js';
import { state } from '@core/State.js';
import { syntaxHighlighter } from '@core/syntaxHighlighter/SyntaxHighlighter.js';
import { t } from '@core/i18n/I18n.js';
import { escapeHTML } from '@common/Common.js';
import { askChoice } from '@common/BaseModals.js';
import { createLoadingStatus } from '@common/UIUtils.js';
import { getOpenProject } from '@data/ProjectManager.js';
import {
  findHighlightStyle,
  getPreviewExample,
  addSyntaxExample,
  updateSyntaxExample,
  updateSyntaxExampleCode,
  removeSyntaxExample,
  setSyntaxPreviewExample,
  duplicateHighlightStyle,
} from '@data/SyntaxDefinitionManager.js';
import { getWordWrapIcon, getWhitespaceIcon, getPaletteIcon, getEditIcon, getBugIcon } from '@ui/Icon.js';
import {
  LANG_EDITOR_EVENTS,
  getEditedLanguage,
  getStateName,
  getPreviewStyleId,
  setPreviewStyleId,
  findRuleOwnerState,
  createPreviewStyle,
  getShownExampleId,
  setShownExampleId,
} from '../helpers/LangEditorHelper.js';
import { PreviewCodeView } from './helpers/PreviewCodeView.js';
import { ExampleMenu } from './helpers/ExampleMenu.js';
import { ColorsDrawer } from './helpers/ColorsDrawer.js';
import { SymbolsPanel } from './helpers/SymbolsPanel.js';
import { LangDebugger } from './helpers/LangDebugger.js';
import { EditorTextHistory } from '@views/docEditor/components/docEditorArea/helpers/EditorTextHistory.js';

const tx = (key, vars) => escapeHTML(t(`languageEditor.preview.${key}`, vars));

/** Example code as the textarea has it (\r\n becomes \n there). */
const normalize = text => (text ?? '').replace(/\r\n?/g, '\n');

// the hint only shows for runs that take longer (most take a few ms: no flicker while typing)
const STATUS_DELAY_MS = 200;

/**
 * LangPreviewArea - center of the language editor: the example code with live highlighting
 * of the edited language (tooltip, Ctrl+Click selects the rule), the example list, the quick
 * colors of the preview style and the Symbols tab. In the debug mode the text can't be edited:
 * the debugger (LangDebugger) goes through the highlighting of it step by step.
 */
export default class LangPreviewArea extends Component {

  async onLoad() {
    this._langId = this.props.langId;
    this._exampleId = null;
    this._stats = null;
    this._running = false;
    this._pending = false;
    this._destroyed = false;
    this._tab = 'preview';
    this._mode = 'live';
    this._selectedRuleId = this.props.getSelection?.()?.ruleId ?? null;

    // small hint bottom right while the old highlighting stays (like the theme editor)
    this._status = createLoadingStatus(this.query('.lang-preview__body'), { label: t('languageEditor.preview.updating') });
    this._statusTimer = null;

    const input = this.element('input');
    this._codeView = new PreviewCodeView({
      scroll: this.element('scroll'),
      gutter: this.element('gutter'),
      lines: this.element('lines'),
      input,
      describeToken: data => this._describeToken(data),
      onCtrlClick: data => this._selectRuleOfToken(data),
      onCaret: () => this._renderPosition(),
      onStepClick: index => this._debugger.goToStepIndex(index),
    });

    this._debugger = new LangDebugger({
      bar: this.element('debug-bar'),
      details: this.element('debug-details'),
      getLang: () => this._lang(),
      onSelectRule: (stateId, ruleId) => {
        const owner = findRuleOwnerState(this._lang(), ruleId);
        eventBus.emit(LANG_EDITOR_EVENTS.select, { stateId: owner?.id ?? stateId, ruleId });
      },
      onChange: () => this._renderDebugCode(),
      onStop: () => this._setMode('live'),
    });

    // Ctrl+Z / Ctrl+Y like in the doc editor: an own text history per example (the browser one
    // is lost when the text is set from code, e.g. switching the example)
    this._textHistory = new EditorTextHistory(input, () => this._historyKey());

    this._exampleMenu = new ExampleMenu(this.element('examples'), {
      getLang: () => this._lang(),
      getCurrentId: () => this._exampleId,
      onSelect: id => this._switchExample(id),
      onRename: (id, name) => updateSyntaxExample(getOpenProject(), this._langId, id, { name }),
      onDuplicate: id => this._duplicateExample(id),
      onDelete: id => this._deleteExample(id),
      onNew: () => this._newExample(),
      onUseAsCardPreview: () => setSyntaxPreviewExample(getOpenProject(), this._langId, this._exampleId),
    });

    this._drawer = new ColorsDrawer(this.element('colors-drawer'), {
      getProject: () => getOpenProject(),
      getLang: () => this._lang(),
      getStyleId: () => this._styleId(),
      getTypeCounts: () => this._stats?.typeCounts ?? {},
      onCopyStyle: () => this._copyStyle(),
      onCreateStyle: () => {
        const lang = this._lang();
        if (lang)
          createPreviewStyle(getOpenProject(), lang);
      },
      onOpenStyleEditor: () => this._openStyleEditor(),
      onClose: () => this._setDrawerOpen(false),
    });

    this._symbols = new SymbolsPanel(this.element('symbols'), {
      getLang: () => this._lang(),
      getRegistered: () => this._stats?.symbols ?? [],
      onSelectRule: (stateId, ruleId) => eventBus.emit(LANG_EDITOR_EVENTS.select, { stateId, ruleId }),
    });

    this._setupToolbar();
    this._setupInput(input);

    this.subscribe('session:change:openProject:languages', () => this._onLanguageChange());
    this.subscribe('session:change:openProject', () => this._onLanguageChange());
    this.subscribe('session:change:openProject:languagesStyles', () => {
      this._drawer.render();
      this._requestHighlight();
    });
    this.subscribe(LANG_EDITOR_EVENTS.previewStyle, () => {
      this._drawer.render();
      this._requestHighlight();
    });
    this.subscribe(LANG_EDITOR_EVENTS.selected, ({ ruleId }) => {
      this._selectedRuleId = ruleId ?? null;
      this._codeView.setSelectedRule(ruleId);
      this._debugger.setMarkRule(ruleId);
    });
    this.subscribe(LANG_EDITOR_EVENTS.debugRunToRule, () => {
      if (this._mode === 'debug')
        this._debugger.runToRule();
    });
    // F10 / Shift+F10 / F5 / Shift+F5 (InitHotkeys.js, only while debugging)
    this.subscribe('languageEditor:debug-step', ({ action } = {}) => this._onDebugShortcut(action));

    this._codeView.setSelectedRule(this._selectedRuleId);
    this._debugger.setMarkRule(this._selectedRuleId);
    const lang = this._lang();
    const shownId = getShownExampleId(this._langId);
    const startId = lang?.examples?.some(e => e.id === shownId) ? shownId : getPreviewExample(lang)?.id ?? null;
    this._loadExample(startId);
  }

  onDestroy() {
    this._destroyed = true;
    clearTimeout(this._statusTimer);
    this._status?.destroy();
    if (this._mode === 'debug')
      eventBus.emit(LANG_EDITOR_EVENTS.debug, { active: false, ruleId: null });
    this._debugger?.destroy();
    this._textHistory?.destroy();
    this._codeView?.destroy();
    this._exampleMenu?.destroy();
    this._drawer?.destroy();
    this._symbols?.destroy();
  }

  _lang() {
    return getEditedLanguage(this._langId);
  }

  _styleId() {
    const lang = this._lang();
    return lang ? getPreviewStyleId(getOpenProject(), lang) : null;
  }

  // ─── Setup ────────────────────────────────────────────────────────────────

  _setupToolbar() {
    this.container.querySelectorAll('[data-tab]').forEach(tab => {
      tab.addEventListener('click', () => this._showTab(tab.dataset.tab));
    });

    const live = this.element('mode-live');
    const debug = this.element('mode-debug');
    live.innerHTML = `${getEditIcon()}<span>${escapeHTML(t('languageEditor.debug.modeLive'))}</span>`;
    debug.innerHTML = `${getBugIcon()}<span>${escapeHTML(t('languageEditor.debug.modeDebug'))}</span>`;
    live.setAttribute('aria-pressed', 'true');
    debug.setAttribute('aria-pressed', 'false');
    live.addEventListener('click', () => this._setMode('live'));
    debug.addEventListener('click', () => this._setMode('debug'));

    const wrap = this.element('wrap');
    wrap.innerHTML = getWordWrapIcon();
    wrap.addEventListener('click', () => state.set('languageEditorPreviewWrap', !state.get('languageEditorPreviewWrap')));

    const whitespace = this.element('whitespace');
    whitespace.innerHTML = getWhitespaceIcon();
    whitespace.addEventListener('click', () => state.set('languageEditorPreviewWhitespace', !state.get('languageEditorPreviewWhitespace')));

    const colors = this.element('colors');
    colors.innerHTML = `${getPaletteIcon()}<span>${tx('colors')}</span>`;
    colors.addEventListener('click', () => this._setDrawerOpen(!this._drawer.isOpen()));

    const applyToggles = () => {
      const isWrap = !!state.get('languageEditorPreviewWrap');
      const isWhitespace = !!state.get('languageEditorPreviewWhitespace');
      wrap.classList.toggle('is-active', isWrap);
      wrap.setAttribute('aria-pressed', String(isWrap));
      whitespace.classList.toggle('is-active', isWhitespace);
      whitespace.setAttribute('aria-pressed', String(isWhitespace));
      this._codeView.setWrap(isWrap);
      this._codeView.setWhitespace(isWhitespace);
    };
    this.subscribe('state:change:languageEditorPreviewWrap', applyToggles);
    this.subscribe('state:change:languageEditorPreviewWhitespace', applyToggles);
    applyToggles();
  }

  _setupInput(input) {
    input.addEventListener('input', () => {
      this._codeView.syncSize();
      this._storeText();
      this._requestHighlight();
    });

    // Ctrl+S is the normal project save (the example is part of the language)
    input.addEventListener('keydown', event => {
      // Tab inserts a tab (Shift+Tab leaves the input); execCommand keeps the native undo
      if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        document.execCommand('insertText', false, '\t');
      }
    });
  }

  _showTab(tab) {
    this._tab = tab;
    this.container.querySelectorAll('[data-tab]').forEach(button => {
      const active = button.dataset.tab === tab;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
    });
    this.container.querySelectorAll('[data-panel]').forEach(panel => {
      panel.classList.toggle('hidden', panel.dataset.panel !== tab);
    });
    if (tab === 'symbols')
      this._symbols.render();
  }

  // ─── Debug mode ───────────────────────────────────────────────────────────

  /** @param {'live'|'debug'} mode */
  _setMode(mode) {
    if (mode === this._mode)
      return;
    this._mode = mode;
    const debugging = mode === 'debug';

    this.container.querySelector('.language-editor__preview-area')?.classList.toggle('is-debugging', debugging);
    this.element('mode-live').classList.toggle('is-active', !debugging);
    this.element('mode-debug').classList.toggle('is-active', debugging);
    this.element('mode-live').setAttribute('aria-pressed', String(!debugging));
    this.element('mode-debug').setAttribute('aria-pressed', String(debugging));

    if (debugging) {
      this._showTab('preview');
      this._setDrawerOpen(false);
      this._debugger.reset();
      this._debugger.setMarkRule(this._selectedRuleId);
      this.element('input').blur();
    }
    this._codeView.setDebug(debugging);
    eventBus.emit(LANG_EDITOR_EVENTS.debug, { active: debugging, ruleId: null });
    this._renderPosition();
    this._requestHighlight();
  }

  _onDebugShortcut(action) {
    if (this._mode !== 'debug' || this._tab !== 'preview')
      return;
    switch (action) {
      case 'next':  this._debugger.step(1); break;
      case 'back':  this._debugger.step(-1); break;
      case 'run':   this._debugger.runToRule(); break;
      case 'first': this._debugger.first(); break;
    }
  }

  /** The code of the debug run up to the current step. */
  _renderDebugCode() {
    if (this._mode !== 'debug')
      return;
    const { lines, activeLine } = this._debugger.buildLines();
    this._codeView.renderDebug(lines, activeLine);
    this._renderPosition();
    eventBus.emit(LANG_EDITOR_EVENTS.debug, { active: true, ruleId: this._debugger.currentStep()?.ruleId ?? null });
  }

  _setDrawerOpen(open) {
    this._drawer.setOpen(open);
    this.element('colors').classList.toggle('is-active', open);
  }

  // ─── Examples ─────────────────────────────────────────────────────────────

  _currentExample() {
    return this._lang()?.examples?.find(example => example.id === this._exampleId) ?? null;
  }

  _savedText() {
    return normalize(this._currentExample()?.code);
  }

  /** Key of the text history: per language + example. */
  _historyKey() {
    return `${this._langId}:${this._exampleId ?? ''}`;
  }

  /** Shows an example. */
  _loadExample(exampleId) {
    this._exampleId = exampleId ?? null;
    setShownExampleId(this._langId, this._exampleId);
    const text = this._savedText();
    this._codeView.setText(text);
    // keeps the history of the example if its text is unchanged
    this._textHistory.load(this._historyKey(), text);
    this._exampleMenu.render();
    this._renderPosition();
    this._requestHighlight();
  }

  /**
   * The typed text goes into the example right away, like every other change of the language
   * (saved with the project, asked for when the editor is left). Typing in a row is one undo step
   * of the project. Without an example the first text creates one.
   */
  _storeText() {
    const project = getOpenProject();
    const text = this.element('input').value;
    if (text === this._savedText())
      return;

    this._ownChange(() => {
      if (this._currentExample()) {
        updateSyntaxExampleCode(project, this._langId, this._exampleId, text);
      } else {
        const example = addSyntaxExample(project, this._langId, t('languageEditor.examples.newName'), text);
        this._exampleId = example?.id ?? null;
        setShownExampleId(this._langId, this._exampleId);
        // the text history goes on under the new example
        this._textHistory.load(this._historyKey(), text);
      }
    });
    this._exampleMenu.render();
  }

  /**
   * Runs an own change of the examples: the language change it causes must not load another
   * example / text meanwhile (e.g. the first text creates an example, its id is known only after it).
   */
  _ownChange(change) {
    this._changing = true;
    try {
      change();
    } finally {
      this._changing = false;
    }
  }

  _switchExample(exampleId) {
    this._loadExample(exampleId);
  }

  _newExample() {
    const lang = this._lang();
    const names = new Set((lang?.examples ?? []).map(e => e.name));
    const base = t('languageEditor.examples.newName');
    let name = base;
    for (let i = 2; names.has(name); i++)
      name = `${base} ${i}`;
    const example = addSyntaxExample(getOpenProject(), this._langId, name, '');
    if (example)
      this._loadExample(example.id);
    this.element('input').focus();
  }

  _duplicateExample(exampleId) {
    const source = this._lang()?.examples?.find(e => e.id === exampleId);
    if (source)
      addSyntaxExample(getOpenProject(), this._langId, t('languageEditor.examples.copyName', { name: source.name }), source.code, source.id);
  }

  async _deleteExample(exampleId) {
    const example = this._lang()?.examples?.find(e => e.id === exampleId);
    if (!example)
      return;

    const choice = await askChoice({
      title: t('languageEditor.examples.deleteTitle'),
      message: t('languageEditor.examples.deleteMessage', { name: example.name }),
      choices: [
        { id: 'cancel', label: t('common.cancel') },
        { id: 'delete', label: t('common.delete'), style: 'danger' },
      ],
    });
    if (choice !== 'delete')
      return;

    removeSyntaxExample(getOpenProject(), this._langId, exampleId);
    // the language change shows another example if it was the open one
  }

  // ─── Changes ──────────────────────────────────────────────────────────────

  _onLanguageChange() {
    if (this._destroyed || this._changing || !getOpenProject())
      return;
    const lang = this._lang();
    if (!lang)
      return; // gone: the view navigates away

    if (this._exampleId && !this._currentExample()) {
      // deleted (or undo of its creation): the card example
      this._loadExample(getPreviewExample(lang)?.id ?? null);
    } else if (this.element('input').value !== this._savedText()) {
      // the code changed from outside (e.g. project undo): show it
      this._loadExample(this._exampleId);
    } else {
      this._exampleMenu.render();
      this._requestHighlight();
    }

    this.element('status-language').textContent = lang.name;
    this._drawer.render();
    if (this._tab === 'symbols')
      this._symbols.render();
  }

  // ─── Highlighting ─────────────────────────────────────────────────────────

  /** One run at a time; changes meanwhile start one more run after it (the latest text). */
  _requestHighlight() {
    if (this._running) {
      this._pending = true;
      return;
    }
    this._highlight();
  }

  async _highlight() {
    const project = getOpenProject();
    const lang = this._lang();
    if (!project || !lang || this._destroyed)
      return;

    this._running = true;
    this._pending = false;
    // runs one after another (pending) keep one timer
    this._statusTimer ??= setTimeout(() => this._status.show(), STATUS_DELAY_MS);
    const text = this.element('input').value;
    // the debug data is only built while the debugger is on
    const debug = this._mode === 'debug';

    try {
      const result = await syntaxHighlighter.highlightDefAsHTML({
        project,
        syntaxDefinition: lang,
        styleId: this._styleId(),
        text,
        annotate: true,
        debug,
      });
      // the mode changed meanwhile: one more run in the other mode
      if (debug !== (this._mode === 'debug'))
        this._pending = true;
      // a newer text or language is on its way: show that one
      if (!this._destroyed && !this._pending) {
        this._codeView.render(result.html, text);
        this._setStats(result.stats);
        if (debug)
          this._debugger.setRun(result.debug, text);
      }
    } catch (error) {
      console.error('[LangPreviewArea] highlighting failed:', error);
      if (debug && !this._destroyed) {
        eventBus.emit('toast:show', { message: t('languageEditor.debug.failed'), type: 'error' });
        this._debugger.setRun(null, text);
      }
    } finally {
      this._running = false;
      if (this._pending && !this._destroyed) {
        this._highlight();
      } else {
        clearTimeout(this._statusTimer);
        this._statusTimer = null;
        this._status.hide();
      }
    }
  }

  _setStats(stats) {
    this._stats = stats;
    this.element('status-tokens').textContent = stats ? t('languageEditor.preview.tokens', { count: stats.tokenCount }) : '';
    this.element('status-language').textContent = this._lang()?.name ?? '';
    eventBus.emit(LANG_EDITOR_EVENTS.previewStats, { ruleHits: stats?.ruleHits ?? {} });
    this._drawer.render();
    if (this._tab === 'symbols')
      this._symbols.render();
  }

  _renderPosition() {
    const { line, col } = this._mode === 'debug' ? this._debugPosition() : this._codeView.getCaretPosition();
    this.element('status-position').textContent = t('languageEditor.preview.position', { line, col });
  }

  /** @returns {{ line: number, col: number }} 1-based position of the current debug step */
  _debugPosition() {
    const step = this._debugger.currentStep();
    if (!step)
      return { line: 1, col: 1 };
    const before = this.element('input').value.slice(0, step.start);
    return { line: before.split('\n').length, col: step.start - before.lastIndexOf('\n') };
  }

  // ─── Tokens ───────────────────────────────────────────────────────────────

  /** Tooltip of a token span: type, rule, state stack. */
  _describeToken({ t: type, r: ruleId, k: stack }) {
    const lang = this._lang();
    const owner = ruleId ? findRuleOwnerState(lang, ruleId) : null;
    const rule = owner?.rules.find(r => r.id === ruleId) ?? null;
    const states = (stack ?? '').split('>').filter(Boolean).map(id => getStateName(lang, id)).join(' › ');

    const row = (label, value) => `
      <div class="lang-preview-tooltip__row">
        <span class="lang-preview-tooltip__key">${tx(label)}</span>
        <span class="lang-preview-tooltip__value">${value}</span>
      </div>`;

    return row('tipType', escapeHTML(type ?? ''))
      + row('tipRule', rule ? escapeHTML(rule.name) : tx('tipNoRule'))
      + row('tipState', escapeHTML(states))
      + (rule ? `<div class="lang-preview-tooltip__hint">${tx('tipCtrlClick')}</div>` : '');
  }

  _selectRuleOfToken({ r: ruleId }) {
    const owner = findRuleOwnerState(this._lang(), ruleId);
    if (owner)
      eventBus.emit(LANG_EDITOR_EVENTS.select, { stateId: owner.id, ruleId });
  }

  // ─── Style ────────────────────────────────────────────────────────────────

  /** Built-in preview style: a project copy becomes the preview style. */
  _copyStyle() {
    const project = getOpenProject();
    const source = findHighlightStyle(project, this._styleId());
    if (!source)
      return;
    const copy = duplicateHighlightStyle(project, source.id, t('languageEditor.colors.copyName', { name: source.name }));
    if (!copy)
      return;
    setPreviewStyleId(project, this._langId, copy.id);
    eventBus.emit(LANG_EDITOR_EVENTS.previewStyle, { styleId: copy.id });
  }

  _openStyleEditor() {
    const styleId = this._styleId();
    if (styleId)
      eventBus.emit('navigate:languageStyleEditor', { project: getOpenProject(), styleId, langId: this._langId });
  }
}
