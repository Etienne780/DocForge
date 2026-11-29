import { Component } from '@core/Component.js';
import { ResizeController } from '@core/ResizeController.js';// is for the debugger for the button menu (Rules tried in ...)

export default class LangPreviewArea extends Component {

  async onLoad() {
    this._activeLanguage = this.props.language;
  }

  onDestroy() {
  }

}