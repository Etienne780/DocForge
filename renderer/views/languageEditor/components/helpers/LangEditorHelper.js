import { state } from '@core/State.js';
import { t } from '@core/i18n/I18n.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { ResolveProjectTheme } from '@data/DocThemeManager.js';
import {
  TokenType,
  RuleType,
  findSyntaxDefinition,
  findSyntaxState,
  findHighlightStyle,
  getHighlightStylesForLang,
  getCustomTokenTypes,
  addHighlightStyle,
  duplicateHighlightStyle,
} from '@data/SyntaxDefinitionManager.js';
import { getFreeName } from '@common/Common.js';
import { eventBus } from '@core/EventBus.js';
import { validateName, VALIDATION_TYPE } from '@common/Validations.js';

/**
 * Events between the parts of the language editor (all on the eventBus):
 * - select:       { stateId, ruleId }  ruleId null = the state itself; emitted by anyone, the view keeps it
 * - selected:     { stateId, ruleId }  the view tells the current selection (after select / undo / delete)
 * - focusName:    {}                   the properties panel focuses its name input (the tree renames inline)
 * - previewStyle: { styleId }          the preview style changed (header, colors drawer copy)
 * - previewStats: { ruleHits }         matches per rule id in the preview example (tree counts)
 * - debug:        { active, ruleId }   debugger of the preview: on / off and the rule of the current step
 * - debugRunToRule: {}                 run the debugger to the next match of the selected rule (properties panel)
 */
export const LANG_EDITOR_EVENTS = Object.freeze({
  select:         'languageEditor:select',
  selected:       'languageEditor:selected',
  focusName:      'languageEditor:focusName',
  previewStyle:   'languageEditor:previewStyle',
  previewStats:   'languageEditor:previewStats',
  debug:          'languageEditor:debug',
  debugRunToRule: 'languageEditor:debugRunToRule',
});

/**
 * The state a rule belongs to (a token's state can be another one through an include).
 * @param {Object} lang
 * @param {string} ruleId
 * @returns {Object|null}
 */
export function findRuleOwnerState(lang, ruleId) {
  return lang?.states?.find(state => state.rules.some(rule => rule.id === ruleId)) ?? null;
}

/**
 * The live language of the open project (always look it up again: undo replaces
 * nested objects in place, but a deleted language is gone).
 * @param {string} langId
 * @returns {Object|null}
 */
export function getEditedLanguage(langId) {
  return findSyntaxDefinition(langId, getOpenProject()?.languages ?? []);
}

// ─── Rule display ─────────────────────────────────────────────────────────────

/**
 * @param {Object} rule
 * @returns {{ text: string, modifier: string, title: string }}
 */
export function getRuleBadge(rule) {
  switch (rule?.type) {
    case RuleType.BEGIN_END: return { text: 'B/E', modifier: 'begin-end', title: t('languageEditor.ruleType.beginEnd') };
    case RuleType.INCLUDE:   return { text: 'INC', modifier: 'include',   title: t('languageEditor.ruleType.include') };
    default:                 return { text: 'M',   modifier: 'match',     title: t('languageEditor.ruleType.match') };
  }
}

/**
 * Name of a state for display ('—' for a missing one).
 * @param {Object} lang
 * @param {string|null} stateId
 * @returns {string}
 */
export function getStateName(lang, stateId) {
  return findSyntaxState(lang, stateId)?.name ?? t('languageEditor.none');
}

// ─── Preview style ────────────────────────────────────────────────────────────

function _previewStyleKey(project, langId) {
  return `${project?.id ?? ''}:${langId}`;
}

/**
 * Style of the language editor preview: the stored choice of this project + language,
 * else the style of the active doc theme, else the first style of the language.
 * @param {Object} project
 * @param {Object} lang
 * @returns {string|null}
 */
export function getPreviewStyleId(project, lang) {
  const styles = getHighlightStylesForLang(project, lang.id);
  const has = id => !!id && styles.some(style => style.id === id);

  const stored = (state.get('languageEditorPreviewStyles') ?? {})[_previewStyleKey(project, lang.id)];
  if (has(stored))
    return stored;

  const themeStyleId = ResolveProjectTheme(project)?.settings?.langStyleIds?.[lang.id]?.id;
  if (has(themeStyleId))
    return themeStyleId;

  return styles[0]?.id ?? null;
}

/**
 * @param {Object} project
 * @param {string} langId
 * @param {string|null} styleId
 */
export function setPreviewStyleId(project, langId, styleId) {
  const map = { ...(state.get('languageEditorPreviewStyles') ?? {}) };
  if (styleId)
    map[_previewStyleKey(project, langId)] = styleId;
  else
    delete map[_previewStyleKey(project, langId)];
  state.set('languageEditorPreviewStyles', map);
}

/**
 * Creates an empty style of the language in the project and makes it the preview style
 * (header style select, colors drawer).
 * @param {Object} project
 * @param {Object} lang
 * @param {string|null} [name] - default: a free "Style", "Style 2", ...
 * @returns {Object} the style
 */
export function createPreviewStyle(project, lang, name = null) {
  const names = getHighlightStylesForLang(project, lang.id).map(style => style.name);
  const style = addHighlightStyle(project, lang.id, name?.trim() || getFreeName(t('languageEditor.header.newStyleName'), names), {
    dark: state.get('isDarkMode') !== false,
  });
  setPreviewStyleId(project, lang.id, style.id);
  eventBus.emit(LANG_EDITOR_EVENTS.previewStyle, { styleId: style.id });
  return style;
}

/**
 * Project copy of a style to edit it ("Edit a copy" of a built-in style).
 * @returns {Object|null} the copy
 */
export function copyStyleForEditing(project, styleId) {
  const source = findHighlightStyle(project, styleId);
  return source ? duplicateHighlightStyle(project, source.id, t('languageEditor.colors.copyName', { name: source.name })) : null;
}

/** Value of the "+ New style" option of the style select. */
export const NEW_STYLE_VALUE = '__new-style__';

/**
 * @param {Object} project
 * @param {string} styleId
 * @returns {boolean} true for a built-in style (read only)
 */
export function isPreviewStyleBuiltIn(project, styleId) {
  return !(project?.languagesStyles ?? []).some(style => style.id === styleId) && !!findHighlightStyle(project, styleId);
}

// ─── Token types ──────────────────────────────────────────────────────────────

/**
 * Options for a token type select: the built-in types, then the custom ones of the language.
 * @param {Object} lang
 * @param {{ allowNone?: boolean }} [options]
 * @returns {Array<{ value: string|null, label: string, group?: string }>}
 */
export function getTokenTypeOptions(lang, { allowNone = false } = {}) {
  const options = [];
  if (allowNone)
    options.push({ value: null, label: t('languageEditor.none') });

  const builtIn = t('languageEditor.tokenTypes.builtIn');
  for (const type of Object.values(TokenType))
    options.push({ value: type, label: type, group: builtIn });

  const custom = t('languageEditor.tokenTypes.custom');
  for (const type of getCustomTokenTypes(lang))
    options.push({ value: type, label: type, group: custom });
  return options;
}

/** `create` option of SearchSelect for custom token types. */
export const TOKEN_TYPE_CREATE = Object.freeze({
  validate: name => validateName(VALIDATION_TYPE.TOKEN_TYPE, name)?.message ?? null,
  label: name => t('languageEditor.tokenTypes.create', { name }),
});

// ─── Regex ────────────────────────────────────────────────────────────────────

/**
 * Example shown in the preview by "<projectId>:<langId>": an undo builds the editor again, the
 * example stays; the regex editor of the properties panel tests on it.
 * @type {Map<string, string|null>}
 */
const _shownExamples = new Map();
const _shownKey = langId => `${getOpenProject()?.id ?? ''}:${langId}`;

/** @returns {string|null} id of the example shown in the preview of the language */
export function getShownExampleId(langId) {
  return _shownExamples.get(_shownKey(langId)) ?? null;
}

export function setShownExampleId(langId, exampleId) {
  _shownExamples.set(_shownKey(langId), exampleId ?? null);
}

/**
 * Checks a pattern like the highlighter compiles it (flags 'gd' + 'i').
 * @param {string} source
 * @param {boolean} [caseInsensitive]
 * @returns {{ ok: boolean, error: string|null, groups: number }}
 */
export function checkRegex(source, caseInsensitive = false) {
  try {
    const regex = new RegExp(source ?? '', 'gd' + (caseInsensitive ? 'i' : ''));
    // number of capture groups: an empty alternative always matches
    const groups = new RegExp(`${regex.source}|`).exec('').length - 1;
    return { ok: true, error: null, groups };
  } catch (error) {
    return { ok: false, error: error.message, groups: 0 };
  }
}
