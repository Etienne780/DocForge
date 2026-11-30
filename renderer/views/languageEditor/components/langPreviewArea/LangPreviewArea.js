import { Component } from '@core/Component.js';
import { eventBus } from '@core/EventBus.js';
import { state } from '@core/State.js';
import { syntaxHighlighter } from '@core/syntaxHighlighter/SyntaxHighlighter.js';
import { t } from '@core/i18n/I18n.js';
import { escapeHTML } from '@common/Common.js';
import { askChoice } from '@common/BaseModals.js';
import { registerLeaveCheck } from '@common/EditorLeaveGuard.js';
import { getOpenProject } from '@data/ProjectManager.js';
import {
  findHighlightStyle,
  getPreviewExample,
  addSyntaxExample,
  updateSyntaxExample,
  removeSyntaxExample,
  setSyntaxPreviewExample,
  duplicateHighlightStyle,
} from '@data/SyntaxDefinitionManager.js';
import { getWordWrapIcon, getWhitespaceIcon, getPaletteIcon } from '@ui/Icon.js';
import {
  LANG_EDITOR_EVENTS,
  getEditedLanguage,
  getStateName,
  getPreviewStyleId,
  setPreviewStyleId,
  findRuleOwnerState,
} from '../helpers/LangEditorHelper.js';
import { PreviewCodeView } from './helpers/PreviewCodeView.js';
import { ExampleMenu } from './helpers/ExampleMenu.js';
import { ColorsDrawer } from './helpers/ColorsDrawer.js';
import { SymbolsPanel } from './helpers/SymbolsPanel.js';
import { EditorTextHistory } from '@views/docEditor/components/docEditorArea/helpers/EditorTextHistory.js';

const tx = (key, vars) => escapeHTML(t(`languageEditor.preview.${key}`, vars));

/**
 * Unsaved example text by "<projectId>:<langId>:<exampleId>": survives building the editor
 * again (e.g. undo jumps back into it), leaving it asks first.
 * @type {Map<string, string>}
 */
const _drafts = new Map();

/** Example code as the textarea has it (\r\n becomes \n there). */
const normalize = text => (text ?? '').replace(/\r\n?/g, '\n');

/**
 * LangPreviewArea - center of the language editor: the example code with live highlighting
 * of the edited language (tooltip, Ctrl+Click selects the rule), the example list, the quick
 * colors of the preview style and the Symbols tab.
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

    const input = this.element('input');
    this._codeView = new PreviewCodeView({
      scroll: this.element('scroll'),
      gutter: this.element('gutter'),
      lines: this.element('lines'),
      input,
      describeToken: data => this._describeToken(data),
      onCtrlClick: data => this._selectRuleOfToken(data),
      onCaret: () => this._renderPosition(),
    });

    // Ctrl+Z / Ctrl+Y like in the doc editor: an own text history per example (the browser one
    // is lost when the text is set from code, e.g. switching the example)
    this._textHistory = new EditorTextHistory(input, () => this._historyKey());

    this._exampleMenu = new ExampleMenu(this.element('examples'), {
      getLang: () => this._lang(),
      getCurrentId: () => this._exampleId,
      isDirty: () => this._isDirty(),
      onSelect: id => this._switchExample(id),
      onRename: (id, name) => updateSyntaxExample(getOpenProject(), this._langId, id, { name }),
      onDuplicate: id => this._duplicateExample(id),
      onDelete: id => this._deleteExample(id),
      onNew: () => this._newExample(),
      onSaveAsNew: () => this._saveAsNewExample(),
      onUseAsCardPreview: () => setSyntaxPreviewExample(getOpenProject(), this._langId, this._exampleId),
    });

    this._drawer = new ColorsDrawer(this.element('colors-drawer'), {
      getProject: () => getOpenProject(),
      getLang: () => this._lang(),
      getStyleId: () => this._styleId(),
      getTypeCounts: () => this._stats?.typeCounts ?? {},
      onCopyStyle: () => this._copyStyle(),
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
    this.subscribe(LANG_EDITOR_EVENTS.selected, ({ ruleId }) => this._codeView.setSelectedRule(ruleId));

    // unsaved example text: ask before the editor is left
    this._unregisterLeaveCheck = registerLeaveCheck(() => this._confirmUnsavedText());

    this._codeView.setSelectedRule(this.props.getSelection?.()?.ruleId ?? null);
    this._loadExample(getPreviewExample(this._lang())?.id ?? null);
  }

  onDestroy() {
    this._destroyed = true;
    this._unregisterLeaveCheck?.();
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

    this.element('save').addEventListener('click', () => this._save());
    this.element('revert').addEventListener('click', () => this._revert());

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
      this._storeDraft();
      this._updateDirty();
      this._requestHighlight();
    });

    input.addEventListener('keydown', event => {
      const key = event.key.toLowerCase();
      // Ctrl+S saves the example (not the project)
      if (key === 's' && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        event.stopPropagation();
        this._save();
        return;
      }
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

  _setDrawerOpen(open) {
    this._drawer.setOpen(open);
    this.element('colors').classList.toggle('is-active', open);
  }

  // ─── Examples ─────────────────────────────────────────────────────────────

  _draftKey(exampleId = this._exampleId) {
    return `${getOpenProject()?.id ?? ''}:${this._langId}:${exampleId ?? ''}`;
  }

  _currentExample() {
    return this._lang()?.examples?.find(example => example.id === this._exampleId) ?? null;
  }

  _savedText() {
    return normalize(this._currentExample()?.code);
  }

  _isDirty() {
    return this.element('input').value !== this._savedText();
  }

  /** Key of the text history: per language + example. */
  _historyKey() {
    return `${this._langId}:${this._exampleId ?? ''}`;
  }

  /** Shows an example (its unsaved text if there is one). */
  _loadExample(exampleId) {
    this._exampleId = exampleId ?? null;
    const draft = _drafts.get(this._draftKey());
    const text = draft ?? this._savedText();
    this._codeView.setText(text);
    // keeps the history of the example if its text is unchanged
    this._textHistory.load(this._historyKey(), text);
    this._updateDirty();
    this._renderPosition();
    this._requestHighlight();
  }

  _storeDraft() {
    if (this._isDirty())
      _drafts.set(this._draftKey(), this.element('input').value);
    else
      _drafts.delete(this._draftKey());
  }

  _updateDirty() {
    const dirty = this._isDirty();
    this.element('save').classList.toggle('hidden', !dirty);
    this.element('revert').classList.toggle('hidden', !dirty);
    this._exampleMenu.render();
  }

  /** Stores the text in the current example (a new one if the language has none). */
  _save() {
    const project = getOpenProject();
    const text = this.element('input').value;
    if (!this._isDirty())
      return;

    _drafts.delete(this._draftKey());
    this._ownChange(() => {
      if (this._currentExample()) {
        updateSyntaxExample(project, this._langId, this._exampleId, { code: text });
      } else {
        const example = addSyntaxExample(project, this._langId, t('languageEditor.examples.newName'), text);
        this._exampleId = example?.id ?? null;
        // the text history goes on under the new example
        this._textHistory.load(this._historyKey(), text);
      }
    });
    this._updateDirty();
    this._requestHighlight();
  }

  /**
   * Runs an own change of the examples: the language change it causes must not load another
   * example / text meanwhile (e.g. saving into a new example, whose id is known only after it).
   */
  _ownChange(change) {
    this._changing = true;
    try {
      change();
    } finally {
      this._changing = false;
    }
  }

  _revert() {
    _drafts.delete(this._draftKey());
    this._loadExample(this._exampleId);
  }

  /**
   * Asks what to do with unsaved text (another example, leaving the editor).
   * @returns {Promise<boolean>} false to stay
   */
  async _confirmUnsavedText() {
    if (this._destroyed || !this._isDirty())
      return true;

    const choice = await askChoice({
      title: t('languageEditor.examples.unsavedTitle'),
      message: t('languageEditor.examples.unsavedMessage', { name: this._currentExample()?.name ?? t('languageEditor.examples.newName') }),
      choices: [
        { id: 'discard', label: t('common.dontSave') },
        { id: 'cancel',  label: t('common.cancel') },
        { id: 'save',    label: t('common.save'), style: 'primary' },
      ],
    });

    if (choice === 'save') {
      this._save();
      return true;
    }
    if (choice === 'discard') {
      _drafts.delete(this._draftKey());
      return true;
    }
    return false;
  }

  async _switchExample(exampleId) {
    if (!(await this._confirmUnsavedText()))
      return;
    this._loadExample(exampleId);
  }

  async _newExample() {
    if (!(await this._confirmUnsavedText()))
      return;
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

  /** The text becomes a new example, the current one keeps its saved code. */
  _saveAsNewExample() {
    const current = this._currentExample();
    const text = this.element('input').value;
    const name = current
      ? t('languageEditor.examples.copyName', { name: current.name })
      : t('languageEditor.examples.newName');
    let example = null;
    this._ownChange(() => {
      example = addSyntaxExample(getOpenProject(), this._langId, name, text, current?.id ?? null);
    });
    if (!example)
      return;
    _drafts.delete(this._draftKey());
    this._loadExample(example.id);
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

    _drafts.delete(this._draftKey(exampleId));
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
      // deleted (or undo of its creation): the card example, its text is gone with it
      _drafts.delete(this._draftKey());
      this._loadExample(getPreviewExample(lang)?.id ?? null);
    } else if (!_drafts.has(this._draftKey()) && this.element('input').value !== this._savedText()) {
      // the saved code changed (e.g. undo of a save) and there is no own text: show it
      this._loadExample(this._exampleId);
    } else {
      this._updateDirty();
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
    const text = this.element('input').value;

    try {
      const { html, stats } = await syntaxHighlighter.highlightDefAsHTML({
        project,
        syntaxDefinition: lang,
        styleId: this._styleId(),
        text,
        annotate: true,
      });
      // a newer text or language is on its way: show that one
      if (!this._destroyed && !this._pending) {
        this._codeView.render(html, text);
        this._setStats(stats);
      }
    } catch (error) {
      console.error('[LangPreviewArea] highlighting failed:', error);
    } finally {
      this._running = false;
      if (this._pending && !this._destroyed)
        this._highlight();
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
    const { line, col } = this._codeView.getCaretPosition();
    this.element('status-position').textContent = t('languageEditor.preview.position', { line, col });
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
