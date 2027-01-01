import { SearchDropdown } from '@common/SearchDropdown.js';
import { t } from '@core/i18n/I18n.js';

/**
 * EntryPicker - a select-like button that opens a searchable list of the
 * project's entries, grouped by tab (@common/SearchDropdown.js). Use it wherever
 * an entry (or a place in the tree) is chosen.
 *
 * Value: { tabId, nodeId } - nodeId null = the tab itself (only with selectTabs).
 *
 * @example
 *   const picker = new EntryPicker(container, { getProject: () => project, onChange: v => ... });
 *   picker.setValue({ tabId, nodeId });
 */
export class EntryPicker extends SearchDropdown {

  /**
   * @param {HTMLElement} container - the button is appended here
   * @param {Object} options
   * @param {() => Object} options.getProject
   * @param {boolean} [options.selectTabs=false] - tab rows can be picked ("top level of the tab")
   * @param {Set<string>|(() => Set<string>)} [options.excludeIds] - entries hidden with their children
   * @param {string} [options.placeholder='Choose an entry…']
   * @param {string} [options.id] - id of the button (for a <label for>)
   * @param {(value: {tabId: string, nodeId: string|null}|null) => void} [options.onChange]
   */
  constructor(container, { getProject, selectTabs = false, excludeIds = null, placeholder = t('common.entryPicker.placeholder'), id = null, onChange = () => {} }) {
    super(container, { id, minWidth: 280, searchPlaceholder: t('common.entryPicker.search') });
    this._getProject = getProject;
    this._selectTabs = selectTabs;
    this._excludeIds = excludeIds;
    this._placeholder = placeholder;
    this._onChange = onChange;
    this._value = null;
    this._renderButton();
  }

  /** @returns {{ tabId: string, nodeId: string|null }|null} */
  getValue() {
    return this._value ? { ...this._value } : null;
  }

  /** @param {{ tabId: string, nodeId: string|null }|null} value */
  setValue(value) {
    this._value = value ? { tabId: value.tabId, nodeId: value.nodeId ?? null } : null;
    this._renderButton();
  }

  _renderButton() {
    const label = this._getLabel(this._value);
    this._setLabel(label ?? this._placeholder, !label);
  }

  /** "Tab › Parent › Entry", "Tab (top level)", "(deleted entry)" or null without a value */
  _getLabel(value) {
    if (!value)
      return null;

    const tab = this._getProject()?.tabs?.find(t => t.id === value.tabId);
    if (!tab)
      return t('common.entryPicker.deleted');
    if (!value.nodeId)
      return t('common.entryPicker.topLevel', { tab: tab.name });

    const path = _findPath(tab.nodes, value.nodeId);
    return path ? `${tab.name} › ${path.map(n => n.name).join(' › ')}` : t('common.entryPicker.deleted');
  }

  /** Tab rows and entries (tree, or flat matches with their path while searching). */
  _buildItems(rawQuery) {
    const project = this._getProject();
    const query = rawQuery.toLowerCase();
    const excluded = typeof this._excludeIds === 'function' ? this._excludeIds() : this._excludeIds;
    const items = [];

    for (const tab of project?.tabs ?? []) {
      const entries = [];
      const walk = (nodes, depth, path) => nodes.forEach(node => {
        if (excluded?.has(node.id))
          return;
        if (!query || node.name.toLowerCase().includes(query))
          entries.push({ tabId: tab.id, nodeId: node.id, label: node.name, depth: query ? 0 : depth, hint: query ? path.join(' › ') : '' });
        walk(node.children ?? [], depth + 1, [...path, node.name]);
      });
      walk(tab.nodes ?? [], 0, []);

      const tabMatches = !query || tab.name.toLowerCase().includes(query);
      if (!entries.length && !(this._selectTabs && tabMatches))
        continue;

      items.push({ tabId: tab.id, nodeId: null, label: tab.name, isGroup: true, selectable: this._selectTabs });
      items.push(...entries.map(entry => ({ ...entry, selectable: true })));
    }
    return items;
  }

  _emptyText(query) {
    return t(query ? 'common.entryPicker.noMatches' : 'common.entryPicker.empty');
  }

  /** while searching the first entry, not its tab */
  _firstIndex(query) {
    return this._items.findIndex(item => item.selectable && (!query || !item.isGroup));
  }

  _isSelected(item) {
    return !!this._value && item.tabId === this._value.tabId && item.nodeId === (this._value.nodeId ?? null);
  }

  _pick(item) {
    this._value = { tabId: item.tabId, nodeId: item.nodeId };
    this._renderButton();
    this.close({ focusButton: true });
    this._onChange(this.getValue());
  }
}

/**
 * All entries of a project in tree order, with their tab and the names of
 * their parents (shared by EntryPicker and QuickOpen).
 * @param {Object} project
 * @returns {{ tabId: string, tabName: string, nodeId: string, name: string, path: string[], depth: number }[]}
 */
export function collectProjectEntries(project) {
  const entries = [];
  for (const tab of project?.tabs ?? []) {
    const walk = (nodes, path) => (nodes ?? []).forEach(node => {
      entries.push({ tabId: tab.id, tabName: tab.name, nodeId: node.id, name: node.name, path, depth: path.length });
      walk(node.children, [...path, node.name]);
    });
    walk(tab.nodes, []);
  }
  return entries;
}

function _findPath(nodes, nodeId, path = []) {
  for (const node of nodes ?? []) {
    if (node.id === nodeId)
      return [...path, node];
    const found = _findPath(node.children, nodeId, [...path, node]);
    if (found)
      return found;
  }
  return null;
}
