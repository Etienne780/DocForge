import { Component } from "@core/Component.js";
import { escapeHTML } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';
import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { state } from '@core/State.js';
import { getValidationError } from '@common/Validations.js';
import { isNameValid } from '@common/Common.js'
import { buildStandardModal, openModal, closeModal } from '@core/ModalBuilder.js';
import { addModalEnterAction, buildRenameModal, buildConfirmationDeleteModal } from '@common/BaseModals.js';
import { bindNoWhitespaceInput, createActionMenu } from '@common/UIUtils.js';
import { addContextMenu } from '@common/MenuManager.js';
import {
  addSyntaxDefinition, createSyntaxDefinition, openSyntaxDefinitionEditor,
  findSyntaxDefinition, getLanguages, getPresetLanguages, syntaxDefinitionMatchesSearch,
  getHighlightStylesForLang, dublicateSyntaxDefinitionById, updateSyntaxDefinition, removeSyntaxDefinition,
} from '@data/SyntaxDefinitionManager.js';
import { AsyncRenderer } from '@core/AsyncRenderer.js'
import { createThemeCard, sortCardList, buildLanguageCardBody, buildLanguageCardFooter } from '@common/ThemeCardHelper.js';
import { styleListSectionName } from '../helpers/SectionModalHelper.js';

export default class AppearanceLanguageThemeCards extends Component {

  onLoad() {
    this._project = this.props.project;
    this._renameLangId = null;
    this._deleteLangId = null;

    const presets = getPresetLanguages();
    this._presetIds = new Set(presets.map(p => p.id));

    this._buildCreateLanguageModal();
    this._buildRenameModal();
    this._buildDeleteModal();
    this._setupElementEvents();
    this._setupRenderLangueThemeCards();

    const refresh = () => {
      this._updateCounter();
      this._renderLanguageThemeCards();
    };

    refresh();
    this.subscribe('session:change:themeSearchQuery', () => refresh());
    this.subscribe('state:change:appereanceSortAction', () => refresh());
    this.subscribe('session:change:openProject:languages', () => refresh());
    this.subscribe('appearanceManager:create', ({ type }) => {
      if (type === 'language')
        this._openLanguageCreationModal();
    });
  }

  onDestroy() {
    this._langCreationModal?.remove();
    this._renameModal?.remove();
    this._deleteModal?.remove();
  }

  _setupElementEvents() {
    this.element('newLanguage').addEventListener('click', () => this._openLanguageCreationModal());
    this.element('importLanguage').addEventListener('click', () => {
      eventBus.emit('show:modal:importLanguage', { projectId: this._project?.id });
    });

    this.element('languageThemeContainer').addEventListener('click', event => {
      const target = event.target.closest('[data-lang-id]');
      if (target)
        this._openEditor(target.dataset.langId);
    });
  }

  // ─── Language actions ─────────────────────────────────────────────────────

  /** Menu items of a card, built-in languages cannot be renamed or deleted. */
  _langMenuItems(lang) {
    const items = [
      { name: t('common.themeCard.manageStyles'), action: () => eventBus.emit(`appearanceManager:openModal:${styleListSectionName}`, { id: lang.id }) },
      { name: t('appearance.export'), action: () => eventBus.emit('show:modal:exportLanguage', { project: this._project, langId: lang.id }) },
    ];

    if (!lang.builtIn)
      items.push({ name: t('appearance.rename'), action: () => this._openRenameModal(lang.id) });

    // copy with its styles
    items.push({ name: t('appearance.duplicate'), action: () => dublicateSyntaxDefinitionById(this._project, lang.id, source => t('appearance.copySuffix', { name: source.name })) });

    if (!lang.builtIn)
      items.push({ name: t('appearance.delete'), danger: true, action: () => this._openDeleteModal(lang.id) });

    return items;
  }

  _openEditor(id) {
    const lang = findSyntaxDefinition(id, this._project.languages);
    if (!lang) {
      eventBus.emit('toast:show', { message: t('appearance.languages.openFailed'), type: 'error' });
      return;
    }

    if (lang.builtIn) {
      eventBus.emit('toast:show', { message: t('appearance.languages.builtInReadOnly'), type: 'info' });
      return;
    }

    openSyntaxDefinitionEditor(this._project, lang);
  }

  /** "⋯" menu and context menu of a rendered card */
  _bindCardMenu(card, lang) {
    // looked up on open: the cached card can outlive the language object
    const items = () => {
      const current = findSyntaxDefinition(lang.id, this._project.languages);
      return current ? this._langMenuItems(current) : [];
    };
    card.querySelector('.theme-cards_footer-actions')?.append(createActionMenu(items));
    addContextMenu(card, items, 'dropdown--compact');
  }

  // ─── Rename modal ─────────────────────────────────────────────────────────

  _buildRenameModal() {
    this._renameModal = buildRenameModal(this.elementId('rename-modal'), {
      inputId: this.elementId('rename-input'),
      title: t('appearance.languages.renameTitle'),
      placeholder: t('appearance.languages.namePlaceholder'),
      validationType: 'LANGUAGE',
      onPrimary: () => {
        const value = this._renameModal.querySelector('[data-role="rename-input"]').value.trim();
        if (!isNameValid(value, 'LANGUAGE'))
          return;

        closeModal(this._renameModal);
        const lang = findSyntaxDefinition(this._renameLangId, this._project.languages);
        // unchanged: no write (it would count as unsaved change of the project)
        if (lang?.name === value)
          return;

        const ok = updateSyntaxDefinition(this._project, this._renameLangId, { name: value });
        eventBus.emit('toast:show', ok
          ? { message: t('appearance.languages.renamed'), type: 'success' }
          : { message: t('appearance.languages.renameFailed'), type: 'error' });
      },
    });

    // names are code block tags: no whitespace
    bindNoWhitespaceInput(this._renameModal.querySelector('[data-role="rename-input"]'));
  }

  _openRenameModal(id) {
    const lang = findSyntaxDefinition(id, this._project.languages);
    if (!lang)
      return;

    this._renameLangId = id;
    const input = this._renameModal.querySelector('[data-role="rename-input"]');
    input.value = lang.name ?? '';
    input.dispatchEvent(new Event('input'));
    openModal(this._renameModal);
    setTimeout(() => { input.focus(); input.select(); }, 80);
  }

  // ─── Delete modal ─────────────────────────────────────────────────────────

  _buildDeleteModal() {
    this._deleteModal = buildConfirmationDeleteModal(this.elementId('delete-modal'), {
      title: t('appearance.languages.deleteTitle'),
      onConfirm: () => {
        closeModal(this._deleteModal);
        const ok = removeSyntaxDefinition(this._project, this._deleteLangId);
        eventBus.emit('toast:show', ok
          ? { message: t('appearance.languages.deleted'), type: 'success' }
          : { message: t('appearance.languages.deleteFailed'), type: 'error' });
      },
    });
  }

  _openDeleteModal(id) {
    const lang = findSyntaxDefinition(id, this._project.languages);
    if (!lang)
      return;

    this._deleteLangId = id;
    const messageEl = this._deleteModal.querySelector('.modal__confirm-message');
    if (messageEl)
      messageEl.textContent = t('appearance.languages.deleteMessage', { name: lang.name });
    openModal(this._deleteModal);
  }

  // ─── Creation modal ───────────────────────────────────────────────────────

  _buildCreateLanguageModal() {
    const lanInputId = this.elementId('lan-creation-input');
    this._langCreationModal = buildStandardModal(this.elementId('language-creation-modal'), {
      title: t('appearance.languages.createTitle'),
      bodyHTML:
      `<div class="form-group">
        <label class="form-label" for="${lanInputId}">${escapeHTML(t('common.name'))}</label>
        <input type="text" class="form-input" id="${lanInputId}" autocomplete="off" placeholder="${escapeHTML(t('appearance.languages.namePlaceholder'))}">
        <span class="body-label text-error" data-error-msg>${getValidationError('LANGUAGE', 'NAME_MIN_LENGTH')}</span>
      </div>`,
      primaryLabel: t('common.create'),
      secondaryLabel: t('common.cancel'),
      onPrimary: () => {
        const value = document.getElementById(lanInputId).value.trim();
        if (!isNameValid(value, 'LANGUAGE'))
          return;

        addSyntaxDefinition(this._project, createSyntaxDefinition(value));
        closeModal(this._langCreationModal);
        this._renderLanguageThemeCards();

        eventBus.emit('save:request');
        eventBus.emit('toast:show', { message: t('appearance.languages.created', { name: value }), type: 'success' });
      }
    });

    const input = this.globalElement('lan-creation-input', this._langCreationModal);
    // names are code block tags: no whitespace
    bindNoWhitespaceInput(input);
    input.addEventListener('input', () => {
      const value = input.value.trim();
      const errorElement = this.query('[data-error-msg]', this._langCreationModal);
      errorElement.classList.toggle('hidden', isNameValid(value, 'LANGUAGE'));
    });

    addModalEnterAction(this._langCreationModal, { targetId: lanInputId });
  }

  _openLanguageCreationModal() {
    const input = this.globalElement('lan-creation-input', this._langCreationModal);
    if (input) {
      input.value = t('appearance.languages.newName');
      input.focus();
      input.select();
    }
    this.query('[data-error-msg]', this._langCreationModal)?.classList.add('hidden');
    openModal(this._langCreationModal);
  }

  // ─── Rendering ────────────────────────────────────────────────────────────

  _updateCounter() {
    const searchQuery = session.get('themeSearchQuery');
    const counter = this.element('cardCounter');
    if (!counter)
      return;

    const presets = getPresetLanguages();
    const languages = getLanguages(this._project);
    let count = languages.length + presets.length;
    if (searchQuery) {
      count = [...presets, ...languages].filter(l => syntaxDefinitionMatchesSearch(l, searchQuery.toLowerCase())).length;
    }

    counter.innerText = count || '0';
  }

  _setupRenderLangueThemeCards() {
    const parent = this.element('languageThemeContainer');
    if (!parent)
      return;

    const presets = getPresetLanguages();

    const getList = () => {
      const searchQuery = session.get('themeSearchQuery');
      const cardSortAction = state.get('appereanceSortAction');
      const langs = getLanguages(this._project);

      const list = [...langs, ...presets];
      const sorted = sortCardList(list, cardSortAction);

      return sorted.filter(lang => {
        if (searchQuery)
          return syntaxDefinitionMatchesSearch(lang, searchQuery.toLowerCase());
        return true;
      });
    };

    const renderCard = async (lang) => {
      const searchQuery = session.get('themeSearchQuery');
      return createThemeCard({
        dataSet: 'lang-id',
        data: lang.id,
        bodyHTML:   await buildLanguageCardBody(this._project, lang),
        footerHTML: buildLanguageCardFooter(lang, searchQuery),
      });
    };

    // card content depends on the language itself and its first style;
    // built-in languages never change, so only their style is compared
    const getHash = (lang) => {
      const styleId = getHighlightStylesForLang(this._project, lang.id)[0]?.id ?? '';
      return lang.builtIn ? styleId : `${styleId}|${JSON.stringify(lang)}`;
    };

    this.langThemeCardRenderer = new AsyncRenderer({
      parent: parent,
      itemCB: getList,
      renderItemCB: renderCard,
      keyCB: lang => lang.id,
      hashCB: getHash,
      mountItemCB: (card, lang) => this._bindCardMenu(card, lang),
    });
  }

  async _renderLanguageThemeCards() {
    return this.langThemeCardRenderer.render();
  }

}