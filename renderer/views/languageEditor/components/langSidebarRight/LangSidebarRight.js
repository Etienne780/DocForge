import { Component } from '@core/Component.js';
import { eventBus } from '@core/EventBus.js';
import { CollapsibleSidebar } from '@common/CollapsibleSidebar.js';
import { t } from '@core/i18n/I18n.js';
import { getOpenProject } from '@data/ProjectManager.js';
import {
  RuleType,
  PatternType,
  TransitionType,
  RegisterScope,
  OnUnmatched,
  TokenType,
  findSyntaxState,
  findSyntaxStateRule,
  updateSyntaxState,
  updateSyntaxStateRule,
  updateSyntaxDefinition,
  isSyntaxStateNameFree,
  isSyntaxRuleNameFree,
  createSyntaxCaptureMap,
  createSymbolRegister,
  createSyntaxStateTransition,
  createBalancedLookahead,
  createDynamicEnd,
} from '@data/SyntaxDefinitionManager.js';
import { SearchSelect } from '@common/SearchSelect.js';
import { escapeHTML } from '@common/Common.js';
import { buildSearchFieldHTML } from '@common/SearchField.js';
import { validateName, VALIDATION_TYPE } from '@common/Validations.js';
import { addCheckboxEventListener } from '@common/UIUtils.js';
import {
  getExpandAllIcon,
  getCollapseAllIcon,
  getChevronRightIcon,
  getStackIcon,
  getPlusIcon,
  getXIcon,
  getTrackNextIcon,
  getRegexIcon,
} from '@ui/Icon.js';
import { openRegexEditor } from '@common/regexEditor/RegexEditorModal.js';
import {
  LANG_EDITOR_EVENTS,
  getEditedLanguage,
  getRuleBadge,
  getStateName,
  getTokenTypeOptions,
  TOKEN_TYPE_CREATE,
  checkRegex,
  getShownExampleId,
} from '../helpers/LangEditorHelper.js';
import { KeywordTextModal } from '@common/KeywordTextModal.js';

const tr = (key, vars) => t(`languageEditor.props.${key}`, vars);
const tx = (key, vars) => escapeHTML(tr(key, vars));


export default class LangSidebarRight extends Component {

  async onLoad() {
    this._langId = this.props.langId;
    this._selection = this.props.getSelection();
    /** @type {Map<string, boolean>} open state of the sections, by key */
    this._openSections = new Map();
    this._selects = [];
    this._handlers = new Map();
    this._renderQueued = false;
    this._keywordQuery = '';
    /** @type {Map<string, Object>} last pattern per pattern type, by rule id (see _convertPattern) */
    this._patternStash = new Map();

    this._sidebar = new CollapsibleSidebar(this.container, {
      side: 'right',
      content: this.query('.lang-sidebar-right'),
      label: t('languageEditor.sidebar.properties'),
      openState: 'langSidebarRightOpen',
      widthState: 'langSidebarRightWidth',
      initialSize: 320,
      minSize: 240,
      maxSize: 600,
    });

    this._keywordModal = new KeywordTextModal(this.elementId('keyword-text-modal'));

    this.element('expand-all').innerHTML = getExpandAllIcon();
    this.element('collapse-all').innerHTML = getCollapseAllIcon();
    this.element('expand-all').addEventListener('click', () => this._setAllSections(true));
    this.element('collapse-all').addEventListener('click', () => this._setAllSections(false));

    const content = this.element('content');
    content.addEventListener('change', event => this._dispatch(event, 'change'));
    content.addEventListener('input', event => this._dispatch(event, 'input'));
    content.addEventListener('click', event => this._dispatch(event, 'click'));
    // the regex editor button keeps the focus in the input: no commit + re-render before the click
    content.addEventListener('mousedown', event => {
      if (event.target.closest('[data-regex-editor]'))
        event.preventDefault();
    });
    content.addEventListener('keydown', event => this._onKeyDown(event));
    content.addEventListener('toggle', event => {
      const section = event.target.closest?.('[data-section]');
      if (section)
        this._openSections.set(section.dataset.section, section.open);
    }, true);

    this.subscribe(LANG_EDITOR_EVENTS.selected, selection => {
      const changed = selection.stateId !== this._selection.stateId || selection.ruleId !== this._selection.ruleId;
      this._selection = selection;
      if (changed)
        this._keywordQuery = '';
      this._render({ resetScroll: changed });
    });
    this.subscribe(LANG_EDITOR_EVENTS.focusName, () => this._focusName());
    // debugger: matches of the selected rule + "next", only while debugging
    this._debugging = false;
    this._ruleHits = {};
    this.subscribe(LANG_EDITOR_EVENTS.debug, ({ active }) => {
      if (this._debugging === active)
        return;
      this._debugging = active;
      this._renderDebugStrip();
    });
    this.subscribe(LANG_EDITOR_EVENTS.previewStats, ({ ruleHits }) => {
      this._ruleHits = ruleHits ?? {};
      this._renderDebugStrip();
    });
    this.subscribe('session:change:openProject:languages', () => this._scheduleRender());
    this.subscribe('session:change:openProject', () => this._scheduleRender());

    this._render();
  }

  onDestroy() {
    this._sidebar.destroy();
    this._destroySelects();
    this._keywordModal.destroy();
  }

  // ─── Current selection ────────────────────────────────────────────────────

  _current() {
    const lang = getEditedLanguage(this._langId);
    const state = findSyntaxState(lang, this._selection.stateId);
    const rule = this._selection.ruleId ? findSyntaxStateRule(state, this._selection.ruleId) : null;
    return { lang, state, rule };
  }

  /**
   * Changes the selected rule: `mutate` gets a copy, a changed copy is one undo step.
   * @param {(rule: Object) => void} mutate
   */
  _editRule(mutate) {
    const { lang, state, rule } = this._current();
    if (!rule)
      return;
    const { id, ...before } = rule;
    const copy = structuredClone(before);
    mutate(copy);
    if (JSON.stringify(copy) !== JSON.stringify(before))
      updateSyntaxStateRule(getOpenProject(), lang.id, state.id, id, copy);
  }

  _editState(changes) {
    const { lang, state } = this._current();
    if (state)
      updateSyntaxState(getOpenProject(), lang.id, state.id, changes);
  }

  // ─── Rendering ────────────────────────────────────────────────────────────

  /** After a change: on the next frame, so a Tab to the next field finishes first (its focus is kept). */
  _scheduleRender() {
    if (this._renderQueued)
      return;
    this._renderQueued = true;
    requestAnimationFrame(() => {
      this._renderQueued = false;
      this._render();
    });
  }

  _render({ resetScroll = false } = {}) {
    const content = this.element('content');
    if (!content)
      return;

    const { lang, state, rule } = this._current();

    // keep focus, caret and scroll position over the re-render
    const active = document.activeElement;
    const focusKey = content.contains(active) ? active.dataset?.key : null;
    const caret = focusKey && typeof active.selectionStart === 'number' ? [active.selectionStart, active.selectionEnd] : null;
    const scrollTop = resetScroll ? 0 : content.scrollTop;
    const keywordScroll = content.querySelector('.lang-keywords__list')?.scrollTop ?? 0;

    this._destroySelects();
    this._handlers.clear();
    this._selectSpecs = [];
    this._checkSpecs = [];

    this.element('kind').textContent = rule ? t('languageEditor.sidebar.rule') : t('languageEditor.sidebar.state');

    if (!lang || !state)
      content.innerHTML = `<div class="list-message">${tx('nothingSelected')}</div>`;
    else
      content.innerHTML = rule ? this._ruleHTML(lang, state, rule) : this._stateHTML(lang, state);

    this._mountControls(content);
    this._renderDebugStrip();

    content.scrollTop = scrollTop;
    const keywordList = content.querySelector('.lang-keywords__list');
    if (keywordList && !resetScroll)
      keywordList.scrollTop = keywordScroll;

    if (focusKey) {
      const target = content.querySelector(`[data-key="${CSS.escape(focusKey)}"]`);
      if (target) {
        target.focus({ preventScroll: true });
        if (caret && typeof target.setSelectionRange === 'function') {
          try { target.setSelectionRange(caret[0], caret[1]); } catch { /* not a text input */ }
        }
      }
    }
  }

  /** Debugger on and a rule selected: its matches in the example and a button to the next one. */
  _renderDebugStrip() {
    const strip = this.element('content')?.querySelector('[data-debug-strip]');
    if (!strip)
      return;
    const { rule } = this._current();
    const show = this._debugging && !!rule && rule.type !== RuleType.INCLUDE;
    strip.classList.toggle('hidden', !show);
    if (!show) {
      strip.innerHTML = '';
      return;
    }

    const count = this._ruleHits[rule.id] ?? 0;
    const next = escapeHTML(t('languageEditor.debug.next'));
    const title = escapeHTML(t('languageEditor.debug.runToRule'));
    strip.innerHTML = `
      <span class="lang-props__debug-text">${escapeHTML(t('languageEditor.preview.hits', { count }))}</span>
      <button type="button" class="button button--secondary lang-props__debug-next" ${count ? '' : 'disabled'}
        data-shortcut-label="LanguageEditor:debugRunToRule" data-shortcut-context="languageEditor" data-shortcut-target="title" data-shortcut-title="${title}"
        title="${title}">${next}${getTrackNextIcon()}</button>`;
    strip.querySelector('button').addEventListener('click', () => eventBus.emit(LANG_EDITOR_EVENTS.debugRunToRule, {}));
  }

  _destroySelects() {
    this._selects.forEach(select => select.destroy());
    this._selects = [];
  }

  /** SearchSelects and checkboxes of the placeholders written by the HTML builders. */
  _mountControls(content) {
    for (const spec of this._selectSpecs) {
      const host = content.querySelector(`[data-select="${CSS.escape(spec.key)}"]`);
      if (!host)
        continue;
      const select = new SearchSelect(host, {
        getOptions: spec.getOptions,
        placeholder: spec.placeholder ?? t('languageEditor.none'),
        create: spec.create ?? null,
        onChange: spec.onChange,
      });
      select.button.dataset.key = spec.key;
      select.setValue(spec.value ?? null);
      this._selects.push(select);
    }

    for (const spec of this._checkSpecs) {
      const box = content.querySelector(`[data-check="${CSS.escape(spec.key)}"]`);
      if (box)
        addCheckboxEventListener(box, checked => spec.onChange(checked));
    }
  }

  // ─── Event plumbing ───────────────────────────────────────────────────────

  /**
   * Registers a handler for an element with data-key="key".
   * @param {string} key
   * @param {'change'|'input'|'click'} type
   * @param {(element: HTMLElement, event: Event) => void} handler
   */
  _on(key, type, handler) {
    this._handlers.set(`${type}|${key}`, handler);
  }

  _dispatch(event, type) {
    const element = event.target.closest('[data-key]');
    if (!element)
      return;
    const handler = this._handlers.get(`${type}|${element.dataset.key}`);
    if (handler)
      handler(element, event);
  }

  _onKeyDown(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement))
      return;
    if (event.key === 'Enter' && !input.dataset.enterAction) {
      input.blur();
    } else if (event.key === 'Enter' && input.dataset.enterAction) {
      event.preventDefault();
      this._handlers.get(`enter|${input.dataset.key}`)?.(input, event);
    } else if (event.key === 'Escape' && input.dataset.original !== undefined) {
      input.value = input.dataset.original;
      input.blur();
    }
  }

  _setAllSections(open) {
    this.element('content')?.querySelectorAll('[data-section]').forEach(section => {
      section.open = open;
      this._openSections.set(section.dataset.section, open);
    });
  }

  _focusName() {
    this._sidebar.setOpen(true);
    // after the selection change has rendered
    requestAnimationFrame(() => {
      const input = this.element('content')?.querySelector('[data-key="name"]');
      input?.focus();
      input?.select();
    });
  }

  // ─── HTML building blocks ─────────────────────────────────────────────────

  _section(key, title, bodyHTML, { open = true, summary = '' } = {}) {
    const isOpen = this._openSections.has(key) ? this._openSections.get(key) : open;
    return `
      <details class="lang-props__section" data-section="${escapeHTML(key)}" ${isOpen ? 'open' : ''}>
        <summary class="section-label">
          <span class="lang-props__chevron" aria-hidden="true">${getChevronRightIcon()}</span>
          ${escapeHTML(title)}
          ${summary ? `<span class="lang-props__summary-value">${escapeHTML(summary)}</span>` : ''}
        </summary>
        <div class="lang-props__body">${bodyHTML}</div>
      </details>`;
  }

  _field(label, controlHTML, { side = '', hint = '' } = {}) {
    return `
      <div class="lang-field">
        <span class="lang-field__label">${escapeHTML(label)}${side ? `<span class="lang-field__label-side">${escapeHTML(side)}</span>` : ''}</span>
        ${controlHTML}
        ${hint ? `<p class="lang-field__hint">${escapeHTML(hint)}</p>` : ''}
      </div>`;
  }

  /**
   * @param {string} key
   * @param {Array<{ value: string, label: string }>} options
   * @param {string} value
   * @param {(value: string) => void} onChange
   */
  _seg(key, options, value, onChange) {
    this._on(key, 'click', (element, event) => {
      const button = event.target.closest('[data-value]');
      if (button && button.dataset.value !== value)
        onChange(button.dataset.value);
    });
    return `
      <div class="segmented" data-key="${escapeHTML(key)}" role="radiogroup">
        ${options.map(o => `<button type="button" class="segmented__button ${o.value === value ? 'is-active' : ''}" data-value="${escapeHTML(o.value)}" role="radio" aria-checked="${o.value === value}">${escapeHTML(o.label)}</button>`).join('')}
      </div>`;
  }

  /**
   * Text input, committed on change (blur / Enter); Escape restores the old value.
   * @param {string} key
   * @param {string} value
   * @param {(value: string, element: HTMLInputElement) => void} onChange
   * @param {{ mono?: boolean, placeholder?: string, type?: string, className?: string, onInput?: Function }} [options]
   */
  _input(key, value, onChange, { mono = false, placeholder = '', type = 'text', className = '', onInput = null } = {}) {
    this._on(key, 'change', element => onChange(element.value, element));
    if (onInput)
      this._on(key, 'input', element => onInput(element.value, element));
    const classes = ['form-input', mono ? 'lang-field__mono' : '', className].filter(Boolean).join(' ');
    return `<input class="${classes}" type="${type}" data-key="${escapeHTML(key)}" data-original="${escapeHTML(String(value ?? ''))}"
      value="${escapeHTML(String(value ?? ''))}" placeholder="${escapeHTML(placeholder)}" spellcheck="false" autocomplete="off">`;
  }

  _check(key, label, checked, onChange) {
    this._checkSpecs.push({ key, onChange });
    return `
      <label class="lang-field__check">
        <button type="button" class="checkbox-element ${checked ? 'checked' : ''}" data-checkbox="${checked}" data-check="${escapeHTML(key)}" data-key="${escapeHTML(key)}"></button>
        <span>${escapeHTML(label)}</span>
      </label>`;
  }

  /**
   * Placeholder for a SearchSelect (mounted after the HTML is in the DOM).
   * @param {string} key
   * @param {Object} spec - { getOptions, value, onChange, create?, placeholder? }
   */
  _select(key, spec) {
    this._selectSpecs.push({ key, ...spec });
    return `<div class="lang-field__grow" data-select="${escapeHTML(key)}"></div>`;
  }

  _tokenTypeSelect(key, lang, value, onChange, { allowNone = true } = {}) {
    return this._select(key, {
      getOptions: () => getTokenTypeOptions(getEditedLanguage(this._langId) ?? lang, { allowNone }),
      value,
      create: TOKEN_TYPE_CREATE,
      onChange,
    });
  }

  _stateSelect(key, lang, value, onChange, { allowNone = true, exclude = null } = {}) {
    return this._select(key, {
      getOptions: () => {
        const current = getEditedLanguage(this._langId) ?? lang;
        const options = allowNone ? [{ value: null, label: t('languageEditor.none') }] : [];
        for (const s of current.states) {
          if (s.id !== exclude)
            options.push({ value: s.id, label: s.name, hint: s.id === current.rootStateId ? t('languageEditor.tree.root') : '' });
        }
        return options;
      },
      value,
      onChange,
    });
  }

  /**
   * Regex input with a live check line below it and a button to the regex editor.
   * @param {string} key
   * @param {string} value
   * @param {boolean} caseInsensitive
   * @param {(value: string) => void} onChange
   * @param {{ disabled?: boolean, placeholder?: string, label?: string, anchoredAfter?: boolean, allowEmpty?: boolean }} [options]
   *        label: field name in the title of the regex editor; anchoredAfter: balanced lookahead "after";
   *        allowEmpty: an empty match is fine (end regex)
   */
  _regexInput(key, value, caseInsensitive, onChange, { disabled = false, placeholder = '', label = '', anchoredAfter = false, allowEmpty = false } = {}) {
    const status = this._regexStatusHTML(value, caseInsensitive);
    let input = this._input(key, value, onChange, {
      mono: true,
      placeholder,
      className: 'lang-field__grow',
      onInput: (text, element) => {
        const statusEl = element.closest('.lang-field')?.querySelector('[data-regex-status]');
        if (statusEl)
          statusEl.outerHTML = this._regexStatusHTML(text, caseInsensitive);
      },
    });
    if (disabled)
      input = input.replace('<input ', '<input disabled ');

    const buttonKey = `${key}.regexEditor`;
    this._on(buttonKey, 'click', button => this._openRegexEditor(button, { label, caseInsensitive, anchoredAfter, allowEmpty, onChange }));
    const title = tx('openRegexEditor');
    return `
      <div class="lang-field__row lang-field__regex-row">
        ${input}
        <button type="button" class="icon-button icon-button--small lang-field__regex-button" data-key="${escapeHTML(buttonKey)}" data-regex-editor
          ${disabled ? 'disabled' : ''} title="${title}" aria-label="${title}">${getRegexIcon()}</button>
      </div>${status}`;
  }

  /**
   * Opens the regex editor with the value of the input next to the button (also a typed, not yet
   * committed one) and the example shown in the preview. Apply is one undo step like the input.
   */
  _openRegexEditor(button, { label, caseInsensitive, anchoredAfter, allowEmpty, onChange }) {
    const input = button.parentElement.querySelector('input');
    const { lang, rule } = this._current();
    const exampleId = getShownExampleId(this._langId);
    const example = lang?.examples?.find(e => e.id === exampleId)?.code ?? null;
    openRegexEditor({
      value: input?.value ?? '',
      caseInsensitive,
      anchoredAfter,
      allowEmpty,
      example,
      title: t('languageEditor.regexEditor.titleOf', { field: label, rule: rule?.name ?? '' }),
      onApply: value => {
        if (input) {
          input.value = value;
          input.dataset.original = value;
        }
        onChange(value);
      },
    });
  }

  _regexStatusHTML(source, caseInsensitive) {
    if (!source)
      return `<span class="lang-field__status lang-field__status--ok" data-regex-status>${tx('regexEmpty')}</span>`;
    const result = checkRegex(source, caseInsensitive);
    return result.ok
      ? `<span class="lang-field__status lang-field__status--ok" data-regex-status>${tx('regexValid', { count: result.groups })}</span>`
      : `<span class="lang-field__status lang-field__status--error" data-regex-status>${escapeHTML(result.error)}</span>`;
  }

  _nameHead(kind, name, { badge = null, path = '', rootTag = false } = {}) {
    this._on('name', 'change', element => this._commitName(element));
    this._on('name', 'input', element => {
      const error = this._nameError(element.value);
      element.classList.toggle('is-invalid', !!error);
      element.title = error?.message ?? '';
    });
    const badgeHTML = badge
      ? `<span class="lang-badge lang-badge--${badge.modifier}" title="${escapeHTML(badge.title)}">${escapeHTML(badge.text)}</span>`
      : `<span class="lang-props__state-icon" aria-hidden="true">${getStackIcon()}</span>`;
    return `
      <div class="lang-props__head">
        <div class="lang-props__title">
          ${badgeHTML}
          <input class="lang-props__name" data-key="name" data-original="${escapeHTML(name)}" value="${escapeHTML(name)}" spellcheck="false" autocomplete="off" aria-label="${tx(kind === 'rule' ? 'ruleName' : 'stateName')}">
          ${rootTag ? `<span class="lang-props__root-tag">${escapeHTML(t('languageEditor.tree.root'))}</span>` : ''}
        </div>
        ${path ? `<div class="lang-props__path">${path}</div>` : ''}
        ${kind === 'rule' ? '<div class="lang-props__debug-strip hidden" data-debug-strip></div>' : ''}
      </div>`;
  }

  /** @returns {{ message: string }|null} validateName() of a state / rule name */
  _nameError(value) {
    const name = value.trim();
    const { lang, state, rule } = this._current();
    if (name === (rule ? rule.name : state?.name))
      return null;
    return validateName(VALIDATION_TYPE.SYNTAX_NAME, name, {
      isTaken: n => !(rule ? isSyntaxRuleNameFree(state, n, rule.id) : isSyntaxStateNameFree(lang, n, state?.id)),
    });
  }

  _commitName(element) {
    const { rule, state } = this._current();
    const name = element.value.trim();
    const old = rule ? rule.name : state?.name;
    if (name === old)
      return;
    const error = this._nameError(name);
    if (error) {
      eventBus.emit('toast:show', { message: error.message, type: 'error' });
      element.value = old ?? '';
      element.classList.remove('is-invalid');
      element.title = '';
      return;
    }
    if (rule)
      this._editRule(r => { r.name = name; });
    else
      this._editState({ name });
  }

  // ─── Rule ─────────────────────────────────────────────────────────────────

  _ruleHTML(lang, state, rule) {
    const index = state.rules.indexOf(rule);
    const path = `<span class="lang-props__path-icon" aria-hidden="true">${getStackIcon()}</span>${escapeHTML(state.name)} › ${tx('ruleOf', { index: index + 1, count: state.rules.length })}`;
    let html = this._nameHead('rule', rule.name, { badge: getRuleBadge(rule), path });

    // general
    let general = this._field(tr('ruleType'), this._seg('type', [
      { value: RuleType.MATCH,     label: t('languageEditor.ruleType.match') },
      { value: RuleType.BEGIN_END, label: t('languageEditor.ruleType.beginEnd') },
      { value: RuleType.INCLUDE,   label: t('languageEditor.ruleType.include') },
    ], rule.type, type => this._editRule(r => { r.type = type; })));
    if (rule.type !== RuleType.INCLUDE)
      general += this._check('caseInsensitive', tr('caseInsensitive'), rule.caseInsensitive, checked => this._editRule(r => { r.caseInsensitive = checked; }));
    html += this._section('general', tr('general'), general);

    if (rule.type === RuleType.MATCH)
      html += this._matchSectionsHTML(lang, rule);
    else if (rule.type === RuleType.BEGIN_END)
      html += this._beginEndSectionsHTML(lang, state, rule);
    else
      html += this._includeSectionHTML(lang, state, rule);

    html += this._contextSectionHTML(lang, rule);
    if (rule.type === RuleType.MATCH)
      html += this._lookaheadSectionHTML(rule);
    return html;
  }

  _matchSectionsHTML(lang, rule) {
    const patternType = rule.patternType ?? PatternType.REGEX;
    let pattern = this._field(tr('patternType'), this._seg('patternType', [
      { value: PatternType.REGEX,    label: tr('patternRegex') },
      { value: PatternType.KEYWORDS, label: tr('patternKeywords') },
      { value: PatternType.WORD,     label: tr('patternWord') },
    ], patternType, type => {
      if (!this._patternStash.has(rule.id))
        this._patternStash.set(rule.id, {});
      this._editRule(r => _convertPattern(r, type, this._patternStash.get(rule.id)));
    }));

    let groups = 0;
    if (patternType === PatternType.KEYWORDS) {
      pattern += this._keywordsHTML(Array.isArray(rule.pattern) ? rule.pattern : []);
    } else if (patternType === PatternType.WORD) {
      pattern += this._field(tr('word'), this._input('pattern', typeof rule.pattern === 'string' ? rule.pattern : '',
        value => this._editRule(r => { r.pattern = value; }), { mono: true }), { hint: tr('wordHint') });
    } else {
      const source = typeof rule.pattern === 'string' ? rule.pattern : '';
      groups = checkRegex(source, rule.caseInsensitive).groups;
      pattern += this._field(tr('regex'), this._regexInput('pattern', source, rule.caseInsensitive,
        value => this._editRule(r => { r.pattern = value; }), { label: tr('regex') }));
    }

    const summary = patternType === PatternType.KEYWORDS
      ? tr('keywordCount', { count: Array.isArray(rule.pattern) ? rule.pattern.length : 0 })
      : patternType;
    let html = this._section('pattern', tr('pattern'), pattern, { summary });
    html += this._section('action', tr('action'), this._actionHTML(lang, 'action', rule.action, groups), { summary: _actionSummary(rule.action) });
    return html;
  }

  _beginEndSectionsHTML(lang, state, rule) {
    const beginGroups = checkRegex(rule.begin ?? '', rule.caseInsensitive).groups;
    const endGroups = checkRegex(rule.end ?? '', rule.caseInsensitive).groups;
    const dynamic = rule.dynamicEnd;

    let body = this._field(tr('begin'), this._regexInput('begin', rule.begin ?? '', rule.caseInsensitive,
      value => this._editRule(r => { r.begin = value; }), { label: tr('begin') }));
    body += this._field(tr('end'), this._regexInput('end', rule.end ?? '', rule.caseInsensitive,
      value => this._editRule(r => { r.end = value; }), { disabled: !!dynamic, label: tr('end'), allowEmpty: true }),
      { hint: dynamic ? tr('endReplacedByDynamic') : '' });

    body += this._check('dynamicEnd', tr('dynamicEnd'), !!dynamic,
      checked => this._editRule(r => { r.dynamicEnd = checked ? createDynamicEnd(1, '${0}') : null; }));
    if (dynamic) {
      body += this._field(tr('dynamicEndTemplate'), `
        <div class="lang-field__row">
          ${this._input('dynamicEnd.group', dynamic.captureGroup, value => this._editRule(r => {
            const group = Math.max(1, Math.round(Number(value)) || 1);
            r.dynamicEnd = { ...r.dynamicEnd, captureGroup: group };
          }), { type: 'number', className: 'lang-field__number' })}
          ${this._input('dynamicEnd.template', dynamic.template, value => this._editRule(r => {
            r.dynamicEnd = { ...r.dynamicEnd, template: value };
          }), { mono: true, className: 'lang-field__grow', placeholder: ')${0}"' })}
        </div>`, { hint: tr('dynamicEndHint') });
    }

    body += this._field(tr('innerState'), `<div class="lang-field__row">${this._stateSelect('innerStateId', lang, rule.innerStateId,
      value => this._editRule(r => { r.innerStateId = value; }))}</div>`, { hint: tr('innerStateHint') });
    body += this._field(tr('contentTokenType'), `<div class="lang-field__row">${this._tokenTypeSelect('contentTokenType', lang, rule.contentTokenType,
      value => this._editRule(r => { r.contentTokenType = value; }))}</div>`);

    let html = this._section('beginEnd', tr('beginEnd'), body);
    html += this._section('beginAction', tr('beginAction'), this._actionHTML(lang, 'beginAction', rule.beginAction, beginGroups),
      { open: false, summary: _actionSummary(rule.beginAction) });
    html += this._section('endAction', tr('endAction'),
      `<p class="lang-field__hint">${tx('endActionHint')}</p>${this._actionHTML(lang, 'endAction', rule.endAction, dynamic ? 0 : endGroups)}`,
      { open: false, summary: _actionSummary(rule.endAction) });
    return html;
  }

  _includeSectionHTML(lang, state, rule) {
    const body = this._field(tr('includeState'), `<div class="lang-field__row">${this._stateSelect('includeStateId', lang, rule.includeStateId,
      value => this._editRule(r => { r.includeStateId = value; }), { exclude: state.id })}</div>`)
      + `<p class="lang-field__hint">${tx('includeHint', { name: getStateName(lang, rule.includeStateId) })}</p>`;
    return this._section('include', tr('include'), body);
  }

  _contextSectionHTML(lang, rule) {
    const after = rule.context?.afterTokenType ?? [];
    const notAfter = rule.context?.notAfterTokenType ?? [];
    let body = this._field(tr('onlyAfter'), this._chipsHTML('context.after', lang, after,
      list => this._editRule(r => { r.context = { ...r.context, afterTokenType: list.length ? list : null }; })));
    if (rule.type !== RuleType.INCLUDE) {
      body += this._field(tr('neverAfter'), this._chipsHTML('context.notAfter', lang, notAfter,
        list => this._editRule(r => { r.context = { ...r.context, notAfterTokenType: list.length ? list : null }; })));
    }
    body += `<p class="lang-field__hint">${tx('contextHint')}</p>`;

    const count = after.length + notAfter.length;
    return this._section('context', tr('context'), body, {
      open: count > 0,
      summary: count ? tr('typeCount', { count }) : tr('off'),
    });
  }

  _lookaheadSectionHTML(rule) {
    const cfg = rule.balancedLookahead;
    let body = this._check('lookahead', tr('lookaheadEnabled'), !!cfg,
      checked => this._editRule(r => { r.balancedLookahead = checked ? createBalancedLookahead('(', ')', '') : null; }));
    if (cfg) {
      const set = (field, value) => this._editRule(r => { r.balancedLookahead = { ...r.balancedLookahead, [field]: value }; });
      body += `
        <div class="lang-field__row">
          <div class="lang-field__grow">${this._field(tr('open'), this._input('lookahead.open', cfg.open, value => set('open', value), { mono: true }))}</div>
          <div class="lang-field__grow">${this._field(tr('close'), this._input('lookahead.close', cfg.close, value => set('close', value), { mono: true }))}</div>
        </div>`;
      const afterValue = Array.isArray(cfg.after) ? cfg.after.join('|') : (cfg.after ?? '');
      body += this._field(tr('after'), this._regexInput('lookahead.after', afterValue, false, value => set('after', value),
        { placeholder: '\\s*\\{', label: tr('after'), anchoredAfter: true }));
      body += this._check('lookahead.skipBefore', tr('skipBefore'), cfg.skipWhitespaceBeforeOpen, checked => set('skipWhitespaceBeforeOpen', checked));
      body += this._check('lookahead.skipAfter', tr('skipAfter'), cfg.skipWhitespaceAfterClose, checked => set('skipWhitespaceAfterClose', checked));
    }
    body += `<p class="lang-field__hint">${tx('lookaheadHint')}</p>`;
    return this._section('lookahead', tr('lookahead'), body, { open: !!cfg, summary: cfg ? tr('on') : tr('off') });
  }

  // ─── Action ───────────────────────────────────────────────────────────────

  /**
   * Editor of one action (action / beginAction / endAction).
   * @param {Object} lang
   * @param {string} field - 'action' | 'beginAction' | 'endAction'
   * @param {Object} action
   * @param {number} groups - capture groups of the pattern
   */
  _actionHTML(lang, field, action, groups) {
    const a = action ?? {};
    const edit = mutate => this._editRule(r => {
      r[field] = r[field] ?? { tokenType: null, captures: null, register: null, transition: null };
      mutate(r[field]);
    });
    const key = name => `${field}.${name}`;
    const capturesUsed = !!a.captures && Object.keys(a.captures.groups ?? {}).length > 0;

    let html = this._field(tr('tokenType'), `<div class="lang-field__row">${this._tokenTypeSelect(key('tokenType'), lang, a.tokenType,
      value => edit(act => { act.tokenType = value; }))}</div>`, {
      side: tr('wholeMatch'),
      hint: capturesUsed ? tr('tokenTypeWithCaptures') : '',
    });

    // capture groups
    const entries = Object.entries(a.captures?.groups ?? {}).sort((x, y) => Number(x[0]) - Number(y[0]));
    let captures = '';
    for (const [group, cap] of entries) {
      const capKey = name => key(`cap.${group}.${name}`);
      const editCap = mutate => edit(act => {
        act.captures = act.captures ?? createSyntaxCaptureMap();
        mutate(act.captures.groups[group] ?? (act.captures.groups[group] = { tokenType: null, register: null }));
      });
      const outOfRange = groups && Number(group) > groups;
      this._on(capKey('remove'), 'click', (element, event) => {
        event.preventDefault(); // the button sits in the <summary>: don't toggle
        edit(act => {
          delete act.captures.groups[group];
          if (!Object.keys(act.captures.groups).length)
            act.captures = null;
        });
      });

      // collapsed by default, a new one opens (see addCapture)
      const sectionKey = capKey('section');
      const open = this._openSections.get(sectionKey) ?? false;
      const typeLabel = cap?.tokenType ?? t('languageEditor.none');
      captures += `
        <details class="lang-capture" data-section="${escapeHTML(sectionKey)}" ${open ? 'open' : ''}>
          <summary class="lang-capture__summary">
            <span class="lang-props__chevron" aria-hidden="true">${getChevronRightIcon()}</span>
            <span class="lang-capture__group">#${escapeHTML(group)}</span>
            <span class="lang-capture__type ${cap?.tokenType ? '' : 'lang-capture__type--none'}">${escapeHTML(typeLabel)}</span>
            ${cap?.register ? `<span class="lang-capture__tag" title="${tx('registerCapture')}">${tx('symbolTag')}</span>` : ''}
            ${outOfRange ? `<span class="lang-capture__tag lang-capture__tag--error" title="${tx('groupMissing')}">!</span>` : ''}
            <button type="button" class="icon-button icon-button--small icon-button--danger lang-capture__remove" data-key="${escapeHTML(capKey('remove'))}" title="${tx('removeCapture')}" aria-label="${tx('removeCapture')}">${getXIcon()}</button>
          </summary>
          <div class="lang-capture__body">
            ${outOfRange ? `<span class="lang-field__status lang-field__status--error">${tx('groupMissing')}</span>` : ''}
            <div class="lang-field__row">${this._tokenTypeSelect(capKey('tokenType'), lang, cap?.tokenType ?? null, value => editCap(c => { c.tokenType = value; }))}</div>
            ${this._registerHTML(lang, capKey('register'), cap?.register ?? null, register => editCap(c => { c.register = register; }), cap?.tokenType)}
          </div>
        </details>`;
    }

    const nextGroup = _nextFreeGroup(entries.map(([g]) => Number(g)));
    this._on(key('addCapture'), 'click', () => {
      this._openSections.set(key(`cap.${nextGroup}.section`), true);
      edit(act => {
        act.captures = act.captures ?? createSyntaxCaptureMap();
        act.captures.groups[String(nextGroup)] = { tokenType: null, register: null };
      });
    });
    html += this._field(tr('captures'), `
      ${captures ? `<div class="lang-captures">${captures}</div>` : ''}
      <button type="button" class="lang-create-button" data-key="${escapeHTML(key('addCapture'))}">${getPlusIcon()}<span>${tx('addCapture', { group: nextGroup })}</span></button>`,
      { side: groups ? tr('groupsInPattern', { count: groups }) : '' });

    // register the whole match
    html += this._registerHTML(lang, key('register'), a.register ?? null, register => edit(act => { act.register = register; }), a.tokenType, tr('registerMatch'));

    // transition
    const transition = a.transition ?? null;
    const type = transition?.type ?? 'none';
    let transitionHTML = this._seg(key('transition'), [
      { value: 'none',              label: tr('transitionNone') },
      { value: TransitionType.PUSH, label: tr('transitionPush') },
      { value: TransitionType.POP,  label: tr('transitionPop') },
      { value: TransitionType.SET,  label: tr('transitionSet') },
    ], type, value => edit(act => {
      act.transition = value === 'none' ? null : createSyntaxStateTransition(value, act.transition?.targetStateId ?? null, act.transition?.popCount ?? 1);
    }));
    if (type === TransitionType.PUSH || type === TransitionType.SET) {
      transitionHTML += `<div class="lang-field__row">${this._stateSelect(key('transition.target'), lang, transition.targetStateId,
        value => edit(act => { act.transition = { ...act.transition, targetStateId: value }; }))}</div>`;
    } else if (type === TransitionType.POP) {
      transitionHTML += `<div class="lang-field__row"><span class="lang-field__label">${tx('popCount')}</span>${this._input(key('transition.pop'), transition.popCount ?? 1,
        value => edit(act => { act.transition = { ...act.transition, popCount: Math.max(1, Math.round(Number(value)) || 1) }; }),
        { type: 'number', className: 'lang-field__number' })}</div>`;
    }
    html += this._field(tr('transition'), transitionHTML, { hint: tr(`transitionHint.${type}`) });
    return html;
  }

  /**
   * "Register as symbol" checkbox with token type and scope.
   * @param {Object} lang
   * @param {string} key
   * @param {Object|null} register
   * @param {(register: Object|null) => void} onChange
   * @param {string|null} fallbackType - token type when it gets switched on
   * @param {string} [label]
   */
  _registerHTML(lang, key, register, onChange, fallbackType, label = tr('registerCapture')) {
    let html = this._check(key, label, !!register,
      checked => onChange(checked ? createSymbolRegister(fallbackType ?? TokenType.IDENTIFIER, RegisterScope.GLOBAL) : null));
    if (register) {
      html += `
        <div class="lang-field__row">
          ${this._tokenTypeSelect(`${key}.type`, lang, register.tokenType, value => onChange({ ...register, tokenType: value ?? TokenType.IDENTIFIER }), { allowNone: false })}
          ${this._seg(`${key}.scope`, [
            { value: RegisterScope.GLOBAL, label: tr('scopeGlobal') },
            { value: RegisterScope.STATE,  label: tr('scopeState') },
          ], register.scope ?? RegisterScope.GLOBAL, value => onChange({ ...register, scope: value }))}
        </div>`;
    }
    return html;
  }

  // ─── Token type chips (context guard) ─────────────────────────────────────

  _chipsHTML(key, lang, list, onChange) {
    const chips = list.map((type, index) => {
      this._on(`${key}.remove.${index}`, 'click', () => onChange(list.filter((_, i) => i !== index)));
      return `<span class="lang-chips__chip">${escapeHTML(type)}<button type="button" class="lang-chips__remove" data-key="${escapeHTML(`${key}.remove.${index}`)}" aria-label="${tx('removeType', { type })}">✕</button></span>`;
    }).join('');

    const add = this._select(`${key}.add`, {
      getOptions: () => getTokenTypeOptions(getEditedLanguage(this._langId) ?? lang).filter(o => !list.includes(o.value)),
      value: null,
      placeholder: tr('addType'),
      create: TOKEN_TYPE_CREATE,
      onChange: value => {
        if (value && !list.includes(value))
          onChange([...list, value]);
      },
    });
    return `<div class="lang-chips">${chips}<div class="lang-chips__add">${add}</div></div>`;
  }

  // ─── Keyword list ─────────────────────────────────────────────────────────

  _keywordsHTML(words) {
    const query = this._keywordQuery.toLowerCase();
    const visible = query ? words.filter(w => w.toLowerCase().includes(query)) : words;
    const setWords = next => this._editRule(r => { r.pattern = next; });

    this._on('keywords.search', 'input', element => {
      this._keywordQuery = element.value;
      this._render();
    });
    this._on('keywords.list', 'click', (element, event) => {
      const remove = event.target.closest('[data-remove-word]');
      if (remove)
        setWords(words.filter(w => w !== remove.dataset.removeWord));
    });
    const addWord = element => {
      const typed = element.value.trim();
      if (!typed)
        return;
      // several words at once are separated by spaces
      const next = [...words];
      for (const word of typed.split(/\s+/)) {
        if (word && !next.includes(word))
          next.push(word);
      }
      element.value = '';
      setWords(next);
    };
    this._on('keywords.add', 'enter', element => addWord(element));
    this._on('keywords.addButton', 'click', () => {
      const input = this.element('content')?.querySelector('[data-key="keywords.add"]');
      if (input)
        addWord(input);
    });
    this._on('keywords.edit', 'click', () => this._keywordModal.open(words, next => setWords(next)));

    const rows = visible.length
      ? visible.map(word => `
          <div class="lang-keywords__row">
            <span class="lang-keywords__word" title="${escapeHTML(word)}">${escapeHTML(word)}</span>
            <button type="button" class="icon-button icon-button--small icon-button--danger lang-keywords__remove" data-remove-word="${escapeHTML(word)}" title="${tx('removeKeyword')}" aria-label="${tx('removeKeyword')}">${getXIcon()}</button>
          </div>`).join('')
      : `<div class="list-message">${tx(words.length ? 'keywordsNoMatch' : 'keywordsEmpty')}</div>`;

    return this._field(tr('keywords'), `
      <div class="lang-keywords">
        ${buildSearchFieldHTML({
          placeholder: tr('keywordsSearch'),
          className: 'search-wrapper--flush',
          attributes: `data-key="keywords.search" value="${escapeHTML(this._keywordQuery)}"`,
        })}
        <div class="lang-keywords__list" data-key="keywords.list">${rows}</div>
        <div class="lang-field__row">
          <input class="form-input lang-field__mono lang-field__grow" type="text" data-key="keywords.add" data-enter-action="true" placeholder="${tx('keywordsAdd')}" spellcheck="false" autocomplete="off">
          <button type="button" class="button button--secondary" data-key="keywords.addButton">${tx('add')}</button>
        </div>
        <button type="button" class="button button--secondary lang-add-button" data-key="keywords.edit">${tx('keywordsEditText')}</button>
      </div>`, { side: query ? tr('keywordsShown', { shown: visible.length, count: words.length }) : tr('keywordCount', { count: words.length }) });
  }

  // ─── State ────────────────────────────────────────────────────────────────

  _stateHTML(lang, state) {
    const isRoot = lang.rootStateId === state.id;
    let html = this._nameHead('state', state.name, {
      rootTag: isRoot,
      path: tx('stateInfo', { count: state.rules.length }),
    });

    let general = this._field(tr('onUnmatched'), this._seg('onUnmatched', [
      { value: OnUnmatched.CHARACTER, label: tr('unmatchedOther') },
      { value: OnUnmatched.SKIP,      label: tr('unmatchedSkip') },
    ], state.onUnmatched ?? OnUnmatched.CHARACTER, value => this._editState({ onUnmatched: value })),
    { hint: tr('onUnmatchedHint') });
    if (!isRoot) {
      this._on('makeRoot', 'click', () => updateSyntaxDefinition(getOpenProject(), lang.id, { rootStateId: state.id }));
      general += `<button type="button" class="button button--secondary lang-add-button" data-key="makeRoot">${tx('makeRoot')}</button>`;
    }
    html += this._section('stateGeneral', tr('general'), general);

    // entered from: rules of other states that lead into this one
    const enteredFrom = [];
    const leadsTo = [];
    for (const s of lang.states) {
      for (const rule of s.rules) {
        for (const link of _ruleLinks(rule)) {
          if (link.stateId === state.id && s.id !== state.id)
            enteredFrom.push({ state: s, rule, how: link.how });
          if (s.id === state.id && link.stateId)
            leadsTo.push({ rule, targetId: link.stateId, how: link.how });
        }
      }
    }

    const refButton = (key, badge, name, how, onClick) => {
      this._on(key, 'click', onClick);
      return `<button type="button" class="lang-ref" data-key="${escapeHTML(key)}">
        <span class="lang-badge lang-badge--${badge.modifier}">${escapeHTML(badge.text)}</span>
        <span class="lang-ref__name">${escapeHTML(name)}</span>
        <span class="lang-ref__how">${escapeHTML(how)}</span>
      </button>`;
    };

    const fromHTML = enteredFrom.length
      ? enteredFrom.map((ref, i) => refButton(`from.${i}`, getRuleBadge(ref.rule), `${ref.state.name} › ${ref.rule.name}`, tr(`how.${ref.how}`),
        () => eventBus.emit(LANG_EDITOR_EVENTS.select, { stateId: ref.state.id, ruleId: ref.rule.id }))).join('')
      : `<p class="lang-field__hint">${tx(isRoot ? 'rootStart' : 'notEntered')}</p>`;
    html += this._section('enteredFrom', tr('enteredFrom'), `<div class="lang-refs">${fromHTML}</div>`, { summary: String(enteredFrom.length) });

    const toHTML = leadsTo.length
      ? leadsTo.map((ref, i) => refButton(`to.${i}`, getRuleBadge(ref.rule), ref.rule.name, `→ ${getStateName(lang, ref.targetId)}`,
        () => eventBus.emit(LANG_EDITOR_EVENTS.select, { stateId: ref.targetId, ruleId: null }))).join('')
      : `<p class="lang-field__hint">${tx('noTransitions')}</p>`;
    html += this._section('leadsTo', tr('leadsTo'), `<div class="lang-refs">${toHTML}</div>`, { summary: String(leadsTo.length) });

    const rulesHTML = state.rules.length
      ? state.rules.map((rule, i) => refButton(`rule.${i}`, getRuleBadge(rule), rule.name, '',
        () => eventBus.emit(LANG_EDITOR_EVENTS.select, { stateId: state.id, ruleId: rule.id }))).join('')
      : `<p class="lang-field__hint">${tx('noRules')}</p>`;
    html += this._section('rules', tr('rules'), `<div class="lang-refs">${rulesHTML}</div>`, { open: false, summary: String(state.rules.length) });
    return html;
  }
}

// ─── Pure helpers ─────────────────────────────────────────────────────────────

/** States a rule leads to: { stateId, how: 'inner' | 'include' | 'push' | 'set' } */
function _ruleLinks(rule) {
  const links = [];
  if (rule.type === RuleType.BEGIN_END && rule.innerStateId)
    links.push({ stateId: rule.innerStateId, how: 'inner' });
  if (rule.type === RuleType.INCLUDE && rule.includeStateId)
    links.push({ stateId: rule.includeStateId, how: 'include' });
  const fields = rule.type === RuleType.BEGIN_END ? ['beginAction', 'endAction'] : rule.type === RuleType.MATCH ? ['action'] : [];
  for (const field of fields) {
    const transition = rule[field]?.transition;
    if (transition && (transition.type === TransitionType.PUSH || transition.type === TransitionType.SET) && transition.targetStateId)
      links.push({ stateId: transition.targetStateId, how: transition.type });
  }
  return links;
}

/**
 * Switches the pattern type. Every type has its own content: nothing is carried over,
 * a type starts empty. `stash` holds the last pattern per type of this rule (editor
 * session only), so switching back brings it back unchanged.
 * @param {Object} rule - copy that gets changed
 * @param {string} type
 * @param {Object} stash - { [patternType]: pattern }
 */
function _convertPattern(rule, type, stash) {
  stash[rule.patternType ?? PatternType.REGEX] = structuredClone(rule.pattern);
  rule.pattern = stash[type] !== undefined
    ? structuredClone(stash[type])
    : (type === PatternType.KEYWORDS ? [] : '');
  rule.patternType = type;
}

function _nextFreeGroup(used) {
  let group = 1;
  while (used.includes(group))
    group++;
  return group;
}

/** short text for a section summary, e.g. 'keyword' / 'captures' / '→ push' */
function _actionSummary(action) {
  if (!action)
    return '';
  const parts = [];
  if (action.tokenType)
    parts.push(action.tokenType);
  else if (action.captures && Object.keys(action.captures.groups ?? {}).length)
    parts.push(t('languageEditor.props.capturesShort'));
  if (action.transition)
    parts.push(`→ ${action.transition.type}`);
  return parts.join(' ');
}
