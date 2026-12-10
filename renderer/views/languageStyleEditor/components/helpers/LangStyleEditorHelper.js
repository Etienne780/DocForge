import { getOpenProject } from '@data/ProjectManager.js';
import { getCurrentTheme, getFallbackTheme, getDocThemes, getPresetDocThemes, findDocTheme, getThemeValue } from '@data/DocThemeManager.js';
import { TokenType, findHighlightStyle, findSyntaxDefinition } from '@data/SyntaxDefinitionManager.js';

/**
 * Events between the parts of the style editor (all on the eventBus):
 * - select:      Selection   emitted by anyone, the view keeps it
 * - selected:    Selection   the view tells the current selection (after select / undo / delete)
 * - tokenPicked: { tokenType, stateId, ruleId, customId, text }  a token was clicked in the preview (the view selects what colors it)
 * - stats:       { typeCounts }  token type -> count in the preview text
 * - background:  {}          the preview background changed (header)
 *
 * Selection: { kind: 'type', tokenType } | { kind: 'state', stateId, tokenType } | { kind: 'rule', stateId, ruleId }
 *   | { kind: 'custom', customId } (own pattern of the style)
 */
export const LANG_STYLE_EDITOR_EVENTS = Object.freeze({
  select:      'languageStyleEditor:select',
  selected:    'languageStyleEditor:selected',
  tokenPicked: 'languageStyleEditor:tokenPicked',
  stats:       'languageStyleEditor:stats',
  background:  'languageStyleEditor:background',
});

/** Look of a token type without an own token style and without "other". */
export const DEFAULT_TOKEN_COLOR = '#d4d4d4';

/** The live style (built-in styles too); look it up again after every change, undo replaces objects. */
export function getEditedStyle(styleId) {
  return findHighlightStyle(getOpenProject(), styleId);
}

/** @returns {boolean} true for a built-in style (read only) */
export function isStyleReadOnly(styleId) {
  return !(getOpenProject()?.languagesStyles ?? []).some(style => style.id === styleId);
}

/** The language of the style (custom or built-in), null if it is gone. */
export function getStyleLanguage(style) {
  return style ? findSyntaxDefinition(style.langId, getOpenProject()?.languages ?? []) : null;
}

// ─── Memory ───────────────────────────────────────────────────────────────────

/**
 * What the editor keeps per project + style while the app runs: an undo builds the view again.
 * Nothing of it is saved.
 * @type {Map<string, { exampleId: string|null|undefined, texts: Object<string, string>, theme: { id: string, preset: boolean }|null, customBackground: string|null, selection: Object|null, picked: Object|null, typeCounts: Object<string, number>, otherOpen: boolean, advancedOpen: boolean, advancedHeight: number|null }>}
 */
const _memory = new Map();

export function getEditorMemory(styleId) {
  const key = `${getOpenProject()?.id ?? ''}:${styleId}`;
  if (!_memory.has(key)) {
    _memory.set(key, {
      exampleId: undefined, // undefined: not chosen yet (the card example)
      texts: {},            // edited example texts by example id ('' without example)
      theme: null,          // null: the active theme of the project
      customBackground: null,
      selection: null,
      picked: null,
      typeCounts: {},       // token type -> count in the preview text
      otherOpen: false,     // groups of the list
      advancedOpen: false,
      advancedHeight: null,
    });
  }
  return _memory.get(key);
}

// ─── Looks ────────────────────────────────────────────────────────────────────

/**
 * Look of a token type: its token style, else the one of "other".
 * @returns {{ color: string, bold: boolean, italic: boolean, underline: boolean, inherited: boolean }}
 */
export function getTypeLook(style, tokenType) {
  const own = style?.tokenStyles?.find(ts => ts.tokenType === tokenType);
  if (own)
    return { ...own, inherited: false };
  const other = style?.tokenStyles?.find(ts => ts.tokenType === TokenType.OTHER);
  return { color: other?.color ?? DEFAULT_TOKEN_COLOR, bold: !!other?.bold, italic: !!other?.italic, underline: !!other?.underline, inherited: true };
}

export function findStateEntry(style, stateId, tokenType) {
  return style?.stateTokenStyles?.find(s => s.stateId === stateId && s.tokenType === tokenType) ?? null;
}

export function findRuleEntry(style, stateId, ruleId) {
  return style?.overrides?.find(o => o.stateId === stateId && o.ruleId === ruleId) ?? null;
}

export function findCustomRule(style, customId) {
  return style?.customRules?.find(r => r.id === customId) ?? null;
}

/**
 * What colors a token, in the order of the highlighter: custom rule > rule > state > type.
 * customId: the custom rule the highlighter matched (data-c of the preview span).
 * @returns {{ selection: Object, look: Object }}
 */
export function resolveTokenLook(style, { tokenType, stateId, ruleId, customId = null }) {
  const custom = customId ? findCustomRule(style, customId) : null;
  if (custom)
    return { selection: { kind: 'custom', customId }, look: custom };
  const rule = ruleId ? findRuleEntry(style, stateId, ruleId) : null;
  if (rule)
    return { selection: { kind: 'rule', stateId, ruleId }, look: rule.style };
  const state = findStateEntry(style, stateId, tokenType);
  if (state)
    return { selection: { kind: 'state', stateId, tokenType }, look: state };
  return { selection: { kind: 'type', tokenType }, look: getTypeLook(style, tokenType) };
}

/** @returns {Object|null} look of a selection, null if its entry is gone */
export function getSelectionLook(style, selection) {
  switch (selection?.kind) {
    case 'type':  return getTypeLook(style, selection.tokenType);
    case 'state': return findStateEntry(style, selection.stateId, selection.tokenType);
    case 'rule':  return findRuleEntry(style, selection.stateId, selection.ruleId)?.style ?? null;
    case 'custom': return findCustomRule(style, selection.customId);
    default:      return null;
  }
}

export function selectionKey(selection) {
  if (!selection)
    return '';
  return [selection.kind, selection.tokenType ?? '', selection.stateId ?? '', selection.ruleId ?? '', selection.customId ?? ''].join('|');
}

/** Selector of the preview token spans a selection colors (data of the annotate mode). */
export function getMarkSelector(selection) {
  const attr = (name, value) => `[data-${name}="${CSS.escape(value ?? '')}"]`;
  switch (selection?.kind) {
    case 'type':  return attr('t', selection.tokenType);
    case 'state': return attr('s', selection.stateId) + attr('t', selection.tokenType);
    case 'rule':  return attr('s', selection.stateId) + attr('r', selection.ruleId);
    case 'custom': return attr('c', selection.customId);
    default:      return null;
  }
}

/** Colors of the style for the palette of the color picker (each once). */
export function getStylePalette(style) {
  const seen = new Map();
  const add = (color, name) => {
    if (color && !seen.has(color.toLowerCase()))
      seen.set(color.toLowerCase(), { color, name });
  };
  style?.tokenStyles?.forEach(ts => add(ts.color, ts.tokenType));
  style?.stateTokenStyles?.forEach(s => add(s.color, s.tokenType));
  style?.overrides?.forEach(o => add(o.style?.color, o.style?.tokenType));
  style?.customRules?.forEach(r => add(r.color, r.tokenType ?? ''));
  return [...seen.values()];
}

// ─── Preview background ───────────────────────────────────────────────────────

/** The doc theme the preview takes its code colors from. */
export function getPreviewTheme(memory) {
  const project = getOpenProject();
  if (memory.theme) {
    const list = memory.theme.preset ? getPresetDocThemes() : getDocThemes(project);
    const theme = findDocTheme(memory.theme.id, list);
    if (theme)
      return theme;
  }
  return getCurrentTheme(project) ?? getFallbackTheme();
}

/**
 * Code background and text color of the preview: the theme's, the background can be
 * replaced by an own color while the editor is open.
 * @returns {{ background: string|null, text: string|null }}
 */
export function getPreviewColors(memory) {
  const theme = getPreviewTheme(memory);
  return {
    background: memory.customBackground ?? getThemeValue(theme, 'code-background') ?? null,
    text: getThemeValue(theme, 'code-text') ?? null,
  };
}

// ─── Custom rules ─────────────────────────────────────────────────────────────

/** Short text of a custom rule's pattern for the list. */
export function describeCustomRulePattern(rule) {
  if (rule?.patternType === 'regex')
    return rule.pattern ? `/${rule.pattern}/` : '';
  const words = Array.isArray(rule?.pattern) ? rule.pattern : [];
  return words.join(', ');
}

/** @returns {string|null} error of a regex pattern (like the highlighter builds it), null if fine */
export function checkCustomRuleRegex(pattern, caseInsensitive) {
  try {
    new RegExp(`^(?:${pattern})$`, caseInsensitive ? 'i' : '');
    return null;
  } catch (error) {
    return error.message;
  }
}
