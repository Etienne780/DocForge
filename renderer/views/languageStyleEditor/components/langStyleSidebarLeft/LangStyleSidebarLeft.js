import { Component } from '@core/Component.js';
import { ResizeController } from '@core/ResizeController.js';
import { eventBus } from '@core/EventBus.js';
import { t } from '@core/i18n/I18n.js';
import { escapeHTML } from '@common/Common.js';
import { escapeRegex } from '@common/StringUtils.js';
import { SearchSelect } from '@common/SearchSelect.js';
import { KeywordTextModal } from '@common/KeywordTextModal.js';
import { bindColorSwatch, setSwatchColor, closeColorPicker } from '@common/ColorPicker.js';
import { getOpenProject } from '@data/ProjectManager.js';
import {
  TokenType,
  getCustomTokenTypes,
  findSyntaxState,
  createTokenStyle,
  updateHighlightTokenStyle,
  updateHighlightStateTokenStyle,
  removeHighlightStateTokenStyle,
  updateStyleOverride,
  removeStyleOverride,
  PatternType,
  createStyleCustomRule,
  addStyleCustomRule,
  updateStyleCustomRule,
  removeStyleCustomRule,
  moveStyleCustomRule,
} from '@data/SyntaxDefinitionManager.js';
import { getTrashIcon, getChevronRightIcon, getPlusIcon, getArrowUpIcon, getArrowDownIcon } from '@ui/Icon.js';
import {
  LANG_STYLE_EDITOR_EVENTS,
  getEditedStyle,
  getStyleLanguage,
  isStyleReadOnly,
  getEditorMemory,
  getTypeLook,
  getSelectionLook,
  resolveTokenLook,
  findStateEntry,
  findRuleEntry,
  findCustomRule,
  selectionKey,
  getStylePalette,
  describeCustomRulePattern,
  checkCustomRuleRegex,
} from '../helpers/LangStyleEditorHelper.js';

const tx = (key, vars) => escapeHTML(t(`languageStyleEditor.list.${key}`, vars));

/**
 * LangStyleSidebarLeft - the colors of the style: one row per token type (the types of the
 * preview text first, with their count) and in the "Advanced" panel at the bottom (opens upwards)
 * own pattern rules of the style (e.g. control keywords of a built-in language) and the colors for
 * one type in one state or for one rule, added from a token clicked in the preview.
 */
export default class LangStyleSidebarLeft extends Component {

  async onLoad() {
    this._styleId = this.props.styleId;
    this._memory = getEditorMemory(this._styleId);
    this._readOnly = isStyleReadOnly(this._styleId);
    this._query = '';
    this._structureKey = null;
    this._unbinds = [];
    this._formSelects = [];
    this._wordsModal = new KeywordTextModal(
      this.elementId('words-modal'), { title: t('languageStyleEditor.list.editWords') });

    this._resize = new ResizeController(this.container, {
      initialSize: 280,
      minSize: 220,
      maxSize: 520,
      keepRatio: false,
      direction: 'right',
    });

    // the open advanced panel gets its height from a handle at its top edge
    const panel = this.element('advanced');
    let wasSized = false;
    this._advancedResize = new ResizeController(panel, {
      minSize: 120,
      keepRatio: false,
      direction: 'top',
      onResizeStart: () => {
        wasSized = panel.classList.contains('is-sized');
        panel.classList.add('is-sized');
      },
      onResizeEnd: () => { this._memory.advancedHeight = this._advancedResize.getSize(); },
      onResizeCancel: () => panel.classList.toggle('is-sized', wasSized),
    });
    // double click on the handle: back to the height of the content
    panel.addEventListener('dblclick', event => {
      if (!event.target.classList.contains('resize-handle'))
        return;
      this._memory.advancedHeight = null;
      panel.classList.remove('is-sized');
    });

    const search = this.element('search');
    search.addEventListener('input', () => {
      this._query = search.value.trim().toLowerCase();
      this._render();
    });

    // types list and advanced panel
    this.container.addEventListener('click', event => this._onClick(event));
    this.container.addEventListener('keydown', event => this._onKeyDown(event));
    this.container.addEventListener('input', event => this._onFormInput(event));
    this.container.addEventListener('change', event => this._onFormChange(event));

    this.subscribe('session:change:openProject:languagesStyles', () => this._render());
    this.subscribe('session:change:openProject:languages', () => this._render());
    this.subscribe('session:change:openProject', () => this._render());
    this.subscribe(LANG_STYLE_EDITOR_EVENTS.stats, () => this._render());
    this.subscribe(LANG_STYLE_EDITOR_EVENTS.selected, () => {
      this._render();
      this._scrollToSelection();
    });

    this._render();
  }

  onDestroy() {
    this._destroyFormSelects();
    this._unbindSwatches();
    closeColorPicker();
    this._resize?.destroy();
    this._advancedResize?.destroy();
    this._wordsModal.destroy();
  }

  _style() {
    return getEditedStyle(this._styleId);
  }

  /** Open: the dragged height (if any), closed: only the header. */
  _applyAdvancedSize(isOpen) {
    const panel = this.element('advanced');
    const height = isOpen ? this._memory.advancedHeight : null;
    panel.classList.toggle('is-open', isOpen);
    panel.classList.toggle('is-sized', !!height);
    if (height)
      this._advancedResize.setSize(height, false);
    else
      panel.style.height = '';
  }

  /** Scrolling element of the type list ('body') or of the advanced panel. */
  _scrollBox(name) {
    return name === 'body' ? this.element('body') 
      : this.element('advancedContent').querySelector('.lss-advanced__body');
  }

  // ─── Rendering ────────────────────────────────────────────────────────────

  /**
   * Builds the list again if its rows changed, else only updates the values (keeps an open
   * color picker at its swatch).
   */
  _render() {
    const style = this._style();
    if (!style)
      return;
    const lang = getStyleLanguage(style);
    const counts = this._memory.typeCounts ?? {};
    const matches = (...texts) => !this._query || texts.some(text => (text ?? '').toLowerCase().includes(this._query));

    const types = [...Object.values(TokenType).filter(type => type !== TokenType.LINEBREAK), ...(lang ? getCustomTokenTypes(lang) : [])]
      .filter(type => matches(type));
    const used = types.filter(type => counts[type]).sort((a, b) => counts[b] - counts[a]);
    const other = types.filter(type => !counts[type]);

    const advanced = [
      ...(style.stateTokenStyles ?? []).map(entry => {
        const stateName = this._stateName(lang, entry.stateId);
        return { selection: { kind: 'state', stateId: entry.stateId, tokenType: entry.tokenType }, title: entry.tokenType, sub: t('languageStyleEditor.list.inState', { state: stateName }), search: [entry.tokenType, stateName] };
      }),
      ...(style.overrides ?? []).map(entry => {
        const stateName = this._stateName(lang, entry.stateId);
        const ruleName = this._ruleName(lang, entry.stateId, entry.ruleId);
        return { selection: { kind: 'rule', stateId: entry.stateId, ruleId: entry.ruleId }, title: ruleName, sub: t('languageStyleEditor.list.ruleInState', { state: stateName }), search: [ruleName, stateName] };
      }),
    ].filter(entry => matches(...entry.search));

    const customs = (style.customRules ?? []).map(rule => {
      const pattern = describeCustomRulePattern(rule);
      const scope = this._customScope(lang, rule);
      return { selection: { kind: 'custom', customId: rule.id }, title: pattern || t('languageStyleEditor.list.emptyPattern'), sub: scope, search: [pattern, scope] };
    }).filter(entry => matches(...entry.search));

    const picked = this._pickedInfo(style, lang);
    // a selected type in the closed group opens it
    const selection = this._memory.selection;
    if (selection?.kind === 'type' && other.includes(selection.tokenType))
      this._memory.otherOpen = true;

    // the form of the selected custom rule is part of the list
    const formRule = selection?.kind === 'custom' ? findCustomRule(style, selection.customId) : null;
    const formKey = formRule ? [formRule.id, formRule.patternType, formRule.pattern, formRule.caseInsensitive, formRule.tokenType, formRule.stateId] : null;

    const open = { other: !!this._memory.otherOpen, advanced: !!this._memory.advancedOpen };
    const rows = entries => entries.map(e => [selectionKey(e.selection), e.title, e.sub]);
    const key = JSON.stringify([used, other, rows(advanced), rows(customs), formKey, picked, !!this._query, open]);
    if (key !== this._structureKey) {
      this._structureKey = key;
      this._build(used, other, advanced, customs, picked, open, formRule, lang);
    }
    this._sync(style, counts);
  }

  _build(used, other, advanced, customs, picked, open, formRule, lang) {
    // the scroll positions stay when the list is built again
    const scrollTops = ['body', 'advanced'].map(name => this._scrollBox(name)?.scrollTop ?? 0);
    this._unbindSwatches();
    this._destroyFormSelects();

    const typeRow = type => this._row({ kind: 'type', tokenType: type }, type, '', 'count');

    const usedSection = used.length
      ? `<div class="section-label lss-section">${tx('used')}</div>${used.map(typeRow).join('')}`
      : '';
    const otherSection = other.length
      ? `<details class="lss-group" data-group="other"${open.other || !used.length || this._query ? ' open' : ''}>
          <summary class="section-label lss-section">${tx(used.length ? 'otherTypes' : 'allTypes', { count: other.length })}</summary>
          ${other.map(typeRow).join('')}
        </details>`
      : '';

    const entries = advanced.length
      ? advanced.map(entry => this._row(entry.selection, entry.title, entry.sub, 'remove')).join('')
      : `<p class="list-message">${tx(this._query ? 'noMatch' : 'noAdvanced')}</p>`;

    const customRows = customs.length
      ? customs.map(entry => this._row(entry.selection, entry.title, entry.sub, 'remove')
        + (formRule?.id === entry.selection.customId ? this._customForm(formRule) : '')).join('')
      : `<p class="list-message">${tx(this._query ? 'noMatch' : 'noCustom')}</p>`;
    const disabled = this._readOnly ? ' disabled' : '';

    // panel at the bottom of the sidebar, opens upwards
    const count = advanced.length + customs.length;
    const isOpen = open.advanced || (!!this._query && count > 0);
    this._applyAdvancedSize(isOpen);
    this.element('advancedContent').innerHTML = `
      <button type="button" class="section-label lss-advanced__header" data-action="toggle-advanced" aria-expanded="${isOpen}">
        <span class="lss-advanced__chevron" aria-hidden="true">${getChevronRightIcon()}</span>
        <span>${tx('advanced', { count })}</span>
      </button>
      <div class="lss-advanced__body"${isOpen ? '' : ' hidden'}>
        ${picked ? this._pickedCard(picked) : ''}
        <div class="lss-subsection">
          <span>${tx('customRules')}</span>
          <button type="button" class="icon-button icon-button--small" data-action="new-custom" title="${tx('newCustom')}" aria-label="${tx('newCustom')}"${disabled}>${getPlusIcon()}</button>
        </div>
        ${customRows}
        <div class="lss-subsection"><span>${tx('scopedColors')}</span></div>
        ${entries}
      </div>`;

    if (formRule)
      this._initCustomForm(formRule, lang);

    this.element('body').innerHTML = !used.length && !other.length
      ? `<p class="list-message">${tx('noMatch')}</p>`
      : `${usedSection}${otherSection}`;
    ['body', 'advanced'].forEach((name, i) => {
      const box = this._scrollBox(name);
      if (box)
        box.scrollTop = scrollTops[i];
    });

    if (this._readOnly)
      return;

    const palette = () => getStylePalette(this._style());
    this.container.querySelectorAll('.lss-row').forEach(row => {
      const selection = this._rowSelection(row);
      this._unbinds.push(bindColorSwatch(row.querySelector('.color-swatch'), {
        placement: 'right',
        palette,
        onInput: color => this._change(selection, { color }),
      }));
    });
  }

  /**
   * @param {Object} selection
   * @param {string} title
   * @param {string} sub
   * @param {'count'|'remove'} end - last column
   */
  _row(selection, title, sub, end) {
    const attrs = `data-kind="${selection.kind}" data-type="${escapeHTML(selection.tokenType ?? '')}"`
      + ` data-state="${escapeHTML(selection.stateId ?? '')}" data-rule="${escapeHTML(selection.ruleId ?? '')}"`
      + ` data-custom="${escapeHTML(selection.customId ?? '')}"`;
    const disabled = this._readOnly ? ' disabled' : '';
    const label = escapeHTML(t('languageStyleEditor.list.colorOf', { name: title }));
    const last = end === 'remove'
      ? `<button type="button" class="icon-button icon-button--small lss-row__remove" data-action="remove" title="${tx('remove')}" aria-label="${tx('remove')}"${disabled}>${getTrashIcon()}</button>`
      : '<span class="lss-row__count"></span>';

    return `
      <div class="lss-row" ${attrs}>
        <button type="button" class="color-swatch${this._readOnly ? ' color-swatch--static' : ''}" aria-label="${label}"${disabled}></button>
        <button type="button" class="lss-row__name" data-action="select">
          <span class="lss-row__title">${escapeHTML(title)}</span>
          ${sub ? `<span class="lss-row__sub">${escapeHTML(sub)}</span>` : ''}
        </button>
        <span class="lss-row__fmt">
          <button type="button" class="lss-row__fmt-button" data-fmt="bold" title="${tx('bold')}" aria-label="${tx('bold')}"${disabled}><b>B</b></button>
          <button type="button" class="lss-row__fmt-button" data-fmt="italic" title="${tx('italic')}" aria-label="${tx('italic')}"${disabled}><i>I</i></button>
          <button type="button" class="lss-row__fmt-button" data-fmt="underline" title="${tx('underline')}" aria-label="${tx('underline')}"${disabled}><u>U</u></button>
        </span>
        ${last}
      </div>`;
  }

  _pickedCard({ tokenType, stateName, ruleName, hasRule, word }) {
    const disabled = this._readOnly ? ' disabled' : '';
    return `
      <div class="lss-picked">
        <div class="lss-picked__title">${tx('picked')}</div>
        <div class="lss-picked__info">
          <span>${tx('type')}</span><code>${escapeHTML(tokenType)}</code>
          <span>${tx('state')}</span><code>${escapeHTML(stateName)}</code>
          ${hasRule ? `<span>${tx('rule')}</span><code>${escapeHTML(ruleName)}</code>` : ''}
        </div>
        <button type="button" class="button button--secondary lss-picked__button" data-action="add-state"${disabled}>${tx('addState', { type: tokenType, state: stateName })}</button>
        ${hasRule ? `<button type="button" class="button button--secondary lss-picked__button" data-action="add-rule"${disabled}>${tx('addRule', { rule: ruleName })}</button>` : ''}
        ${word ? `<button type="button" class="button button--secondary lss-picked__button" data-action="add-custom"${disabled}>${tx('addCustom', { word, type: tokenType })}</button>` : ''}
      </div>`;
  }

  // ─── Custom rule form ─────────────────────────────────────────────────────

  /** Form of the selected custom rule, below its row. */
  _customForm(rule) {
    const disabled = this._readOnly ? ' disabled' : '';
    const isRegex = rule.patternType === PatternType.REGEX;
    const words = (rule.pattern ?? []).join(', ');
    const caseButton = `<button type="button" class="lss-row__fmt-button lss-form__case${rule.caseInsensitive ? ' is-on' : ''}" data-action="toggle-case" title="${tx('caseInsensitive')}" aria-label="${tx('caseInsensitive')}" aria-pressed="${!!rule.caseInsensitive}"${disabled}>Aa</button>`;
    const segment = (type, label) => `<button type="button" class="segmented__button${rule.patternType === type ? ' is-active' : ''}" data-action="pattern-type" data-pattern-type="${type}" aria-pressed="${rule.patternType === type}"${disabled}>${tx(label)}</button>`;
    const error = isRegex && rule.pattern ? checkCustomRuleRegex(rule.pattern, rule.caseInsensitive) : null;

    return `
      <div class="lss-form" data-custom-form="${escapeHTML(rule.id)}">
        <div class="segmented segmented--fill" role="group">
          ${segment(PatternType.KEYWORDS, 'words')}
          ${segment(PatternType.REGEX, 'regex')}
        </div>
        <div class="lss-form__pattern">
          ${isRegex
            ? `<textarea class="form-input lss-form__input" data-field="pattern" rows="2" spellcheck="false" autocomplete="off" placeholder="${tx('regexPlaceholder')}" title="${tx('regexLabel')}" aria-label="${tx('regexLabel')}"${disabled}>${escapeHTML(rule.pattern ?? '')}</textarea>`
            : `<button type="button" class="form-input lss-form__words${words ? '' : ' is-empty'}" data-action="edit-words" title="${escapeHTML(words || tx('editWords'))}" aria-label="${tx('editWords')}"${disabled}>${escapeHTML(words || tx('emptyPattern'))}</button>`}
          ${caseButton}
        </div>
        <span class="lss-form__error${error ? '' : ' hidden'}" data-pattern-error>${escapeHTML(error ?? '')}</span>
        <div class="lss-form__row"><span>${tx('onlyTypeLabel')}</span><div data-form-select="type"></div></div>
        <div class="lss-form__row"><span>${tx('onlyStateLabel')}</span><div data-form-select="state"></div></div>
        <div class="lss-form__actions">
          <span class="lss-form__priority">${tx('priority')}</span>
          <button type="button" class="icon-button icon-button--small" data-action="custom-up" title="${tx('moveUp')}" aria-label="${tx('moveUp')}"${disabled}>${getArrowUpIcon()}</button>
          <button type="button" class="icon-button icon-button--small" data-action="custom-down" title="${tx('moveDown')}" aria-label="${tx('moveDown')}"${disabled}>${getArrowDownIcon()}</button>
        </div>
      </div>`;
  }

  /** Type and state selects of the form (null = every type / state). */
  _initCustomForm(rule, lang) {
    const form = this.container.querySelector(`[data-custom-form="${CSS.escape(rule.id)}"]`);
    if (!form)
      return;
    const update = changes => updateStyleCustomRule(getOpenProject(), this._styleId, rule.id, changes);

    const typeSelect = new SearchSelect(form.querySelector('[data-form-select="type"]'), {
      placeholder: t('languageStyleEditor.list.allTypesOption'),
      getOptions: () => [
        { value: null, label: t('languageStyleEditor.list.allTypesOption') },
        ...Object.values(TokenType).filter(type => type !== TokenType.LINEBREAK).map(type => ({ value: type, label: type })),
        ...(lang ? getCustomTokenTypes(lang) : []).map(type => ({ value: type, label: type })),
      ],
      onChange: value => update({ tokenType: value ?? null }),
    });
    typeSelect.setValue(rule.tokenType);

    const stateSelect = new SearchSelect(form.querySelector('[data-form-select="state"]'), {
      placeholder: t('languageStyleEditor.list.allStatesOption'),
      getOptions: () => [
        { value: null, label: t('languageStyleEditor.list.allStatesOption') },
        ...(lang?.states ?? []).map(state => ({ value: state.id, label: state.name })),
      ],
      onChange: value => update({ stateId: value ?? null }),
    });
    stateSelect.setValue(rule.stateId);

    if (this._readOnly) {
      typeSelect.setDisabled(true);
      stateSelect.setDisabled(true);
    }
    this._formSelects = [typeSelect, stateSelect];
  }

  _destroyFormSelects() {
    this._formSelects.forEach(select => select.destroy());
    this._formSelects = [];
  }

  /** Regex errors show while typing, the regex is saved on blur / Enter. */
  _onFormInput(event) {
    const input = event.target;
    if (!input.matches?.('[data-field="pattern"]'))
      return;
    const rule = this._formRule(input);
    if (rule?.patternType !== PatternType.REGEX)
      return;
    const error = input.value ? checkCustomRuleRegex(input.value, rule.caseInsensitive) : null;
    const errorEl = input.closest('.lss-form').querySelector('[data-pattern-error]');
    errorEl.textContent = error ?? '';
    errorEl.classList.toggle('hidden', !error);
  }

  _onFormChange(event) {
    const input = event.target;
    if (!input.matches?.('[data-field="pattern"]'))
      return;
    const rule = this._formRule(input);
    if (!rule)
      return;
    const pattern = input.value.trim();
    if (pattern !== rule.pattern)
      updateStyleCustomRule(getOpenProject(), this._styleId, rule.id, { pattern });
  }

  _formRule(element) {
    const id = element.closest('[data-custom-form]')?.dataset.customForm;
    return id ? findCustomRule(this._style(), id) : null;
  }

  /** Words <-> regex: words become an alternation, a plain alternation becomes words. */
  _setPatternType(rule, patternType) {
    if (rule.patternType === patternType)
      return;
    const pattern = patternType === PatternType.REGEX
      ? (rule.pattern ?? []).map(escapeRegex).join('|')
      : (rule.pattern ?? '').split('|').filter(word => /^[\w$#@-]+$/.test(word));
    updateStyleCustomRule(getOpenProject(), this._styleId, rule.id, { patternType, pattern });
  }

  /** Values of the rows from the style: colors, bold / italic / underline, counts, selection. */
  _sync(style, counts) {
    const selected = selectionKey(this._memory.selection);
    this.container.querySelectorAll('.lss-row').forEach(row => {
      const selection = this._rowSelection(row);
      const look = getSelectionLook(style, selection) ?? getTypeLook(style, selection.tokenType);
      setSwatchColor(row.querySelector('.color-swatch'), look.color);
      row.querySelectorAll('[data-fmt]').forEach(button => {
        const on = !!look[button.dataset.fmt];
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
      });
      const count = row.querySelector('.lss-row__count');
      if (count)
        count.textContent = counts[selection.tokenType] ? `${counts[selection.tokenType]}×` : '';
      const isSelected = selectionKey(selection) === selected;
      row.classList.toggle('is-selected', isSelected);
      row.querySelector('[data-action="select"]').setAttribute('aria-current', String(isSelected));
      row.classList.toggle('is-unused', selection.kind === 'type' && !counts[selection.tokenType]);
    });
  }

  _scrollToSelection() {
    this.container.querySelector('.lss-row.is-selected')?.scrollIntoView({ block: 'nearest' });
  }

  _unbindSwatches() {
    this._unbinds.forEach(unbind => unbind());
    this._unbinds = [];
  }

  // ─── Names ────────────────────────────────────────────────────────────────

  _stateName(lang, stateId) {
    return findSyntaxState(lang, stateId)?.name ?? t('languageStyleEditor.list.missing');
  }

  _ruleName(lang, stateId, ruleId) {
    const rule = lang?.states?.flatMap(state => state.rules).find(r => r.id === ruleId);
    return rule?.name ?? t('languageStyleEditor.list.missing');
  }

  /** The token clicked in the preview, for the "only here" buttons. */
  _pickedInfo(style, lang) {
    const picked = this._memory.picked;
    if (!picked?.tokenType || !picked.stateId)
      return null;
    // a custom rule matches whole tokens: offered for a token without whitespace
    const word = (picked.text ?? '').trim();
    return {
      tokenType: picked.tokenType,
      stateName: this._stateName(lang, picked.stateId),
      ruleName: picked.ruleId ? this._ruleName(lang, picked.stateId, picked.ruleId) : '',
      hasRule: !!picked.ruleId,
      word: word && !/\s/.test(word) && word === picked.text ? word : '',
    };
  }

  /** "only keyword · only in state root" / "everywhere". */
  _customScope(lang, rule) {
    const parts = [];
    if (rule.tokenType)
      parts.push(t('languageStyleEditor.list.onlyType', { type: rule.tokenType }));
    if (rule.stateId)
      parts.push(t('languageStyleEditor.list.onlyState', { state: this._stateName(lang, rule.stateId) }));
    return parts.length ? parts.join(' · ') : t('languageStyleEditor.list.everywhere');
  }

  _rowSelection(row) {
    const { kind, type, state, rule, custom } = row.dataset;
    switch (kind) {
      case 'custom': return { kind, customId: custom };
      case 'state': return { kind, stateId: state, tokenType: type };
      case 'rule':  return { kind, stateId: state, ruleId: rule };
      default:      return { kind: 'type', tokenType: type };
    }
  }

  // ─── Changes ──────────────────────────────────────────────────────────────

  _change(selection, changes) {
    const project = getOpenProject();
    const style = this._style();
    switch (selection.kind) {
      case 'type':
        updateHighlightTokenStyle(project, this._styleId, selection.tokenType, changes, getTypeLook(style, selection.tokenType).color);
        break;
      case 'state':
        updateHighlightStateTokenStyle(project, this._styleId, selection.stateId, selection.tokenType, changes);
        break;
      case 'rule':
        updateStyleOverride(project, this._styleId, selection.stateId, selection.ruleId, changes);
        break;
      case 'custom':
        updateStyleCustomRule(project, this._styleId, selection.customId, changes);
        break;
    }
  }

  _remove(selection) {
    const project = getOpenProject();
    if (selection.kind === 'state')
      removeHighlightStateTokenStyle(project, this._styleId, selection.stateId, selection.tokenType);
    else if (selection.kind === 'rule')
      removeStyleOverride(project, this._styleId, selection.stateId, selection.ruleId);
    else if (selection.kind === 'custom')
      removeStyleCustomRule(project, this._styleId, selection.customId);
  }

  /**
   * New custom rule: from the clicked word (its type as filter, its current look) or empty.
   * @param {boolean} fromPicked
   */
  _addCustom(fromPicked) {
    const style = this._style();
    if (!style)
      return;
    const picked = fromPicked ? this._memory.picked : null;
    const { look } = picked ? resolveTokenLook(style, picked) : { look: getTypeLook(style, TokenType.OTHER) };
    const rule = createStyleCustomRule({
      pattern: picked ? [picked.text.trim()] : [],
      tokenType: picked?.tokenType ?? null,
      color: look.color,
      bold: !!look.bold,
      italic: !!look.italic,
      underline: !!look.underline,
    });
    if (!addStyleCustomRule(getOpenProject(), this._styleId, rule))
      return;
    eventBus.emit(LANG_STYLE_EDITOR_EVENTS.select, { kind: 'custom', customId: rule.id });
  }

  /** Words of a custom rule in the keyword text modal. */
  _editWords(rule) {
    this._wordsModal.open(rule.pattern ?? [], words => {
      if (JSON.stringify(words) !== JSON.stringify(rule.pattern))
        updateStyleCustomRule(getOpenProject(), this._styleId, rule.id, { pattern: words });
    });
  }

  /** Adds a color for the picked token's type in its state / for its rule (starts with its current look). */
  _addForPicked(kind) {
    const style = this._style();
    const picked = this._memory.picked;
    if (!style || !picked)
      return;

    const project = getOpenProject();
    const { look } = resolveTokenLook(style, picked);
    const base = { color: look.color, bold: !!look.bold, italic: !!look.italic, underline: !!look.underline };
    let selection;

    if (kind === 'state') {
      selection = { kind: 'state', stateId: picked.stateId, tokenType: picked.tokenType };
      if (!findStateEntry(style, picked.stateId, picked.tokenType))
        updateHighlightStateTokenStyle(project, this._styleId, picked.stateId, picked.tokenType, {}, base);
    } else {
      selection = { kind: 'rule', stateId: picked.stateId, ruleId: picked.ruleId };
      if (!findRuleEntry(style, picked.stateId, picked.ruleId))
        updateStyleOverride(project, this._styleId, picked.stateId, picked.ruleId, {}, createTokenStyle(picked.tokenType, base.color, base));
    }
    eventBus.emit(LANG_STYLE_EDITOR_EVENTS.select, selection);
  }

  _onClick(event) {
    // open / closed groups stay so when the list is built again
    const summary = event.target.closest('summary');
    if (summary) {
      const group = summary.parentElement.dataset.group;
      if (group === 'other')
        this._memory.otherOpen = !summary.parentElement.open;
      return;
    }

    const row = event.target.closest('.lss-row');
    const action = event.target.closest('[data-action]')?.dataset.action;

    if (action === 'toggle-advanced') {
      this._memory.advancedOpen = !this.element('advanced').classList.contains('is-open');
      this._render();
      return;
    }
    if (action === 'add-state' || action === 'add-rule') {
      this._addForPicked(action === 'add-state' ? 'state' : 'rule');
      return;
    }
    if (action === 'add-custom' || action === 'new-custom') {
      this._addCustom(action === 'add-custom');
      return;
    }

    const formRule = this._formRule(event.target);
    if (formRule && !event.target.closest('[data-action]')?.disabled) {
      switch (action) {
        case 'pattern-type': this._setPatternType(formRule, event.target.closest('[data-pattern-type]').dataset.patternType); return;
        case 'edit-words':   this._editWords(formRule); return;
        case 'toggle-case':  updateStyleCustomRule(getOpenProject(), this._styleId, formRule.id, { caseInsensitive: !formRule.caseInsensitive }); return;
        case 'custom-up':    moveStyleCustomRule(getOpenProject(), this._styleId, formRule.id, -1); return;
        case 'custom-down':  moveStyleCustomRule(getOpenProject(), this._styleId, formRule.id, 1); return;
      }
    }
    if (!row)
      return;

    const selection = this._rowSelection(row);
    const fmtButton = event.target.closest('[data-fmt]');
    if (fmtButton) {
      if (!fmtButton.disabled)
        this._change(selection, { [fmtButton.dataset.fmt]: !fmtButton.classList.contains('is-on') });
      return;
    }
    if (action === 'remove') {
      this._remove(selection);
      return;
    }
    // a click on the swatch opens the color picker and selects the row too
    eventBus.emit(LANG_STYLE_EDITOR_EVENTS.select, selection);
  }

  /** Up / Down moves the selection between the rows; Enter in the regex saves it. */
  _onKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && event.target.matches('[data-field="pattern"]')) {
      event.preventDefault();
      event.target.blur();
      return;
    }
    if ((event.key !== 'ArrowDown' && event.key !== 'ArrowUp') || !event.target.matches('[data-action="select"]'))
      return;
    const buttons = [...this.container.querySelectorAll('[data-action="select"]')].filter(b => b.offsetParent);
    const next = buttons[buttons.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (!next)
      return;
    event.preventDefault();
    next.focus();
    next.click();
  }
}
