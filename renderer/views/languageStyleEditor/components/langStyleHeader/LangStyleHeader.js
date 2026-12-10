import { Component } from '@core/Component.js';
import { eventBus } from '@core/EventBus.js';
import { t } from '@core/i18n/I18n.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { getDocThemes, getPresetDocThemes } from '@data/DocThemeManager.js';
import { renameHighlightStyle, duplicateHighlightStyle } from '@data/SyntaxDefinitionManager.js';
import { SearchSelect } from '@common/SearchSelect.js';
import { escapeHTML, isNameValid } from '@common/Common.js';
import { getValidationError } from '@common/Validations.js';
import { bindColorSwatch, setSwatchColor, closeColorPicker } from '@common/ColorPicker.js';
import { getPaletteIcon, getXIcon, getCopyIcon } from '@ui/Icon.js';
import {
  LANG_STYLE_EDITOR_EVENTS,
  getEditedStyle,
  getStyleLanguage,
  isStyleReadOnly,
  getEditorMemory,
  getPreviewTheme,
  getPreviewColors,
} from '../helpers/LangStyleEditorHelper.js';

/** Value of a theme in the background select: 'p:<id>' built-in, 'o:<id>' own. */
const themeValue = (theme, preset) => `${preset ? 'p' : 'o'}:${theme.id}`;

/**
 * LangStyleHeader - name of the style, its language, the read only notice of built-in styles
 * (with "Edit a copy") and the background of the preview: the code colors of a doc theme,
 * or an own background color that is only kept while the editor is open.
 */
export default class LangStyleHeader extends Component {

  async onLoad() {
    this._styleId = this.props.styleId;
    this._memory = getEditorMemory(this._styleId);
    this._readOnly = isStyleReadOnly(this._styleId);

    this.element('icon').innerHTML = getPaletteIcon();
    this.element('bg-reset').innerHTML = getXIcon();
    this.element('copy-button').innerHTML = `${getCopyIcon()}<span>${escapeHTML(t('languageStyleEditor.header.editCopy'))}</span>`;
    this.element('read-only').classList.toggle('hidden', !this._readOnly);
    this.element('copy-button').addEventListener('click', () => this._editCopy());

    this._initName();
    this._initBackground();

    this.subscribe('session:change:openProject:languagesStyles', () => this._render());
    this.subscribe('session:change:openProject', () => this._render());
    this._render();
  }

  onDestroy() {
    this._unbindSwatch?.();
    closeColorPicker();
    this._themeSelect?.destroy();
  }

  _render() {
    const style = getEditedStyle(this._styleId);
    if (!style)
      return;

    const input = this.element('name-input');
    if (document.activeElement !== input) {
      input.value = style.name;
      input.classList.remove('is-invalid');
    }

    const lang = getStyleLanguage(style);
    this.element('language').textContent = lang?.name ?? t('languageStyleEditor.header.unknownLanguage');
    this._renderBackground();
  }

  // ─── Name ─────────────────────────────────────────────────────────────────

  _initName() {
    const input = this.element('name-input');
    input.readOnly = this._readOnly;

    input.addEventListener('input', () => {
      const invalid = !isNameValid(input.value.trim(), 'LANGUAGE');
      input.classList.toggle('is-invalid', invalid);
      input.title = invalid ? getValidationError('LANGUAGE', 'NAME_MIN_LENGTH') : '';
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter')
        input.blur();
      if (event.key === 'Escape') {
        input.value = getEditedStyle(this._styleId)?.name ?? '';
        input.blur();
      }
    });
    input.addEventListener('change', () => {
      const style = getEditedStyle(this._styleId);
      const name = input.value.trim();
      if (!style || this._readOnly)
        return;
      if (!isNameValid(name, 'LANGUAGE')) {
        eventBus.emit('toast:show', { message: getValidationError('LANGUAGE', 'NAME_MIN_LENGTH'), type: 'error' });
        input.value = style.name;
        input.classList.remove('is-invalid');
        return;
      }
      if (name !== style.name)
        renameHighlightStyle(getOpenProject(), this._styleId, name);
    });
  }

  // ─── Built-in style ───────────────────────────────────────────────────────

  /** A project copy of the built-in style opens in the editor. */
  _editCopy() {
    const project = getOpenProject();
    const source = getEditedStyle(this._styleId);
    if (!source)
      return;
    const copy = duplicateHighlightStyle(project, source.id, t('languageEditor.colors.copyName', { name: source.name }));
    if (copy)
      eventBus.emit('navigate:languageStyleEditor', { project, styleId: copy.id, langId: copy.langId });
  }

  // ─── Background ───────────────────────────────────────────────────────────

  _initBackground() {
    this._themeSelect = new SearchSelect(this.element('theme-select'), {
      placeholder: t('languageStyleEditor.header.noTheme'),
      getOptions: () => {
        const own = getDocThemes(getOpenProject()).map(theme => ({
          value: themeValue(theme, false),
          label: theme.name,
          group: t('languageStyleEditor.header.projectThemes'),
        }));
        const presets = getPresetDocThemes().map(theme => ({
          value: themeValue(theme, true),
          label: theme.name,
          hint: t('common.builtIn'),
          group: t('languageStyleEditor.header.builtInThemes'),
        }));
        return [...own, ...presets];
      },
      onChange: value => {
        if (!value)
          return;
        this._memory.theme = { id: value.slice(2), preset: value.startsWith('p:') };
        this._backgroundChanged();
      },
    });

    const swatch = this.element('bg-swatch');
    this._unbindSwatch = bindColorSwatch(swatch, {
      placement: 'bottom',
      align: 'end',
      onInput: value => {
        this._memory.customBackground = value;
        this._backgroundChanged();
      },
    });

    this.element('bg-reset').addEventListener('click', () => {
      this._memory.customBackground = null;
      closeColorPicker();
      this._backgroundChanged();
    });
  }

  _backgroundChanged() {
    this._renderBackground();
    eventBus.emit(LANG_STYLE_EDITOR_EVENTS.background, {});
  }

  _renderBackground() {
    const theme = getPreviewTheme(this._memory);
    const preset = !getDocThemes(getOpenProject()).includes(theme);
    this._themeSelect.setValue(theme ? themeValue(theme, preset) : null);
    this._themeSelect.refresh();

    setSwatchColor(this.element('bg-swatch'), getPreviewColors(this._memory).background);
    this.element('bg-reset').classList.toggle('hidden', !this._memory.customBackground);
  }
}
