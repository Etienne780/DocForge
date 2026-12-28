import { DragDropHelper } from '@common/DragDropHelper.js';
import { buildNoMatchHTML } from '@common/SearchField.js';
import { escapeHTML } from '@common/Common.js'
import { nodeMatchesSearch } from '@data/ProjectManager.js';
import { NODE_TYPE, NODE_TYPE_INFO, ROOT_EXPORT_CONTEXT, getNodeType, getChildExportContext } from '@data/NodeTypes.js';
import { getFolderIcon, getGripIcon, getMergedPageIcon, getSettingsIcon, getTagIcon, getEditIcon, getTrashIcon } from '@ui/Icon.js';
import { normalizeNodeTagFields, isNodeIncluded, getShownTagExpression } from '@data/TagManager.js';
import { getEntryGitStatus } from '@data/GitStatus.js';
import { parseTagExpression } from '@core/tags/TagExpression.js';
import { checkTagExpression } from '@common/TagExpressionInput.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => escapeHTML(t(`sidebar.${key}`, vars));

const TYPE_ICONS = {
  [NODE_TYPE.FOLDER]: getFolderIcon,
  [NODE_TYPE.MERGED]: getMergedPageIcon,
};

/**
 * Renders the full tree as an HTML string.
 *
 * @param {Array} nodes - Root nodes of the tree
 * @param {Object} options
 * @param {string} options.activeNodeId - Currently selected node ID (highlighted)
 * @param {Object} options.collapsedNodes - Map of nodeId -> boolean
 * @param {string} options.searchQuery - Lowercase search string for filtering
 * @param {Object|null} [options.project] - for the tag check
 * @param {string[]|null} [options.activeTags] - preview tag filter: dims excluded entries
 * @param {boolean} [options.tagOverlay] - marks entries with a (also inherited) tag condition in the color of its first tag
 * @param {string|null} [options.cutNodeId] - cut entry (clipboard), dimmed with its children
 * @returns {string} HTML string
 */
export function renderTree(nodes, { activeNodeId, collapsedNodes, searchQuery, project = null, activeTags = null, tagOverlay = false, cutNodeId = null }) {
  if (!nodes.length) {
    // **text** -> <b>text</b>
    return `<div class="list-message">${tx('empty.start').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</div>`;
  }
  const options = { activeNodeId, collapsedNodes, searchQuery, project, activeTags, tagOverlay, cutNodeId };
  return nodes.map(node => renderNode(node, 0, options, ROOT_EXPORT_CONTEXT, [])).join('') || buildNoMatchHTML();
}

/**
 * Renders a single node and its children recursively.
 * Uses data-* attributes for event delegation (no inline onclick handlers).
 *
 * Note: children are rendered as flat siblings after their parent's own
 * row, not nested inside a wrapper element - indentation is purely visual
 * (data-depth, applyTreeDepth()). The drag & drop layer does not rely on DOM
 * nesting for anything; it works off node ids and the pointer position
 * over a row, which is why this flat markup is fine as-is.
 *
 * `exportContext` (see @data/NodeTypes.js) marks entries that are merged into
 * a parent page in the export.
 */
function renderNode(node, depth, options, exportContext, ancestors) {
  const { activeNodeId, collapsedNodes, searchQuery } = options;

  if (!nodeMatchesSearch(node, searchQuery)) 
    return '';

  const isActive = activeNodeId === node.id;
  const hasChildren = node.children.length > 0;
  const isExpanded = !collapsedNodes[node.id];

  const toggleClass = hasChildren ? (isExpanded ? 'project-manager-tree-toggle open' : 'project-manager-tree-toggle') : 'project-manager-tree-toggle leaf';
  const toggleChar = hasChildren ? '›' : '·';
  const rootClass = depth === 0 ? ' project-manager-tree-node--root' : '';
  const activeClass = isActive ? ' project-manager-tree-node--active' : '';
  const sectionClass = exportContext.embedded ? ' project-manager-tree-node--section' : '';
  const excludedClass = isNodeIncluded(node, ancestors, options.activeTags) ? '' : ' project-manager-tree-node--excluded';
  const cutClass = options.cutNodeId && [...ancestors, node].some(n => n.id === options.cutNodeId) ? ' project-manager-tree-node--cut' : '';

  const type = getNodeType(node);
  const typeLabel = NODE_TYPE_INFO[type].label;
  const typeIcon = TYPE_ICONS[type]
    ? `<span class="project-manager-tree-node__type" title="${escapeHTML(typeLabel)}">${TYPE_ICONS[type]()}</span>`
    : '';
  const tagsIcon = renderTagsIcon(node, options.project);
  const shownExpression = options.tagOverlay ? getShownTagExpression(node, ancestors) : '';
  const tagClass = shownExpression ? ' project-manager-tree-node--tagged' : '';
  const tagAttribute = shownExpression ? ` data-tag="${escapeHTML(parseTagExpression(shownExpression).names[0] ?? '')}"` : '';
  const tagBar = shownExpression ? '<span class="project-manager-tree-node__tag-bar"></span>' : '';
  const title = exportContext.embedded ? t('sidebar.mergedTitle', { name: node.name }) : node.name;

  const displayName = escapeHTML(node.name);

  let html = `
    <div
      class="project-manager-tree-node-element project-manager-tree-node${rootClass}${activeClass}${sectionClass}${excludedClass}${cutClass}${tagClass}"${tagAttribute}
      data-depth="${depth}"
      draggable="true"
      data-node-id="${node.id}"
      data-action="select"
      title="${escapeHTML(title)}"
    >
      ${tagBar}
      <span class="drag-grip project-manager-tree-node__grip" title="${tx('drag')}" aria-hidden="true">${getGripIcon()}</span>
      <span class="${toggleClass}" data-node-id="${node.id}" data-action="toggle">${toggleChar}</span>
      ${typeIcon}
      ${tagsIcon}
      <span class="project-manager-tree-node__label">${displayName}</span>
      <div class="project-manager-tree-node__actions">
        <button class="action-button project-manager-tree-node__more" data-node-id="${node.id}" data-action="more" title="${tx('menu.more')}" aria-haspopup="menu">⋯</button>
        <button class="action-button project-manager-tree-node__quick-action" data-node-id="${node.id}" data-action="add-child" title="${tx('menu.addChild')}">+</button>
        <button class="action-button action-button--icon project-manager-tree-node__quick-action" data-node-id="${node.id}" data-action="settings" title="${tx('menu.settings')}">${getSettingsIcon()}</button>
        <button class="action-button action-button--icon project-manager-tree-node__quick-action" data-node-id="${node.id}" data-action="rename" title="${tx('menu.rename')}">${getEditIcon()}</button>
        <button class="action-button action-button--icon action-button--danger project-manager-tree-node__quick-action" data-node-id="${node.id}" data-action="delete" title="${tx('menu.delete')}">${getTrashIcon()}</button>
      </div>
    </div>`;

  if (hasChildren && isExpanded) {
    const childContext = getChildExportContext(node, exportContext);
    html += node.children
      .map(child => renderNode(child, depth + 1, options, childContext, [...ancestors, node]))
      .join('');
  }

  return html;
}

/**
 * Marks new / changed entries (git) in the rendered tree; collapsed entries also get a dot for changes
 * below them. In place, so a running rename or drag is not interrupted.
 * @param {HTMLElement} container
 * @param {Object|null} tab
 */
export function updateGitMarks(container, tab) {
  container.querySelectorAll('.project-manager-tree-node__git').forEach(mark => mark.remove());

  const rows = new Map([...container.querySelectorAll('.project-manager-tree-node')].map(row => [row.dataset.nodeId, row]));
  const hasChange = node => Boolean(getEntryGitStatus(tab, node)) || node.children.some(hasChange);

  const walk = nodes => nodes.forEach(node => {
    const row = rows.get(node.id);
    if (!row)
      return;
    const status = getEntryGitStatus(tab, node);
    const isCollapsed = node.children.length > 0 && !node.children.some(child => rows.has(child.id));
    if (status)
      _addGitMark(row, status, status === 'new' ? 'N' : 'M');
    else if (isCollapsed && node.children.some(hasChange))
      _addGitMark(row, 'inside', '●');
    walk(node.children);
  });
  walk(tab?.nodes ?? []);
}

function _addGitMark(row, kind, text) {
  const mark = document.createElement('span');
  mark.className = `project-manager-tree-node__git project-manager-tree-node__git--${kind}`;
  mark.textContent = text;
  mark.title = t(`sidebar.git.${kind}`);
  row.querySelector('.project-manager-tree-node__label').after(mark);
}

/**
 * Finds the entry above / below `currentId` in the tree order (depth-first),
 * for Alt+Up / Alt+Down. Entries hidden by the search are skipped.
 * @param {Array} nodes - nodes of the tab
 * @param {string|null} currentId - without one, Down starts at the first and Up at the last entry
 * @param {-1|1} direction
 * @param {Object} options
 * @param {Object} options.collapsedNodes - { [nodeId]: true } collapsed entries
 * @param {string} options.searchQuery
 * @param {boolean} [options.includeCollapsed] - also step into collapsed subtrees
 * @returns {{ id: string, ancestorIds: string[] }|null} null at the start / end; ancestorIds to expand
 */
export function findAdjacentTreeNode(nodes, currentId, direction, { collapsedNodes, searchQuery, includeCollapsed = false }) {
  // every matching entry in tree order; `visible` = not inside a collapsed entry
  const order = [];
  const walk = (list, ancestorIds, hidden) => list.forEach(node => {
    if (!nodeMatchesSearch(node, searchQuery))
      return;
    order.push({ id: node.id, ancestorIds, visible: !hidden });
    walk(node.children ?? [], [...ancestorIds, node.id], hidden || !!collapsedNodes?.[node.id]);
  });
  walk(nodes, [], false);

  const candidates = includeCollapsed ? order : order.filter(entry => entry.visible);
  if (!candidates.length)
    return null;

  const index = order.findIndex(entry => entry.id === currentId);
  if (index === -1)
    return direction > 0 ? candidates[0] : candidates[candidates.length - 1];

  // the next candidate in tree order, also when the current entry itself is hidden
  const step = direction > 0
    ? candidates.find(entry => order.indexOf(entry) > index)
    : candidates.findLast(entry => order.indexOf(entry) < index);
  return step ?? null;
}

/**
 * Wires up drag & drop reordering / reparenting for the tree.
 *
 * Runs the DragDropHelper in "nestable" mode: instead of moving DOM
 * elements around during the drag and inferring the drop target from the
 * final DOM position (ambiguous, and unsafe for a tree that can nest
 * arbitrarily deep), it computes an explicit intent on every dragover -
 * which node is hovered, and whether the pointer is in the top/middle/
 * bottom band of that row - and reports that straight to `onReorder` as
 * (draggedId, targetId, position), with position being 'before' | 'after'
 * | 'into'. No placeholder element is created, so there's nothing that can
 * be left behind or duplicated across renders.
 *
 * @param {HTMLElement} container
 * @param {(draggedId: string, targetId: string, position: 'before'|'after'|'into') => void} onReorder
 * @returns {() => void} cleanup function
 */
export function setupDragAndDrop(container, onReorder) {
  let dnd  = new DragDropHelper(container, {
    itemSelector:   '.project-manager-tree-node[data-node-id]',
    handleSelector: '.project-manager-tree-node[data-node-id]',
    idAttribute:    'nodeId',
    nestable: true,
    onReorder: (draggedId, targetId, position) => { onReorder(draggedId, targetId, position); }
  });

  return function cleanup() {
    dnd.destroy();
  };
}

/** Tag icon if the entry has a condition or a switch off; the tooltip lists them. Red: invalid or unknown tags. */
function renderTagsIcon(node, project) {
  const { tagExpression, inheritTags, propagateTags } = normalizeNodeTagFields(node);
  const expression = tagExpression.trim();
  if (!expression && inheritTags && propagateTags)
    return '';

  const lines = [];
  if (expression)
    lines.push(t('sidebar.tagsTitle', { expression }));
  if (!inheritTags)
    lines.push(t('sidebar.nodeType.noInherit'));
  if (!propagateTags)
    lines.push(t('sidebar.nodeType.noPropagate'));

  const { error, unknown } = checkTagExpression(expression, project);
  if (error)
    lines.push(t('sidebar.nodeType.tagsInvalid', { reason: error }));
  unknown.forEach(name => lines.push(t('tags.unknownTag', { name })));
  const invalid = error || unknown.length ? ' project-manager-tree-node__tags--invalid' : '';
  return `<span class="project-manager-tree-node__tags${invalid}" title="${escapeHTML(lines.join('\n'))}">${getTagIcon()}</span>`;
}
