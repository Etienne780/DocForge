import { BaseView } from '@core/BaseView.js';
import { session } from '@core/SessionState.js';
import { shortcutManager } from '@core/ShortcutManager';
import { t } from '@core/i18n/I18n.js';
import { beginEditorSession } from '@common/EditorLeaveGuard.js';

export class LanguageStyleEditorView extends BaseView {
  static viewId = 'languageStyleEditor';

  _viewPath() {
    return this._buildBasePath(this.constructor.viewId);
  }

  async mount(componentLoader) {
    beginEditorSession();
    const viewPrefix = `${this._getViewPath()}/components`;
    // viewPrefix = 'views/docThemeEditor/components'
    /*
    const instances = await Promise.all([
      componentLoader.load(`${viewPrefix}/topbar/Topbar`, this.slot('topbar')),
    ]);

    this._instanceIds = instances.map(i => i.instanceId); */
    
    session.set('navContext', {
      path: [
        { label: t('data.editors.appearance'), event: 'navigate:appearanceManager' },
        { label: t('data.editors.languageStyle') },
      ],
    });
    shortcutManager.setContext('languageStyleEditor');
  }

  onDestroy() {
  }

}