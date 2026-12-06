import { setStyleSheet } from '@core/ScopedCss.js';
import { getProjectTags } from '@data/TagManager.js';
import { normalizeTagName } from '@core/tags/TagExpression.js';

/**
 * Colors of the project tags in the app UI.
 *
 * Every element with `data-tag="<lower-cased name>"` gets `--tag-color` set to the tag's own
 * color (rules in a blob stylesheet: the CSP forbids inline styles). Tags without own color
 * have no rule, CSS falls back to the default tag color, e.g.
 *   color: var(--tag-color, var(--editor-color-tag));
 */

const STYLE_SHEET_ID = 'tag-colors';
let _css = null;

/**
 * Writes the color rules for the tags of a project (null removes them).
 * @param {Object|null} project
 */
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
