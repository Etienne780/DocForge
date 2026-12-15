import { Component } from '@core/Component.js';
import { eventBus } from '@core/EventBus.js'; 
import { createThemeShowcaseProject } from '@core/presets/ProjectPresets.js';
import { getOpenProject, createProject, createNode } from '@data/ProjectManager.js';
import { findSyntaxDefinition, getPreviewExampleCode } from '@data/SyntaxDefinitionManager.js';
import { setIframeContent, debounce } from '@common/Common.js';
import { buildDocument, revokeThemeCache, createTabId, getThemeColorVar } from '@core/htmlBuilder/HtmlBuilder.js';
import { selectTab, createLoadingOverlay, createLoadingStatus } from '@common/UIUtils.js';
import { getSettingNumber } from '@core/Settings.js';
import { getFlashMixColor } from '@common/ColorFlash.js';
import { t } from '@core/i18n/I18n.js';
import { answerAssetRequest } from '@data/AssetCache.js';

// animated amount of white mixed into the color under the mouse in the theme editor
const FLASH_AMOUNT_VAR = '--df-flash-amount';

export default class ThemeDocPreview extends Component {

  async onLoad() {
    this._activeTheme = this.props.theme;
    this._openProject = getOpenProject();
    this._showcaseProject = createThemeShowcaseProject();
    this._renderToken = 0;
    // shown frame and the one the next preview is built in, swapped when it is ready
    this._front = this.element('preview-container');
    this._back = this.element('preview-back');
    this._hasContent = false;
    this._pendingFresh = false;
    const frames = this.element('preview-frames');
    // nothing to show yet (first build, other source): spinner; else the old preview stays with a hint
    this._loading = createLoadingOverlay(frames, { label: t('themeEditor.preview.building') });
    this._status = createLoadingStatus(frames, { label: t('themeEditor.preview.updating') });

    this._setupElementEvents();

    const childElement = this.element('tab-element_showcase');
    this._switchSource(childElement, childElement.dataset?.tabAction ?? null);
    selectTab({
      element: childElement,
      tabAction: this._activeSource,
      isParent: false,
    });

    // embeds of the open project that were not loaded yet
    this._onFrameMessage = e => {
      if (e.source && (e.source === this._front.contentWindow || e.source === this._back.contentWindow))
        answerAssetRequest(e, this._getActiveProject());
    };
    window.addEventListener('message', this._onFrameMessage);

    this._updatePreview = debounce(() => {
      revokeThemeCache(this._activeTheme.id);
      this._displayProjectBody(this._getActiveProject(), this._captureLocation());
    }, 400);

    this.subscribe('themeEditor:update:display', this._updatePreview);
    this.subscribe('themeEditor:preview:language', ({ langId }) => this._showLanguage(langId));
    this.subscribe('themeEditor:preview:flash', ({ key }) => this._flashColor(key));
    // ThemeEditor:preview* shortcuts: { source: 'showcase' | 'openProject' }, without source it toggles
    this.subscribe('themeEditor:preview-source', ({ source = null } = {}) => {
      const target = source ?? (this._activeSource === 'showcase' ? 'openProject' : 'showcase');
      this.element('tab-container_project-select').querySelector(`[data-tab-action="${target}"]`)?.click();
    });
    // strength and speed come from the preferences
    this.subscribe('settings:change:themePreviewHighlightAmount', () => this._applyFlash());
    this.subscribe('settings:change:themePreviewHighlightDuration', () => this._applyFlash());
  }

  /**
   * Lets a theme color pulse slightly brighter in the preview until it is
   * called with another key or null.
   * @param {string|null} key - theme entry name
   */
  _flashColor(key) {
    this._flashKey = key;
    this._applyFlash();
  }

  /** Applies the pulse to the current preview document (also after a re-render). */
  _applyFlash() {
    let root;
    try {
      root = this._front?.contentDocument?.documentElement;
    } catch (e) {
      return;
    }
    if (!root)
      return;

    this._flashAnimation?.cancel();
    this._flashAnimation = null;
    if (this._flashVar)
      root.style.removeProperty(this._flashVar);
    const amount = getSettingNumber('themePreviewHighlightAmount');
    this._flashVar = this._flashKey && amount > 0 ? getThemeColorVar(this._flashKey) : null;
    if (!this._flashVar)
      return;

    // computed value: var() references are resolved, so the own color can be mixed
    const color = getComputedStyle(root).getPropertyValue(this._flashVar).trim();
    if (!color)
      return;

    // a registered property can be animated smoothly, the color mixes with it
    try {
      root.ownerDocument.defaultView.CSS.registerProperty({
        name: FLASH_AMOUNT_VAR, syntax: '<percentage>', inherits: true, initialValue: '0%',
      });
    } catch (e) {
      // already registered in this document
    }
    // white, or black for light colors (white would not be visible there)
    const mix = getFlashMixColor(color, root.ownerDocument);
    root.style.setProperty(this._flashVar, `color-mix(in srgb, ${color}, ${mix} var(${FLASH_AMOUNT_VAR}))`);
    this._flashAnimation = root.animate(
      [{ [FLASH_AMOUNT_VAR]: '0%' }, { [FLASH_AMOUNT_VAR]: `${amount}%` }],
      { duration: getSettingNumber('themePreviewHighlightDuration'), direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' },
    );
  }

  onDestroy() {
    window.removeEventListener('message', this._onFrameMessage);
    this._flashAnimation?.cancel();
    this._updatePreview?.cancel();
    this._renderToken++;

    if (this._activeTheme)
      revokeThemeCache(this._activeTheme.id);
    if (this._showcaseProject)
      revokeThemeCache(createTabId(this._showcaseProject.tabs));
    if (this._languageProject)
      revokeThemeCache(createTabId(this._languageProject.tabs));
  }

  _setupElementEvents() {
    const tabContainer = this.element('tab-container_project-select');
    Array.from(tabContainer.children).forEach((tab) => {
      tab.addEventListener('click', () => {
        this._switchSource(tab, tab.dataset?.tabAction ?? null);
      });
    });
  }

  _getActiveProject() {
    if (this._activeSource === 'openProject')
      return this._openProject;
    return this._languageProject ?? this._showcaseProject;
  }

  /**
   * Shows the example code of a language in the showcase tab, or the
   * regular showcase again when `langId` is null.
   * @param {string|null} langId
   */
  _showLanguage(langId) {
    if (this._languageProject)
      revokeThemeCache(createTabId(this._languageProject.tabs));

    const lang = langId ? findSyntaxDefinition(langId, this._openProject?.languages) : null;
    this._languageProject = lang ? this._createLanguageProject(lang) : null;

    // dont show showcase tab if not selected
    if (this._activeSource !== 'showcase')
      return;

    this._displayProjectBody(this._getActiveProject(), null, { fresh: true });
  }

  /**
   * Builds a one-page project that only contains the language's example code
   * as a code block. Languages and styles come from the open project, so
   * custom languages and the theme's style mapping are used.
   * @param {Object} lang
   * @returns {Object}
   */
  _createLanguageProject(lang) {
    const project = createProject(lang.name);
    project.session.builtIn = true;
    project.languages = this._openProject?.languages ?? [];
    project.languagesStyles = this._openProject?.languagesStyles ?? [];

    // the fence needs a name the markdown parser accepts as language
    const fenceLang = [...(lang.aliases ?? []), lang.name].find(n => /^[\w#+.-]+$/.test(n)) ?? '';
    // only strip surrounding newlines: spaces/tabs are the code itself in
    // languages like Whitespace
    const code = getPreviewExampleCode(lang).replace(/^\n+|\n+$/g, '') || t('themeEditor.preview.noExample');
    const longestTicks = Math.max(0, ...(code.match(/`+/g) ?? []).map(t => t.length));
    const fence = '`'.repeat(Math.max(3, longestTicks + 1));

    const tab = project.tabs[0];
    tab.name = lang.name;
    tab.nodes = [createNode(lang.name, `# ${lang.name}\n\n${fence}${fenceLang}\n${code}\n${fence}\n`)];
    return project;
  }

  _switchSource(sourceTab, source) {
    if (this._activeSource === source)
      return;

    this._activeSource = source;

    const tabContainer = this.element('tab-container_project-select');
    Array.from(tabContainer.children).forEach((tab) => {
      tab.classList.toggle('is-active', false);
    });
    sourceTab.classList.toggle('is-active', true);

    this._displayProjectBody(this._getActiveProject(), null, { fresh: true });
  }

  _captureLocation() {
    try {
      return this._front?.contentWindow?.docNav?.getLocation() ?? null;
    } catch (e) {
      return null;
    }
  }

  /**
   * Builds the preview in the hidden frame and shows it when it is ready; the old one stays until then.
   * @param {Object} project
   * @param {{ nodeId: string, ratio: number }|null} [restoreLocation]
   * @param {Object} [options]
   * @param {boolean} [options.fresh=false] - other content: the old preview is hidden, spinner instead of the hint
   */
  async _displayProjectBody(project, restoreLocation = null, { fresh = false } = {}) {
    if (!project)
      return;

    const tabs = project.tabs.filter(t => t.nodes.length > 0);
    if (!tabs.length)
      return;

    const token = ++this._renderToken;
    // a fresh build that is still running stays one
    this._pendingFresh = fresh || this._pendingFresh || !this._hasContent;
    if (this._pendingFresh) {
      this._front.classList.add('theme-doc-preview--back');
      this._status.hide();
      this._loading.show();
    } else {
      this._status.show();
    }

    let html;
    try {
      html = await buildDocument(project, this._activeTheme);
    } catch (err) {
      html = { doc: null, msg: err?.message ?? err };
    }
    if (token !== this._renderToken)
      return;

    if (!html.doc) {
      eventBus.emit('toast:show', { message: t('themeEditor.preview.failed', { message: html.msg }), type: 'error' });
      this._endBuild();
      return;
    }

    const frame = this._back;
    await this._loadFrame(frame, html.doc, token, restoreLocation);
    if (token !== this._renderToken)
      return;

    frame.classList.remove('theme-doc-preview--back');
    this._front.classList.add('theme-doc-preview--back');
    this._back = this._front;
    this._front = frame;
    this._hasContent = true;
    this._endBuild();
    // the new document has no brighter color yet
    this._applyFlash();
  }

  _endBuild() {
    this._pendingFresh = false;
    this._front.classList.remove('theme-doc-preview--back');
    this._loading.hide();
    this._status.hide();
  }

  /** Loads the document into the frame; resolves when its navigation is ready (scroll position restored). */
  _loadFrame(frame, doc, token, restoreLocation) {
    return new Promise(resolve => {
      let done = false;
      const finish = () => {
        if (done)
          return;
        done = true;
        window.removeEventListener('message', onMessage);
        clearTimeout(timer);
        resolve();
      };
      const onMessage = (e) => {
        if (e.source !== frame.contentWindow || e.data?.source !== 'doc-nav' || e.data.type !== 'ready')
          return;
        if (token === this._renderToken && restoreLocation?.nodeId) {
          try {
            frame.contentWindow.docNav.navigate({
              nodeId: restoreLocation.nodeId,
              scrollPosition: { ratio: restoreLocation.ratio },
            });
          } catch (err) {}
        }
        finish();
      };
      window.addEventListener('message', onMessage);
      // no ready message (e.g. a script error): show it anyway
      const timer = setTimeout(finish, 1500);
      setIframeContent(frame, doc);
    });
  }
}
