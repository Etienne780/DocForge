// ─── Callouts (> [!NOTE] Title) ─────────────────────────────────────────────────
// A quote whose first line is `[!TYPE]` (like GitHub, upper or lower case) is a box with
// an icon and a title. Text behind the type replaces the default title.

const _icon = paths => '<svg class="callout__icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"'
  + ` stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

/** Default titles are always English, so a document looks the same in every app language. */
export const CALLOUT_TYPES = Object.freeze({
  note:      { title: 'Note',      icon: _icon('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>') },
  tip:       { title: 'Tip',       icon: _icon('<path d="M9 18h6"/><path d="M10 21h4"/><path d="M8.5 14.5a6 6 0 1 1 7 0c-.6.5-1 1.2-1 2v.5h-5v-.5c0-.8-.4-1.5-1-2z"/>') },
  important: { title: 'Important', icon: _icon('<path d="M4 4h16v13h-7l-4 4v-4H4z"/><path d="M12 7.5v3.5"/><path d="M12 14h.01"/>') },
  warning:   { title: 'Warning',   icon: _icon('<path d="M12 4L2.5 20h19z"/><path d="M12 10v4"/><path d="M12 17h.01"/>') },
  caution:   { title: 'Caution',   icon: _icon('<path d="M8.3 3h7.4L21 8.3v7.4L15.7 21H8.3L3 15.7V8.3z"/><path d="M12 8v4.5"/><path d="M12 16h.01"/>') },
});

/** First line of the quote content: type, title. */
export const CALLOUT_LINE_REGEX = new RegExp(`^\\[!(${Object.keys(CALLOUT_TYPES).join('|')})\\](?:[ \\t]+(.*))?$`, 'i');
export const CALLOUT_CLOSE_HTML = '</div>';

/**
 * @param {string} line - first line of a quote (HTML-escaped)
 * @returns {{ open: string, title: string }|null} null if it is no callout. Both are their own segments,
 *   the title is formatted by the inline transforms.
 */
export function buildCalloutHead(line) {
  const match = line.match(CALLOUT_LINE_REGEX);
  if (!match)
    return null;

  const type = match[1].toLowerCase();
  const { title, icon } = CALLOUT_TYPES[type];
  return {
    open: `<div class="callout callout--${type}" role="note">`,
    title: `<div class="callout__title">${icon}<span>${match[2]?.trim() || title}</span></div>`,
  };
}
