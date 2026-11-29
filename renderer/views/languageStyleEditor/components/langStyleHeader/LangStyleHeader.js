import { Component } from '@core/Component.js';

export default class LangStyleHeader extends Component {

  async onLoad() {
    this._activeLanguageStyle = this.props.languageStyle;
  }

  onDestroy() {
  }

}