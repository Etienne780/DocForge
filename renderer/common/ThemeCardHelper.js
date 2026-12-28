import { syntaxHighlighter } from '@core/syntaxHighlighter/SyntaxHighlighter.js';
import { getThemeValue } from '@data/DocThemeManager.js';
import { getHighlightStylesForLang, getBuiltInLanguageOverlaps, getPreviewExampleCode } from '@data/SyntaxDefinitionManager.js';
import { darkenColor, escapeHTML, getMatchScore, sortBy, SORT_ACTION_MAP } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';

export function sortCardList(cards, action) {
  const config = SORT_ACTION_MAP[action];
  return config ? sortBy(cards, config) : cards;
}

export function createThemeCard({ dataSet = null, data, bodyHTML = '', footerHTML = '', extraClass = '' }) {
  const dataSetHTML = dataSet ? `data-${dataSet}="${data}"` : '';
  return `
  <div class="theme-cards ${extraClass}" ${dataSetHTML}>
    <div class="theme-cards_body">${bodyHTML}</div>
    <div class="theme-cards_footer">${footerHTML}</div>
  </div>`;
}

/**
 * Card body
 * Six color swatches side by side.
 * Colors are written to data-color attributes and applied via applyThemeCardColors().
 */
export function buildDocThemeCardBody(docTheme) {
  const keys = [
    'background',
    'background-surface',
    'background-elevated',
    'text-primary',
    'accent',
    'code-background',
  ];
  
  let replaceColor = '#ffffff';
  const swatches = keys
    .map(k => {
      let color = _safeColor(
        getThemeValue(docTheme, k), 
        darkenColor(replaceColor, 0.2)
      );

      replaceColor = color;
      return `<div class="theme-cards_swatch" data-color="${color}"></div>`;
    })
    .join('');
 
  return `<div class="theme-cards_palette">${swatches}</div>`;
}
 
/**
 * Card footer
 * Accent dot + name + "⋯", then "use theme" / "active" + built-in tag (like the language / style cards).
 * Accent color written to data-accent, applied via applyThemeCardColors().
 * The "⋯" menu is appended to .theme-cards_footer-actions by the caller.
 */
export function buildDocThemeCardFooter(docTheme, { isActive = false } = {}) {
  const accent = getThemeValue(docTheme, 'accent') ?? '#3ddc84';
  const builtIn = docTheme.builtIn ? `<span class="form-tag form-tag--small">${escapeHTML(t('common.builtIn'))}</span>` : '';

  const activateBtn = isActive
    ? `<span class="theme-cards_active-badge">${escapeHTML(t('common.themeCard.active'))}</span>`
    : `<button class="button button--tiny" data-activate-theme="${docTheme.id}">${escapeHTML(t('common.themeCard.useTheme'))}</button>`;

  return `
    <div class="theme-cards_footer-inner">
      <div class="theme-cards_footer-row">
        <span class="theme-cards_accent-dot" data-accent="${accent}"></span>
        <span class="theme-cards_name">${escapeHTML(docTheme.name)}</span>
        <div class="theme-cards_footer-actions"></div>
      </div>
      <div class="theme-cards_tags">
        ${activateBtn}
        ${builtIn}
      </div>
    </div>
  `;
}

function _safeColor(value, fallback) {
  if (!value || typeof value !== 'string')
    return fallback;

  return value;
}
 
/**
 * After inserting card HTML into the DOM, call this to apply
 * the theme colors from data-attributes to backgroundColor.
 * This avoids inline styles (CSP) while still allowing dynamic colors.
 * 
 * @param {HTMLElement} container - the element containing the rendered cards
 */
export function applyDocThemeCardColors(container) {
  container.querySelectorAll('.theme-cards_swatch[data-color]').forEach(el => {
    el.style.backgroundColor = el.dataset.color;
  });
 
  container.querySelectorAll('.theme-cards_accent-dot[data-accent]').forEach(el => {
    el.style.backgroundColor = el.dataset.accent;
  });
}

/**
 * Card body
 * Six color swatches side by side.
 * Colors are written to data-color attributes and applied via applyThemeCardColors().
 */
export async function buildLanguageCardBody(project, lang, styleId = undefined) {
  const VISIBLE_LINES = 3;
  // only strip surrounding newlines: spaces/tabs are the code itself in
  // languages like Whitespace
  const fullCode = getPreviewExampleCode(lang).replace(/^\n+|\n+$/g, '') || t('common.themeCard.noExample');
  const code = fullCode.split('\n').slice(0, VISIBLE_LINES).join('\n');
  let codeHTML = `<pre><code>${escapeHTML(code)}</code></pre>`;

  // without a given style: the first style of the language
  const shownStyleId = styleId ?? getHighlightStylesForLang(project, lang.id)[0]?.id;
  if (shownStyleId) {
    try {
      const { html } = await syntaxHighlighter.highlightTextAsHTML({
        project, langId: lang.id, styleId: shownStyleId, text: code,
      });
      codeHTML = html;
    } catch (err) {
      console.warn(`Highlighting failed for language card '${lang.name}':`, err);
    }
  }

  return `<div class="theme-cards_code">${codeHTML}</div>`;
}

/**
 * Card footer
 * Name + "⋯", then rule count + tags (built-in, overrides built-in).
 * The "⋯" menu is appended to .theme-cards_footer-actions by the caller.
 */
export function buildLanguageCardFooter(lang, searchQuery) {
  const ruleCount = lang.states?.reduce((acc, a) => acc + (a.rules?.length ?? 0), 0) ?? 0;
  const ruleLabel = t('common.themeCard.ruleCount', { count: ruleCount });

  const builtIn = lang.builtIn ? `<span class="form-tag form-tag--small">${escapeHTML(t('common.builtIn'))}</span>` : '';

  const overlaps = lang.builtIn ? [] : getBuiltInLanguageOverlaps(lang.name, lang.aliases);
  const overlapTitle = overlaps
    .map(o => t('common.themeCard.overrides', { name: o.lang.name, matches: o.matches.join(', ') }))
    .join('\n');
  const overlapTag = overlaps.length
    ? `<span class="form-tag form-tag--small form-tag--warning" title="${escapeHTML(overlapTitle)}">${escapeHTML(t('common.themeCard.overridesTag'))}</span>`
    : '';

  return `
    <div class="theme-cards_footer-inner">
      <div class="theme-cards_footer-row">
        <span class="theme-cards_name">${escapeHTML(lang.name)}</span>
        <div class="theme-cards_footer-actions"></div>
      </div>
      <div class="theme-cards_tags">
        <span class="theme-cards_meta">${escapeHTML(ruleLabel)}</span>
        ${builtIn}
        ${overlapTag}
      </div>
    </div>
  `;
}

/**
 * Footer of a language style card: name + "⋯", then language + built-in tag.
 * The "⋯" menu is appended to .theme-cards_footer-actions by the caller.
 */
export function buildLanguageStyleCardFooter(style, builtIn, langName) {
  const builtInTag = builtIn ? `<span class="form-tag form-tag--small">${escapeHTML(t('common.builtIn'))}</span>` : '';
  return `
    <div class="theme-cards_footer-inner">
      <div class="theme-cards_footer-row">
        <span class="theme-cards_name">${escapeHTML(style.name)}</span>
        <div class="theme-cards_footer-actions"></div>
      </div>
      <div class="theme-cards_tags">
        <span class="theme-cards_meta">${escapeHTML(langName)}</span>
        ${builtInTag}
      </div>
    </div>
  `;
}

/**
 * Returns the top matching aliases sorted by relevance.
 *
 * Ranking:
 * 1. exact match
 * 2. prefix match
 * 3. includes match
 * 4. alphabetical fallback
 *
 * @param {string[]} nameAliases
 * @param {string} query
 * @param {number} limit
 * @returns {string[]}
 */
function _getTopMatchingLangAliases(nameAliases, query, limit = 3) {
  if (!Array.isArray(nameAliases) || nameAliases.length === 0)
    return [];

  const q = query?.toLowerCase() || '';

  return nameAliases
    .filter(alias => {
      if (!q)
        return true;

      return alias.toLowerCase().includes(q);
    })
    .toSorted((a, b) => {
      const scoreA = getMatchScore(a, q);
      const scoreB = getMatchScore(b, q);

      if (scoreA !== scoreB)
        return scoreB - scoreA;

      return a.localeCompare(b);
    })
    .slice(0, limit);
}