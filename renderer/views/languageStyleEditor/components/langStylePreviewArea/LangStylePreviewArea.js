import { Component } from '@core/Component.js';
import { eventBus } from '@core/EventBus.js';
import { syntaxHighlighter } from '@core/syntaxHighlighter/SyntaxHighlighter.js';
import { t } from '@core/i18n/I18n.js';
import { escapeHTML } from '@common/Common.js';
import { SearchSelect } from '@common/SearchSelect.js';
import { createLoadingStatus } from '@common/UIUtils.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { getPreviewExample, findSyntaxState } from '@data/SyntaxDefinitionManager.js';
import { PreviewCodeView } from '@views/languageEditor/components/langPreviewArea/helpers/PreviewCodeView.js';
import { EditorTextHistory } from '@views/docEditor/components/docEditorArea/helpers/EditorTextHistory.js';
import {
  LANG_STYLE_EDITOR_EVENTS,
  getEditedStyle,
  getStyleLanguage,
  getEditorMemory,
  getMarkSelector,
  getPreviewColors,
  resolveTokenLook,
} from '../helpers/LangStyleEditorHelper.js';

const tx = (key, vars) => escapeHTML(t(`languageStyleEditor.preview.${key}`, vars));

/** Example code as the textarea has it (\r\n becomes \n there). */
const normalize = text => (text ?? '').replace(/\r\n?/g, '\n');

// the hint only shows for runs that take longer (no flicker while typing)
const STATUS_DELAY_MS = 200;

/**
 * LangStylePreviewArea - the examples of the language highlighted with the edited style, on the
 * code background of a doc theme (header). The text can be changed to try things out, it is only
 * kept while the app runs. A click on a token selects what colors it, the tokens of the
 * selection are marked.
 */
export default class LangStylePreviewArea extends Component {

  async onLoad() {
    this._styleId = this.props.styleId;
    this._memory = getEditorMemory(this._styleId);
    this._running = false;
    this._pending = false;
    this._destroyed = false;
    this._exampleId = null;

    this._status = createLoadingStatus(this.element('body'), { label: t('languageStyleEditor.preview.updating') });
    this._statusTimer = null;

    const input = this.element('input');
    this._codeView = new PreviewCodeView({
      scroll: this.element('scroll'),
      gutter: this.element('gutter'),
      lines: this.element('lines'),
      input,
      describeToken: data => this._describeToken(data),
      onTokenClick: (data, element) => eventBus.emit(LANG_STYLE_EDITOR_EVENTS.tokenPicked, {
        tokenType: data.t,
        stateId: data.s || null,
        ruleId: data.r || null,
        customId: data.c || null,
        text: element.textContent,
      }),
      onCaret: () => this._renderPosition(),
    });
    this._textHistory = new EditorTextHistory(input, () => this._textKey());

    this._exampleSelect = new SearchSelect(this.element('examples'), {
      placeholder: t('languageStyleEditor.preview.noExample'),
      getOptions: () => (this._lang()?.examples ?? []).map(example => ({ value: example.id, label: example.name })),
      onChange: id => {
        this._memory.exampleId = id ?? null;
        this._loadExample();
      },
    });

    this.element('restore').addEventListener('click', () => {
      delete this._memory.texts[this._textKey()];
      this._loadExample();
    });

    input.addEventListener('input', () => {
      this._codeView.syncSize();
      this._storeText();
      this._requestHighlight();
    });
    input.addEventListener('keydown', event => {
      // Tab inserts a tab (Shift+Tab leaves the input); execCommand keeps the native undo
      if (event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        document.execCommand('insertText', false, '\t');
      }
    });

    this.subscribe('session:change:openProject:languagesStyles', () => this._requestHighlight());
    this.subscribe('session:change:openProject:languages', () => this._onLanguageChange());
    this.subscribe('session:change:openProject', () => this._onLanguageChange());
    this.subscribe(LANG_STYLE_EDITOR_EVENTS.selected, selection => this._codeView.setMarkSelector(getMarkSelector(selection)));
    this.subscribe(LANG_STYLE_EDITOR_EVENTS.background, () => this._applyColors());

    this._applyColors();
    this._codeView.setMarkSelector(getMarkSelector(this.props.getSelection?.()));
    this._loadExample();
  }

  onDestroy() {
    this._destroyed = true;
    clearTimeout(this._statusTimer);
    this._status?.destroy();
    this._textHistory?.destroy();
    this._codeView?.destroy();
    this._exampleSelect?.destroy();
  }

  _lang() {
    return getStyleLanguage(getEditedStyle(this._styleId));
  }

  // ─── Examples ─────────────────────────────────────────────────────────────

  /** The example shown: the chosen one, else the card example of the language. */
  _resolveExampleId() {
    const lang = this._lang();
    const chosen = this._memory.exampleId;
    if (chosen && lang?.examples?.some(example => example.id === chosen))
      return chosen;
    return getPreviewExample(lang)?.id ?? null;
  }

  _textKey() {
    return this._exampleId ?? '';
  }

  _savedText() {
    return normalize(this._lang()?.examples?.find(example => example.id === this._exampleId)?.code);
  }

  _loadExample() {
    const lang = this._lang();
    this.element('missing').classList.toggle('hidden', !!lang);
    this.element('body').classList.toggle('hidden', !lang);

    this._exampleId = this._resolveExampleId();
    this._exampleSelect.setValue(this._exampleId);
    this._exampleSelect.refresh();
    this._exampleSelect.setDisabled(!lang?.examples?.length);

    const text = this._memory.texts[this._textKey()] ?? this._savedText();
    this._codeView.setText(text);
    this._textHistory.load(this._textKey(), text);
    this._renderRestore();
    this._renderPosition();
    this._requestHighlight();
  }

  /** The typed text is kept per example while the app runs, the language does not change. */
  _storeText() {
    const text = this.element('input').value;
    if (text === this._savedText())
      delete this._memory.texts[this._textKey()];
    else
      this._memory.texts[this._textKey()] = text;
    this._renderRestore();
  }

  _renderRestore() {
    const edited = this._memory.texts[this._textKey()] != null && !!this._exampleId;
    this.element('restore').classList.toggle('hidden', !edited);
  }

  /** The language changed (other window, undo): its examples may be different now. */
  _onLanguageChange() {
    if (this._destroyed || !getOpenProject() || !getEditedStyle(this._styleId))
      return;
    if (this._resolveExampleId() !== this._exampleId || (this._memory.texts[this._textKey()] == null && this.element('input').value !== this._savedText())) {
      this._loadExample();
      return;
    }
    this._exampleSelect.refresh();
    this._requestHighlight();
  }

  // ─── Colors ───────────────────────────────────────────────────────────────

  /** Code background / text of the chosen doc theme (or the own background) as local properties. */
  _applyColors() {
    const root = this.query('.lang-style-preview');
    const { background, text } = getPreviewColors(this._memory);
    const set = (name, value) => value ? root.style.setProperty(name, value) : root.style.removeProperty(name);
    set('--lsp-code-bg', background);
    set('--lsp-code-text', text);
  }

  // ─── Highlighting ─────────────────────────────────────────────────────────

  /** One run at a time; changes meanwhile start one more run after it. */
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
    this._statusTimer ??= setTimeout(() => this._status.show(), STATUS_DELAY_MS);
    const text = this.element('input').value;

    try {
      const result = await syntaxHighlighter.highlightDefAsHTML({
        project,
        syntaxDefinition: lang,
        styleId: this._styleId,
        text,
        annotate: true,
      });
      if (!this._destroyed && !this._pending) {
        this._codeView.render(result.html, text);
        this._setStats(result.stats);
      }
    } catch (error) {
      console.error('[LangStylePreviewArea] highlighting failed:', error);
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
    this.element('status-tokens').textContent = stats ? t('languageEditor.preview.tokens', { count: stats.tokenCount }) : '';
    const counts = stats?.typeCounts ?? {};
    if (JSON.stringify(counts) === JSON.stringify(this._memory.typeCounts))
      return;
    this._memory.typeCounts = counts;
    eventBus.emit(LANG_STYLE_EDITOR_EVENTS.stats, { typeCounts: counts });
  }

  _renderPosition() {
    const { line, col } = this._codeView.getCaretPosition();
    this.element('status-position').textContent = t('languageEditor.preview.position', { line, col });
  }

  // ─── Tooltip ──────────────────────────────────────────────────────────────

  /** Type, state, rule and what gives the token its color. */
  _describeToken({ t: type, s: stateId, r: ruleId, c: customId }) {
    const lang = this._lang();
    const rule = ruleId ? lang?.states?.flatMap(state => state.rules).find(r => r.id === ruleId) : null;
    const { selection } = resolveTokenLook(getEditedStyle(this._styleId), { tokenType: type, stateId, ruleId, customId });

    const row = (label, value) => `
      <div class="lang-preview-tooltip__row">
        <span class="lang-preview-tooltip__key">${tx(label)}</span>
        <span class="lang-preview-tooltip__value">${escapeHTML(value ?? '')}</span>
      </div>`;

    return row('tipType', type)
      + row('tipState', findSyntaxState(lang, stateId)?.name ?? '—')
      + (rule ? row('tipRule', rule.name) : '')
      + row('tipSource', t(`languageStyleEditor.preview.source.${selection.kind}`))
      + `<div class="lang-preview-tooltip__hint">${tx('tipClick')}</div>`;
  }
}
