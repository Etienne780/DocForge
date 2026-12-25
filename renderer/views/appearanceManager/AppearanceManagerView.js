import { BaseView } from '@core/BaseView.js';
import { shortcutManager } from '@core/ShortcutManager';
import { session } from '@core/SessionState.js';
import { eventBus } from '@core/EventBus.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { 
  getFourSquaresEmptyIcon,
  getDocFileWithContentIcon,
  getTerminalIcon,
  getPaletteIcon,
  getArrowDownIcon
} from '@ui/Icon.js';
import {
  styleListSectionName,
  buildStyleListModal,
  refreshStyleListModal,
  openStyleListSectionModal,
} from './components/helpers/SectionModalHelper.js';
import { t } from '@core/i18n/I18n.js';

const TABS = [
  { id: 'all',  icon: () => getFourSquaresEmptyIcon() },
  { id: 'doc',  icon: () => getDocFileWithContentIcon() },
  { id: 'lan',  icon: () => getTerminalIcon() },
  { id: 'sty',  icon: () => getPaletteIcon() },
].map(tab => Object.defineProperty(tab, 'label', { get: () => t(`appearance.tabs.${tab.id}`) }));

export class AppearanceManagerView extends BaseView {
  static viewId = 'appearanceManager';
  static appLoadingLabel = () => t('common.loading');

  _viewPath() {
    return this._buildBasePath(this.constructor.viewId);
  }

  async mount(componentLoader) {
    this._project = getOpenProject();
    const viewPrefix = `${this._getViewPath()}/components`;

    const instances = await Promise.all([
      componentLoader.load(`${viewPrefix}/appearanceDocThemeCards/AppearanceDocThemeCards`, this.slot('docThemeCards'), { project: this._project }),
      componentLoader.load(`${viewPrefix}/appearanceLanguageThemeCards/AppearanceLanguageThemeCards`, this.slot('languageThemeCards'), { project: this._project }),
      componentLoader.load(`${viewPrefix}/appearanceLanguageStyleCards/AppearanceLanguageStyleCards`, this.slot('languageStyleCards'), { project: this._project }),
      componentLoader.load('SortingActions', this.slot('themeSortContainer'), { target: 'appereanceSortAction', type: 'state' }),
    ]);

    this._instanceIds = instances.map(i => i.instanceId);

    session.set('navContext', {
      path: [{ label: t('appearance.title') }],
    });

    shortcutManager.setContext('appearanceManager');
    this._buildModals();
    this._renderSidebarTabs();
    this._setupElementEvents();

    const refreshDisplay = (value) => {
      this._updateDisplaySection(value);
      this._renderSelectedTab(value);
    };

    refreshDisplay(session.get('appearanceManagerDisplay') ?? 'all');

    this.subscribe('session:change:appearanceManagerDisplay', ({ value }) => refreshDisplay(value));

    this.subscribe(`appearanceManager:openModal:${styleListSectionName}`, ({ id }) => this._openStyleListModal(id));
    // e.g. undo / redo while the style list is open
    this.subscribe('session:change:openProject', () => refreshStyleListModal(this._styleListModal));
    this.subscribe('session:change:openProject:languagesStyles', () => refreshStyleListModal(this._styleListModal));

    // openAppearanceManager({ create }) from another view: open the creation dialog once. The prop is
    // removed so the route kept for undo / back (same props object) does not open it again.
    const create = this.props.create;
    delete this.props.create;
    if (create)
      eventBus.emit('appearanceManager:create', { type: create });
  }

  onDestroy() {
    this._styleListModal?.remove();
  }

  _setupElementEvents() {
    session.set('themeSearchQuery', '');
    this.element('appearance-manager_search-input').addEventListener('input', event => {
      session.set('themeSearchQuery', event.target.value);
    });

    this.element('appearance-manager_sidebar').addEventListener('click', event => {
      const target = event.target.closest('[data-display-option]');
      if (!target)
        return;

      event.stopPropagation();
      session.set('appearanceManagerDisplay', target.dataset.displayOption);
    });
  }

  // ─── Sidebar tabs ─────────────────────────────────────────────────────────

  _renderSidebarTabs() {
    const sidebar = this.element('appearance-manager_sidebar');
    const current = session.get('appearanceManagerDisplay') ?? 'all';

    sidebar.innerHTML = TABS.map(tab => `
      <div class="icon-button icon-button--large${tab.id === current ? ' icon-button--active' : ''}" data-display-option="${tab.id}">
        ${tab.icon?.()}
        <span>${tab.label}</span>
      </div>`
    ).join('');

    if (!TABS.some(t => t.id === current))
      session.set('appearanceManagerDisplay', 'all');
  }

  // ─── Display switching ────────────────────────────────────────────────────

  _updateDisplaySection(value) {
    const active = 'appearance-manager_slot-active';
    const slots = {
      all:   ['docThemeCards', 'languageThemeCards', 'languageStyleCards'],
      doc:   ['docThemeCards'],
      lan:   ['languageThemeCards'],
      sty:   ['languageStyleCards'],
    };

    ['docThemeCards', 'languageThemeCards', 'languageStyleCards'].forEach(name => {
      document.querySelector(`[data-slot="${name}"]`)?.classList.remove(active);
    });

    (slots[value] ?? slots.all).forEach(name => {
      document.querySelector(`[data-slot="${name}"]`)?.classList.add(active);
    });
  }

  _renderSelectedTab(value) {
    const parent = this.element('appearance-manager_sidebar');
    Array.from(parent.children).forEach(el => {
      el.classList.toggle('icon-button--active', el.dataset.displayOption === value);
    });
  }

  // ─── Modals ───────────────────────────────────────────────────────────────

  _buildModals() {
    this._styleListModal = buildStyleListModal('appearance-manager_lang-style-list-modal');
  }

  _openStyleListModal(langId) {
    openStyleListSectionModal(this._styleListModal, this._project, langId);
  }
}