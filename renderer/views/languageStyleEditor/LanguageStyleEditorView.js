import { BaseView } from '@core/BaseView.js';
import { session } from '@core/SessionState.js';
import { eventBus } from '@core/EventBus.js';
import { shortcutManager } from '@core/ShortcutManager.js';
import { t } from '@core/i18n/I18n.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { TokenType } from '@data/SyntaxDefinitionManager.js';
import { beginEditorSession } from '@common/EditorLeaveGuard.js';
import {
  LANG_STYLE_EDITOR_EVENTS,
  getEditedStyle,
  getEditorMemory,
  getSelectionLook,
  resolveTokenLook,
} from './components/helpers/LangStyleEditorHelper.js';

/**
 * Edits the colors of one highlight style: a list of token types (and, under "Advanced", own
 * pattern rules and colors for one state or one rule) next to a live preview of the language's examples. Built-in styles
 * are shown read only with a button that edits a copy.
 */
export class LanguageStyleEditorView extends BaseView {
  static viewId = 'languageStyleEditor';
  static appLoadingLabel = () => t('common.loading');

  _viewPath() {
    return this._buildBasePath(this.constructor.viewId);
  }

  async mount(componentLoader) {
    const styleId = this.props.styleId;
    if (!getOpenProject() || !getEditedStyle(styleId)) {
      eventBus.emit('toast:show', { message: t('languageStyleEditor.openFailed'), type: 'error' });
      eventBus.emit('navigate:appearanceManager');
      return;
    }

    beginEditorSession();
    this._styleId = styleId;
    this._memory = getEditorMemory(styleId);
    this._memory.selection = this._validSelection(this._memory.selection);

    this.subscribe(LANG_STYLE_EDITOR_EVENTS.select, selection => this._select(selection));
    this.subscribe(LANG_STYLE_EDITOR_EVENTS.tokenPicked, token => this._pickToken(token));
    this.subscribe('session:change:openProject:languagesStyles', () => this._onStylesChange());
    this.subscribe('session:change:openProject', () => this._onStylesChange());

    const viewPrefix = `${this._getViewPath()}/components`;
    const props = { styleId, getSelection: () => ({ ...this._memory.selection }) };
    const instances = await Promise.all([
      componentLoader.load(`${viewPrefix}/langStyleHeader/LangStyleHeader`, this.slot('header'), props),
      componentLoader.load(`${viewPrefix}/langStyleSidebarLeft/LangStyleSidebarLeft`, this.slot('sidebar-left'), props),
      componentLoader.load(`${viewPrefix}/langStylePreviewArea/LangStylePreviewArea`, this.slot('preview-area'), props),
    ]);

    this._instanceIds = instances.map(i => i.instanceId);

    session.set('navContext', {
      path: [
        { label: t('data.editors.appearance'), event: 'navigate:appearanceManager' },
        { label: t('data.editors.languageStyle') },
      ],
    });
    shortcutManager.setContext('languageStyleEditor');
  }

  /** The selection if its entry exists, else the type it colors (keyword at the start). */
  _validSelection(selection) {
    const style = getEditedStyle(this._styleId);
    if (selection && getSelectionLook(style, selection))
      return selection;
    return { kind: 'type', tokenType: selection?.tokenType ?? TokenType.KEYWORD };
  }

  _select(selection) {
    this._memory.selection = this._validSelection(selection);
    eventBus.emit(LANG_STYLE_EDITOR_EVENTS.selected, { ...this._memory.selection });
  }

  /** A click on a token selects what colors it. */
  _pickToken(token) {
    this._memory.picked = { ...token };
    const { selection } = resolveTokenLook(getEditedStyle(this._styleId), token);
    if (selection.kind !== 'type')
      this._memory.advancedOpen = true;
    this._select(selection);
  }

  /** Keeps the selection valid after a change (removed entry, undo). */
  _onStylesChange() {
    if (!getOpenProject() || !getEditedStyle(this._styleId))
      return; // closing the project or the style is gone: the navigation happens elsewhere
    const current = this._memory.selection;
    const next = this._validSelection(current);
    if (next !== current)
      this._select(next);
  }
}
