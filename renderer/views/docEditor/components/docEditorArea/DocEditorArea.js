import { buildStandardModal, openModal, closeModal } from '@core/ModalBuilder.js';
import { t } from '@core/i18n/I18n.js';
import { Component } from '@core/Component.js';
import { settings } from '@core/Settings.js';
import { session } from '@core/SessionState.js'
import { eventBus } from '@core/EventBus.js';
import { ResizeController } from '@core/ResizeController';
import { componentLoader } from '@core/ComponentLoader.js';
import { findNode, getNodePath, notifyOpenProjectChange } from '@data/ProjectManager.js';
import { NODE_TYPE, NODE_TYPE_INFO, getNodeExportRole } from '@data/NodeTypes.js';
import { findNodeInProject, updateLinkUsagesForNode, findLinkBySlug, getLinkStatus } from '@data/LinkManager.js';
import { getCurrentTheme } from '@data/DocThemeManager.js';
import { CONSOLE_SEVERITIES, getConsoleProblems } from '@data/ConsoleManager.js';
import { addModalEnterAction } from '@common/BaseModals.js';
import { buildNodePreview } from '@core/htmlBuilder/HtmlBuilder.js';
import { resolveEmbedTarget } from '@core/markdownParser/MarkdownParser.js';
import { answerAssetRequest } from '@data/AssetCache.js';
import { importAssetFiles, getPastedFileName, detectAssetPreviewType } from '@data/AssetImport.js';
import { buildAssetEmbed, findAsset } from '@data/AssetManager.js';
import { setAssetFileHandler } from '@core/FileImportManager.js';
import { openAssetTextModal } from './helpers/AssetTextModal.js';
import { openDiagramDownloadMenu } from './helpers/DiagramDownload.js';
import { debounce, setIframeContent, getProjectTabSize, escapeHTML, countWords } from '@common/Common.js'
import { addTabIndenting, addLineBreakIndenting } from '@common/UIUtils.js';
import { closeMenu } from '@common/MenuManager.js';
import {
  getWordWrapIcon, getInlineCodeIcon, getCodeBlockIcon, getUnorderedListIcon, getOrderedListIcon, getCheckMarkIcon,
  getBlockquoteIcon, getLinkIcon, getAnchorIcon, getHorizontalRuleIcon, getFootnoteIcon, getTableIcon, getTreeIcon,
  getSectionIcon, getMarkIcon, getEyeIcon, getTagIcon, getDiagramIcon, getSplitViewIcon, getEditIcon, getFileTextIcon, getMoreIcon
} from '@ui/Icon.js';

// SVG icons of the toolbar buttons (data-toolbar-action -> icon); the others show text (H1, B, I, ...)
const TOOLBAR_ICONS = {
  'mark':           getMarkIcon,
  'inline-code':    getInlineCodeIcon,
  'unordered-list': getUnorderedListIcon,
  'ordered-list':   getOrderedListIcon,
  'check-mark':     getCheckMarkIcon,
  'blockquote':     getBlockquoteIcon,
  'code-block':     getCodeBlockIcon,
  'link':           getLinkIcon,
  'ref-anchor':     getAnchorIcon,
  'hr':             getHorizontalRuleIcon,
  'table':          getTableIcon,
  'tree':           getTreeIcon,
  'section':        getSectionIcon,
  'diagram':        getDiagramIcon,
  'footnote':       getFootnoteIcon,
};
import { applyEditorColors } from '@common/EditorColors.js';
import { applyTagColors } from '@common/TagColors.js';
import { getProjectTags, findProjectTagByName, isNodeIncluded } from '@data/TagManager.js';
import { PreviewFilterModal, getPreviewActiveTags } from './helpers/PreviewFilterModal.js';
import { setGoToLineTarget, getActiveEnd, getLineColumn, getLineStart, getLinePosition } from '@common/GoToLine.js';
import { EditorHighlighter } from './helpers/EditorHighlighter.js';
import { EditorAutocomplete } from './helpers/EditorAutocomplete.js';
import { EditorStructureEdit } from './helpers/EditorStructureEdit.js';
import { EditorTextHistory } from './helpers/EditorTextHistory.js';
import { EditorLineNumbers } from './helpers/EditorLineNumbers.js';
import { ToolbarOverflow } from './helpers/ToolbarOverflow.js';

import {
  insertLinePrefix,
  wrapSelection,
  insertCodeBlock,
  insertTable,
  insertTree,
  insertSection,
  insertFootnote,
  insertLink,
  getSelectedText,
  syncScrollPosition,
  toggleComment,
  moveLines,
  toggleCheckMark,
  toggleQuote,
  continueListOnEnter,
} from './helpers/ToolbarHelper.js';

/**
 * DocEditorArea - main editing surface.
 *
 * Responsibilities:
 *   - Breadcrumb trail showing path to the active node
 *   - Markdown toolbar (headings, bold/italic, lists, code, links, tables, HR)
 *   - Split / editor-only / preview-only view modes
 *   - Live Markdown -> HTML preview with scroll sync
 *   - Persisting edits back into the active node via state
 *   - Link insertion modal (created dynamically in onLoad)
 */
export default class DocEditorArea extends Component {

  onLoad() {
    this._lastNodeId = null
    this._activeProject = this.props.project;
    this._resize = new ResizeController(this.element('editor-input-wrapper'), { 
      keepRatio: true,
      initialSize: '50%',
      direction: 'right',
    });

    this.subscribe('layout:reset', () => this._resize.reset());

    this._buildLinkModal();
    this._setupElementEvents();

    // files dropped onto the app become assets, linked at the cursor
    this._assetFileHandler = files => this._addAssetFiles(files);
    setAssetFileHandler(this._assetFileHandler);

    this._loadActiveNode();
    this._applyEditorMode(settings.get('projectEditorMode'));

    // ── State subscriptions ───────────────────────────────────────────────────
    this.subscribe('session:change:openProject', ({ value }) => {
      if (value === this._activeProject)
        return;

      this._activeProject = value;
      this._applyTabSize();
      this._refreshTags();
      this._loadActiveNode();
    });
    // tab size (project settings, also undo / redo)
    this._applyTabSize();
    this.subscribe('session:change:openProject:settings', () => {
      this._refreshTags();
      if (this._applyTabSize()) {
        const input = this.element('editor-input');
        if (!input.disabled)
          this._renderPreview(input.value);
      }
    });
    this.subscribe('session:change:activeNodeId', ({ value, previousValue }) => {
      if (value != null && value === previousValue) {
        this.element('editor-input').scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      this._loadActiveNode();
    });
    this.subscribe('session:change:activeProjectId', () => {
      session.set('activeNodeId', null);
    });
    this.subscribe('session:change:activeTabId', () => {
      this._loadActiveNode();
    });
    this.subscribe('editor:format', ({ action }) => {
      if (document.activeElement === this.element('editor-input'))
        this._handleToolbarAction(action);
    });

    // assets added or shown differently: the embeds change
    this.subscribe('session:change:openProject:assets', () => {
      this._highlighter.refresh();
      const input = this.element('editor-input');
      if (!input.disabled)
        this._renderPreview(input.value);
    });

    // reference links
    this.subscribe('editor:insert', ({ text }) => this._insertText(text));
    this.subscribe('editor:open-node', ({ nodeId, anchor, line }) => {
      if (line)
        this._openLine(nodeId, line);
      else
        this._openNode(nodeId, anchor);
    });
    this.subscribe('console:change', () => this._markProblemLines());

    // find / replace (DocFindWidget, search tab of the right sidebar)
    this.subscribe('editor:select-range', options => this._selectRange(options));
    this.subscribe('editor:replace-content', ({ nodeId, content }) => this._replaceContent(nodeId, content));
    componentLoader.load(`${this.componentPath}/docFindWidget/DocFindWidget`, this.element('find-slot'), {
      textarea: this.element('editor-input'),
      highlighter: this._highlighter,
      getProject: () => this._activeProject,
    }).then(instance => {
      this._findWidget = instance;
    });

    this.subscribe('session:change:openProject:links', () => {
      this._highlighter.refresh();
      const input = this.element('editor-input');
      if (!input.disabled)
        this._renderPreview(input.value);
    });
    this._onPreviewMessage = (e) => this._handlePreviewMessage(e);
    window.addEventListener('message', this._onPreviewMessage);

    // type changes and moves can change how the entry is exported
    this.subscribe('session:change:openProject:tabs:nodes:type', () => {
      this._updateContentNotice();
      if (getPreviewActiveTags())
        this._rerenderPreview(); // tag condition of the entry
    });
    // also reloads content changed elsewhere (e.g. renamed link slugs in usages)
    this.subscribe('session:change:openProject:tabs:nodes', () => this._loadActiveNode());
    this.subscribe('settings:change:projectEditorMode', ({ value }) => {
      this._applyEditorMode(value);
    });
    this.subscribe('session:change:openProject', ({ value, previousValue }) => {
      if (value?.id !== previousValue?.id)
        session.set('activeNodeId', null);
    });
  }

  onDestroy() {
    setGoToLineTarget(null);
    this._saveEntryScroll(this._lastNodeId);
    if (this._findWidget)
      componentLoader.destroy(this._findWidget.instanceId);
    this._linkModal?.remove();
    this._previewFilterModal?.destroy();
    this._resize.destroy();
    this._autocomplete.destroy();
    this._structureEdit.destroy();
    this._textHistory.destroy();
    this._lineNumbers.destroy();
    this._toolbarOverflow.destroy();
    this._highlighter.destroy();
    window.removeEventListener('message', this._onPreviewMessage);
    setAssetFileHandler(null);
  }

  // ─── Assets ───────────────────────────────────────────────────────────────

  /**
   * Adds files as assets of the project and inserts their embeds at the cursor
   * (one per line). False if no entry can be edited.
   * @param {{ name: string, blob: Blob }[]} files
   * @returns {boolean}
   */
  _addAssetFiles(files) {
    const input = this.element('editor-input');
    const nodeId = session.get('activeNodeId');
    if (input.disabled || !nodeId || !files.length)
      return false;

    importAssetFiles(files).then(result => {
      const assets = result?.insert ? result.assets : null;
      if (!assets?.length)
        return;
      // another entry opened meanwhile (dialog): added, but nowhere to insert
      if (session.get('activeNodeId') !== nodeId || input.disabled) {
        eventBus.emit('toast:show', { message: t('editor.assets.notInserted', { count: assets.length }), type: 'info' });
        return;
      }
      const text = _onOwnLines(input, assets.map(asset => buildAssetEmbed(asset)).join('\n'));
      input.focus({ preventScroll: true });
      if (!document.execCommand('insertText', false, text)) {
        input.setRangeText(text, input.selectionStart, input.selectionEnd, 'end');
        this._onContentChange();
      }
    }).catch(error => {
      console.error('[DocEditorArea] asset import failed:', error);
      eventBus.emit('toast:show', { message: t('editor.assets.importFailed'), type: 'error' });
    });
    return true;
  }

  // ─── Reference links ──────────────────────────────────────────────────────

  /**
   * Clicks on [[slug]] links in the preview: select the target entry and scroll to the anchor.
   * Embeds not loaded yet: send each asset's URL once it is loaded.
   */
  _handlePreviewMessage(e) {
    const preview = this.element('preview-pane');
    if (!preview || e.source !== preview.contentWindow)
      return;
    if (answerAssetRequest(e, this._activeProject))
      return;

    if (e.data?.source === 'doc-preview' && e.data.type === 'ref')
      this._openNode(e.data.nodeId, e.data.anchor);
    else if (e.data?.source === 'doc-preview' && e.data.type === 'asset:link')
      this._openAssetLink(e.data.assetId);
    else if (e.data?.source === 'doc-preview' && e.data.type === 'problems')
      eventBus.emit('console:open', { scope: 'entry' });
    else if (e.data?.source === 'doc-preview' && e.data.type === 'diagram:menu')
      openDiagramDownloadMenu(preview, e.data);
    else if (e.data?.source === 'doc-preview' && e.data.type === 'menu:close')
      closeMenu();
  }

  /** [text](assets/name) clicked in the preview: a text file in the text window, others in the asset manager. */
  _openAssetLink(assetId) {
    const project = this._activeProject;
    const asset = findAsset(project, assetId);
    if (!asset)
      return;
    if ((asset.previewType ?? detectAssetPreviewType(project, asset)) === 'text')
      openAssetTextModal({ project, assetId, lang: asset.meta?.lang ?? null, theme: getCurrentTheme(project) });
    else
      eventBus.emit('show:modal:assetManager', { assetId });
  }

  /** Selects an entry in any tab and scrolls the preview to an anchor element id. */
  _openNode(nodeId, anchor = null) {
    const preview = this.element('preview-pane');
    if (nodeId === session.get('activeNodeId')) {
      if (anchor)
        preview?.contentWindow?.postMessage({ source: 'doc-preview', type: 'scroll:anchor', anchor }, '*');
      return;
    }

    const found = findNodeInProject(this._activeProject, nodeId);
    if (!found)
      return;

    this._pendingAnchor = anchor || null;
    if (session.get('activeTabId') !== found.tab.id)
      session.set('activeTabId', found.tab.id);
    session.set('activeNodeId', nodeId);
  }

  /**
   * Opens an entry (if needed) and selects a text range in it (search results).
   * @param {{ nodeId: string, start: number, end: number, focus?: boolean }} options
   */
  _selectRange({ nodeId, start, end, focus = false }) {
    if (nodeId !== session.get('activeNodeId')) {
      const found = findNodeInProject(this._activeProject, nodeId);
      if (!found)
        return;
      if (session.get('activeTabId') !== found.tab.id)
        session.set('activeTabId', found.tab.id);
      session.set('activeNodeId', nodeId);
    }

    const input = this.element('editor-input');
    if (focus)
      input.focus({ preventScroll: true });
    input.setSelectionRange(start, end);
    this._highlighter.scrollToPosition(start);
  }

  /** Opens an entry with the cursor in a line (1-based, console). Preview only mode switches to split first. */
  _openLine(nodeId, line) {
    const found = findNodeInProject(this._activeProject, nodeId);
    if (!found)
      return;

    const position = getLinePosition(found.node.content ?? '', line, 1);
    const select = () => this._selectRange({ nodeId, start: position, end: position, focus: true });
    if (settings.get('projectEditorMode') === 'preview') {
      settings.set('projectEditorMode', 'split');
      requestAnimationFrame(select);   // the input is laid out again first
    } else {
      select();
    }
  }

  /** Marks the lines of the open entry that have a problem in the console. */
  _markProblemLines() {
    const lines = new Map();
    for (const { line, message, severity } of getConsoleProblems(session.get('activeNodeId'))) {
      if (!line)
        continue;
      const entry = lines.get(line - 1) ?? { messages: [], severity };
      entry.messages.push(message);
      if (CONSOLE_SEVERITIES.indexOf(severity) < CONSOLE_SEVERITIES.indexOf(entry.severity))
        entry.severity = severity;
      lines.set(line - 1, entry);
    }
    this._highlighter.setProblemLines(lines);
  }

  /**
   * Replaces the whole content of the open entry like typing it, so it is part of the undo history.
   * The scroll position and the cursor stay.
   */
  _replaceContent(nodeId, content) {
    const input = this.element('editor-input');
    if (nodeId !== session.get('activeNodeId') || input.disabled || input.value === content)
      return;

    const { scrollTop, selectionStart } = input;
    const focused = document.activeElement;

    input.focus({ preventScroll: true });
    input.select();
    const done = content
      ? document.execCommand('insertText', false, content)
      : document.execCommand('delete');
    if (!done) {
      input.value = content;
      this._onContentChange();
    }

    const caret = Math.min(selectionStart, content.length);
    input.setSelectionRange(caret, caret);
    input.scrollTop = scrollTop;
    if (focused && focused !== input)
      focused.focus({ preventScroll: true });
  }

  /**
   * Go to line target (@common/GoToLine.js) of the editor input. The preview highlights the line and
   * scrolls to it without moving the cursor; cancel restores the scroll position, commit places the
   * cursor and focuses the input.
   * @param {HTMLTextAreaElement} input
   * @returns {import('@common/GoToLine.js').GoToLineTarget}
   */
  _createGoToLineTarget(input) {
    let savedScroll = null;

    const clearPreview = () => {
      this._highlighter.setTargetLine(null);
    };

    return {
      getInfo: () => {
        if (input.disabled)
          return null;
        const { line, column } = getLineColumn(input.value, getActiveEnd(input));
        return { lineCount: input.value.split('\n').length, line, column };
      },
      preview: line => {
        if (savedScroll === null)
          savedScroll = { top: input.scrollTop, left: input.scrollLeft };
        this._highlighter.setTargetLine(line - 1);
        this._highlighter.scrollToPosition(getLineStart(input.value, line));
      },
      commit: (line, column) => {
        clearPreview();
        savedScroll = null;
        const position = getLinePosition(input.value, line, column);
        input.focus({ preventScroll: true });
        input.setSelectionRange(position, position);
        this._highlighter.scrollToPosition(position);
      },
      cancel: () => {
        clearPreview();
        if (savedScroll === null)
          return;
        input.scrollTop = savedScroll.top;
        input.scrollLeft = savedScroll.left;
        savedScroll = null;
      },
    };
  }

  /** Inserts text at the cursor of the editor input (e.g. [[slug]] from the links tab). */
  _insertText(text) {
    const input = this.element('editor-input');
    if (input.disabled || !text)
      return;

    input.setRangeText(text, input.selectionStart, input.selectionEnd, 'end');
    input.focus();
    this._onContentChange();
  }

  _setupElementEvents() {
    // ── Toolbar ───────────────────────────────────────────────────────────────
    // (shortcut tooltips come from the data-shortcut-* attributes, see ShortcutManager)

    for (const [action, getIcon] of Object.entries(TOOLBAR_ICONS)) {
      const button = this.element('toolbar').querySelector(`[data-toolbar-action="${action}"]`);
      if (button)
        button.innerHTML = getIcon();
    }

    this.element('toolbar').addEventListener('click', event => {
      const button = event.target.closest('[data-toolbar-action]');
      if (button) {
        this._handleToolbarAction(button.dataset.toolbarAction);
        return;
      }
      const modeButton = event.target.closest('[data-mode]');
      if (modeButton) {
        settings.set('projectEditorMode', modeButton.dataset.mode);
      }
    });

    const moreButton = this.element('toolbar-more');
    moreButton.innerHTML = getMoreIcon();
    this._toolbarOverflow = new ToolbarOverflow(moreButton.parentElement, moreButton, this.element('editor-area'),
      action => this._handleToolbarAction(action));

    // ── Editor input ──────────────────────────────────────────────────────────
    const editorInput = this.element('editor-input');
    editorInput.addEventListener('input', () => {
      this._onContentChange();
    });

    // pasted files (e.g. screenshots) become assets
    editorInput.addEventListener('paste', e => {
      const files = [...(e.clipboardData?.files ?? [])];
      if (!files.length || _isTextWithPicture(e.clipboardData))
        return;
      e.preventDefault();
      this._addAssetFiles(files.map(file => ({ name: getPastedFileName(file), blob: file })));
    });
    
    addTabIndenting(editorInput, () => getProjectTabSize(this._activeProject));
    // registered before the line break indenting: handles Enter in list items
    // (Shift+Enter keeps a plain line break)
    editorInput.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey)
        return;
      if (continueListOnEnter(editorInput)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    });
    addLineBreakIndenting(editorInput);

    // ── Highlighting ──────────────────────────────────────────────────────────
    this._highlighter = new EditorHighlighter(editorInput, {
      getRefError: slug => {
        const link = findLinkBySlug(this._activeProject, slug);
        if (!link)
          return t('editor.unknownLink', { slug });
        const status = getLinkStatus(this._activeProject, link);
        return status.ok ? null : t('editor.brokenLink', { reason: status.reason });
      },
      // unknown only when the project has a tag list
      getTagInfo: name => {
        const tag = findProjectTagByName(this._activeProject, name);
        return {
          unknown: !tag && getProjectTags(this._activeProject).length > 0,
          description: tag?.description ?? '',
        };
      },
      getActiveTags: getPreviewActiveTags,
      isTagOverlayOn: () => Boolean(settings.get('docEditorTagOverlayEnabled')),
      getEmbedError: target => {
        const resolved = resolveEmbedTarget(target, this._activeProject);
        return resolved.kind === 'asset' && !resolved.asset ? t('editor.assets.notFound') : null;
      },
    });
    this._tagsKey = this._getTagsKey();
    applyTagColors(this._activeProject);
    applyEditorColors(this.element('editor-input-container'));
    this._autocomplete = new EditorAutocomplete(editorInput, this._highlighter, {
      getProject: () => this._activeProject,
      getNodeId: () => session.get('activeNodeId'),
    });
    this._textHistory = new EditorTextHistory(editorInput, () => session.get('activeNodeId'), {
      scrollToPosition: position => this._highlighter.scrollToPosition(position),
    });
    this._structureEdit = new EditorStructureEdit(editorInput, this._highlighter, this.element('editor-input-container'), {
      getProject: () => this._activeProject,
      closeAutocomplete: () => this._autocomplete.close(),
    });
    this.subscribe('editor:edit-structure', () => this._structureEdit.open());

    let syncPending = false;
    const syncPreview = () => {
      if (syncPending || settings.get('projectEditorMode') !== 'split')
        return;
      syncPending = true;
      requestAnimationFrame(() => {
        syncPending = false;
        syncScrollPosition(editorInput, this.element('preview-pane'));
      });
    };
    // the preview follows the cursor line; after an edit the next render syncs
    // with up to date anchors instead
    const syncPreviewToCursor = () => {
      if (editorInput.value === this._renderedMarkdown)
        syncPreview();
    };
    // ── Go to line (QuickOpen ':' mode, Ctrl+G) ────────────────────────────
    setGoToLineTarget(this._createGoToLineTarget(editorInput));

    // Ctrl+0 (Navigate:focusEditor): focus with the last cursor / selection of the entry,
    // scrolled into view if needed; preview only mode switches to split first
    this.subscribe('editor:focus', () => {
      if (editorInput.disabled)
        return;
      const focus = () => {
        editorInput.focus({ preventScroll: true });
        this._highlighter.scrollToPosition(editorInput.selectionStart);
      };
      if (settings.get('projectEditorMode') === 'preview') {
        settings.set('projectEditorMode', 'split');
        requestAnimationFrame(focus);   // the input is laid out again first
      } else {
        focus();
      }
    });

    // Ctrl+Up / Ctrl+Down (Editor:scrollLine*): one line, the cursor stays where it is;
    // the scroll event syncs the preview. Preview only mode: the preview by one text line
    this.subscribe('editor:scroll-line', ({ direction }) => {
      if (settings.get('projectEditorMode') === 'preview') {
        this.element('preview-pane').contentWindow?.docPreview?.scrollByLines?.(direction);
        return;
      }
      const lineHeight = parseFloat(getComputedStyle(editorInput).lineHeight) || 20;
      editorInput.scrollTop += direction * lineHeight;
    });

    editorInput.addEventListener('scroll', syncPreview);
    editorInput.addEventListener('keyup', syncPreviewToCursor);
    editorInput.addEventListener('mouseup', syncPreviewToCursor);

    // ── Line numbers ───────────────────────────────────────────────────────
    // follow the setting, also changes from shortcuts (Editor:lineNumbersToggle) and the preferences
    this._lineNumbers = new EditorLineNumbers(editorInput, this._highlighter, this.element('editor-input-container'));
    this._lineNumbers.setEnabled(settings.get('docEditorLineNumbersEnabled') !== false);
    this.subscribe('settings:change:docEditorLineNumbersEnabled', ({ value }) => this._lineNumbers.setEnabled(value !== false));

    // ── View mode buttons ──────────────────────────────────────────────────
    this.element('mode-split').innerHTML = getSplitViewIcon();
    this.element('mode-editor').innerHTML = getEditIcon();
    this.element('mode-preview').innerHTML = getFileTextIcon();

    // ── Word wrap ──────────────────────────────────────────────────────────
    const wordWrapBtn = this.element('word-wrap-btn');
    wordWrapBtn.innerHTML = getWordWrapIcon();

    // follows the setting, also changes from shortcuts (Editor:wordWrapToggle) and the preferences
    const applyWordWrap = enabled => {
      wordWrapBtn.classList.toggle('editor-mode-button--active', enabled);
      editorInput.classList.toggle('editor-input-nowrap', !enabled);
      this._lineNumbers.refresh();   // other wrapping, same textarea size
    };

    applyWordWrap(Boolean(settings.get('docEditorWordWrapEnabled')));
    this.subscribe('settings:change:docEditorWordWrapEnabled', ({ value }) => applyWordWrap(Boolean(value)));
    wordWrapBtn.addEventListener('click', () => {
      settings.set('docEditorWordWrapEnabled', !settings.get('docEditorWordWrapEnabled'));
    });

    // ── Preview tag filter ─────────────────────────────────────────────────
    const filterBtn = this.element('preview-filter-btn');
    filterBtn.innerHTML = getEyeIcon();
    this._previewFilterModal = new PreviewFilterModal(this.elementId('preview-filter-modal'), {
      getProject: () => this._activeProject,
    });

    const applyFilter = () => {
      const tags = getPreviewActiveTags();
      const label = tags
        ? t('tags.preview.buttonActive', { tags: tags.join(', ') || t('tags.preview.none') })
        : t('tags.preview.button');
      filterBtn.classList.toggle('editor-mode-button--active', Boolean(tags));
      filterBtn.title = label;
      filterBtn.setAttribute('aria-label', label);
    };
    applyFilter();
    this.subscribe('session:change:previewTagFilter', () => {
      applyFilter();
      this._highlighter.updateTagLayers();
      this._rerenderPreview();
    });
    filterBtn.addEventListener('click', () => this._previewFilterModal.open());

    // ── Tag overlay ────────────────────────────────────────────────────────
    // follows the setting, also changes from the shortcut and the preferences
    const overlayBtn = this.element('tag-overlay-btn');
    overlayBtn.innerHTML = getTagIcon();
    const applyOverlay = () => {
      const enabled = Boolean(settings.get('docEditorTagOverlayEnabled'));
      overlayBtn.classList.toggle('editor-mode-button--active', enabled);
      overlayBtn.setAttribute('aria-pressed', String(enabled));
    };
    applyOverlay();
    this.subscribe('settings:change:docEditorTagOverlayEnabled', () => {
      applyOverlay();
      this._highlighter.updateTagLayers();
      this._rerenderPreview();
    });
    overlayBtn.addEventListener('click', () => {
      settings.set('docEditorTagOverlayEnabled', !settings.get('docEditorTagOverlayEnabled'));
    });
  }

  /** Renders the preview of the open entry again (e.g. other filter). */
  _rerenderPreview() {
    const input = this.element('editor-input');
    if (!input.disabled)
      this._renderPreview(input.value);
  }

  /**
   * Width of a tab character in the text input and its highlight layer.
   * @returns {boolean} the tab size changed
   */
  _applyTabSize() {
    const tabSize = getProjectTabSize(this._activeProject);
    if (tabSize === this._tabSize)
      return false;
    this._tabSize = tabSize;
    this.element('editor-input-container').style.setProperty('--editor-tab-size', String(tabSize));
    this._lineNumbers?.refresh();   // tabs can wrap differently
    return true;
  }

  // ─── Node Loading ─────────────────────────────────────────────────────────

  /**
   * Remembers the scroll position of the editor and the preview of an entry
   * for the session (project.session.entryScroll), restored when it is opened again.
   * @param {string|null} nodeId
   */
  _saveEntryScroll(nodeId) {
    const projectSession = this._activeProject?.session;
    if (!nodeId || !projectSession)
      return;

    let previewTop = 0;
    try {
      previewTop = this.element('preview-pane')?.contentWindow?.docPreview?.getScrollPosition().scrollTop ?? 0;
    } catch (e) {}

    projectSession.entryScroll ??= new Map();
    projectSession.entryScroll.set(nodeId, { editor: this.element('editor-input').scrollTop, preview: previewTop });
  }

  _getTagsKey() {
    return JSON.stringify(getProjectTags(this._activeProject));
  }

  /** Tag colors and marker highlighting after a tag list change. */
  _refreshTags() {
    applyTagColors(this._activeProject);
    const key = this._getTagsKey();
    if (key === this._tagsKey)
      return;
    this._tagsKey = key;
    this._highlighter?.refresh();
    if (settings.get('docEditorTagOverlayEnabled'))
      this._rerenderPreview(); // tag colors
  }

  _loadActiveNode() {
    const input = this.element('editor-input');
    const preview = this.element('preview-pane');
    const nodeId = session.get('activeNodeId');
    const node = nodeId ? findNode(nodeId) : null;

    if (!node) {
      this._saveEntryScroll(this._lastNodeId);
      this._lastNodeId = null;
      input.value    = '';
      input.disabled = true;
      input.placeholder = t('editor.noEntry');
      this._highlighter.update();
      this._markProblemLines();
      preview.srcdoc = '';
      this._updateStats('');
      this._updateContentNotice();
      this._lineNumbers.refresh();
      return;
    }

    const isNewNode = this._lastNodeId !== nodeId;
    this._autocomplete.close();
    if (isNewNode) {
      this._saveEntryScroll(this._lastNodeId);
      this._lastNodeId = nodeId;
      input.scrollTop = 0;
      // position of the last visit of this entry (session only), the preview follows on render
      const saved = settings.get('rememberEntryScroll')
        ? this._activeProject?.session?.entryScroll?.get(nodeId)
        : null;
      this._pendingEntryScroll = saved ?? { editor: 0, preview: 0 };
    }

    input.disabled = false;
    input.placeholder = t('editor.placeholderShort');

    if (input.value !== node.content) {
      input.value = node.content ?? '';
    }
    // keeps the entry's text history if its content is unchanged, else starts a new one
    this._textHistory.load(nodeId, input.value);
    if (isNewNode)
      input.scrollTop = this._pendingEntryScroll.editor;
    // link states can differ between projects
    if (isNewNode)
      this._highlighter.refresh();

    this._renderPreview(node.content ?? '');
    this._markProblemLines();
    this._updateContentNotice();
    this._lineNumbers.refresh();
  }

  /**
   * Shows a notice above the editor when the entry's type changes how its
   * content ends up in the export (see @data/NodeTypes.js).
   */
  _updateContentNotice() {
    const notice = this.element('content-notice');
    const nodeId = session.get('activeNodeId');
    const path = nodeId ? getNodePath(nodeId) : null;

    const message = path ? this._getContentNoticeMessage(getNodeExportRole(path)) : null;
    notice.classList.toggle('hidden', !message);
    notice.textContent = message ?? '';
  }

  _getContentNoticeMessage({ type, embedded, mergedInto }) {
    const parentName = mergedInto?.name ?? '';

    if (type === NODE_TYPE.FOLDER) {
      return embedded
        ? t('editor.noticeFolderEmbedded', { page: parentName })
        : t('editor.noticeFolder');
    }

    if (embedded) {
      const ignored = type !== NODE_TYPE.PAGE
        ? t('editor.noticeTypeIgnored', { type: NODE_TYPE_INFO[type].label })
        : '';
      return t('editor.noticeMerged', { page: parentName }) + ignored;
    }

    return null;
  }

  // ─── Content Changes ──────────────────────────────────────────────────────

  _onContentChange() {
    const input = this.element('editor-input');
    const nodeId = session.get('activeNodeId');

    notifyOpenProjectChange((_) => {
      const node = nodeId ? findNode(nodeId) : null;

      if (node)
        node.content = input.value;
    }, null, { history: { key: `content:${nodeId}` } });

    this._renderPreview(input.value);
  }

  async _renderPreview(markdown) {
    // every content change ends here, also the ones made from code
    this._textHistory?.sync();
    this._highlighter.update();
    this._structureEdit?.update();

    if (!this._debounceRenderPreview) {
      this._debounceRenderPreview = debounce(
        async markdown => await this._renderPreviewInternal(markdown),
        300
      );
    }

    this._debounceRenderPreview(markdown);
  }

  async _renderPreviewInternal(markdown) {
    const preview = this.element('preview-pane');
    if (!preview)
      return;

    const prevTransition = preview.style.transition;
    preview.style.transition = 'none';
    preview.style.opacity = '0';
    void preview.offsetHeight;

    if (this._pendingNodePreviewListener) {
      window.removeEventListener('message', this._pendingNodePreviewListener);
      this._pendingNodePreviewListener = null;
    }

    if (this._pendingNodePreviewTimeout) {
      clearTimeout(this._pendingNodePreviewTimeout);
      this._pendingNodePreviewTimeout = null;
    }

    const prevScroll = preview.contentWindow?.docPreview?.getScrollPosition() ?? { scrollTop: 0 };

    const theme = getCurrentTheme(this._activeProject);
    const nodeId = session.get('activeNodeId');

    // filtered: an excluded entry shows only a hint
    let activeTags = getPreviewActiveTags();
    const path = activeTags && nodeId ? getNodePath(nodeId) : null;
    if (path && !isNodeIncluded(path[path.length - 1], path.slice(0, -1), activeTags)) {
      markdown = `*${t('tags.preview.excluded')}*`;
      activeTags = null;
    }

    const html = await buildNodePreview(
      markdown,
      this._activeProject.session.codeBlockCache,
      theme,
      this._activeProject,
      nodeId,
      { activeTags, tagOverlay: this._getTagOverlay() }
    );

    const reveal = () => {
      preview.style.transition = prevTransition;
      preview.style.opacity = '1';
    };

    if (!html) {
      eventBus.emit('toast:show', { message: t('editor.previewFailed'), type: 'error' });
      reveal();
    } else {
      setIframeContent(preview, html);
      this._renderedMarkdown = markdown;

      const cleanup = () => {
        window.removeEventListener('message', onMessage);
        clearTimeout(this._pendingNodePreviewTimeout);
        this._pendingNodePreviewListener = null;
        this._pendingNodePreviewTimeout = null;
      };

      const onMessage = (e) => {
        if (e.source !== preview.contentWindow)
          return;
        if (e.data?.source !== 'doc-preview' || e.data.type !== 'ready')
          return;

        // in split mode the anchors keep the preview at the edited spot,
        // even if blocks above changed their height
        const entryScroll = this._pendingEntryScroll;
        this._pendingEntryScroll = null;
        const synced = settings.get('projectEditorMode') === 'split'
          && syncScrollPosition(this.element('editor-input'), preview);
        if (!synced)
          preview.contentWindow.docPreview.setScrollPosition(entryScroll ? entryScroll.preview : prevScroll.scrollTop);
        if (this._pendingAnchor) {
          preview.contentWindow.docPreview.scrollToAnchor?.(this._pendingAnchor);
          this._pendingAnchor = null;
        }
        reveal();
        cleanup();
      };

      this._pendingNodePreviewListener = onMessage;
      window.addEventListener('message', onMessage);

      // safty trigger
      this._pendingNodePreviewTimeout = setTimeout(() => {
        reveal();
        cleanup();
      }, 1500);
    }

    this._updateStats(markdown);
    eventBus.emit('editor:content-changed', { markdown });

    // keep link.refs in sync with the edited content
    if (nodeId)
      updateLinkUsagesForNode(this._activeProject, nodeId);
  }

  /** Tag overlay of the preview (buildNodePreview), null: off. */
  _getTagOverlay() {
    if (!settings.get('docEditorTagOverlayEnabled'))
      return null;
    const style = getComputedStyle(this.element('editor-input-container'));
    return { defaultColor: style.getPropertyValue('--editor-color-tag').trim() };
  }

  _updateStats(markdown) {
    eventBus.emit('editor:stats-updated', {
      wordCount: countWords(markdown),
      charCount: markdown.length,
    });
  }

  // ─── Toolbar Actions ──────────────────────────────────────────────────────

  async _handleToolbarAction(action) {
    const input = this.element('editor-input');
    if (input.disabled && action !== 'theme') 
      return;

    const onChange = async value => {
      const nodeId = session.get('activeNodeId');

      notifyOpenProjectChange(() => {
        const node = nodeId ? findNode(nodeId) : null;
      
        if (node)
          node.content = value;
      }, null, { history: { key: `content:${nodeId}` } });

      await this._renderPreview(value);
    };

    switch (action) {
      case 'h1':             insertLinePrefix(input, '# ', onChange);     break;
      case 'h2':             insertLinePrefix(input, '## ', onChange);    break;
      case 'h3':             insertLinePrefix(input, '### ', onChange);   break;
      case 'bold':           wrapSelection(input, '**', '**', onChange);  break;
      case 'italic':         wrapSelection(input, '*', '*', onChange);    break;
      case 'strikethrough':  wrapSelection(input, '~~', '~~', onChange);  break;
      case 'mark':           wrapSelection(input, '==', '==', onChange);  break;
      case 'inline-code':    wrapSelection(input, '`', '`', onChange);    break;
      case 'unordered-list': insertLinePrefix(input, '- ', onChange);     break;
      case 'ordered-list':   insertLinePrefix(input, 'n. ', onChange);    break;
      case 'check-mark':     toggleCheckMark(input, onChange);            break;
      case 'blockquote':     toggleQuote(input, onChange);                break;
      case 'code-block':     insertCodeBlock(input, onChange);            break;
      case 'table':          insertTable(input, onChange);                break;
      case 'tree':           insertTree(input, onChange);                 break;
      case 'section':        insertSection(input);                        break;
      case 'diagram':        this._structureEdit.openNewDiagram();        break;
      case 'footnote':       insertFootnote(input, onChange);             break;
      case 'hr':             insertLinePrefix(input, '---\n', onChange);  break;
      case 'comment':        toggleComment(input, onChange);              break;
      case 'move-line-up':   moveLines(input, -1, onChange);              break;
      case 'move-line-down': moveLines(input, 1, onChange);               break;
      case 'link':           this._openLinkModal();                       break;
      case 'ref-anchor':     eventBus.emit('links:open-editor', { anchorAt: session.get('activeNodeId') }); break;
    }
  }

  // ─── View Mode ────────────────────────────────────────────────────────────

  _applyEditorMode(mode) {
    const pane = this.element('split-pane');
    pane.className = `split-pane split-pane--${mode}`;

    ['split', 'editor', 'preview'].forEach(m => {
      this.element(`mode-${m}`)?.classList.toggle('editor-mode-button--active', m === mode);
    });
  }

  // ─── Link Modal ───────────────────────────────────────────────────────────

  _buildLinkModal() {
    const overlayId = this.elementId('link-modal-overlay');
    const textInputId = this.elementId('link-text-input');
    const urlInputId = this.elementId('link-url-input');

    this._linkModal = buildStandardModal(overlayId, {
      title: t('editor.linkModal.title'),
      bodyHTML: 
        `<div class="form-group">
            <label class="form-label" for="${textInputId}">${escapeHTML(t('editor.linkModal.text'))}</label>
            <input type="text" class="form-input" id="${textInputId}" placeholder="${escapeHTML(t('editor.linkModal.textPlaceholder'))}" autocomplete="off">
          </div>
          <div class="form-group form-group--spaced">
            <label class="form-label" for="${urlInputId}">${escapeHTML(t('editor.linkModal.url'))}</label>
            <input type="url" class="form-input" id="${urlInputId}" placeholder="https://" autocomplete="off">
          </div>`,
      primaryLabel: t('editor.linkModal.insert'),
      wide: 'm',
      onPrimary: () => {
        const text = this.globalElement('link-text-input',this._linkModal)?.value || 'Link';
        const url = this.globalElement('link-url-input', this._linkModal)?.value  || '#';
        closeModal(this._linkModal);

        const input = this.element('editor-input');
        if (input.disabled) 
          return;

        const onChange = value => {
          const nodeId = session.get('activeNodeId');

          notifyOpenProjectChange(() => {
            const node = nodeId ? findNode(nodeId) : null;

            if (node)
              node.content = value;
          }, null, { history: { key: `content:${nodeId}` } });

          this._renderPreview(value);
        };

        insertLink(input, text, url, onChange);
      }
    });

    addModalEnterAction(this._linkModal, { 
      targetId: textInputId,
      actionId: urlInputId,
      actionFunc: (action) => { action?.focus(); },
    });

    addModalEnterAction(this._linkModal, { 
      targetId: urlInputId,
      actionSelector: '[data-modal-primary]',
    });
  }

  _openLinkModal() {
    const input = this.element('editor-input');
    const selected = getSelectedText(input);
    const textEl = this.globalElement('link-text-input', this._linkModal);
    const urlEl = this.globalElement('link-url-input', this._linkModal);

    if (textEl) 
      textEl.value = selected;
    if (urlEl)  
      urlEl.value  = 'https://';

    openModal(this._linkModal);
    setTimeout(() => {
      const focusTarget = selected ? urlEl : textEl;
      focusTarget?.focus();
    }, 80);
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  _emptyStateHTML() {
    return `<div class="editor-empty-state">
      <div class="editor-empty-state__icon">📄</div>
      <div class="editor-empty-state__title">${escapeHTML(t('editor.noEntry'))}</div>
      <div class="editor-empty-state__subtitle">
        ${escapeHTML(t('editor.noEntryHint'))}
      </div>
    </div>`;
  }
}

/**
 * Puts text inserted at the selection on lines of its own: a line break before / after it
 * when other text is on the same line (not only spaces).
 * @param {HTMLTextAreaElement} input
 * @param {string} text
 * @returns {string}
 */
function _onOwnLines(input, text) {
  const lineBefore = input.value.slice(0, input.selectionStart).split('\n').pop();
  const lineAfter = input.value.slice(input.selectionEnd).split('\n')[0];
  return `${lineBefore.trim() ? '\n' : ''}${text}${lineAfter.trim() ? '\n' : ''}`;
}

/**
 * Word / Excel copy a picture of the selection along with its text: the text is meant.
 * A copied image (browser) has no text in its HTML, a copied file (Explorer / Finder) no HTML.
 * @param {DataTransfer} data
 */
function _isTextWithPicture(data) {
  const html = data.getData('text/html');
  if (!html || !data.getData('text/plain').trim())
    return false;
  return !!new DOMParser().parseFromString(html, 'text/html').body.textContent.trim();
}
