import { Component } from '@core/Component.js';

export default class LangHeader extends Component {

  async onLoad() {
    this._activeLanguage = this.props.language;
  }

  onDestroy() {
  }

}