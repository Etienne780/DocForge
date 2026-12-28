import { Component } from '@core/Component.js';
import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { getOpenProject, getActiveTab, getNodePath, findNode, hasUnsavedChanges } from '@data/ProjectManager.js';
import { escapeHTML } from '@common/Common.js';
import { addWheelScrollX } from '@common/UIUtils.js';
import { getEditorBackRoute } from '@common/EditorLeaveGuard.js';
import { t } from '@core/i18n/I18n.js';

const FALLBACK_LABELS = {
  get preferences() { return t('preferences.title'); },
  get themeEditor() { return t('common.navbar.theme'); },
  get languageEditor() { return t('common.navbar.language'); },
  get languageStyleEditor() { return t('common.navbar.styles'); },
};

export default class Navbar extends Component {

  onLoad() {
    this._actions = this._buildQuickActions();

    this._setupElementEvents();
    this._render();

    this.subscribe('session:change:activeView', () => this._render());
    this.subscribe('session:change:openProject', () => this._render());
    this.subscribe('session:change:activeTabId', () => this._render());
    this.subscribe('session:change:activeNodeId', () => this._render());
    this.subscribe('session:change:navContext', () => this._render());
    this.subscribe('project:unsavedChange', () => this._render());
  }

  _setupElementEvents() {
    addWheelScrollX(this.element('navbar'));
  }

  // ─── Segment builders ─────────────────────────────────────────────────────

  _buildDocEditorSegments(project) {
    const segments = [{ label: project.name, unsaved: hasUnsavedChanges(project) }];

    const activeTab = getActiveTab();
    if (!activeTab)
      return segments;

    segments.push({ label: activeTab.name });

    const nodeId = session.get('activeNodeId');
    if (!nodeId)
      return segments;

    const path = getNodePath(nodeId) ?? [findNode(nodeId)].filter(Boolean);
    path.forEach(node => segments.push({ label: node.name, nodeId: node.id }));

    return segments;
  }

  _buildSubViewSegments(project, view) {
    const ctx = session.get('navContext');
    const segments = [{ label: project.name, unsaved: hasUnsavedChanges(project), event: 'navigate:docEditor' }];

    if (ctx?.path?.length)
      segments.push(...ctx.path);
    else
      segments.push({ label: FALLBACK_LABELS[view] ?? view });

    return segments;
  }

  // ─── Rendering ──────────────────────────────────────────────────────────

  _render() {
    const navbar = this.element('navbar');
    const view = session.get('activeView');
    const project = getOpenProject();

    const segments = [{ label: t('common.navbar.hub'), event: 'navigate:projectHub' }];

    if (project && view && view !== 'projectHub') {
      segments.push(...(view === 'docEditor'
        ? this._buildDocEditorSegments(project)
        : this._buildSubViewSegments(project, view)));
    } else if (!project && view && view !== 'projectHub' && view !== 'appLoader') {
      // views without a project (preferences from the hub)
      const ctx = session.get('navContext');
      segments.push(...(ctx?.path?.length ? ctx.path : [{ label: FALLBACK_LABELS[view] ?? view }]));
    }

    navbar.innerHTML = segments
      .map((seg, i) => this._renderSegment(seg, i === segments.length - 1))
      .join('<span class="app__navbar_separator">›</span>');

    this._bindSegmentClicks(navbar);
    this._renderActions(this._actions.filter(a => a.view === view));

    // another path: show its end, the current entry
    const pathKey = JSON.stringify([view, segments.map(seg => seg.nodeId ?? seg.label)]);
    if (pathKey !== this._pathKey)
      navbar.scrollLeft = navbar.scrollWidth;
    this._pathKey = pathKey;
  }

  _renderSegment(seg, isCurrent) {
    const unsaved = seg.unsaved ? `<span class="app__navbar_unsaved" title="${escapeHTML(t('common.navbar.unsaved'))}">●</span>` : '';
    const label = unsaved + escapeHTML(seg.label);

    if (isCurrent)
      return `<span class="app__navbar_segment app__navbar_segment--current">${label}</span>`;

    const clickable = !!(seg.event || seg.nodeId);
    const cls = `app__navbar_segment${clickable ? ' app__navbar_segment--link' : ''}`;
    const attrs = seg.event
      ? `data-nav-event="${seg.event}" data-nav-props='${JSON.stringify(seg.props ?? {})}'`
      : seg.nodeId
        ? `data-node-id="${seg.nodeId}"`
        : '';

    return `<span class="${cls}" ${attrs}>${label}</span>`;
  }

  _bindSegmentClicks(navbar) {
    navbar.querySelectorAll('[data-nav-event]').forEach(el => {
      el.addEventListener('click', () => {
        const props = JSON.parse(el.dataset.navProps || '{}');
        eventBus.emit(el.dataset.navEvent, props);
      });
    });
    navbar.querySelectorAll('[data-node-id]').forEach(el => {
      el.addEventListener('click', () => session.set('activeNodeId', el.dataset.nodeId));
    });
  }

  _buildQuickActions() {
    return [
      {
        view: 'docEditor',
        label: t('common.navbar.appearance'),
        shortcut: 'Navigate:appearance',
        title: t('common.navbar.appearanceTitle'),
        onClick: () => eventBus.emit('navigate:appearanceManager'),
      },
      {
        view: 'appearanceManager',
        label: t('common.navbar.editor'),
        shortcut: 'Navigate:docEditor',
        title: t('common.navbar.editorTitle'),
        onClick: () => eventBus.emit('navigate:docEditor'),
      },
      ...['themeEditor', 'languageEditor', 'languageStyleEditor'].map(view => ({
        view,
        label: t('common.navbar.back'),
        title: t('common.navbar.backTitle'),
        onClick: () => {
          const { event, props } = getEditorBackRoute();
          eventBus.emit(event, props);
        },
      })),
    ];
  }

  _renderActions(actions) {
    const el = this.element('actions');
    if (!el)
      return;

    el.innerHTML = actions.map((a, i) => `
      <button class="button button--secondary" id="${this.elementId('action-' + i)}"${a.shortcut ? ` data-shortcut-label="${a.shortcut}" data-shortcut-context="${a.view}" data-shortcut-target="title" data-shortcut-title="${escapeHTML(a.title ?? a.label)}"` : ''}>
        ${escapeHTML(a.label)}
      </button>
    `).join('');

    actions.forEach((a, i) => this.element(`action-${i}`)?.addEventListener('click', a.onClick));
  }

}