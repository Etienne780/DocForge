import { Component } from "@core/Component.js";
import { t } from '@core/i18n/I18n.js';
import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { state } from '@core/State.js';
import { VALIDATION_TYPE } from '@common/Validations.js';
import { toggleNoMatch } from '@common/SearchField.js';
import { buildAppearanceCardModals } from '../helpers/AppearanceCardModals.js';
import { createActionMenu } from '@common/UIUtils.js';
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

    const presets = getPresetLanguages();
    this._presetIds = new Set(presets.map(p => p.id));

    this._buildModals();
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
        this._modals.openCreate();
    });
  }

  onDestroy() {
    this._modals?.destroy();
  }

  _setupElementEvents() {
    this.element('newLanguage').addEventListener('click', () => this._modals.openCreate());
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
      items.push({ name: t('appearance.rename'), action: () => this._modals.openRename(lang.id) });

    // copy with its styles
    items.push({ name: t('appearance.duplicate'), action: () => dublicateSyntaxDefinitionById(this._project, lang.id, source => t('appearance.copySuffix', { name: source.name })) });

    if (!lang.builtIn)
      items.push({ name: t('appearance.delete'), danger: true, action: () => this._modals.openDelete(lang.id) });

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

  // ─── Modals ───────────────────────────────────────────────────────────────

  _buildModals() {
    this._modals = buildAppearanceCardModals(this, {
      validationType: VALIDATION_TYPE.LANGUAGE,
      // names are code block tags
      noWhitespace: true,
      find: id => findSyntaxDefinition(id, this._project.languages),
      keys: {
        createTitle: 'appearance.languages.createTitle',
        renameTitle: 'appearance.languages.renameTitle',
        deleteTitle: 'appearance.languages.deleteTitle',
        namePlaceholder: 'appearance.languages.namePlaceholder',
        newName: 'appearance.languages.newName',
        created: 'appearance.languages.created',
        renamed: 'appearance.languages.renamed',
        renameFailed: 'appearance.languages.renameFailed',
        deleteMessage: 'appearance.languages.deleteMessage',
        deleted: 'appearance.languages.deleted',
        deleteFailed: 'appearance.languages.deleteFailed',
      },
      create: name => addSyntaxDefinition(this._project, createSyntaxDefinition(name)),
      rename: (id, name) => updateSyntaxDefinition(this._project, id, { name }),
      remove: id => removeSyntaxDefinition(this._project, id),
    });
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
    toggleNoMatch(this.element('languageThemeContainer'), !count, { after: true });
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