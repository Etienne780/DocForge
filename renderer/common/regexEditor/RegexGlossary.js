import { t } from '@core/i18n/I18n.js';
import { eventBus } from '@core/EventBus.js';
import { escapeHTML } from '@common/Common.js';
import { buildSearchFieldHTML } from '@common/SearchField.js';
import { getCopyIcon, getXIcon } from '@ui/Icon.js';
import { findMatches, splitLines } from './RegexMatcher.js';
import { REGEX_GLOSSARY } from './RegexGlossaryData.js';

const tr = (key, vars) => t(`regexGlossary.${key}`, vars);
const tx = (key, vars) => escapeHTML(tr(key, vars));

/** with this many hits or fewer a search opens the entries */
const OPEN_ON_SEARCH = 3;

/**
 * RegexGlossary - searchable glossary of the regex syntax in a column of the regex editor:
 * per entry the token, a title, what it does and when to use it, two examples (matches marked
 * with the real engine, line by line like the editor, pattern copyable) and, where it differs,
 * how the syntax highlighter handles it. Entries are <details> (click opens them); a search over
 * token, texts and example patterns opens the hits when there are only a few.
 */
export class RegexGlossary {
  /**
   * @param {HTMLElement} element - the column
   * @param {Object} options
   * @param {() => void} options.onClose
   */
  constructor(element, { onClose }) {
    this._element = element;
    element.innerHTML = `
      <div class="regex-glossary__head">
        <span class="section-title regex-glossary__title">${tx('title')}</span>
        <button type="button" class="icon-button icon-button--small" data-glossary-close title="${tx('close')}" aria-label="${tx('close')}">${getXIcon()}</button>
      </div>
      ${buildSearchFieldHTML({ placeholder: tr('search'), className: 'search-wrapper--flush', attributes: 'data-glossary-search' })}
      <div class="regex-glossary__list" data-glossary-list>${this._listHTML()}</div>
      <p class="list-message hidden" data-glossary-empty>${tx('empty')}</p>`;

    this._search = element.querySelector('[data-glossary-search]');
    this._entries = [...element.querySelectorAll('[data-entry]')].map(node => ({
      node,
      haystack: _haystack(node.dataset.entry),
    }));

    this._search.addEventListener('input', () => this._filter());
    element.querySelector('[data-glossary-close]').addEventListener('click', onClose);
    element.addEventListener('click', event => {
      const copy = event.target.closest('[data-copy]');
      if (copy)
        this._copy(copy.dataset.copy);
    });
  }

  focusSearch() {
    this._search.focus();
    this._search.select();
  }

  // ─── Markup ───────────────────────────────────────────────────────────────

  _listHTML() {
    return REGEX_GLOSSARY.map(({ category, entries }) => `
      <section class="regex-glossary__category" data-category>
        <h4 class="section-label regex-glossary__category-title">${tx(`categories.${category}`)}</h4>
        ${entries.map(entry => this._entryHTML(entry)).join('')}
      </section>`).join('');
  }

  _entryHTML(entry) {
    const key = `entries.${entry.id}`;
    const hl = entry.hl
      ? `<p class="regex-glossary__hl"><span class="regex-glossary__hl-label">${tx('highlighter')}</span> ${tx(`${key}.hl`)}</p>`
      : '';
    const examples = entry.examples.map((example, index) => this._exampleHTML(example, tr(`${key}.ex${index + 1}`))).join('');
    return `
      <details class="regex-glossary__entry" data-entry="${escapeHTML(entry.id)}">
        <summary class="regex-glossary__summary">
          <code class="regex-glossary__token">${escapeHTML(entry.token)}</code>
          <span class="regex-glossary__entry-title">${tx(`${key}.title`)}</span>
        </summary>
        <div class="regex-glossary__body">
          <p class="regex-glossary__text">${tx(`${key}.text`)}</p>
          ${hl}
          ${examples}
        </div>
      </details>`;
  }

  _exampleHTML({ pattern, text, flags = '' }, note) {
    const { ok, matches } = findMatches(pattern, text, { caseInsensitive: flags.includes('i') });
    const lines = splitLines(text);
    const sample = lines.map((line, lineIndex) =>
      `<div class="regex-glossary__sample-line">${_markLine(line, ok ? matches.filter(m => m.line === lineIndex) : [])}</div>`).join('');
    return `
      <div class="regex-glossary__example">
        <div class="regex-glossary__example-head">
          <code class="regex-glossary__pattern">/${escapeHTML(pattern)}/${escapeHTML(flags)}</code>
          <button type="button" class="icon-button icon-button--small" data-copy="${escapeHTML(pattern)}" title="${tx('copy')}" aria-label="${tx('copy')}">${getCopyIcon()}</button>
        </div>
        <div class="regex-glossary__sample">${sample}</div>
        <p class="regex-glossary__note">${escapeHTML(note)}${ok && !matches.length ? ` <span class="regex-glossary__no-match">(${tx('noMatch')})</span>` : ''}</p>
      </div>`;
  }

  // ─── Search ───────────────────────────────────────────────────────────────

  _filter() {
    const words = this._search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let hits = 0;
    for (const entry of this._entries) {
      const match = words.every(word => entry.haystack.includes(word));
      entry.node.classList.toggle('hidden', !match);
      if (match)
        hits++;
    }
    for (const category of this._element.querySelectorAll('[data-category]'))
      category.classList.toggle('hidden', !category.querySelector('[data-entry]:not(.hidden)'));

    // few hits: open them, else (and without a search) back to closed
    const open = words.length > 0 && hits <= OPEN_ON_SEARCH;
    for (const entry of this._entries)
      entry.node.open = open && !entry.node.classList.contains('hidden');
    this._element.querySelector('[data-glossary-empty]').classList.toggle('hidden', hits > 0);
  }

  _copy(text) {
    navigator.clipboard?.writeText(text)
      .then(() => eventBus.emit('toast:show', { message: tr('copied'), type: 'success' }))
      .catch(() => {});
  }
}

/** all searchable text of an entry, lower case: token, texts of the current language, example patterns */
function _haystack(id) {
  const entry = REGEX_GLOSSARY.flatMap(group => group.entries).find(e => e.id === id);
  const key = `entries.${id}`;
  const parts = [entry.token, tr(`${key}.title`), tr(`${key}.text`), tr(`${key}.ex1`), tr(`${key}.ex2`)];
  if (entry.hl)
    parts.push(tr(`${key}.hl`));
  entry.examples.forEach(example => parts.push(example.pattern));
  return parts.join(' ').toLowerCase();
}

/** a line of an example with its matches marked (alternating), an empty match as a bar */
function _markLine(line, matches) {
  let html = '';
  let pos = 0;
  matches.forEach((match, index) => {
    if (match.start < pos)
      return;
    html += escapeHTML(line.slice(pos, match.start));
    const classes = `regex-editor__mark${index % 2 ? ' is-odd' : ''}`;
    html += match.end > match.start
      ? `<span class="${classes}">${escapeHTML(line.slice(match.start, match.end))}</span>`
      : `<span class="${classes} regex-editor__mark--empty"></span>`;
    pos = match.end;
  });
  return html + escapeHTML(line.slice(pos)) || '&nbsp;';
}
