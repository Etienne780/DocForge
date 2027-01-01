import { Component } from '@core/Component.js';
import { session } from '@core/SessionState.js';
import { eventBus } from '@core/EventBus.js';
import { componentLoader } from '@core/ComponentLoader.js';
import { openModal, closeModal } from '@core/ModalBuilder.js';
import { escapeHTML, debounce } from '@common/Common.js'
import { buildConfirmationDeleteModal } from '@common/BaseModals.js';
import { createActionMenu, addWheelScrollX } from '@common/UIUtils.js';
import { addContextMenu } from '@common/MenuManager.js';
import { findNode, getOpenProject } from '@data/ProjectManager.js';
import {
  getProjectLinks,
  getLinkStatus,
  getUnknownLinkUsages,
  findLink,
  findNodeInProject,
  removeLink,
  stripLinkSyntax,
  getLinkAnchorElementId,
  getBacklinks,
} from '@data/LinkManager.js';
import { getMatchContext } from '@common/TextSearch.js';
import { CollapsibleSidebar } from '@common/CollapsibleSidebar.js';
import { LinkModal } from './helpers/LinkModalHelper.js';
import { t } from '@core/i18n/I18n.js';

const MAX_SEARCH_RESULTS = 500;
const SEARCH_SNIPPET_LEAD = 30;

/**
 * DocSidebarRight - table of contents, reference links and document statistics.
 *
 * Responsibilities:
 *   - "Contents" tab: TOC from Markdown headings in the active node's content
 *   - "Links" tab: all reference links of the project with their status
 *     (see @data/LinkManager.js), unknown [[slug]] usages, create/edit/delete
 *   - "Search" tab: results of the editor find box (DocFindWidget), grouped by tab and entry
 *   - Displays live word count and character count
 */
export default class DocSidebarRight extends Component {

  onLoad() {
    this._sidebar = new CollapsibleSidebar(this.container, {
      side: 'right',
      content: this.element('sidebar-right'),
      label: t('editor.sidebars.rightLabel'),
      openState: 'docSidebarRightOpen',
      widthState: 'docSidebarRightWidth',
      initialSize: 200,
      minSize: 150,
      maxSize: 500,
    });

    this._linkModal = new LinkModal(localName => this.elementId(localName));
    this._buildDeleteModal();

    this._buildTOC('');
    this._updateStats(0, 0);
    this._renderLinks();

    // ── Tabs ──────────────────────────────────────────────────────────────────
    addWheelScrollX(this.element('tabs'));
    this.element('tabs').addEventListener('click', event => {
      const tab = event.target.closest('[data-tab-action]');
      if (tab)
        this._showPanel(tab.dataset.tabAction);
    });

    // ── TOC item clicks ───────────────────────────────────────────────────────
    this.element('toc-container').addEventListener('click', event => {
      const item = event.target.closest('[data-heading-index]');
      if (!item) return;
      this._scrollPreviewToHeading(Number(item.dataset.headingIndex));
    });

    // ── Links ─────────────────────────────────────────────────────────────────
    this._linksFilter = 'all';
    componentLoader.load(
      'Searchbar',
      this.element('links-search'),
      { target: 'linksSearchQuery', type: 'session', placeholder: t('links.searchPlaceholder') },
    );

    this.element('links-filter').addEventListener('click', event => {
      const button = event.target.closest('[data-links-filter]');
      if (!button)
        return;
      this._linksFilter = button.dataset.linksFilter;
      this.element('links-filter').querySelectorAll('[data-links-filter]').forEach(b => {
        b.classList.toggle('active', b === button);
      });
      this._renderLinks();
    });

    this.element('links-add').addEventListener('click', () => this._openLinkModal());
    this.element('backlinks').addEventListener('click', event => {
      const item = event.target.closest('[data-open-node]');
      if (item)
        eventBus.emit('editor:open-node', { nodeId: item.dataset.openNode });
    });
    this.element('links-container').addEventListener('click', event => {
      if (event.target.closest('.menu-item'))
        return;
      const nodeEl = event.target.closest('[data-open-node]');
      if (nodeEl) {
        eventBus.emit('editor:open-node', { nodeId: nodeEl.dataset.openNode });
        return;
      }
      const item = event.target.closest('[data-link-id]');
      if (item)
        this._goToTarget(item.dataset.linkId);
    });

    const renderLinks = this._renderLinksDebounced = debounce(() => this._renderLinks(), 200);
    [
      'session:change:openProject',
      'session:change:openProject:links',
      'session:change:openProject:tabs',
      'session:change:openProject:tabs:name',
      'session:change:openProject:tabs:nodes',
      'session:change:openProject:tabs:nodes:name',
      'session:change:openProject:tabs:nodes:type',
      'editor:content-changed',
      'session:change:activeNodeId',
      'session:change:linksSearchQuery',
    ].forEach(event => this.subscribe(event, renderLinks));

    // ── Search ────────────────────────────────────────────────────────────────
    this._searchResult = null;
    this._renderSearch();
    const renderSearch = this._renderSearchDebounced = debounce(() => this._renderSearch(), 100);
    this.subscribe('editor:search:results', result => {
      this._searchResult = result;
      renderSearch();
    });
    this.subscribe('editor:search:show', () => {
      this._sidebar.setOpen(true);
      this._showPanel('search');
    });
    this.element('search-container').addEventListener('click', event => {
      const match = event.target.closest('[data-search-node]');
      if (!match)
        return;
      eventBus.emit('editor:select-range', {
        nodeId: match.dataset.searchNode,
        start: Number(match.dataset.searchStart),
        end: Number(match.dataset.searchEnd),
        focus: true,
      });
    });

    this.subscribe('links:open-editor', (options = {}) => {
      this._showPanel('links');
      this._openLinkModal(options);
    });

    // ── Listen for content changes from DocEditorArea ────────────────────────────
    this.subscribe('editor:content-changed', ({ markdown }) => {
      this._buildTOC(markdown);
    });

    this.subscribe('editor:stats-updated', ({ wordCount, charCount }) => {
      this._updateStats(wordCount, charCount);
    });
    // ── Rebuild on node switch ────────────────────────────────────────────────
    this.subscribe('session:change:activeNodeId', () => {
      const nodeId = session.get('activeNodeId');
      const node = nodeId ? findNode(nodeId) : null;
      this._buildTOC(node?.content ?? '');
      if (!node) this._updateStats(0, 0);
    });
  }

  onDestroy() {
    this._renderLinksDebounced?.cancel();
    this._renderSearchDebounced?.cancel();
    this._sidebar.destroy();
    this._linkModal?.destroy();
    this._deleteModal?.remove();
  }

  _showPanel(name) {
    this.element('tabs').querySelectorAll('[data-tab-action]').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.tabAction === name);
      if (tab.dataset.tabAction === name)
        tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    this.element('panel-contents').classList.toggle('hidden', name !== 'contents');
    this.element('panel-links').classList.toggle('hidden', name !== 'links');
    this.element('panel-search').classList.toggle('hidden', name !== 'search');
  }

  // ─── Search ───────────────────────────────────────────────────────────────

  _renderSearch() {
    const container = this.element('search-container');
    const summary = this.element('search-summary');
    const result = this._searchResult;

    if (!result?.options?.query) {
      summary.textContent = '';
      const row = (label, shortcut) => `
        <div class="search-hint__row">
          <span>${label}</span>
          <kbd class="search-hint__key" data-shortcut-label="${shortcut}" data-shortcut-context="docEditor"></kbd>
        </div>`;
      container.innerHTML = `<div class="search-hint">
        <div class="section-label search-hint__title">${escapeHTML(t('links.searchIn'))}</div>
        ${row(escapeHTML(t('links.lastUsedScope')), 'Find')}
        ${row(escapeHTML(t('links.thisEntry')), 'Find:entry')}
        ${row(escapeHTML(t('links.thisTab')), 'Find:tab')}
        ${row(escapeHTML(t('links.allTabs')), 'Find:all')}
      </div>`;
      return;
    }

    if (result.error) {
      summary.textContent = t('links.invalidPattern');
      container.innerHTML = `<div class="list-message">${escapeHTML(result.error)}</div>`;
      return;
    }

    const { groups, total } = result;
    summary.textContent = t('links.resultsSummary', { results: t('find.results', { count: total }), entries: t('links.entryCount', { count: groups.length }) });
    if (!total) {
      container.innerHTML = `<div class="list-message">${escapeHTML(t('links.noResults'))}</div>`;
      return;
    }

    let shown = 0;
    let lastTab = null;
    let html = '';
    for (const { tab, node, matches } of groups) {
      if (shown >= MAX_SEARCH_RESULTS)
        break;

      if (tab !== lastTab) {
        html += `<div class="section-label search-results__tab">${escapeHTML(tab.name)}</div>`;
        lastTab = tab;
      }
      html += `<div class="search-results__entry">
        <span>${escapeHTML(node.name)}</span>
        <span class="search-results__count">${matches.length}</span>
      </div>`;

      const content = node.content ?? '';
      for (const match of matches.slice(0, MAX_SEARCH_RESULTS - shown)) {
        html += this._searchMatchHTML(node.id, content, match);
        shown++;
      }
    }

    if (shown < total)
      html += `<div class="list-message">${escapeHTML(t('links.showingFirst', { shown, total }))}</div>`;
    container.innerHTML = html;
  }

  _searchMatchHTML(nodeId, content, match) {
    const { line } = getMatchContext(content, match);
    const from = match.start - line.start;
    const to = Math.min(match.end - line.start, line.text.length);

    // the match stays visible in the narrow sidebar
    const leadStart = Math.max(0, from - SEARCH_SNIPPET_LEAD);
    const lead = line.text.slice(leadStart, from).trimStart();
    const prefix = leadStart > 0 ? '…' : '';

    return `<div class="search-results__match" data-search-node="${escapeHTML(nodeId)}" data-search-start="${match.start}" data-search-end="${match.end}" title="${escapeHTML(line.text.trim())}">
      <span class="search-results__line">${line.number}</span>
      <span class="search-results__text">${escapeHTML(prefix + lead)}<mark>${escapeHTML(line.text.slice(from, to))}</mark>${escapeHTML(line.text.slice(to))}</span>
    </div>`;
  }

  // ─── TOC ──────────────────────────────────────────────────────────────────

  _buildTOC(markdown) {
    const container = this.element('toc-container');

    // Strip fenced code blocks first so a '#'-led line inside code (a C
    // preprocessor directive, a shell shebang, a Python comment, ...) isn't
    // picked up as a Markdown heading. Keeps this in sync with how
    // MarkdownParser.js/HtmlBuilder.js resolve real headings for preview
    // and export.
    const withoutCode = markdown.replace(/```[\s\S]*?```/g, '');

    const headingPattern = /^(#{1,3}) (.+)$/gm;
    const headings = [...withoutCode.matchAll(headingPattern)];

    if (!headings.length) {
      container.innerHTML = `<div class="list-message">${escapeHTML(t('links.tocEmpty'))}</div>`;
      return;
    }

    const project = getOpenProject();
    container.innerHTML = headings.map((match, index) => {
      const level = match[1].length;
      const title = escapeHTML(stripLinkSyntax(match[2], project).trim());
      return `<div class="toc-item toc-item--h${level}" data-heading-index="${index}">
        <span class="toc-item__dot"></span>
        <span class="toc-item__label">${title}</span>
      </div>`;
    }).join('');
  }

  _scrollPreviewToHeading(headingIndex) {
    // Query the preview pane rendered by DocEditorArea (lives in the editor slot)
    const previewPane = document.querySelector('.doc-editor-area-preview-pane');
    if (!previewPane)
      return;

    const headingElements = previewPane.querySelectorAll('h1, h2, h3');
    const target = headingElements[headingIndex];
    if (!target)
      return;

    target.scrollIntoView({ behavior: 'smooth', block: 'start' });

    // Brief highlight flash
    const originalBackground = target.style.background;
    target.style.background = 'var(--accent-bg)';
    target.style.transition = 'background 0.6s';
    setTimeout(() => {
      target.style.background = originalBackground;
    }, 900);
  }

  // ─── Links ────────────────────────────────────────────────────────────────

  /** "Linked from": entries that use a link to the open entry (below the table of contents). */
  _renderBacklinks() {
    const container = this.element('backlinks');
    const project = getOpenProject();
    const backlinks = project ? getBacklinks(project, session.get('activeNodeId')) : [];

    container.innerHTML = backlinks.length ? `
      <div class="section-label links-section-label">${escapeHTML(t('links.linkedFrom'))}</div>
      ${backlinks.map(b => `
        <div class="link-item" data-open-node="${escapeHTML(b.nodeId)}" title="${escapeHTML(t('links.openNamed', { name: b.name }))}">
          <div class="link-item__content">
            <span class="link-item__name">${escapeHTML(b.name)}</span>
            <span class="link-item__target">${escapeHTML(t('links.via', { tab: b.tabName, links: b.links.join(', ') }))}</span>
          </div>
        </div>`).join('')}` : '';
  }

  _renderLinks() {
    this._renderBacklinks();

    const container = this.element('links-container');
    const project = getOpenProject();
    if (!container || !project)
      return;

    const entries = getProjectLinks(project)
      .map(link => ({ link, status: getLinkStatus(project, link) }))
      .sort((a, b) => (a.status.ok - b.status.ok) || a.link.name.localeCompare(b.link.name));
    const unknown = getUnknownLinkUsages(project);
    const brokenCount = entries.filter(e => !e.status.ok).length + unknown.length;

    const linkCount = t('links.linkCount', { count: entries.length });
    this.element('links-summary').textContent = brokenCount
      ? t('links.brokenCount', { links: linkCount, count: brokenCount })
      : linkCount;

    if (!entries.length && !unknown.length) {
      container.innerHTML = `<div class="list-message">${escapeHTML(t('links.noLinks'))}</div>`;
      return;
    }

    const matches = this._createLinkMatcher(session.get('linksSearchQuery'));
    const activeNodeId = session.get('activeNodeId');
    const visibleEntries = entries.filter(({ link, status }) => {
      if (this._linksFilter === 'broken' && status.ok)
        return false;
      if (this._linksFilter === 'current' && !(link.refs ?? []).includes(activeNodeId))
        return false;
      return matches(link.name, link.slug);
    });
    const visibleUnknown = unknown.filter(({ slug, nodes }) => {
      if (this._linksFilter === 'current' && !nodes.some(n => n.id === activeNodeId))
        return false;
      return matches('', slug);
    });

    if (!visibleEntries.length && !visibleUnknown.length) {
      container.innerHTML = `<div class="list-message">${escapeHTML(t('links.noMatching'))}</div>`;
      return;
    }

    container.innerHTML = visibleEntries.map(({ link, status }) => this._linkItemHTML(project, link, status)).join('')
      + (visibleUnknown.length ? `
        <div class="section-label links-section-label">${escapeHTML(t('links.unknownLinks'))}</div>
        ${visibleUnknown.map(u => this._unknownItemHTML(u)).join('')}` : '');

    container.querySelectorAll('[data-link-id]').forEach(item => {
      const linkId = item.dataset.linkId;
      const actions = [
        { name: t('links.actions.insert'), description: t('links.actions.insertDescription'), action: () => this._insertLink(linkId) },
        { name: t('links.actions.goTo'), action: () => this._goToTarget(linkId) },
        { name: t('links.actions.edit'), action: () => this._openLinkModal({ linkId }) },
        { name: t('links.actions.delete'), danger: true, action: () => this._confirmDelete(linkId) },
      ];
      item.querySelector('.link-item__actions').append(createActionMenu(actions));
      addContextMenu(item, actions, 'dropdown--compact');
    });

    container.querySelectorAll('[data-unknown-slug]').forEach(item => {
      const slug = item.dataset.unknownSlug;
      const actions = [
        { name: t('links.actions.create'), action: () => this._openLinkModal({ slug }) },
      ];
      item.querySelector('.link-item__actions').append(createActionMenu(actions));
      addContextMenu(item, actions, 'dropdown--compact');
    });
  }

  /**
   * Builds a matcher for the links search. Space-separated terms must all match
   * (case-insensitive substring); `name:x` / `slug:x` restrict a term to one field,
   * other terms match name or slug.
   * @returns {(name: string, slug: string) => boolean}
   */
  _createLinkMatcher(query = '') {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean).map(term => {
      const [, field, value] = term.match(/^(name|slug):(.*)$/) ?? [null, null, term];
      return { field, value };
    });

    return (name, slug) => {
      const fields = { name: name.toLowerCase(), slug: slug.toLowerCase() };
      return terms.every(({ field, value }) => field
        ? fields[field].includes(value)
        : fields.name.includes(value) || fields.slug.includes(value));
    };
  }

  _linkItemHTML(project, link, status) {
    const found = findNodeInProject(project, link.target?.nodeId);
    const target = found
      ? `${found.tab.name} › ${found.path.map(n => n.name).join(' › ')}${link.target.anchor ? ` #${link.target.anchor}` : ''}`
      : t('links.deletedEntry');
    const uses = link.refs?.length ?? 0;
    const statusText = status.ok
      ? `${status.warning ? '⚠ ' + status.warning + ' · ' : ''}${t('links.uses', { count: uses })}`
      : `⚠ ${status.reason}${uses ? t('links.usedIn') : ''}`;
    // broken links list the entries that use them, like unknown links
    const usages = status.ok ? [] : (link.refs ?? [])
      .map(nodeId => findNodeInProject(project, nodeId)?.node)
      .filter(Boolean);

    return `
      <div class="link-item button__actions-parent${status.ok ? '' : ' link-item--broken'}" data-link-id="${escapeHTML(link.id)}" title="${escapeHTML(`[[${link.slug}]]\n${target}`)}">
        <div class="link-item__content">
          <span class="link-item__name">${escapeHTML(link.name)}</span>
          <span class="link-item__target">${escapeHTML(target)}</span>
          <span class="link-item__status">${escapeHTML(statusText)}</span>
          ${usages.map(n => `<span class="link-item__usage" data-open-node="${escapeHTML(n.id)}">${escapeHTML(n.name)}</span>`).join('')}
        </div>
        <div class="button__actions link-item__actions"></div>
      </div>`;
  }

  _unknownItemHTML({ slug, nodes }) {
    return `
      <div class="link-item button__actions-parent link-item--broken" data-unknown-slug="${escapeHTML(slug)}">
        <div class="link-item__content">
          <span class="link-item__slug">[[${escapeHTML(slug)}]]</span>
          <span class="link-item__status">${escapeHTML(t('links.noSlug'))}</span>
          ${nodes.map(n => `<span class="link-item__usage" data-open-node="${escapeHTML(n.id)}">${escapeHTML(n.name)}</span>`).join('')}
        </div>
        <div class="button__actions link-item__actions"></div>
      </div>`;
  }

  _openLinkModal(options = {}) {
    const project = getOpenProject();
    if (project)
      this._linkModal.open(project, options);
  }

  _insertLink(linkId) {
    const link = findLink(getOpenProject(), linkId);
    if (link)
      eventBus.emit('editor:insert', { text: `[[${link.slug}]]` });
  }

  _goToTarget(linkId) {
    const link = findLink(getOpenProject(), linkId);
    if (!link?.target?.nodeId)
      return;

    const anchor = link.target.anchor ? getLinkAnchorElementId(link.target.nodeId, link.target.anchor) : null;
    eventBus.emit('editor:open-node', { nodeId: link.target.nodeId, anchor });
  }

  _buildDeleteModal() {
    this._deleteModal = buildConfirmationDeleteModal(this.elementId('link-delete-modal'), {
      title: t('links.deleteTitle'),
      zIndex: '1001',
      onConfirm: () => {
        closeModal(this._deleteModal);
        const project = getOpenProject();
        if (project && this._deleteLinkId)
          removeLink(project, this._deleteLinkId);
        this._deleteLinkId = null;
      },
    });
  }

  _confirmDelete(linkId) {
    const link = findLink(getOpenProject(), linkId);
    if (!link)
      return;

    const uses = link.refs?.length ?? 0;
    this._deleteLinkId = linkId;
    this._deleteModal.querySelector('.modal__confirm-message').textContent = uses
      ? t('links.deleteUsed', { name: link.name, entries: t('links.entryCount', { count: uses }) })
      : t('links.deleteUnused', { name: link.name });
    openModal(this._deleteModal);
  }

  // ─── Stats ────────────────────────────────────────────────────────────────

  _updateStats(wordCount, charCount) {
    const wordEl = this.element('word-count');
    const charEl = this.element('char-count');
    if (wordEl)
      wordEl.textContent = t('links.words', { count: wordCount });
    if (charEl)
      charEl.textContent = t('links.chars', { count: charCount });
  }
}
