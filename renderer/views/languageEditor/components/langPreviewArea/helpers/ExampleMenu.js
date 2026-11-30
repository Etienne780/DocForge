import { escapeHTML } from '@common/Common.js';
import { startInlineRename } from '@common/InlineRename.js';
import { getPreviewExample } from '@data/SyntaxDefinitionManager.js';
import { getFileTextIcon, getChevronRightIcon, getStarIcon, getEditIcon, getCopyIcon, getTrashIcon, getPlusIcon, getSaveDiskIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => escapeHTML(t(`languageEditor.examples.${key}`, vars));

/**
 * ExampleMenu - the example dropdown of the language editor preview: pick, rename (inline),
 * duplicate, delete, create examples and choose the one of the language cards.
 * The row actions show on hover.
 */
export class ExampleMenu {
  /**
   * @param {HTMLElement} container
   * @param {Object} handlers
   * @param {() => Object|null} handlers.getLang
   * @param {() => string|null} handlers.getCurrentId
   * @param {() => boolean} handlers.isDirty - the text differs from the current example
   * @param {(id: string) => void} handlers.onSelect
   * @param {(id: string, name: string) => void} handlers.onRename
   * @param {(id: string) => void} handlers.onDuplicate
   * @param {(id: string) => void} handlers.onDelete
   * @param {() => void} handlers.onNew
   * @param {() => void} handlers.onSaveAsNew
   * @param {() => void} handlers.onUseAsCardPreview
   */
  constructor(container, handlers) {
    this._handlers = handlers;
    this._renaming = null;

    container.innerHTML = `
      <button type="button" class="lang-preview__example-button" aria-haspopup="menu">
        <span class="lang-preview__example-icon">${getFileTextIcon()}</span>
        <span class="lang-preview__example-name"></span>
        <span class="lang-preview__example-dirty hidden" title="${escapeHTML(t('languageEditor.preview.modified'))}">●</span>
        <span class="lang-preview__example-chevron">${getChevronRightIcon()}</span>
      </button>
      <div class="lang-preview__example-menu hidden" role="menu"></div>`;
    this._button = container.querySelector('.lang-preview__example-button');
    this._menu = container.querySelector('.lang-preview__example-menu');
    this._container = container;

    this._button.addEventListener('click', () => this.isOpen() ? this.close() : this.open());
    this._menu.addEventListener('click', event => this._onMenuClick(event));

    this._onOutside = event => {
      if (!this._container.contains(event.target))
        this.close();
    };
    this._onKey = event => {
      if (event.key === 'Escape' && !this._renaming) {
        event.stopPropagation();
        this.close();
        this._button.focus();
      }
    };
  }

  destroy() {
    this.close();
  }

  isOpen() {
    return !this._menu.classList.contains('hidden');
  }

  open() {
    this._renderMenu();
    this._menu.classList.remove('hidden');
    this._button.classList.add('is-open');
    document.addEventListener('mousedown', this._onOutside, true);
    document.addEventListener('keydown', this._onKey, true);
  }

  close() {
    this._renaming?.finish(true);
    this._menu.classList.add('hidden');
    this._button.classList.remove('is-open');
    document.removeEventListener('mousedown', this._onOutside, true);
    document.removeEventListener('keydown', this._onKey, true);
  }

  /** Button (name, unsaved dot) and, if open, the list. */
  render() {
    const lang = this._handlers.getLang();
    const current = lang?.examples?.find(e => e.id === this._handlers.getCurrentId());
    this._button.querySelector('.lang-preview__example-name').textContent = current?.name ?? t('languageEditor.examples.none');
    this._button.querySelector('.lang-preview__example-dirty').classList.toggle('hidden', !this._handlers.isDirty());
    if (this.isOpen() && !this._renaming)
      this._renderMenu();
  }

  // ─── Menu ─────────────────────────────────────────────────────────────────

  _renderMenu() {
    const lang = this._handlers.getLang();
    const examples = lang?.examples ?? [];
    const currentId = this._handlers.getCurrentId();
    const cardId = getPreviewExample(lang)?.id ?? null;

    const rows = examples.map(example => {
      const active = example.id === currentId;
      const lines = (example.code ?? '').split('\n').length;
      return `
        <div class="lang-preview__example-row${active ? ' is-active' : ''}" data-example-id="${escapeHTML(example.id)}" role="menuitem">
          <span class="lang-preview__example-check">${active ? '✓' : ''}</span>
          <span class="lang-preview__example-row-name">${escapeHTML(example.name)}</span>
          ${example.id === cardId ? `<span class="lang-preview__example-star" title="${tx('cardPreview')}">${getStarIcon()}</span>` : ''}
          <span class="lang-preview__example-meta">${tx('lines', { count: lines })}</span>
          <span class="lang-preview__example-actions">
            <button type="button" class="icon-button icon-button--small" data-example-action="rename" title="${tx('rename')}">${getEditIcon()}</button>
            <button type="button" class="icon-button icon-button--small" data-example-action="duplicate" title="${tx('duplicate')}">${getCopyIcon()}</button>
            <button type="button" class="icon-button icon-button--small lang-preview__danger" data-example-action="delete" title="${tx('delete')}">${getTrashIcon()}</button>
          </span>
        </div>`;
    }).join('');

    const canCard = !!currentId && currentId !== cardId;
    this._menu.innerHTML = `
      <div class="lang-preview__example-header">${tx('header')}</div>
      ${rows}
      <div class="lang-preview__example-separator"></div>
      <button type="button" class="lang-preview__example-item" data-example-action="new">${getPlusIcon()}<span>${tx('new')}</span></button>
      <button type="button" class="lang-preview__example-item" data-example-action="save-as-new">${getSaveDiskIcon()}<span>${tx('saveAsNew')}</span></button>
      <button type="button" class="lang-preview__example-item" data-example-action="card"${canCard ? '' : ' disabled'}>${getStarIcon()}<span>${tx('useAsCardPreview')}</span></button>`;
  }

  _onMenuClick(event) {
    if (event.target.closest('.inline-rename'))
      return;

    const actionEl = event.target.closest('[data-example-action]');
    const row = event.target.closest('[data-example-id]');
    const id = row?.dataset.exampleId ?? null;
    const handlers = this._handlers;

    switch (actionEl?.dataset.exampleAction) {
      case 'rename':      this._startRename(row); return;
      case 'duplicate':   handlers.onDuplicate(id); return;
      case 'delete':      this.close(); handlers.onDelete(id); return;
      case 'new':         this.close(); handlers.onNew(); return;
      case 'save-as-new': this.close(); handlers.onSaveAsNew(); return;
      case 'card':        handlers.onUseAsCardPreview(); return;
    }

    if (id) {
      this.close();
      if (id !== handlers.getCurrentId())
        handlers.onSelect(id);
    }
  }

  _startRename(row) {
    const id = row?.dataset.exampleId;
    const example = this._handlers.getLang()?.examples?.find(e => e.id === id);
    const nameEl = row?.querySelector('.lang-preview__example-row-name');
    if (!example || !nameEl)
      return;

    this._renaming?.finish(true);
    this._renaming = startInlineRename(nameEl, {
      row,
      value: example.name,
      ariaLabel: t('languageEditor.examples.rename'),
      onSave: name => this._handlers.onRename(id, name),
      onEnd: () => {
        this._renaming = null;
        if (this.isOpen())
          this._renderMenu();
      },
    });
  }
}
