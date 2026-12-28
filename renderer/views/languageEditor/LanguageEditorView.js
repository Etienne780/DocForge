import { BaseView } from '@core/BaseView.js';
import { session } from '@core/SessionState.js';
import { eventBus } from '@core/EventBus.js';
import { shortcutManager } from '@core/ShortcutManager.js';
import { t } from '@core/i18n/I18n.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { findSyntaxDefinition, findSyntaxState, findSyntaxStateRule } from '@data/SyntaxDefinitionManager.js';
import { beginEditorSession } from '@common/EditorLeaveGuard.js';
import { LANG_EDITOR_EVENTS, getEditedLanguage } from './components/helpers/LangEditorHelper.js';

export class LanguageEditorView extends BaseView {
  static viewId = 'languageEditor';
  static appLoadingLabel = () => t('common.loading');

  _viewPath() {
    return this._buildBasePath(this.constructor.viewId);
  }

  async mount(componentLoader) {
    const langId = this.props.langId;
    const project = getOpenProject();
    const lang = findSyntaxDefinition(langId, project?.languages ?? []);
    if (!lang) {
      eventBus.emit('toast:show', { message: t('languageEditor.openFailed'), type: 'error' });
      eventBus.emit('navigate:appearanceManager');
      return;
    }

    beginEditorSession();
    this._langId = langId;
    // the root state is selected first
    this._selection = { stateId: lang.rootStateId ?? lang.states[0]?.id ?? null, ruleId: null };

    this.subscribe(LANG_EDITOR_EVENTS.select, selection => this._select(selection));
    this.subscribe('session:change:openProject:languages', () => this._onLanguagesChange());
    this.subscribe('session:change:openProject', () => this._onLanguagesChange());

    const viewPrefix = `${this._getViewPath()}/components`;
    const props = { langId, getSelection: () => ({ ...this._selection }) };
    const instances = await Promise.all([
      componentLoader.load(`${viewPrefix}/langHeader/LangHeader`, this.slot('header'), props),
      componentLoader.load(`${viewPrefix}/langSidebarLeft/LangSidebarLeft`, this.slot('sidebar-left'), props),
      componentLoader.load(`${viewPrefix}/langPreviewArea/LangPreviewArea`, this.slot('preview-area'), props),
      componentLoader.load(`${viewPrefix}/langSidebarRight/LangSidebarRight`, this.slot('sidebar-right'), props),
    ]);

    this._instanceIds = instances.map(i => i.instanceId);

    session.set('navContext', {
      path: [
        { label: t('data.editors.appearance'), event: 'navigate:appearanceManager' },
        { label: t('data.editors.language') },
      ],
    });
    shortcutManager.setContext('languageEditor');
  }

  /** @param {{ stateId: string, ruleId?: string|null }} selection */
  _select({ stateId, ruleId = null }) {
    const lang = getEditedLanguage(this._langId);
    const syntaxState = findSyntaxState(lang, stateId);
    if (!syntaxState)
      return;

    this._selection = { stateId, ruleId: findSyntaxStateRule(syntaxState, ruleId) ? ruleId : null };
    eventBus.emit(LANG_EDITOR_EVENTS.selected, { ...this._selection });
  }

  /** Keeps the selection valid after a change (delete, undo, move to another state). */
  _onLanguagesChange() {
    if (!getOpenProject())
      return; // the project is being closed, the navigation happens elsewhere

    const lang = getEditedLanguage(this._langId);
    if (!lang) {
      // the language is gone (e.g. undo of its creation)
      eventBus.emit('navigate:appearanceManager');
      return;
    }

    const { stateId, ruleId } = this._selection;
    let next = { stateId, ruleId };

    if (ruleId) {
      // a moved rule keeps its selection in its new state
      const owner = lang.states.find(s => findSyntaxStateRule(s, ruleId));
      next = owner ? { stateId: owner.id, ruleId } : { stateId, ruleId: null };
    }
    if (!findSyntaxState(lang, next.stateId))
      next = { stateId: lang.rootStateId ?? lang.states[0]?.id ?? null, ruleId: null };

    if (next.stateId !== stateId || next.ruleId !== ruleId) {
      this._selection = next;
      eventBus.emit(LANG_EDITOR_EVENTS.selected, { ...next });
    }
  }
}
