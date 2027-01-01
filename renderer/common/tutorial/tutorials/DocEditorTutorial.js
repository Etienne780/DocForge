import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { settings } from '@core/Settings.js';
import { state } from '@core/State.js';
import { t } from '@core/i18n/I18n.js';
import { findTagRanges } from '@core/tags/TagFilter.js';
import {
  getOpenProject,
  notifyOpenProjectChange,
  createTab,
  createNode,
  findNode,
  findNodeContext,
  getNodePath,
  flattenNodes,
  moveNodeToTab,
  removeTabById,
  setProjectTags,
} from '@data/ProjectManager.js';
import { NODE_TYPE, NODE_TYPE_INFO, getNodeType } from '@data/NodeTypes.js';
import {
  createLink,
  updateLink,
  findLinkBySlug,
  findAnchorsInContent,
  findLinkUsagesInContent,
  updateLinkUsagesForNode,
} from '@data/LinkManager.js';
import { createTag, findProjectTagByName, getProjectTags, collectUsedTagNames } from '@data/TagManager.js';
import { getFreeName } from '@common/Common.js';
import { defineTutorial } from '../TutorialDefinition.js';

/*
 * Tutorial of the doc editor: works in its own tab "Tutorial" with three prepared entries
 * (Welcome, Configuration, Options). The user adds entries, writes, links and tags them.
 */

const tx = (key, vars) => t(`tutorial.docEditor.${key}`, vars);

const LINK_SLUG = 'port';
const TAG = 'intern';
const EXPORT_MODAL_ID = 'application-export_project-modal';

// ─── Tutorial tab and entries ─────────────────────────────────────────────────

const sameName = (a, b) => a?.trim().toLowerCase() === b.toLowerCase();
const tabOf = (project, ctx) => project?.tabs.find(tab => tab.id === ctx.tabId) ?? null;
const tutorialTab = ctx => tabOf(getOpenProject(), ctx);
const tabNodes = ctx => tutorialTab(ctx)?.nodes ?? [];

/** A prepared entry: 'welcome' | 'config' | 'options' */
const prepared = (ctx, key) => findNode(ctx.ids[key] ?? null, tabNodes(ctx));
const preparedName = (ctx, key) => prepared(ctx, key)?.name ?? tx(`names.${key}`);
const installation = ctx => tabNodes(ctx).find(node => sameName(node.name, tx('names.installation'))) ?? null;
const windows = ctx => installation(ctx)?.children.find(node => sameName(node.name, tx('names.windows'))) ?? null;
const parentOf = (ctx, node) => node ? findNodeContext(node.id, tabNodes(ctx))?.parentNode ?? null : null;
const isOpen = node => !!node && session.get('activeNodeId') === node.id;

function createTutorialTab(ctx) {
  const project = getOpenProject();
  const name = getFreeName(tx('tabName'), project.tabs.map(tab => tab.name));
  const nodes = ['welcome', 'config', 'options'].map(key => createNode(tx(`names.${key}`), tx(`content.${key}`)));
  let tab = null;
  notifyOpenProjectChange(p => {
    tab = createTab(name, p);
    tab.nodes.push(...nodes);
  }, 'tabs', { history: { label: tx('undoCreate') } });
  ctx.tabId = tab.id;
  ctx.ids = { welcome: nodes[0].id, config: nodes[1].id, options: nodes[2].id };
}

function openTab(ctx) {
  const tab = tutorialTab(ctx);
  if (!tab)
    return;
  if (session.get('activeTabId') !== tab.id)
    session.set('activeTabId', tab.id);
  if (!findNode(session.get('activeNodeId'), tab.nodes))
    session.set('activeNodeId', prepared(ctx, 'welcome')?.id ?? tab.nodes[0]?.id ?? null);
}

/** Selects an entry of the tutorial tab and expands its parents. */
function openNode(ctx, node) {
  if (!node)
    return;
  const parents = (getNodePath(node.id, tabNodes(ctx)) ?? []).slice(0, -1);
  if (parents.length) {
    const collapsed = { ...session.get('collapsedNodes') };
    parents.forEach(parent => { collapsed[parent.id] = false; });
    session.set('collapsedNodes', collapsed);
  }
  if (session.get('activeTabId') !== ctx.tabId)
    session.set('activeTabId', ctx.tabId);
  session.set('activeNodeId', node.id);
}

const undoLabel = key => ({ history: { label: tx('undoApply', { step: tx(`steps.${key}.title`) }) } });

/** Changes an entry of the tutorial tab as one undo step of the step `key`. */
function changeNode(ctx, nodeId, mutate, key, extension = 'tabs:nodes') {
  notifyOpenProjectChange(p => {
    const node = findNode(nodeId, tabOf(p, ctx)?.nodes ?? []);
    if (node)
      mutate(node);
  }, extension, undoLabel(key));
}

const appendText = (content, text) => `${(content ?? '').trimEnd()}\n\n${text}\n`;

// ─── Targets ──────────────────────────────────────────────────────────────────

const inEditor = selector => document.querySelector(`.editor-view ${selector}`);
const treeContainer = () => inEditor('.project-manager-tree-container');
const nodeRow = node => node ? inEditor(`.project-manager-tree-node[data-node-id="${CSS.escape(node.id)}"]`) : null;
const rowOrTree = node => nodeRow(node) ?? treeContainer();
const addEntryButton = () => inEditor('.doc-sidebar-left-toolbar__actions .icon-button');
/** The "⋯" button if the button is in its menu. */
const toolbarButton = action => inEditor(`.editor-toolbar [data-toolbar-action="${action}"]:not(.hidden)`)
  ?? inEditor('.editor-toolbar [data-toolbar-more]');
const modeButton = mode => inEditor(`.editor-mode-button[data-mode="${mode}"]`);
const editorInput = () => inEditor('.editor-input-wrapper'); // with the line numbers
const fileMenu = () => document.querySelector('.topbar .menu-item[data-menu="file"]');
const editMenu = () => document.querySelector('.topbar .menu-item[data-menu="edit"]');

/** The entry first (if it isn't open), then `then()`. */
const openFirst = (node, then) => isOpen(node) ? then() : rowOrTree(node);

const openCheck = (node, name) => ({ label: tx('check.open', { name }), done: isOpen(node) });

// ─── Steps ────────────────────────────────────────────────────────────────────

function infoStep(key, target = null) {
  return {
    title: () => tx(`steps.${key}.title`),
    text: ctx => tx(`steps.${key}.text`, { tab: tutorialTab(ctx)?.name ?? tx('tabName') }),
    target: target ? ctx => target(ctx) : null,
  };
}

/** Text of a step with the names of the entries. */
const stepText = key => ctx => tx(`steps.${key}.text`, {
  installation: tx('names.installation'),
  windows: tx('names.windows'),
  config: preparedName(ctx, 'config'),
  options: preparedName(ctx, 'options'),
  page: NODE_TYPE_INFO[NODE_TYPE.PAGE].label,
  merged: NODE_TYPE_INFO[NODE_TYPE.MERGED].label,
  folder: NODE_TYPE_INFO[NODE_TYPE.FOLDER].label,
  addChild: t('sidebar.menu.addChild'),
  settings: t('sidebar.menu.settings'),
  linkHere: t('links.modal.hereTitle'),
  slug: LINK_SLUG,
  tag: TAG,
});

const createStep = {
  title: () => tx('steps.create.title'),
  text: stepText('create'),
  target: addEntryButton,
  checks: ctx => [{ label: tx('check.entry', { name: tx('names.installation') }), done: !!installation(ctx) }],
  apply: ctx => {
    const name = tx('names.installation');
    const node = createNode(name, `# ${name}\n\n`);
    notifyOpenProjectChange(p => tabOf(p, ctx)?.nodes.push(node), 'tabs:nodes', undoLabel('create'));
    openNode(ctx, node);
  },
};

const HEADING_REGEX = /^##[ \t]+\S/m;
const LIST_REGEX = /^[ \t]*(?:[-*+]|\d+\.|n\.)[ \t]+\S/m;
const BOLD_REGEX = /\*\*[^*\n]+\*\*/;

const writeStep = {
  title: () => tx('steps.write.title'),
  text: stepText('write'),
  target: ctx => {
    const node = installation(ctx);
    return node ? openFirst(node, () => inEditor('.editor-toolbar .toolbar-container-left')) : addEntryButton();
  },
  checks: ctx => {
    const node = installation(ctx);
    const content = node?.content ?? '';
    return [
      openCheck(node, tx('names.installation')),
      { label: tx('check.heading'), done: HEADING_REGEX.test(content) },
      { label: tx('check.list'), done: LIST_REGEX.test(content) },
      { label: tx('check.bold'), done: BOLD_REGEX.test(content) },
    ];
  },
  apply: ctx => {
    const node = installation(ctx);
    if (!node)
      return;
    openNode(ctx, node);
    const content = node.content ?? '';
    if (!HEADING_REGEX.test(content) || !LIST_REGEX.test(content) || !BOLD_REGEX.test(content))
      changeNode(ctx, node.id, n => { n.content = appendText(n.content, tx('content.installation')); }, 'write');
  },
};

const editorMode = () => settings.get('projectEditorMode') ?? 'split';

const modesStep = {
  title: () => tx('steps.modes.title'),
  text: stepText('modes'),
  target: ctx => modeButton(ctx.sawPreview ? 'split' : 'preview'),
  checks: ctx => {
    if (editorMode() === 'preview')
      ctx.sawPreview = true;
    return [
      { label: tx('check.previewMode'), done: !!ctx.sawPreview },
      { label: tx('check.splitMode'), done: !!ctx.sawPreview && editorMode() === 'split' },
    ];
  },
  apply: ctx => {
    ctx.sawPreview = true;
    settings.set('projectEditorMode', 'split');
  },
};

const childStep = {
  title: () => tx('steps.child.title'),
  text: stepText('child'),
  target: ctx => installation(ctx) ? rowOrTree(installation(ctx)) : addEntryButton(),
  checks: ctx => [{
    label: tx('check.child', { name: tx('names.windows'), parent: tx('names.installation') }),
    done: !!windows(ctx),
  }],
  apply: ctx => {
    const name = tx('names.windows');
    const child = createNode(name, `# ${name}\n\n`);
    const parent = installation(ctx) ?? createNode(tx('names.installation'), `# ${tx('names.installation')}\n\n`);
    const isNew = !installation(ctx);
    notifyOpenProjectChange(p => {
      if (isNew)
        tabOf(p, ctx)?.nodes.push(parent);
      parent.children.push(child);
    }, 'tabs:nodes', undoLabel('child'));
    openNode(ctx, child);
  },
};

const dragStep = {
  title: () => tx('steps.drag.title'),
  text: stepText('drag'),
  target: ctx => rowOrTree(prepared(ctx, 'options')),
  checks: ctx => {
    const config = prepared(ctx, 'config');
    return [{
      label: tx('check.moved', { name: preparedName(ctx, 'options'), parent: preparedName(ctx, 'config') }),
      done: !!config && parentOf(ctx, prepared(ctx, 'options'))?.id === config.id,
    }];
  },
  apply: ctx => {
    const options = prepared(ctx, 'options');
    const config = prepared(ctx, 'config');
    if (!options || !config)
      return;
    session.set('collapsedNodes', { ...session.get('collapsedNodes'), [config.id]: false });
    moveNodeToTab(getOpenProject(), options.id, ctx.tabId, config.id);
  },
};

const typeStep = {
  title: () => tx('steps.type.title'),
  text: stepText('type'),
  target: ctx => rowOrTree(prepared(ctx, 'config')),
  checks: ctx => [{
    label: tx('check.type', { name: preparedName(ctx, 'config'), type: NODE_TYPE_INFO[NODE_TYPE.MERGED].label }),
    done: getNodeType(prepared(ctx, 'config')) === NODE_TYPE.MERGED,
  }],
  apply: ctx => {
    const config = prepared(ctx, 'config');
    if (config)
      changeNode(ctx, config.id, node => { node.type = NODE_TYPE.MERGED; }, 'type', 'tabs:nodes:type');
  },
};

const portLink = () => findLinkBySlug(getOpenProject(), LINK_SLUG);

/** "Link here" in Options: a link `port` to an anchor in it. */
const linkHereStep = {
  title: () => tx('steps.linkHere.title'),
  text: stepText('linkHere'),
  target: ctx => openFirst(prepared(ctx, 'options'), () => toolbarButton('ref-anchor')),
  checks: ctx => {
    const options = prepared(ctx, 'options');
    const link = portLink();
    const anchor = link?.target?.anchor;
    return [
      openCheck(options, preparedName(ctx, 'options')),
      {
        label: tx('check.linkHere', { slug: LINK_SLUG, name: preparedName(ctx, 'options') }),
        done: !!options && link?.target?.nodeId === options.id && !!anchor && findAnchorsInContent(options.content).includes(anchor),
      },
    ];
  },
  apply: ctx => {
    const options = prepared(ctx, 'options');
    if (!options)
      return;
    openNode(ctx, options);
    if (!findAnchorsInContent(options.content).includes(LINK_SLUG)) {
      changeNode(ctx, options.id, node => {
        const content = node.content ?? '';
        const heading = /^(##[ \t]+Port)[ \t]*$/m;
        node.content = heading.test(content)
          ? content.replace(heading, `$1 {#${LINK_SLUG}}`)
          : appendText(content, `{#${LINK_SLUG}}`);
      }, 'linkHere');
    }
    const project = getOpenProject();
    const target = { nodeId: options.id, anchor: LINK_SLUG };
    const link = portLink();
    if (link)
      updateLink(project, link.id, { target });
    else
      createLink(project, { name: tx('linkName'), slug: LINK_SLUG, target });
  },
};

const useLinkStep = {
  title: () => tx('steps.useLink.title'),
  text: stepText('useLink'),
  target: ctx => openFirst(installation(ctx), editorInput),
  checks: ctx => {
    const node = installation(ctx);
    return [
      openCheck(node, tx('names.installation')),
      {
        label: tx('check.usage', { slug: LINK_SLUG }),
        done: findLinkUsagesInContent(node?.content ?? '').some(usage => usage.slug === LINK_SLUG),
      },
    ];
  },
  apply: ctx => {
    const node = installation(ctx);
    if (!node)
      return;
    openNode(ctx, node);
    changeNode(ctx, node.id, n => { n.content = appendText(n.content, tx('content.useLink', { slug: LINK_SLUG })); }, 'useLink');
    updateLinkUsagesForNode(getOpenProject(), node.id);
  },
};

const tagStep = {
  title: () => tx('steps.tag.title'),
  text: stepText('tag'),
  target: editMenu,
  checks: ctx => {
    const exists = !!findProjectTagByName(getOpenProject(), TAG);
    ctx.tagAtStart ??= exists;
    return [{ label: tx('check.tag', { tag: TAG }), done: exists }];
  },
  apply: () => {
    const project = getOpenProject();
    setProjectTags(project, [...getProjectTags(project), createTag(TAG)]);
  },
};

const hasTagRegion = content => findTagRanges(content).ranges.some(range => range.parsed?.names?.includes(TAG));

const markStep = {
  title: () => tx('steps.mark.title'),
  text: stepText('mark'),
  target: ctx => openFirst(installation(ctx), editorInput),
  checks: ctx => {
    const node = installation(ctx);
    return [
      openCheck(node, tx('names.installation')),
      { label: tx('check.marked', { tag: TAG }), done: hasTagRegion(node?.content ?? '') },
    ];
  },
  apply: ctx => {
    const node = installation(ctx);
    if (!node)
      return;
    openNode(ctx, node);
    if (!hasTagRegion(node.content ?? '')) {
      const region = `<!-- tag: ${TAG} -->\n${tx('content.internal')}\n<!-- /tag -->`;
      changeNode(ctx, node.id, n => { n.content = appendText(n.content, region); }, 'mark');
    }
  },
};

const previewTags = () => session.get('previewTagFilter')?.tags ?? null;

const filterStep = {
  title: () => tx('steps.filter.title'),
  text: stepText('filter'),
  target: () => inEditor('[id$="__preview-filter-btn"]'),
  checks: ctx => {
    const tags = previewTags();
    if (Array.isArray(tags) && !tags.includes(TAG))
      ctx.filtered = true;
    return [
      { label: tx('check.filtered', { tag: TAG }), done: !!ctx.filtered },
      { label: tx('check.filterReset'), done: !!ctx.filtered && tags === null },
    ];
  },
  apply: ctx => {
    ctx.filtered = true;
    session.set('previewTagFilter', null);
  },
};

const isExportOpen = () => !!document.getElementById(EXPORT_MODAL_ID)?.classList.contains('modal-overlay--open');

const exportStep = {
  title: () => tx('steps.export.title'),
  text: stepText('export'),
  target: fileMenu,
  checks: ctx => {
    const open = isExportOpen();
    if (open)
      ctx.exportSeen = true;
    return [
      { label: tx('check.exportOpened'), done: !!ctx.exportSeen },
      { label: tx('check.exportClosed'), done: !!ctx.exportSeen && !open },
    ];
  },
  apply: () => {
    if (!isExportOpen())
      eventBus.emit('show:modal:exportProject', { project: getOpenProject() });
  },
};

/** Removes the tutorial tab, links to its entries and the tag if the tutorial added it. */
function deleteTutorialTab(ctx) {
  const project = getOpenProject();
  const tab = tutorialTab(ctx);
  if (!project || !tab)
    return;
  const nodeIds = new Set(flattenNodes(tab.nodes).map(node => node.id));
  const removeTag = ctx.tagAtStart === false;

  notifyOpenProjectChange(p => {
    removeTabById(tab.id, p);
    p.links = (p.links ?? []).filter(link => !nodeIds.has(link.target?.nodeId));
    if (removeTag && !collectUsedTagNames(p).includes(TAG))
      p.settings.tags = getProjectTags(p).filter(tag => !sameName(tag.name, TAG));
  }, 'tabs', { history: { label: tx('undoDelete') } });

  // links and tag list changed in the same undo step
  session.notify('openProject', { value: project, previousValue: project }, 'links');
  session.notify('openProject', { value: project, previousValue: project }, 'settings');
}

export const docEditorTutorial = defineTutorial({
  id: 'docEditor',
  viewId: 'docEditor',
  title: () => tx('title'),
  createContext: () => ({ tabId: null, ids: {} }),

  // the steps after the first one work in the tutorial tab
  guard: ctx => {
    if (!ctx.tabId)
      return null;
    const tab = tutorialTab(ctx);
    if (tab && session.get('activeTabId') === tab.id)
      return null;
    if (tab)
      return { text: tx('guard.text', { name: tab.name }), actionLabel: tx('guard.action', { name: tab.name }), action: () => openTab(ctx) };
    return {
      text: tx('guard.missing', { name: tx('tabName') }),
      actionLabel: tx('guard.create'),
      action: () => {
        createTutorialTab(ctx);
        openTab(ctx);
      },
    };
  },

  steps: [
    {
      title: () => tx('steps.intro.title'),
      backdrop: true,
      text: ctx => tx('steps.intro.text', { tab: tutorialTab(ctx)?.name ?? tx('tabName') }),
      nextLabel: () => tx('steps.intro.next'),
      onNext: ctx => {
        if (!getOpenProject())
          return false;
        if (!tutorialTab(ctx))
          createTutorialTab(ctx);
        openTab(ctx);
        // the steps point at things in both
        state.set('docSidebarLeftOpen', true);
        state.set('docSidebarRightOpen', true);
      },
    },
    infoStep('tabs', () => inEditor('.doc-sidebar-left__header')),
    infoStep('tree', treeContainer),
    createStep,
    writeStep,
    modesStep,
    childStep,
    dragStep,
    typeStep,
    linkHereStep,
    useLinkStep,
    infoStep('backlinks', () => inEditor('.doc-sidebar-right')),
    tagStep,
    markStep,
    filterStep,
    exportStep,
    {
      ...infoStep('finish'),
      nextLabel: () => tx('steps.finish.keep'),
      secondary: { label: () => tx('steps.finish.delete'), action: ctx => deleteTutorialTab(ctx) },
    },
  ],
});
