import { escapeHTML } from '@common/Common.js';
import { ItemMenu } from '@common/ItemMenu.js';
import { getPreviewExample } from '@data/SyntaxDefinitionManager.js';
import { getFileTextIcon, getStarIcon, getPlusIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => t(`languageEditor.examples.${key}`, vars);

/**
 * ExampleMenu - the example dropdown of the language editor preview (@common/ItemMenu.js):
 * pick, rename, duplicate, delete, create examples and choose the one of the language cards.
 */
export class ExampleMenu {
  /**
   * @param {HTMLElement} container
   * @param {Object} handlers
   * @param {() => Object|null} handlers.getLang
   * @param {() => string|null} handlers.getCurrentId
   * @param {(id: string) => void} handlers.onSelect
   * @param {(id: string, name: string) => void} handlers.onRename
   * @param {(id: string) => void} handlers.onDuplicate
   * @param {(id: string) => void} handlers.onDelete
   * @param {() => void} handlers.onNew
   * @param {() => void} handlers.onUseAsCardPreview
   */
  constructor(container, handlers) {
    const cardId = () => getPreviewExample(handlers.getLang())?.id ?? null;

    this._menu = new ItemMenu(container, {
      header: tx('header'),
      iconHTML: getFileTextIcon(),
      emptyLabel: tx('none'),
      getItems: () => (handlers.getLang()?.examples ?? []).map(example => ({
        id: example.id,
        name: example.name,
        meta: tx('lines', { count: (example.code ?? '').split('\n').length }),
        badgeHTML: example.id === cardId()
          ? `<span class="item-menu__badge item-menu__badge--star" title="${escapeHTML(tx('cardPreview'))}">${getStarIcon()}</span>`
          : '',
      })),
      getCurrentId: handlers.getCurrentId,
      onSelect: handlers.onSelect,
      onRename: handlers.onRename,
      onDuplicate: handlers.onDuplicate,
      onDelete: handlers.onDelete,
      footer: [
        { id: 'new', label: tx('new'), iconHTML: getPlusIcon(), onClick: handlers.onNew },
        {
          id: 'card',
          label: tx('useAsCardPreview'),
          iconHTML: getStarIcon(),
          isEnabled: () => Boolean(handlers.getCurrentId()) && handlers.getCurrentId() !== cardId(),
          keepOpen: true,
          onClick: () => {
            handlers.onUseAsCardPreview();
            this._menu.render();
          },
        },
      ],
    });
  }

  destroy() {
    this._menu.destroy();
  }

  render() {
    this._menu.render();
  }
}
