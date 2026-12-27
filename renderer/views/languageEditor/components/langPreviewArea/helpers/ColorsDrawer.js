import { escapeHTML } from '@common/Common.js';
import { bindColorSwatch, setSwatchColor, closeColorPicker } from '@common/ColorPicker.js';
import { TokenType, findHighlightStyle, getCustomTokenTypes, updateHighlightTokenStyle } from '@data/SyntaxDefinitionManager.js';
import { getPaletteIcon, getXIcon, getExternalLinkIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => escapeHTML(t(`languageEditor.colors.${key}`, vars));

/** Look of a token type without an own token style. */
const DEFAULT_COLOR = '#d4d4d4';

/**
 * ColorsDrawer - quick colors (token styles) of the preview style in the language editor preview.
 * Token types used in the example come first (with their count). Built-in styles are read only
 * and offer a copy. Per-state / per-rule colors stay in the style editor.
 */
export class ColorsDrawer {
  /**
   * @param {HTMLElement} element
   * @param {Object} handlers
   * @param {() => Object} handlers.getProject
   * @param {() => Object|null} handlers.getLang
   * @param {() => string|null} handlers.getStyleId
   * @param {() => Object<string, number>} handlers.getTypeCounts - token type -> count in the example
   * @param {() => void} handlers.onCopyStyle
   * @param {() => void} handlers.onCreateStyle - the language has no style yet
   * @param {() => void} handlers.onOpenStyleEditor
   * @param {() => void} handlers.onClose
   */
  constructor(element, handlers) {
    this._element = element;
    this._handlers = handlers;
    this._structureKey = null;
    this._unbinds = [];

    element.addEventListener('click', event => this._onClick(event));
  }

  destroy() {
    this._unbindSwatches();
    closeColorPicker();
  }

  isOpen() {
    return !this._element.classList.contains('hidden');
  }

  setOpen(open) {
    this._element.classList.toggle('hidden', !open);
    if (open)
      this.render();
    else
      closeColorPicker();
  }

  /**
   * Builds the drawer again if the style or the list of token types changed, else only
   * updates the values (keeps an open color picker at its swatch).
   */
  render() {
    if (!this.isOpen())
      return;

    const project = this._handlers.getProject();
    const lang = this._handlers.getLang();
    const styleId = this._handlers.getStyleId();
    const style = findHighlightStyle(project, styleId);
    const builtIn = !!style && !(project?.languagesStyles ?? []).some(s => s.id === styleId);
    const counts = this._handlers.getTypeCounts() ?? {};

    const types = [...Object.values(TokenType).filter(type => type !== TokenType.LINEBREAK), ...(lang ? getCustomTokenTypes(lang) : [])];
    const used = types.filter(type => counts[type]).sort((a, b) => counts[b] - counts[a]);
    const other = types.filter(type => !counts[type]);

    const key = JSON.stringify([styleId, builtIn, used, other, style?.name]);
    if (key !== this._structureKey) {
      this._structureKey = key;
      this._build(style, builtIn, used, other, counts);
    }
    this._sync(style, counts);
  }

  // ─── Building ─────────────────────────────────────────────────────────────

  _build(style, builtIn, used, other, counts) {
    this._unbindSwatches();

    const header = `
      <div class="lang-preview__drawer-header">
        <span class="lang-preview__drawer-icon">${getPaletteIcon()}</span>
        <span class="section-label lang-preview__drawer-title">${tx('title')}</span>
        ${style ? `<span class="lang-preview__drawer-style">${escapeHTML(style.name)}</span>` : ''}
        <span class="lang-preview__grow"></span>
        <button type="button" class="icon-button icon-button--small" data-drawer-action="close" title="${tx('close')}">${getXIcon()}</button>
      </div>`;

    const footer = `
      <div class="lang-preview__drawer-footer">
        <span class="text-muted">${tx('footer')}</span>
        <button type="button" class="button button--secondary" data-drawer-action="style-editor"${style ? '' : ' disabled'}>${getExternalLinkIcon()}<span>${tx('openStyleEditor')}</span></button>
      </div>`;

    if (!style) {
      this._element.innerHTML = `${header}
        <div class="lang-preview__drawer-body">
          <div class="lang-preview__drawer-notice">
            <span>${tx('noStyle')}</span>
            <button type="button" class="button button--primary" data-drawer-action="create">${tx('createStyle')}</button>
          </div>
        </div>
        ${footer}`;
      return;
    }

    const row = type => `
      <div class="lang-preview__color-row${counts[type] ? '' : ' is-unused'}" data-token-type="${escapeHTML(type)}">
        <button type="button" class="color-swatch${builtIn ? ' color-swatch--static' : ''}" aria-label="${escapeHTML(type)}"></button>
        <span class="lang-preview__color-name">${escapeHTML(type)}</span>
        <span class="lang-preview__fmt">
          <button type="button" class="lang-preview__fmt-button" data-fmt="bold" title="${tx('bold')}"${builtIn ? ' disabled' : ''}><b>B</b></button>
          <button type="button" class="lang-preview__fmt-button" data-fmt="italic" title="${tx('italic')}"${builtIn ? ' disabled' : ''}><i>I</i></button>
          <button type="button" class="lang-preview__fmt-button" data-fmt="underline" title="${tx('underline')}"${builtIn ? ' disabled' : ''}><u>U</u></button>
        </span>
        <span class="lang-preview__color-count"></span>
      </div>`;

    const notice = builtIn
      ? `<div class="lang-preview__drawer-notice"><span>${tx('builtIn')}</span><button type="button" class="button button--secondary" data-drawer-action="copy">${tx('copy')}</button></div>`
      : '';

    this._element.innerHTML = `${header}
      <div class="lang-preview__drawer-body">
        ${notice}
        ${used.length ? `<div class="section-label lang-preview__drawer-section">${tx('used')}</div>${used.map(row).join('')}` : ''}
        <details class="lang-preview__drawer-other"${used.length ? '' : ' open'}>
          <summary class="section-label lang-preview__drawer-section">${tx('other', { count: other.length })}</summary>
          ${other.map(row).join('')}
        </details>
      </div>
      ${footer}`;

    if (builtIn)
      return;

    this._element.querySelectorAll('.lang-preview__color-row').forEach(rowEl => {
      const type = rowEl.dataset.tokenType;
      const swatch = rowEl.querySelector('.color-swatch');
      this._unbinds.push(bindColorSwatch(swatch, {
        placement: 'left',
        onInput: value => this._change(type, { color: value }),
      }));
    });
  }

  /** Values of the rows from the style (colors, bold / italic / underline, counts). */
  _sync(style, counts) {
    if (!style)
      return;
    const byType = new Map((style.tokenStyles ?? []).map(ts => [ts.tokenType, ts]));
    const fallback = byType.get(TokenType.OTHER)?.color ?? null;

    this._element.querySelectorAll('.lang-preview__color-row').forEach(rowEl => {
      const type = rowEl.dataset.tokenType;
      const tokenStyle = byType.get(type);
      setSwatchColor(rowEl.querySelector('.color-swatch'), tokenStyle?.color ?? fallback);
      rowEl.querySelectorAll('[data-fmt]').forEach(button => {
        const on = !!tokenStyle?.[button.dataset.fmt];
        button.classList.toggle('is-on', on);
        button.setAttribute('aria-pressed', String(on));
      });
      rowEl.querySelector('.lang-preview__color-count').textContent = counts[type] ? `${counts[type]}×` : '';
    });
  }

  _unbindSwatches() {
    this._unbinds.forEach(unbind => unbind());
    this._unbinds = [];
  }

  // ─── Changes ──────────────────────────────────────────────────────────────

  _change(tokenType, changes) {
    const project = this._handlers.getProject();
    const styleId = this._handlers.getStyleId();
    const style = findHighlightStyle(project, styleId);
    const fallback = style?.tokenStyles?.find(ts => ts.tokenType === TokenType.OTHER)?.color ?? DEFAULT_COLOR;
    updateHighlightTokenStyle(project, styleId, tokenType, changes, fallback);
  }

  _onClick(event) {
    const action = event.target.closest('[data-drawer-action]')?.dataset.drawerAction;
    switch (action) {
      case 'close':        this._handlers.onClose(); return;
      case 'copy':         this._handlers.onCopyStyle(); return;
      case 'create':       this._handlers.onCreateStyle(); return;
      case 'style-editor': this._handlers.onOpenStyleEditor(); return;
    }

    const fmtButton = event.target.closest('[data-fmt]');
    if (fmtButton && !fmtButton.disabled) {
      const type = fmtButton.closest('[data-token-type]').dataset.tokenType;
      const key = fmtButton.dataset.fmt;
      this._change(type, { [key]: !fmtButton.classList.contains('is-on') });
    }
  }
}
