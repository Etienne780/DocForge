import { escapeHTML } from '@common/Common.js';
import { SearchSelect } from '@common/SearchSelect.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { TokenType, RegisterScope, createPredefinedSymbol, updateSyntaxDefinition } from '@data/SyntaxDefinitionManager.js';
import { getPlusIcon, getTrashIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';
import { getTokenTypeOptions, TOKEN_TYPE_CREATE, findRuleOwnerState } from '../../helpers/LangEditorHelper.js';

const tx = (key, vars) => escapeHTML(t(`languageEditor.symbols.${key}`, vars));

/**
 * SymbolsPanel - the Symbols tab of the language editor preview: the predefined symbols of the
 * language (editable) and the symbols the example registers (read only, from the last highlight).
 */
export class SymbolsPanel {
  /**
   * @param {HTMLElement} element
   * @param {Object} handlers
   * @param {() => Object|null} handlers.getLang
   * @param {() => Array<{ name: string, tokenType: string, scope: string, ruleId: string|null }>} handlers.getRegistered
   * @param {(stateId: string, ruleId: string) => void} handlers.onSelectRule
   */
  constructor(element, handlers) {
    this._element = element;
    this._handlers = handlers;
    this._selects = [];

    element.addEventListener('click', event => this._onClick(event));
    element.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.target.matches('[data-symbol-name]')) {
        event.preventDefault();
        event.target.blur();
      }
    });
    element.addEventListener('change', event => {
      if (event.target.matches('[data-symbol-name]'))
        this._rename(Number(event.target.closest('[data-symbol-index]').dataset.symbolIndex), event.target.value);
    });
  }

  destroy() {
    this._destroySelects();
  }

  render() {
    const lang = this._handlers.getLang();
    if (!lang)
      return;

    // the focused name input is built again: keep the focus and the caret
    const active = document.activeElement;
    const focusIndex = this._element.contains(active) && active.matches('[data-symbol-name]')
      ? active.closest('[data-symbol-index]').dataset.symbolIndex
      : null;
    const selection = focusIndex !== null ? [active.selectionStart, active.selectionEnd] : null;

    this._destroySelects();
    const symbols = lang.predefinedSymbols ?? [];
    const registered = this._handlers.getRegistered() ?? [];

    const predefinedRows = symbols.map((symbol, index) => `
      <div class="lang-preview__symbol-row" data-symbol-index="${index}">
        <input type="text" class="form-input lang-preview__mono" data-symbol-name value="${escapeHTML(symbol.name)}" spellcheck="false" autocomplete="off" aria-label="${tx('name')}">
        <div class="lang-preview__symbol-type" data-symbol-type></div>
        <button type="button" class="icon-button icon-button--small lang-preview__danger" data-symbol-action="delete" title="${tx('delete')}">${getTrashIcon()}</button>
      </div>`).join('');

    const registeredRows = registered.map(symbol => {
      const owner = symbol.ruleId ? findRuleOwnerState(lang, symbol.ruleId) : null;
      const rule = owner?.rules.find(r => r.id === symbol.ruleId);
      const scope = symbol.scope === RegisterScope.STATE ? tx('scopeState') : tx('scopeGlobal');
      const ruleLink = rule
        ? ` · <button type="button" class="lang-preview__link" data-symbol-rule="${escapeHTML(rule.id)}" data-symbol-state="${escapeHTML(owner.id)}">${escapeHTML(rule.name)}</button>`
        : '';
      return `
        <div class="lang-preview__symbol-row lang-preview__symbol-row--read">
          <span class="lang-preview__mono">${escapeHTML(symbol.name)}</span>
          <span class="lang-preview__mono">${escapeHTML(symbol.tokenType)}</span>
          <span class="text-muted">${scope}${ruleLink}</span>
        </div>`;
    }).join('');

    this._element.innerHTML = `
      <section class="lang-preview__card">
        <header class="lang-preview__card-header">
          <div class="lang-preview__card-title">
            <h3>${tx('predefined')}</h3>
            <span class="text-muted">${tx('predefinedHint')}</span>
          </div>
          <button type="button" class="button button--secondary" data-symbol-action="add">${getPlusIcon()}<span>${tx('add')}</span></button>
        </header>
        ${symbols.length
          ? `<div class="lang-preview__symbol-row lang-preview__symbol-row--head"><span>${tx('name')}</span><span>${tx('tokenType')}</span><span></span></div>${predefinedRows}`
          : `<p class="lang-preview__card-empty">${tx('emptyPredefined')}</p>`}
      </section>

      <section class="lang-preview__card">
        <header class="lang-preview__card-header">
          <div class="lang-preview__card-title">
            <h3>${tx('registered')}</h3>
            <span class="text-muted">${tx('registeredHint')}</span>
          </div>
        </header>
        ${registered.length
          ? `<div class="lang-preview__symbol-row lang-preview__symbol-row--read lang-preview__symbol-row--head"><span>${tx('name')}</span><span>${tx('tokenType')}</span><span>${tx('scope')}</span></div>${registeredRows}`
          : `<p class="lang-preview__card-empty">${tx('emptyRegistered')}</p>`}
      </section>`;

    this._element.querySelectorAll('[data-symbol-type]').forEach(host => {
      const index = Number(host.closest('[data-symbol-index]').dataset.symbolIndex);
      const select = new SearchSelect(host, {
        getOptions: () => getTokenTypeOptions(this._handlers.getLang()),
        create: TOKEN_TYPE_CREATE,
        onChange: value => this._setType(index, value),
      });
      select.setValue(symbols[index].tokenType ?? null);
      this._selects.push(select);
    });

    if (focusIndex !== null) {
      const input = this._element.querySelector(`[data-symbol-index="${focusIndex}"] [data-symbol-name]`);
      input?.focus();
      if (input && selection)
        input.setSelectionRange(selection[0], selection[1]);
    }
  }

  _destroySelects() {
    this._selects.forEach(select => select.destroy());
    this._selects = [];
  }

  // ─── Changes ──────────────────────────────────────────────────────────────

  /** @param {(symbols: Object[]) => void} mutate - on a copy of the list */
  _update(mutate) {
    const lang = this._handlers.getLang();
    if (!lang)
      return;
    const symbols = structuredClone(lang.predefinedSymbols ?? []);
    mutate(symbols);
    updateSyntaxDefinition(getOpenProject(), lang.id, { predefinedSymbols: symbols });
  }

  _rename(index, value) {
    const name = value.trim();
    const current = this._handlers.getLang()?.predefinedSymbols?.[index];
    if (!current)
      return;
    if (!name || name === current.name) {
      this.render(); // empty: the old name again
      return;
    }
    this._update(symbols => { symbols[index].name = name; });
  }

  _setType(index, tokenType) {
    if (!tokenType)
      return;
    this._update(symbols => { symbols[index].tokenType = tokenType; });
  }

  _onClick(event) {
    const ruleLink = event.target.closest('[data-symbol-rule]');
    if (ruleLink) {
      this._handlers.onSelectRule(ruleLink.dataset.symbolState, ruleLink.dataset.symbolRule);
      return;
    }

    const action = event.target.closest('[data-symbol-action]')?.dataset.symbolAction;
    if (action === 'add') {
      const lang = this._handlers.getLang();
      // symbol names have no spaces: name, name2, name3, ...
      const names = new Set((lang?.predefinedSymbols ?? []).map(s => s.name));
      const base = t('languageEditor.symbols.newName');
      let name = base;
      for (let i = 2; names.has(name); i++)
        name = `${base}${i}`;
      this._update(symbols => symbols.push(createPredefinedSymbol(name, TokenType.FUNCTION)));
      // the new row's name, ready to type
      requestAnimationFrame(() => {
        const inputs = this._element.querySelectorAll('[data-symbol-name]');
        const input = inputs[inputs.length - 1];
        input?.focus();
        input?.select();
      });
    } else if (action === 'delete') {
      const index = Number(event.target.closest('[data-symbol-index]').dataset.symbolIndex);
      this._update(symbols => symbols.splice(index, 1));
    }
  }
}
