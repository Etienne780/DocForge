import { Component } from '@core/Component.js';

export default class LangStylePreviewArea extends Component {

  async onLoad() {
    this._activeLanguageStyle = this.props.languageStyle;
  }

  onDestroy() {
  }

}