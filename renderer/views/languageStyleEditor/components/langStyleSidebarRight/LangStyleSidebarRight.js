import { Component } from '@core/Component.js';
import { ResizeController } from '@core/ResizeController.js';

export default class LangStyleSidebarRight extends Component {

  async onLoad() {
    this._activeLanguageStyle = this.props.languageStyle;
    this._resize = new ResizeController(this.container, {
      initialSize: 200,
      minSize: 150,
      maxSize: 500,
      keepRatio: false,
      direction: 'right',
    });
  }

  onDestroy() {
    this._resize.destroy();
  }

}