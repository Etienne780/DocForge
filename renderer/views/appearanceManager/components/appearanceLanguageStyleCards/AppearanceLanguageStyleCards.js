import { Component } from '@core/Component.js';
import { escapeHTML, isQueryMatchesBuiltIn } from '@common/Common.js';
import { toggleNoMatch } from '@common/SearchField.js';
import { t } from '@core/i18n/I18n.js';
import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { state } from '@core/State.js';
import { VALIDATION_TYPE } from '@common/Validations.js';
import { buildAppearanceCardModals } from '../helpers/AppearanceCardModals.js';
import { createActionMenu } from '@common/UIUtils.js';
import { addContextMenu } from '@common/MenuManager.js';
import { SearchSelect } from '@common/SearchSelect.js';
import {
  findSyntaxDefinition, getLanguages, getPresetLanguages,
  findHighlightStyle, isHighlightStylesBuiltIn, addHighlightStyle, duplicateHighlightStyle,
  renameHighlightStyle, removeHighlightStyle,
} from '@data/SyntaxDefinitionManager.js';
import { AsyncRenderer } from '@core/AsyncRenderer.js';
import { createThemeCard, sortCardList, buildLanguageCardBody, buildLanguageStyleCardFooter } from '@common/ThemeCardHelper.js';

/**
 * All language styles of the project and the built-in ones as cards, grouped by language.
 * A heading per language is an item of the same card list (takes a whole line).
 */
export default class AppearanceLanguageStyleCards extends Component {

  onLoad() {
    this._project = this.props.project;

    this._buildModals();
    this._setupElementEvents();
    this._setupRenderer();

    const refresh = () => this._renderer.render();
    refresh();
    this.subscribe('session:change:themeSearchQuery', refresh);
    this.subscribe('state:change:appereanceSortAction', refresh);
    this.subscribe('session:change:openProject:languagesStyles', refresh);
    this.subscribe('session:change:openProject:languages', refresh);
    this.subscribe('session:change:openProject', refresh);
    this.subscribe('appearanceManager:create', ({ type }) => {
      if (type === 'style')
        this._modals.openCreate();
    });
  }

  onDestroy() {
    this._languageSelect?.destroy();
    this._modals?.destroy();
  }

  _setupElementEvents() {
    this.element('newStyle').addEventListener('click', () => this._modals.openCreate());
    this.element('importStyle').addEventListener('click', () => {
      eventBus.emit('show:modal:importLanguageStyle', { projectId: this._project?.id });
    });

    this.element('styleContainer').addEventListener('click', event => {
      const card = event.target.closest('[data-style-id]');
      if (card && !event.target.closest('.theme-cards_footer-actions button'))
        this._openEditor(card.dataset.styleId);
    });
  }

  // ─── Data ─────────────────────────────────────────────────────────────────

  _allLanguages() {
    return [...getLanguages(this._project), ...getPresetLanguages()];
  }

  _langName(langId) {
    return findSyntaxDefinition(langId, this._project.languages)?.name ?? t('appearance.unknownLanguage');
  }

  /** Headings and styles in order: languages by name, their styles sorted like the other cards. */
  _items() {
    const query = (session.get('themeSearchQuery') ?? '').trim().toLowerCase();
    const sortAction = state.get('appereanceSortAction');
    const styles = [...(this._project.languagesStyles ?? []), ...(session.get('languageStylePresets') ?? [])];

    const matches = style => {
      if (!query)
        return true;
      if (isQueryMatchesBuiltIn(query))
        return isHighlightStylesBuiltIn(style.id);
      return style.name.toLowerCase().includes(query) || this._langName(style.langId).toLowerCase().includes(query);
    };

    const groups = new Map();
    for (const style of styles.filter(matches)) {
      if (!groups.has(style.langId))
        groups.set(style.langId, []);
      groups.get(style.langId).push(style);
    }

    const items = [];
    const langIds = [...groups.keys()].sort((a, b) => this._langName(a).localeCompare(this._langName(b)));
    for (const langId of langIds) {
      const list = groups.get(langId);
      items.push({ heading: true, langId, name: this._langName(langId), count: list.length });
      // own styles first, then the built-in ones
      const own = list.filter(s => !isHighlightStylesBuiltIn(s.id));
      const builtIn = list.filter(s => isHighlightStylesBuiltIn(s.id));
      items.push(...sortCardList(own, sortAction), ...sortCardList(builtIn, sortAction));
    }

    toggleNoMatch(this.element('styleContainer'), !items.length, { after: true });
    const counter = this.element('cardCounter');
    if (counter)
      counter.textContent = String(items.filter(item => !item.heading).length);
    return items;
  }

  // ─── Rendering ────────────────────────────────────────────────────────────

  _setupRenderer() {
    this._renderer = new AsyncRenderer({
      parent: this.element('styleContainer'),
      itemCB: () => this._items(),
      renderItemCB: item => this._renderItem(item),
      keyCB: item => item.heading ? `lang:${item.langId}` : item.id,
      // a card depends on the style and its language (example code, rules)
      hashCB: item => item.heading
        ? `${item.name}|${item.count}`
        : `${JSON.stringify(item)}|${JSON.stringify(findSyntaxDefinition(item.langId, this._project.languages))}`,
      mountItemCB: (element, item) => {
        if (!item.heading)
          this._bindCardMenu(element, item);
      },
    });
  }

  async _renderItem(item) {
    if (item.heading)
      return `<div class="section-title style-cards_group">${escapeHTML(item.name)}<span class="style-cards_group-count">${item.count}</span></div>`;

    const lang = findSyntaxDefinition(item.langId, this._project.languages);
    return createThemeCard({
      dataSet: 'style-id',
      data: escapeHTML(item.id),
      bodyHTML: lang ? await buildLanguageCardBody(this._project, lang, item.id) : '<div class="theme-cards_code"></div>',
      footerHTML: buildLanguageStyleCardFooter(item, isHighlightStylesBuiltIn(item.id), this._langName(item.langId)),
    });
  }

  /** "⋯" menu and context menu of a rendered card */
  _bindCardMenu(card, style) {
    // looked up on open: the cached card can outlive the style object
    const items = () => findHighlightStyle(this._project, style.id) ? this._menuItems(style.id) : [];
    card.querySelector('.theme-cards_footer-actions')?.append(createActionMenu(items));
    addContextMenu(card, items, 'dropdown--compact');
  }

  // ─── Style actions ────────────────────────────────────────────────────────

  /** Built-in styles can only be exported and duplicated. */
  _menuItems(styleId) {
    const builtIn = isHighlightStylesBuiltIn(styleId);
    const items = [{ name: t('appearance.export'), action: () => eventBus.emit('show:modal:exportLanguageStyle', { project: this._project, styleId }) }];
    if (!builtIn)
      items.push({ name: t('appearance.rename'), action: () => this._modals.openRename(styleId) });
    items.push({ name: t('appearance.duplicate'), action: () => this._duplicate(styleId) });
    if (!builtIn)
      items.push({ name: t('appearance.delete'), danger: true, action: () => this._modals.openDelete(styleId) });
    return items;
  }

  _openEditor(styleId) {
    const style = findHighlightStyle(this._project, styleId);
    if (!style) {
      eventBus.emit('toast:show', { message: t('appearance.styleList.openFailed'), type: 'error' });
      return;
    }
    if (isHighlightStylesBuiltIn(styleId)) {
      eventBus.emit('toast:show', { message: t('appearance.styleList.builtInReadOnly'), type: 'info' });
      return;
    }
    eventBus.emit('navigate:languageStyleEditor', { project: this._project, styleId: style.id, langId: style.langId });
  }

  _duplicate(styleId) {
    const source = findHighlightStyle(this._project, styleId);
    const copy = source ? duplicateHighlightStyle(this._project, styleId, t('appearance.copySuffix', { name: source.name })) : null;
    eventBus.emit('toast:show', copy
      ? { message: t('appearance.styleList.copied'), type: 'success' }
      : { message: t('appearance.styleList.copyFailed'), type: 'error' });
  }

  // ─── Modals ───────────────────────────────────────────────────────────────

  _buildModals() {
    this._modals = buildAppearanceCardModals(this, {
      validationType: VALIDATION_TYPE.LANGUAGE_STYLE,
      find: id => findHighlightStyle(this._project, id),
      keys: {
        createTitle: 'appearance.styles.createTitle',
        renameTitle: 'appearance.styles.renameTitle',
        deleteTitle: 'appearance.styleList.deleteTitle',
        newName: 'appearance.styleList.newName',
        created: 'appearance.styles.created',
        renamed: 'appearance.styles.renamed',
        deleteMessage: 'appearance.styleList.deleteMessage',
        deleted: 'appearance.styleList.deleted',
        deleteFailed: 'appearance.styleList.deleteFailed',
      },
      createExtraHTML: `
        <div class="form-group">
          <span class="form-label">${escapeHTML(t('appearance.styles.language'))}</span>
          <div class="style-cards_language-select" data-create-language></div>
          <span class="body-label text-error hidden" data-create-language-error>${escapeHTML(t('appearance.styles.noLanguage'))}</span>
        </div>`,
      onCreateOpen: () => this._languageSelect.refresh?.(),
      create: (name, modal) => {
        const langId = this._languageSelect.getValue();
        if (!langId) {
          modal.querySelector('[data-create-language-error]').classList.remove('hidden');
          return false;
        }
        // starts with the default colors of the current app mode
        addHighlightStyle(this._project, langId, name, { dark: state.get('isDarkMode') !== false });
      },
      rename: (id, name) => renameHighlightStyle(this._project, id, name),
      remove: id => removeHighlightStyle(this._project, id),
    });

    const { createModal } = this._modals;
    this._languageSelect = new SearchSelect(createModal.querySelector('[data-create-language]'), {
      placeholder: t('appearance.styles.noLanguage'),
      getOptions: () => this._allLanguages()
        .map(lang => ({ value: lang.id, label: lang.name }))
        .sort((a, b) => a.label.localeCompare(b.label)),
      onChange: () => createModal.querySelector('[data-create-language-error]').classList.add('hidden'),
    });
  }
}
