import { Component } from '@core/Component.js';
import { eventBus } from '@core/EventBus.js';
import { buildStandardModal, openModal, closeModal } from '@core/ModalBuilder.js';
import { t } from '@core/i18n/I18n.js';
import { getOpenProject } from '@data/ProjectManager.js';
import {
  updateSyntaxDefinition,
  getHighlightStylesForLang,
  getBuiltInLanguageOverlaps,
  isHighlightStylesBuiltIn,
} from '@data/SyntaxDefinitionManager.js';
import { SearchSelect } from '@common/SearchSelect.js';
import { escapeHTML, isNameValid } from '@common/Common.js';
import { getValidationError } from '@common/Validations.js';
import { setCheckBox, isCheckedBoxActive, bindNoWhitespaceInput } from '@common/UIUtils.js';
import { getCodeIcon, getSettingsIcon, getExternalLinkIcon } from '@ui/Icon.js';
import {
  LANG_EDITOR_EVENTS,
  NEW_STYLE_VALUE,
  getEditedLanguage,
  getPreviewStyleId,
  setPreviewStyleId,
  createPreviewStyle,
} from '../helpers/LangEditorHelper.js';

const tx = (key, vars) => escapeHTML(t(`languageEditor.${key}`, vars));

export default class LangHeader extends Component {

  async onLoad() {
    this._langId = this.props.langId;

    this.element('icon').innerHTML = getCodeIcon();
    this.element('settings-icon').innerHTML = getSettingsIcon();
    this.element('style-editor-button').innerHTML = getExternalLinkIcon();

    this._initName();
    this._initStyleSelect();
    this._buildSettingsModal();

    this.element('settings-button').addEventListener('click', () => this._openSettings());
    this.element('style-editor-button').addEventListener('click', () => this._openStyleEditor());

    this.subscribe('session:change:openProject:languages', () => this._render());
    this.subscribe('session:change:openProject:languagesStyles', () => this._render());
    // e.g. the colors drawer of the preview made a copy of a built-in style the preview style
    this.subscribe(LANG_EDITOR_EVENTS.previewStyle, () => this._render());
    this.subscribe('session:change:openProject', () => this._render());

    this._render();
  }

  onDestroy() {
    this._styleSelect?.destroy();
    this._settingsModal?.remove();
  }

  _lang() {
    return getEditedLanguage(this._langId);
  }

  _render() {
    const lang = this._lang();
    if (!lang)
      return;

    const input = this.element('name-input');
    if (document.activeElement !== input) {
      input.value = lang.name;
      input.classList.remove('is-invalid');
    }

    this._styleSelect.setValue(getPreviewStyleId(getOpenProject(), lang));
    this._styleSelect.refresh();
    this.element('style-editor-button').disabled = !this._styleSelect.getValue();
  }

  // ─── Name ─────────────────────────────────────────────────────────────────

  _initName() {
    const input = this.element('name-input');
    bindNoWhitespaceInput(input);
    input.addEventListener('input', () => {
      input.classList.toggle('is-invalid', !isNameValid(input.value.trim(), 'LANGUAGE'));
      input.title = input.classList.contains('is-invalid') ? getValidationError('LANGUAGE', 'NAME_MIN_LENGTH') : '';
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter')
        input.blur();
      if (event.key === 'Escape') {
        input.value = this._lang()?.name ?? '';
        input.blur();
      }
    });
    input.addEventListener('change', () => {
      const lang = this._lang();
      const name = input.value.trim();
      if (!lang)
        return;
      if (!isNameValid(name, 'LANGUAGE')) {
        eventBus.emit('toast:show', { message: getValidationError('LANGUAGE', 'NAME_MIN_LENGTH'), type: 'error' });
        input.value = lang.name;
        input.classList.remove('is-invalid');
        return;
      }
      if (name !== lang.name)
        updateSyntaxDefinition(getOpenProject(), lang.id, { name });
    });
  }

  // ─── Preview style ────────────────────────────────────────────────────────

  _initStyleSelect() {
    this._styleSelect = new SearchSelect(this.element('style-select'), {
      placeholder: t('languageEditor.header.noStyle'),
      getOptions: () => {
        const lang = this._lang();
        if (!lang)
          return [];
        const styles = getHighlightStylesForLang(getOpenProject(), lang.id).map(style => {
          const builtIn = isHighlightStylesBuiltIn(style.id);
          return {
            value: style.id,
            label: style.name,
            hint: builtIn ? t('common.builtIn') : '',
            group: builtIn ? t('languageEditor.header.builtInStyles') : t('languageEditor.header.projectStyles'),
          };
        });
        return [{ value: NEW_STYLE_VALUE, label: t('languageEditor.header.newStyle') }, ...styles];
      },
      // a typed name that is no style yet creates one
      create: {
        validate: name => isNameValid(name.trim(), 'LANGUAGE') ? null : getValidationError('LANGUAGE', 'NAME_MIN_LENGTH'),
        label: name => t('languageEditor.header.createStyle', { name: name.trim() }),
      },
      onChange: value => {
        const project = getOpenProject();
        const lang = this._lang();
        const isStyle = getHighlightStylesForLang(project, lang?.id).some(style => style.id === value);
        if (lang && value && !isStyle) {
          // "+ New style" or a typed name: the new style becomes the preview style (createPreviewStyle tells the preview)
          const style = createPreviewStyle(project, lang, value === NEW_STYLE_VALUE ? null : value);
          this._styleSelect.setValue(style.id);
          this.element('style-editor-button').disabled = false;
          return;
        }

        const styleId = value;
        setPreviewStyleId(getOpenProject(), this._langId, styleId);
        this.element('style-editor-button').disabled = !styleId;
        eventBus.emit(LANG_EDITOR_EVENTS.previewStyle, { styleId });
      },
    });
  }

  _openStyleEditor() {
    const styleId = this._styleSelect.getValue();
    if (!styleId)
      return;
    eventBus.emit('navigate:languageStyleEditor', { project: getOpenProject(), styleId, langId: this._langId });
  }

  // ─── Settings modal ───────────────────────────────────────────────────────

  _buildSettingsModal() {
    const modal = buildStandardModal(this.elementId('settings-modal'), {
      title: t('languageEditor.settings.title'),
      wide: 'm',
      bodyHTML: `
        <div class="form-section-label">${tx('settings.name')}</div>
        <input class="form-input" data-settings-name type="text" spellcheck="false" autocomplete="off">
        <div class="form-top-column">
          <span class="body-label text-error hidden" data-settings-name-error>${escapeHTML(getValidationError('LANGUAGE', 'NAME_MIN_LENGTH'))}</span>
          <span class="body-label text-warning hidden" data-settings-overlap></span>
        </div>

        <div class="form-section-label">${tx('settings.aliases')}</div>
        <p class="text-muted lang-settings__hint">${tx('settings.aliasesHint')}</p>
        <div class="form-tags" data-settings-aliases></div>
        <div class="form-top-row form-group--spaced">
          <input class="form-input" data-settings-alias-input type="text" spellcheck="false" autocomplete="off" placeholder="${tx('settings.addAlias')}">
          <button class="button button--secondary" data-settings-alias-add>${tx('settings.add')}</button>
        </div>

        <div class="form-section-label">${tx('settings.lexer')}</div>
        <div class="lang-settings__toggle">
          <button type="button" class="checkbox-element" data-checkbox="false" data-settings-hoisting aria-labelledby="${this.elementId('hoisting-label')}"></button>
          <div class="lang-settings__toggle-text">
            <span id="${this.elementId('hoisting-label')}">${tx('settings.symbolHoisting')}</span>
            <span class="text-muted lang-settings__hint">${tx('settings.symbolHoistingHint')}</span>
          </div>
        </div>`,
      onPrimary: () => this._commitSettings(),
    });
    this._settingsModal = modal;

    const nameInput = modal.querySelector('[data-settings-name]');
    const aliasInput = modal.querySelector('[data-settings-alias-input]');
    bindNoWhitespaceInput(nameInput);
    bindNoWhitespaceInput(aliasInput);

    nameInput.addEventListener('input', () => {
      modal.querySelector('[data-settings-name-error]').classList.toggle('hidden', isNameValid(nameInput.value.trim(), 'LANGUAGE'));
      this._renderOverlap();
    });

    const addAlias = () => {
      const value = aliasInput.value.trim();
      if (!value)
        return;
      if (!this._aliases.some(alias => alias.toLowerCase() === value.toLowerCase()))
        this._aliases.push(value);
      aliasInput.value = '';
      this._renderAliases();
    };
    modal.querySelector('[data-settings-alias-add]').addEventListener('click', addAlias);
    aliasInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        addAlias();
      }
    });
  }

  _openSettings() {
    const lang = this._lang();
    if (!lang)
      return;

    const modal = this._settingsModal;
    this._aliases = [...(lang.aliases ?? [])];
    modal.querySelector('[data-settings-name]').value = lang.name;
    modal.querySelector('[data-settings-name-error]').classList.add('hidden');
    modal.querySelector('[data-settings-alias-input]').value = '';
    setCheckBox(modal.querySelector('[data-settings-hoisting]'), !!lang.symbolHoisting);
    this._renderAliases();
    openModal(modal);
    modal.querySelector('[data-settings-name]').focus();
  }

  _renderAliases() {
    const tagsEl = this._settingsModal.querySelector('[data-settings-aliases]');
    tagsEl.innerHTML = '';

    if (!this._aliases.length) {
      tagsEl.innerHTML = `<span class="form-tags-empty">${tx('settings.noAliases')}</span>`;
    } else {
      this._aliases.forEach((alias, index) => {
        const tag = document.createElement('span');
        tag.className = 'form-tag';
        tag.innerHTML = `${escapeHTML(alias)}<button class="form-tag-remove" aria-label="${tx('settings.removeAlias', { alias })}">✕</button>`;
        tag.querySelector('button').addEventListener('click', () => {
          this._aliases.splice(index, 1);
          this._renderAliases();
        });
        tagsEl.append(tag);
      });
    }
    this._renderOverlap();
  }

  /** Warns when the name / an alias replaces a built-in language. */
  _renderOverlap() {
    const overlapEl = this._settingsModal.querySelector('[data-settings-overlap]');
    const name = this._settingsModal.querySelector('[data-settings-name]').value.trim();
    const overlaps = getBuiltInLanguageOverlaps(name, this._aliases);
    overlapEl.classList.toggle('hidden', !overlaps.length);
    overlapEl.textContent = overlaps
      .map(o => t('common.themeCard.overrides', { name: o.lang.name, matches: o.matches.join(', ') }))
      .join(' · ');
  }

  _commitSettings() {
    const lang = this._lang();
    const modal = this._settingsModal;
    const name = modal.querySelector('[data-settings-name]').value.trim();
    if (!lang)
      return;
    if (!isNameValid(name, 'LANGUAGE')) {
      modal.querySelector('[data-settings-name-error]').classList.remove('hidden');
      return;
    }

    const changes = {};
    if (name !== lang.name)
      changes.name = name;
    if (JSON.stringify(this._aliases) !== JSON.stringify(lang.aliases ?? []))
      changes.aliases = [...this._aliases];
    const hoisting = isCheckedBoxActive(modal.querySelector('[data-settings-hoisting]'));
    if (hoisting !== !!lang.symbolHoisting)
      changes.symbolHoisting = hoisting;

    if (Object.keys(changes).length)
      updateSyntaxDefinition(getOpenProject(), lang.id, changes);
    closeModal(modal);
  }
}
