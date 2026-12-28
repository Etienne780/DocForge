import { Component } from '@core/Component.js';
import { eventBus } from '@core/EventBus.js';
import { 
  initThemeContent,
  bindThemeInputs 
} from '../helper/ThemeContentHelper.js';

export default class ThemeContentSpacing extends Component {

  async onLoad() {
    this._activeTheme = this.props.theme;

    const sidebar = this.element('theme-editor_sidebar-left');
    this._unbindInputs = bindThemeInputs(sidebar, this._activeTheme);
    initThemeContent(sidebar, this._activeTheme);
  }

  onDestroy() {
    this._unbindInputs?.();
  }

}