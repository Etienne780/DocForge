import { Component } from '@core/Component.js';
import { eventBus } from '@core/EventBus.js';
import { componentLoader } from '@core/ComponentLoader.js';
import { ResizeController } from '@core/ResizeController';
import { buildConfirmModal, openModal, closeModal  } from '@core/ModalBuilder.js';
import { selectTab } from '@common/UIUtils.js';
import { openMenu } from '@common/MenuManager.js';
import { findDocTheme, resetLanguageStyleIds, getSchemaEntry } from '@data/DocThemeManager.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { CLIPBOARD_TYPE, writeClipboard, readClipboard, peekClipboard } from '@core/Clipboard.js';
import { buildThemeValueClip, readThemeValueClip, themeValueFromText } from '@data/ClipboardData.js';
import {
  resetThemeContent, removeCheckboxEventListener, findThemeField, isThemeFieldDefault, resetThemeField, setThemeField,
} from './components/helper/ThemeContentHelper.js';
import { t } from '@core/i18n/I18n.js';

// settings tabs in their order (data-tab-action, also the `tab-element_<name>` ids)
const CONTENT_TABS = ['appearance', 'layout', 'spacing', 'mapping'];
// tabs with theme fields (findThemeField): right click menu, copy / paste
const FIELD_TABS = ['appearance', 'layout', 'spacing'];

export default class ThemeSidebarLeft extends Component {

  async onLoad() {
    this._activeTheme = this.props.theme;
    this._resize = new ResizeController(this.container, { 
      minSize: 150,
      maxSize: 500,
      keepRatio: false,
      direction: 'right',
    });

    const path = this.componentPath;
    const instances = await Promise.all([
      componentLoader.load(`${path}/themeContentAppearance/ThemeContentAppearance`, this.element('content-appearance'), { theme: this._activeTheme }),
      componentLoader.load(`${path}/themeContentLayout/ThemeContentLayout`, this.element('content-layout'), { theme: this._activeTheme }),
      componentLoader.load(`${path}/themeContentSpacing/ThemeContentSpacing`, this.element('content-spacing'), { theme: this._activeTheme }),
      componentLoader.load(`${path}/themeContentMapping/ThemeContentMapping`, this.element('content-mapping'), { theme: this._activeTheme }),
    ]);

    this._instanceIds = instances.map(i => i.instanceId);
    this._selectedContent = 'appearance';

    this._buildResetConfirmationModal();
    this._setupElementEvents();
    // ThemeEditor:tab* shortcuts: { tab } opens that tab, { direction } the next / previous one (wraps)
    this.subscribe('themeEditor:settings-tab', ({ tab = null, direction = 1 } = {}) => {
      const index = CONTENT_TABS.indexOf(this._selectedContent);
      this._clickContentTab(tab ?? CONTENT_TABS[(index + direction + CONTENT_TABS.length) % CONTENT_TABS.length]);
    });
    // Ctrl+C / V (Edit:copy / paste): the focused field (text fields keep their own keys)
    this.subscribe('clipboard:request', ({ action, context } = {}) => {
      if (context !== 'themeEditor' || action === 'cut')
        return;
      const field = this._focusedField();
      if (!field)
        return;
      if (action === 'copy')
        this._copyField(field);
      else
        this._pasteField(field);
    });

    // select default tab
    this._selectContentTab(this._selectedContent);
    const childElement = this.element('tab-element_appearance');
    selectTab({
      element: childElement,
      tabAction: this._selectedContent,
      isParent: false,
    });
  }

  onDestroy() {
    removeCheckboxEventListener();
    this._resize.destroy();
    this._instanceIds.forEach(id => componentLoader.destroy(id));
    this._resetConfirmationModal?.remove();
  }

  _setupElementEvents() {
    // ── Tab elements ──────────────────────────────────────────────────────
    const tabHeader = this.element('tab-element_container');
    tabHeader.addEventListener('wheel', (e) => {
      if (e.deltaY === 0)
        return;
    
      e.preventDefault(); // prevent vertical scroll
      tabHeader.scrollBy({
        left: e.deltaY,
        behavior: 'smooth'
      });
    }, { passive: false });

    this.element('tab-element_appearance').addEventListener('click', () => {
      this._selectContentTab('appearance');
    });

    this.element('tab-element_layout').addEventListener('click', () => {
      this._selectContentTab('layout');
    });

    this.element('tab-element_spacing').addEventListener('click', () => {
      this._selectContentTab('spacing');
    });

    this.element('tab-element_mapping').addEventListener('click', () => {
      this._selectContentTab('mapping');
    });

    // ── reset ──────────────────────────────────────────────────────
    this.element('theme-editor_reset-button').addEventListener('click', () => {
      this._openResetConfirmationModal();
    });

    // right click on a field: copy / paste / reset only this one
    for (const name of FIELD_TABS) {
      const content = this.element(`content-${name}`);
      content.addEventListener('contextmenu', event => this._onFieldContextMenu(event, content));
    }
  }

  async _onFieldContextMenu(event, content) {
    const field = findThemeField(event.target, content);
    if (!field)
      return;
    event.preventDefault();
    const position = { x: event.clientX, y: event.clientY };
    const clip = await peekClipboard();
    // undefined: clipboard unknown, "Paste" stays enabled
    const canPaste = clip === undefined || !!clip?.newer || !!this._pasteChange(field, clip);
    openMenu([
      { name: t('common.clipboard.copy'), shortcut: 'Edit:copy', shortcutContext: 'global', action: () => this._copyField(field) },
      { name: t('common.clipboard.paste'), shortcut: 'Edit:paste', shortcutContext: 'global', disabled: !canPaste, action: () => this._pasteField(field) },
      { divider: true },
      {
        name: t('themeEditor.reset'),
        danger: true,
        disabled: isThemeFieldDefault(field, this._activeTheme),
        action: () => resetThemeField(field, this._activeTheme),
      },
    ], position, { trigger: field, className: 'dropdown--compact' });
  }

  // ─── Clipboard ────────────────────────────────────────────────────────────

  /** The field with the focus (color swatch, select, toggle, ...) of a tab with fields. */
  _focusedField() {
    const active = document.activeElement;
    if (!active)
      return null;
    for (const name of FIELD_TABS) {
      const content = this.element(`content-${name}`);
      if (content?.contains(active))
        return findThemeField(active, content);
    }
    return null;
  }

  async _copyField(field) {
    const clip = buildThemeValueClip(this._activeTheme, field.dataset.key);
    if (!clip)
      return;
    const ok = await writeClipboard(CLIPBOARD_TYPE.THEME_VALUE, clip.payload, clip.text);
    const name = field.querySelector('span')?.textContent.trim() || field.dataset.key;
    eventBus.emit('toast:show', ok
      ? { message: t('common.clipboard.copied', { name }), type: 'success' }
      : { message: t('common.clipboard.failed'), type: 'error' });
  }

  async _pasteField(field) {
    const clip = await readClipboard();
    if (clip?.newer) {
      eventBus.emit('toast:show', { message: t('common.clipboard.newer', { version: clip.appVersion ?? '?' }), type: 'error' });
      return;
    }
    const change = this._pasteChange(field, clip);
    if (!change) {
      eventBus.emit('toast:show', { message: t('common.clipboard.nothingToPaste'), type: 'error' });
      return;
    }
    setThemeField(field, this._activeTheme, change);
  }

  /**
   * The change a paste makes to a field: a copied value of the same type (a select
   * only with one of its options) or a fitting text. A pasted value is switched on.
   * @returns {{ value: *, active: true }|null}
   */
  _pasteChange(field, clip) {
    const { key, type } = field.dataset;
    let value = null;
    if (clip?.type === CLIPBOARD_TYPE.THEME_VALUE) {
      const copied = readThemeValueClip(clip.payload);
      const fits = copied?.type === type && (type !== 'select' || getSchemaEntry(key)?.options?.includes(copied.value));
      value = fits ? copied.value : null;
    } else if (clip?.text) {
      value = themeValueFromText(key, clip.text);
    }
    return value === null ? null : { value, active: true };
  }

  /** Opens a settings tab like a click on its button (marks it active, scrolls it into view). */
  _clickContentTab(content) {
    const button = this.element(`tab-element_${content}`);
    if (!button)
      return;
    button.click();
    button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  _selectContentTab(content) {
    const elements = this.queryAll('.theme-sidebar-left-content-slot');
    this._selectedContent = content;

    elements.forEach(el => {
      if(el.dataset.tab === content) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    });
  }

  _buildResetConfirmationModal() {
    this._resetConfirmationModal = buildConfirmModal('theme-editor_reset-modal', {
      title: t('themeEditor.resetTitle'),
      confirmLabel: t('themeEditor.reset'),
      message: t('themeEditor.resetMessage'),
      onConfirm: () => {
        this._performContentReset();
        eventBus.emit('themeEditor:update:display');
        closeModal(this._resetConfirmationModal);
      }
    });
  }

  _openResetConfirmationModal() {
    openModal(this._resetConfirmationModal)
  }

  _performContentReset() {
    let element = null;
    switch(this._selectedContent) {
    case 'appearance':
      element = this.element('content-appearance').firstChild;
      break;
    case 'layout':
      element = this.element('content-layout').firstChild;
      break;
    case 'spacing':
      element = this.element('content-spacing').firstChild;
      break;
    case 'mapping':
      resetLanguageStyleIds(getOpenProject(), this._activeTheme);
      eventBus.emit('save:request');
      eventBus.emit('toast:show', { message: t('themeEditor.resetStyles'), type: 'success' });
      return;
    }

    if(!element) {
      const errorMsg = t('themeEditor.resetFailed');
      eventBus.emit('toast:show', { message: errorMsg, type: 'error' });
      return;
    }

    resetThemeContent(element, this._activeTheme);

    const msg = t('themeEditor.resetDone');
    eventBus.emit('toast:show', { message: msg, type: 'success' });
  }

}