import { buildDoneModal, openModal, isModalOpen } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { escapeHTML, setIframeContent, debounce } from '@common/Common.js';
import { buildSearchFieldHTML, buildNoMatchHTML } from '@common/SearchField.js';
import { createLoadingOverlay } from '@common/UIUtils.js';
import { getChevronRightIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';

const modalId = 'application-feature_guide-modal';

/** A section counts as the current one when its top is above this line (px). */
const SPY_OFFSET = 80;
const HIGHLIGHT_NAME = 'feature-search';

/** Texts and page builder, loaded when the guide is opened the first time. */
let _guide = null;

async function _loadGuide() {
  const [tabs, content, page] = await Promise.all([
    import('@core/featureGuide/FeatureTabs.js'),
    import('@core/featureGuide/FeatureContent.js'),
    import('@core/featureGuide/FeaturePage.js'),
  ]);
  _guide = { ...tabs, ...content, ...page };
}

/**
 * All features of the app (content: @core/featureGuide/FeatureTabs.js): chapters with a search on the left,
 * the chapter as a page on the right.
 */
export function buildFeatureGuideModal() {
  let index = [];
  let results = null;      // search results, null: no search
  let selected = 0;        // in results
  let tab = null;          // shown chapter
  let entryId = null;      // current entry in it
  let expanded = false;    // the chapter shows its entries in the list
  let renderToken = 0;
  let spyPausedUntil = 0;  // the scroll to an entry must not change the current entry

  const modal = buildDoneModal(modalId, {
    title: t('features.title'),
    doneLabel: t('common.close'),
    wide: 'xxl',
    bodyHTML: `
      <div class="feature-guide">
        <div class="feature-guide__sidebar">
          ${buildSearchFieldHTML({ placeholder: t('features.search'), className: 'search-wrapper--flush', attributes: 'data-feature-search' })}
          <div class="feature-guide__list" data-feature-list></div>
        </div>
        <div class="feature-guide__page" data-feature-page></div>
      </div>`,
  });
  // fixed height, only the list and the page scroll
  modal.querySelector('.modal').classList.add('modal--fixed');

  const list = modal.querySelector('[data-feature-list]');
  const search = modal.querySelector('[data-feature-search]');
  const pageHost = modal.querySelector('[data-feature-page]');
  // setHTML() of the modal removes iframes
  const frame = document.createElement('iframe');
  frame.className = 'feature-guide__frame';
  frame.title = t('features.title');
  pageHost.append(frame);
  const loading = createLoadingOverlay(pageHost);

  // ─── List ──────────────────────────────────────────────────────────────────

  const renderList = () => {
    list.innerHTML = results ? _resultsHTML() : _chaptersHTML();
    _scrollToActive();
  };

  const _resultsHTML = () => results.map((result, i) => `
    <button type="button" class="feature-guide__item${i === selected ? ' feature-guide__item--active' : ''}" data-entry="${result.entry.id}">
      <span class="feature-guide__name">${escapeHTML(_guide.getFeatureTitle(result.entry))}</span>
      <span class="feature-guide__sub">${escapeHTML(_guide.getFeatureTitle(result.tab))}</span>
    </button>`).join('') || buildNoMatchHTML();

  const _chaptersHTML = () => _guide.FEATURE_TABS.map(item => {
    const open = item === tab && expanded;
    return `
    <button type="button" class="feature-guide__chapter${item === tab ? ' feature-guide__chapter--active' : ''}" data-tab="${item.id}" aria-expanded="${open}">
      <span class="feature-guide__chevron" aria-hidden="true">${getChevronRightIcon()}</span>
      <span class="feature-guide__name">${escapeHTML(_guide.getFeatureTitle(item))}</span>
    </button>
    ${open ? item.entries.map(entry => `
    <button type="button" class="feature-guide__item feature-guide__item--nested${entry.id === entryId ? ' feature-guide__item--active' : ''}" data-entry="${entry.id}">
      <span class="feature-guide__name">${escapeHTML(_guide.getFeatureTitle(entry))}</span>
    </button>`).join('') : ''}`;
  }).join('');

  const _scrollToActive = () => list.querySelector('.feature-guide__item--active')?.scrollIntoView({ block: 'nearest' });

  /** Scrolls the list so that the entries of the opened chapter are visible. */
  const _revealChapter = () => {
    list.querySelector(`[data-entry="${tab.entries.at(-1).id}"]`)?.scrollIntoView({ block: 'nearest' });
    list.querySelector(`[data-tab="${tab.id}"]`).scrollIntoView({ block: 'nearest' });
  };

  /** Marks the active row without building the list again. */
  const _markActive = id => {
    list.querySelector('.feature-guide__item--active')?.classList.remove('feature-guide__item--active');
    list.querySelector(`[data-entry="${id}"]`)?.classList.add('feature-guide__item--active');
    _scrollToActive();
  };

  const selectResult = position => {
    if (!results?.length)
      return;
    selected = (position + results.length) % results.length;
    _markActive(results[selected].entry.id);
  };

  // ─── Page ──────────────────────────────────────────────────────────────────

  const _scrollToEntry = () => {
    spyPausedUntil = performance.now() + 200;
    const preview = frame.contentWindow?.docPreview;
    if (entryId)
      preview?.scrollToAnchor(_guide.getFeatureSectionId(entryId));
    else
      preview?.setScrollPosition(0);
  };

  /** Shows a chapter, scrolled to an entry (null: its start). */
  const openPage = async (newTab, newEntryId = null, { rebuild = false } = {}) => {
    const sameTab = newTab === tab;
    tab = newTab;
    entryId = newEntryId;
    expanded = true;
    if (results)
      _markActive(entryId);
    else {
      renderList();
      if (!entryId)
        _revealChapter();
    }

    // a page that is still being built scrolls to the entry when it is ready
    if (sameTab && !rebuild) {
      _scrollToEntry();
      return;
    }

    const token = ++renderToken;
    loading.show();
    try {
      const html = await _guide.buildFeaturePage(tab);
      if (token === renderToken)
        setIframeContent(frame, html);
    } catch (error) {
      console.error('[FeatureGuideModal]: page could not be built', error);
      if (token === renderToken)
        loading.hide();
    }
  };

  const openEntry = id => {
    const target = _guide.FEATURE_TABS.find(item => item.entries.some(entry => entry.id === id));
    if (target)
      openPage(target, id);
  };

  const _updateCurrentEntry = () => {
    const page = frame.contentDocument;
    if (results || !page || performance.now() < spyPausedUntil)
      return;
    const passed = [...page.querySelectorAll('.feature')].filter(section => section.getBoundingClientRect().top <= SPY_OFFSET);
    const current = tab.entries[passed.length - 1]?.id ?? null;
    if (current === entryId)
      return;
    entryId = current;
    _markActive(entryId);
  };

  /** Marks the words of the search in the page (CSS Custom Highlight API: the HTML stays as it is). */
  const highlightWords = () => {
    const view = frame.contentWindow;
    const page = frame.contentDocument;
    if (!view?.CSS?.highlights || !page?.body)
      return;
    view.CSS.highlights.delete(HIGHLIGHT_NAME);
    const words = results ? _guide.getSearchWords(search.value).filter(word => word.length > 1) : [];
    if (!words.length)
      return;

    const ranges = [];
    const walker = page.createTreeWalker(page.body, view.NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = _guide.foldText(node.data);
      for (const word of words) {
        for (let i = text.indexOf(word); i !== -1; i = text.indexOf(word, i + word.length)) {
          const range = page.createRange();
          range.setStart(node, i);
          range.setEnd(node, i + word.length);
          ranges.push(range);
        }
      }
    }
    view.CSS.highlights.set(HIGHLIGHT_NAME, new view.Highlight(...ranges));
  };

  frame.addEventListener('load', () => {
    const page = frame.contentDocument;
    if (!tab || !page?.querySelector('.feature'))
      return;
    loading.hide();
    _scrollToEntry();
    highlightWords();
    page.addEventListener('scroll', _updateCurrentEntry, { capture: true, passive: true });
    page.addEventListener('click', event => {
      // links to other entries; [toc] and footnotes of an example are handled by the page itself
      const link = event.target.closest('a[href^="#"]:not([data-toc-target])');
      if (!link)
        return;
      event.preventDefault();
      event.stopPropagation();
      openEntry(link.getAttribute('href').slice(1));
    }, true);
  });

  // ─── Events ────────────────────────────────────────────────────────────────

  list.addEventListener('click', event => {
    const row = event.target.closest('[data-tab], [data-entry]');
    if (!row)
      return;
    if (row.dataset.entry) {
      if (results)
        selected = results.findIndex(result => result.entry.id === row.dataset.entry);
      openEntry(row.dataset.entry);
      return;
    }
    const clicked = _guide.FEATURE_TABS.find(item => item.id === row.dataset.tab);
    if (clicked !== tab) {
      openPage(clicked);
      return;
    }
    expanded = !expanded;
    renderList();
    if (expanded)
      _revealChapter();
  });

  const updateSearch = () => {
    if (!_guide)
      return;
    results = search.value.trim() ? _guide.searchFeatures(index, search.value) : null;
    selected = 0;
    renderList();
    if (results)
      list.scrollTop = 0;
    highlightPage();
  };
  const highlightPage = debounce(highlightWords, 150);
  search.addEventListener('input', updateSearch);

  search.addEventListener('keydown', event => {
    if (!results)
      return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp')
      selectResult(selected + (event.key === 'ArrowDown' ? 1 : -1));
    else if (event.key === 'Enter' && results.length)
      openEntry(results[selected].entry.id);
    else
      return;
    event.preventDefault();
  });

  eventBus.on('show:modal:features', async () => {
    if (isModalOpen(modal))
      return;
    openModal(modal);
    search.value = '';
    search.focus();
    if (!_guide) {
      loading.show();
      await _loadGuide();
    }
    // new on every opening: keys and colors can have changed
    index = _guide.buildFeatureIndex(_guide.FEATURE_TABS);
    updateSearch();
    openPage(tab ?? _guide.FEATURE_TABS[0], entryId, { rebuild: true });
  });

  eventBus.on('state:change:isDarkMode', () => {
    if (isModalOpen(modal) && tab)
      openPage(tab, entryId, { rebuild: true });
  });

  return modal;
}
