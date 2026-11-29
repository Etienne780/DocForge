import { Component } from '@core/Component.js';
import { ResizeController } from '@core/ResizeController.js';

export default class LangSidebarRight extends Component {

  async onLoad() {
    this._activeLanguage = this.props.language;
    this._resize = new ResizeController(this.container, {
      initialSize: 200,
      minSize: 150,
      maxSize: 500,
      keepRatio: false,
      direction: 'left',
    });
  }

  onDestroy() {
    this._resize.destroy();
  }

}