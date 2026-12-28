import { Component } from "@core/Component.js";
import { t } from '@core/i18n/I18n.js';
import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { state } from '@core/State.js';
import { VALIDATION_TYPE } from '@common/Validations.js';
import { toggleNoMatch } from '@common/SearchField.js';
import { setHTML } from '@common/Common.js'
import { buildAppearanceCardModals } from '../helpers/AppearanceCardModals.js';
import { createActionMenu } from '@common/UIUtils.js';
import { addContextMenu } from '@common/MenuManager.js';
import {
  addDocTheme,
  createDocTheme,
  openDocThemeEditor,
  getDocThemes,
  findDocTheme,
  getPresetDocThemes,
  docThemeMatchesSearch,
  getCurrentTheme,
  setCurrentTheme,
  dublicateDocThemeById,
  updateDocTheme,
  removeDocThemeById
} from '@data/DocThemeManager.js';
import {
  createThemeCard,
  sortCardList,
  buildDocThemeCardBody,
  buildDocThemeCardFooter,
  applyDocThemeCardColors
} from '@common/ThemeCardHelper.js';

export default class AppearanceDocThemeCards extends Component {

  onLoad() {
    this._project = this.props.project;

    const presets = getPresetDocThemes();
    this._presetIds = new Set(presets.map(p => p.id));

    this._buildModals();
    this._setupElementEvents();

    const refresh = () => {
      this._updateCounter();
      this._renderDocThemeCards();
    };

    refresh();
    this.subscribe('session:change:themeSearchQuery', () => refresh());
    this.subscribe('state:change:appereanceSortAction', () => refresh());
    this.subscribe('session:change:openProject:themes', () => refresh());
    this.subscribe('session:change:openProject:settings', () => refresh()); // active-theme changes
    this.subscribe('appearanceManager:create', ({ type }) => {
      if (type === 'theme')
        this._modals.openCreate();
    });
  }

  onDestroy() {
    this._modals?.destroy();
  }

  _setupElementEvents() {
    this.element('newTheme').addEventListener('click', () => this._modals.openCreate());
    this.element('importTheme').addEventListener('click', () => {
      eventBus.emit('show:modal:importDocTheme', { projectId: this._project?.id });
    });

    const container = this.element('docThemeContainer');

    container.addEventListener('click', event => {
      const activateBtn = event.target.closest('[data-activate-theme]');
      if (activateBtn) {
        event.stopPropagation();
        this._activateTheme(activateBtn.dataset.activateTheme, this._presetIds.has(activateBtn.dataset.activateTheme));
        return;
      }

      const target = event.target.closest('[data-theme-id]');
      if (target)
        this._openEditor(target.dataset.themeId);
    });
  }

  // ─── Theme actions ────────────────────────────────────────────────────────

  /** Menu items of a card, built-in themes can only be exported and duplicated. */
  _themeMenuItems(theme) {
    const items = [
      { name: t('appearance.export'), action: () => eventBus.emit('show:modal:exportDocTheme', { project: this._project, themeId: theme.id }) },
    ];

    if (!theme.builtIn)
      items.push({ name: t('appearance.rename'), action: () => this._modals.openRename(theme.id) });

    items.push({ name: t('appearance.duplicate'), action: () => dublicateDocThemeById(this._project, theme.id) });

    if (!theme.builtIn)
      items.push({ name: t('appearance.delete'), danger: true, action: () => this._modals.openDelete(theme.id) });

    return items;
  }

  _openEditor(id) {
    const theme = findDocTheme(id, this._project.themes);
    if (!theme) {
      eventBus.emit('toast:show', { message: t('appearance.themes.openFailed'), type: 'error' });
      return;
    }

    if (theme.builtIn) {
      eventBus.emit('toast:show', { message: t('appearance.themes.builtInReadOnly'), type: 'info' });
      return;
    }

    openDocThemeEditor(this._project, theme);
  }

  _activateTheme(id, builtIn) {
    setCurrentTheme(this._project, id, builtIn);
    eventBus.emit('save:request');
    eventBus.emit('toast:show', { message: t('appearance.themes.activated'), type: 'success' });
  }

  // ─── Modals ───────────────────────────────────────────────────────────────

  _buildModals() {
    this._modals = buildAppearanceCardModals(this, {
      validationType: VALIDATION_TYPE.THEME,
      find: id => findDocTheme(id, this._project.themes),
      keys: {
        createTitle: 'appearance.themes.createTitle',
        renameTitle: 'appearance.themes.renameTitle',
        deleteTitle: 'appearance.themes.deleteTitle',
        namePlaceholder: 'appearance.themes.namePlaceholder',
        newName: 'appearance.themes.newName',
        created: 'appearance.themes.created',
        renamed: 'appearance.themes.renamed',
        renameFailed: 'appearance.themes.renameFailed',
        deleteMessage: 'appearance.themes.deleteMessage',
        deleted: 'appearance.themes.deleted',
        deleteFailed: 'appearance.themes.deleteFailed',
      },
      create: name => addDocTheme(this._project, createDocTheme(name)),
      rename: (id, name) => updateDocTheme(this._project, id, { name }),
      remove: id => removeDocThemeById(this._project, id),
    });
  }

  // ─── Rendering ────────────────────────────────────────────────────────────

  _updateCounter() {
    const searchQuery = session.get('themeSearchQuery');
    const counter = this.element('cardCounter');
    if (!counter)
      return;

    const presets = getPresetDocThemes();
    const themes = getDocThemes(this._project);
    let count = themes.length + presets.length;
    if (searchQuery) {
      count = [...presets, ...themes].filter(t => docThemeMatchesSearch(t, searchQuery.toLowerCase())).length;
    }

    counter.innerText = count || '0';
  }

  _renderDocThemeCards() {
    const searchQuery = session.get('themeSearchQuery');
    const cardSortAction = state.get('appereanceSortAction');
    const presets = getPresetDocThemes();
    const themes = getDocThemes(this._project);
    const current = getCurrentTheme(this._project);
    const parent = this.element('docThemeContainer');
    if (!parent)
      return;

    const list = [...themes, ...presets];
    const sorted = sortCardList(list, cardSortAction);

    let html = '';
    sorted.forEach(theme => {
      if (searchQuery && !docThemeMatchesSearch(theme, searchQuery.toLowerCase()))
        return;

      const isActive = current?.id === theme.id;
      html += createThemeCard({
        dataSet: 'theme-id',
        data: theme.id,
        extraClass: isActive ? 'theme-cards--current' : '',
        bodyHTML: buildDocThemeCardBody(theme),
        footerHTML: buildDocThemeCardFooter(theme, { isActive }),
      });
    });

    setHTML(parent, html);
    toggleNoMatch(parent, !html, { after: true });
    applyDocThemeCardColors(parent);
    this._bindCardMenus(parent);
  }

  /** "⋯" menu and context menu per card */
  _bindCardMenus(parent) {
    parent.querySelectorAll('[data-theme-id]').forEach(card => {
      const theme = findDocTheme(card.dataset.themeId, this._project.themes);
      if (!theme)
        return;

      const items = () => this._themeMenuItems(theme);
      card.querySelector('.theme-cards_footer-actions')?.append(createActionMenu(items()));
      addContextMenu(card, items, 'dropdown--compact');
    });
  }

}
