import { BaseView } from '@core/BaseView.js';
import { session } from '@core/SessionState.js';
import { shortcutManager } from '@core/ShortcutManager';
import { t } from '@core/i18n/I18n.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { findSyntaxDefinition } from '@data/syntaxDefinitionManager.js';


export class LanguageEditorView extends BaseView {
  static viewId = 'languageEditor';

  _viewPath() {
    return this._buildBasePath(this.constructor.viewId);
  }

  async mount(componentLoader) {
    const langId = this.props.langId;
    const project = getOpenProject();
    this._activeLanguage = findSyntaxDefinition(langId, project.languages);
    if(!this._activeLanguage) {
      const errorMsg = t('languageEditor.openFailed');
      eventBus.emit('toast:show', { message: errorMsg, type: 'error' });
      eventBus.emit('navigate:appearanceManager');
      return;
    }

    const viewPrefix = `${this._getViewPath()}/components`;
    const instances = await Promise.all([
      componentLoader.load(`${viewPrefix}/langHeader/LangHeader`, this.slot('header'), { language: this._activeLanguage }),
      componentLoader.load(`${viewPrefix}/langSidebarLeft/LangSidebarLeft`, this.slot('sidebar-left'), { language: this._activeLanguage }),
      componentLoader.load(`${viewPrefix}/langPreviewArea/LangPreviewArea`, this.slot('preview-area'), { language: this._activeLanguage }),
      componentLoader.load(`${viewPrefix}/langSidebarRight/LangSidebarRight`, this.slot('sidebar-right'), { language: this._activeLanguage }),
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

  onDestroy() {
  }

}