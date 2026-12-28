import { setStyleSheet } from '@core/ScopedCss.js';
import { getProjectTags } from '@data/TagManager.js';
import { normalizeTagName } from '@core/tags/TagExpression.js';

// `[data-tag="<name>"]` gets `--tag-color` for tags with own color (blob stylesheet, CSP).
// Use: color: var(--tag-color, var(--editor-color-tag));

const STYLE_SHEET_ID = 'tag-colors';
let _css = null;

/** @param {Object|null} project - null removes the rules */
export function applyTagColors(project) {
  const css = getProjectTags(project)
    .filter(tag => tag.color)
    .map(tag => `[data-tag="${normalizeTagName(tag.name)}"] { --tag-color: ${tag.color}; }`)
    .join('\n');

  if (css === _css)
    return;
  _css = css;
  setStyleSheet(STYLE_SHEET_ID, css);
}
