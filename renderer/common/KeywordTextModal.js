import { buildStandardModal, openModal, closeModal } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { t } from '@core/i18n/I18n.js';
import { escapeHTML } from '@common/Common.js';

const tx = (key, vars) => escapeHTML(t(`languageEditor.keywordText.${key}`, vars));
const DEFAULT_SEPARATOR = '\\n';

/**
 * '\n' / '\t' in the separator field stand for a line break / tab, everything else is literal.
 * @param {string} raw
 * @returns {string}
 */
function _decodeSeparator(raw) {
  return raw.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
}

/**
 * Splits text at the separator: trimmed, without empty words and duplicates.
 * @param {string} text
 * @param {string} separator - decoded
 * @returns {{ words: string[], duplicates: number }}
 */
export function splitKeywords(text, separator) {
  const parts = separator ? text.split(separator) : [text];
  const seen = new Set();
  const words = [];
  let duplicates = 0;
  for (const part of parts) {
    const word = part.trim();
    if (!word)
      continue;
    if (seen.has(word)) {
      duplicates++;
      continue;
    }
    seen.add(word);
    words.push(word);
  }
  return { words, duplicates };
}

/**
 * Modal to edit a keyword list as text with a custom separator.
 * Changing the separator rewrites the text with the new one; "Apply" splits the text.
 */
export class KeywordTextModal {

  /**
   * @param {string} overlayId
   * @param {{ title?: string }} [options]
   */
  constructor(overlayId, { title } = {}) {
    this._onApply = null;
    this._modal = buildStandardModal(overlayId, {
      title: title ?? t('languageEditor.keywordText.title'),
      wide: 'm',
      primaryLabel: t('languageEditor.keywordText.apply'),
      bodyHTML: `
        <div class="form-top-row">
          <label class="form-label" for="${overlayId}-separator">${tx('separator')}</label>
          <input class="form-input keyword-text__separator" id="${overlayId}-separator" data-keyword-separator type="text" spellcheck="false" autocomplete="off">
        </div>
        <p class="text-muted keyword-text__hint">${tx('separatorHint')}</p>
        <textarea class="form-input keyword-text__area" data-keyword-text spellcheck="false" autocomplete="off" wrap="soft"></textarea>
        <span class="text-muted keyword-text__count" data-keyword-count></span>`,
      onPrimary: () => this._apply(),
    });

    this._separatorInput = this._modal.querySelector('[data-keyword-separator]');
    this._textArea = this._modal.querySelector('[data-keyword-text]');
    this._countEl = this._modal.querySelector('[data-keyword-count]');

    // the text is rewritten with the new separator (split with the old one)
    this._separatorInput.addEventListener('input', () => {
      const next = _decodeSeparator(this._separatorInput.value);
      if (!next)
        return; // keep the text until there is a separator
      const { words } = splitKeywords(this._textArea.value, this._separator);
      this._separator = next;
      this._textArea.value = words.join(this._separator);
      this._updateCount();
    });
    this._textArea.addEventListener('input', () => this._updateCount());
  }

  /**
   * @param {string[]} words
   * @param {(words: string[]) => void} onApply
   */
  open(words, onApply) {
    this._onApply = onApply;
    this._separatorInput.value = DEFAULT_SEPARATOR;
    this._separator = _decodeSeparator(DEFAULT_SEPARATOR);
    this._textArea.value = words.join(this._separator);
    this._updateCount();
    openModal(this._modal);
    this._textArea.focus();
  }

  destroy() {
    this._modal.remove();
  }


  _updateCount() {
    const { words, duplicates } = splitKeywords(this._textArea.value, this._separator);
    this._countEl.textContent = duplicates
      ? t('languageEditor.keywordText.countWithDuplicates', { count: words.length, duplicates })
      : t('languageEditor.keywordText.count', { count: words.length });
  }

  _apply() {
    const separator = _decodeSeparator(this._separatorInput.value);
    if (!separator) {
      eventBus.emit('toast:show', { message: t('languageEditor.keywordText.noSeparator'), type: 'error' });
      return;
    }
    const { words, duplicates } = splitKeywords(this._textArea.value, separator);
    closeModal(this._modal);
    this._onApply?.(words);
    if (duplicates)
      eventBus.emit('toast:show', { message: t('languageEditor.keywordText.duplicatesRemoved', { count: duplicates }), type: 'info' });
  }
}
