import { session } from '@core/SessionState.js';
import { eventBus } from '@core/EventBus.js';
import { generateId } from '@common/Common.js';
import { notifyOpenProjectChange, createProjectSession } from '@data/ProjectManager.js';
import { t } from '@core/i18n/I18n.js';
import { TOKEN_TYPE_NAME_REGEX } from '@common/Validations.js';
import {
  TokenType,
  RegisterScope,
  RuleType,
  PatternType,
  TransitionType,
  OnUnmatched,
  findSyntaxState,
  findRootSyntaxState,
  findSyntaxStateByName,
} from '@data/SyntaxDefinitionTypes.js';

// enums and pure accessors live in SyntaxDefinitionTypes.js so the highlight worker can import them without app dependencies
export {
  TokenType,
  RegisterScope,
  RuleType,
  PatternType,
  TransitionType,
  OnUnmatched,
  findSyntaxState,
  findRootSyntaxState,
  findSyntaxStateByName,
};

// ─── ID Generation ────────────────────────────────────────────────────────────

export function generateSyntaxDefinitionId() {
  return 'syntaxDefinition_' + generateId();
}

export function generateSyntaxStateId() {
  return 'syntaxState_' + generateId();
}

export function generateSyntaxStateRuleId() {
  return 'syntaxStateRule_' + generateId();
}

export function generateHighlightStyleId() {
  return 'highlightStyle_' + generateId();
}

export function generateStyleCustomRuleId() {
  return 'styleRule_' + generateId();
}

export function generateSyntaxExampleId() {
  return 'syntaxExample_' + generateId();
}

// ─── Factory Functions ─────────────────────────────────────────────────────

/**
 * SyntaxDefinition - the root object for one language.
 *
 * Holds all SyntaxStates (the lexer logic) and HighlightStyles (the colors).
 * A root SyntaxState is created automatically and referenced via rootStateId.
 *
 * Symbol table behaviour:
 *   symbolHoisting: false (default, e.g. C++)
 *     -> symbols are registered during lexing; a symbol is only known AFTER the
 *       rule that registered it has fired.
 *   symbolHoisting: true (e.g. JavaScript / Python)
 *     -> the entire source is pre-scanned once before real highlighting; all
 *       registering rules fire during the pre-scan so every symbol is known
 *       everywhere regardless of declaration order.
 *
 * predefinedSymbols are loaded into the symbol table before any scanning,
 * so they are always known (e.g. std -> namespace, cout -> variable for C++).
 *
 * @param {string} name
 * @returns {Object}
 */
export function createSyntaxDefinition(name) {
  const rootState = createSyntaxState('root');
  return {
    id:                generateSyntaxDefinitionId(),
    name,
    aliases:           [],          // String[] - alternative names
    builtIn:           false,
    createdAt:         Date.now(),
    lastOpenedAt:      Date.now(),
    examples:          [],          // SyntaxExample[] - example codes (preview, editor, theme cards)
    previewExampleId:  null,        // id of the example shown on cards / previews, null = first one
    symbolHoisting:    false,       // bool - see JSDoc above
    rootStateId:       rootState.id,
    states:            [rootState], // SyntaxState[]
    predefinedSymbols: [],          // PredefinedSymbol[] - always-known symbols
  };
}

/**
 * SyntaxExample - one example code of a language.
 * @param {string} name
 * @param {string} [code]
 * @returns {{ id: string, name: string, code: string }}
 */
export function createSyntaxExample(name, code = '') {
  return {
    id:   generateSyntaxExampleId(),
    name,
    code,
  };
}

/**
 * The example shown on theme cards / previews: the one of previewExampleId,
 * else the first one.
 * @param {Object} def - SyntaxDefinition
 * @returns {{ id: string, name: string, code: string } | null}
 */
export function getPreviewExample(def) {
  const examples = def?.examples ?? [];
  return examples.find(example => example.id === def.previewExampleId) ?? examples[0] ?? null;
}

/**
 * Code of the preview example (see getPreviewExample), '' if there is none.
 * @param {Object} def - SyntaxDefinition
 * @returns {string}
 */
export function getPreviewExampleCode(def) {
  return getPreviewExample(def)?.code ?? '';
}

/**
 * HighlightStyle - the color/style layer for a SyntaxDefinition.
 *
 * Completely decoupled from the lexer logic. One SyntaxDefinition can have
 * multiple styles (dark theme, light theme, high-contrast, …).
 *
 * Priority (highest to lowest):
 *   customRules      — own patterns of the style, matched against the text of whole tokens (first match wins)
 *   overrides        — targets one specific rule in one specific state (stateId + ruleId)
 *   stateTokenStyles — targets all tokens of one TokenType within one state (stateId + tokenType)
 *   tokenStyles      — targets all tokens of one TokenType across the entire language
 *
 * @param {string} langId
 * @param {string} name
 * @returns {Object}
 */
export function createHighlightStyle(langId, name) {
  return {
    id:               generateHighlightStyleId(),
    langId,
    name,
    tokenStyles:      [], // TokenStyle[]      — global fallback color per TokenType
    stateTokenStyles: [], // StateTokenStyle[] — color per TokenType scoped to one state
    overrides:        [], // StyleOverride[]   — color for one specific rule in one specific state  
    customRules:      [], // StyleCustomRule[] — own patterns, e.g. control keywords of a built-in language
  };
}

/**
 * PredefinedSymbol - a symbol that is known before any scanning begins.
 * Inserted into the symbol table at startup with a fixed TokenType.
 *
 * Example: { name: 'std', tokenType: TokenType.NAMESPACE }
 *
 * @param {string} name
 * @param {string} tokenType  - TokenType value or custom string
 * @returns {Object}
 */
export function createPredefinedSymbol(name, tokenType) {
  return { name, tokenType };
}

/**
 * SyntaxState - one lexer context.
 *
 * The lexer is always in exactly one state. It starts in the root state.
 * Each state owns an ordered list of SyntaxStateRules (first-match-wins).
 * States are entered/exited via a stack controlled by StateTransitions inside
 * RuleActions:
 *
 *   push -> enter a new state, keep the current one on the stack
 *   pop  -> return to the previous state
 *   set  -> replace the current state without changing the stack depth
 *
 * Example states: 'root', 'string_double', 'template_literal', 'block_comment'
 *
 * @param {string} name
 * @returns {Object}
 */
export function createSyntaxState(name) {
  return {
    id:          generateSyntaxStateId(),
    name,
    rules:       [],                    // SyntaxStateRule[] - ordered, first-match-wins
    onUnmatched: OnUnmatched.CHARACTER, // what to do with unmatched characters
  };
}

/**
 * SyntaxStateRule - one matching rule inside a SyntaxState.
 * The active `type` determines which fields are used; unused fields are ignored.
 *
 * ── type: MATCH ──────────────────────────────────────────────────────────────
 *   Matches a single occurrence at the current position.
 *   Fields: patternType, pattern, caseInsensitive, action
 *
 *   patternType REGEX    -> pattern is a regex string
 *   patternType KEYWORDS -> pattern is a String[]; compiled to \b(a|b|c)\b
 *   patternType WORD     -> pattern is a single string; compiled to \b<word>\b
 *
 *   action -> what to do on match (see createSyntaxRuleAction)
 *
 * ── type: BEGIN_END ──────────────────────────────────────────────────────────
 *   Matches a delimited region (string, comment, template literal, …).
 *   On begin-match: beginAction fires, innerStateId becomes the active state
 *   (pushed onto the stack). On end-match: endAction fires, state is popped.
 *   Content between begin and end that is not matched by any rule in
 *   innerStateId receives contentTokenType.
 *
 *   Fields: begin, end, dynamicEnd, beginAction, endAction,
 *           contentTokenType, innerStateId, caseInsensitive
 *
 *   dynamicEnd: when the end delimiter depends on the begin match (e.g. C++
 *   raw strings R"hello(...)hello"), set dynamicEnd instead of a static end.
 *   The lexer builds the end-regex at runtime from the begin capture group.
 *   -> see createDynamicEnd
 *
 * ── type: INCLUDE ─────────────────────────────────────────────────────────────
 *   Inlines all rules of another SyntaxState at this position.
 *   Use for shared rule sets that appear in multiple states.
 *   Fields: includeStateId
 *
 * ── context ──────────────────────────────────────────────────────────────────
 *   Optional guard that limits when a rule is allowed to fire, based on the
 *   TokenType of the immediately preceding token.
 *   Example use: JS regex `/…/` vs division `/` - regex is only valid after
 *   OPERATOR, KEYWORD, PUNCTUATION, not after IDENTIFIER or NUMBER.
 *
 * @param {string} name
 * @returns {Object}
 */
export function createSyntaxStateRule(name) {
  return {
    id:   generateSyntaxStateRuleId(),
    name,
    type: RuleType.MATCH, // 'match' | 'beginEnd' | 'include'
    caseInsensitive: false,

    // ── context guard (all types) ─────────────────────────────────────────
    context: {
      afterTokenType:    null, // TokenType[] | null - rule only fires after these types
      notAfterTokenType: null, // TokenType[] | null - rule never fires after these types
    },

    // ── type: 'match' ─────────────────────────────────────────────────────
    patternType:     PatternType.REGEX, // 'regex' | 'keywords' | 'word'
    pattern:         '',                // String | String[]
    action:          createSyntaxRuleAction(),
    balancedLookahead: null, // { skipWhitespaceBeforeOpen: bool, open: string, close: string, after: String | String[] }

    // ── type: 'beginEnd' ──────────────────────────────────────────────────
    begin:            '',   // regex - triggers entry into innerStateId
    end:              '',   // regex - triggers exit (pop) from innerStateId
    dynamicEnd:       null, // DynamicEnd | null - overrides `end` when set
    beginAction:      createSyntaxRuleAction(),
    endAction:        createSyntaxRuleAction(),
    contentTokenType: null, // TokenType | null - fallback type for unmatched content
    innerStateId:     null, // string | null - SyntaxState active between begin and end

    // ── type: 'include' ───────────────────────────────────────────────────
    includeStateId: null, // string | null - SyntaxState whose rules are inlined here
  };
}

/**
 * BalancedLookahead - optional extra condition on a MATCH rule. Checked
 * immediately after `pattern` matches, without consuming any text itself.
 *
 * @param {string} open   - single-character opening delimiter, e.g. '<'
 * @param {string} close  - single-character closing delimiter, e.g. '>'
 * @param {string} after  - regex source (no flags) that must match right
 *                          after the balanced closing delimiter, e.g. '\\('
 *                          to require a `(` right after (whitespace-tolerant
 *                          per the skip options below).
 * @param {Object} [opts]
 * @param {boolean} [opts.skipWhitespaceBeforeOpen=true] - allow whitespace
 *   between the end of `pattern`'s match and the opening delimiter.
 * @param {boolean} [opts.skipWhitespaceAfterClose=true] - allow whitespace
 *   between the closing delimiter and `after`.
 * @returns {Object}
 */

export function createBalancedLookahead(open, close, after, opts = {}) {
  return {
    open,
    close,
    after,
    skipWhitespaceBeforeOpen: opts.skipWhitespaceBeforeOpen ?? true,
    skipWhitespaceAfterClose: opts.skipWhitespaceAfterClose ?? true,
  };
}


/**
 * DynamicEnd - builds the end-regex at runtime from a begin capture group.
 *
 * Used for constructs where the closing delimiter mirrors part of the opening
 * one, e.g. C++ raw string literals:
 *   begin: /R"([^(]*)\(/   captures the delimiter between " and (
 *   dynamicEnd: { captureGroup: 1, template: ')${0}"' }
 *   -> if begin captured 'hello', end becomes \)hello"
 *
 * @param {number} captureGroup  - 1-based index of the begin-regex capture group
 * @param {string} template      - end-pattern template; ${0} is replaced by the capture
 * @returns {Object}
 */
export function createDynamicEnd(captureGroup, template) {
  return { captureGroup, template };
}

/**
 * SyntaxRuleAction - what happens when a rule (or begin/end) matches.
 *
 * tokenType -> the TokenType assigned to the matched text.
 *             Mutually exclusive with captures (use one or the other).
 *
 * captures  -> when the pattern contains regex groups, each group can receive
 *             its own TokenType and optionally register a symbol.
 *             -> see createSyntaxCaptureMap
 *
 * register  -> when set, the entire matched text (not a capture group) is
 *             registered as a dynamic symbol with the given TokenType and scope.
 *             Use captures[n].register instead when targeting a specific group.
 *             -> see createSymbolRegister
 *
 * transition -> optional stack manipulation after this action fires.
 *              Typically used in beginAction (push) and endAction (pop).
 *              -> see createSyntaxStateTransition
 *
 * @returns {Object}
 */
export function createSyntaxRuleAction() {
  return {
    tokenType:  null, // TokenType | null
    captures:   null, // CaptureMap | null - used instead of tokenType when groups are present
    register:   null, // SymbolRegister | null - registers the whole match as a symbol
    transition: null, // StateTransition | null
  };
}

/**
 * CaptureMap - maps regex capture group indices to per-group actions.
 *
 * Each entry can have:
 *   tokenType -> TokenType assigned to that group's matched text
 *   register  -> SymbolRegister | null - registers that group's text as a symbol
 *
 * Example for pattern /(class|struct)\s+([A-Za-z_]\w*)/  :
 *   groups: {
 *     '1': { tokenType: TokenType.KEYWORD,    register: null },
 *     '2': { tokenType: TokenType.TYPE,       register: createSymbolRegister(TokenType.TYPE, RegisterScope.GLOBAL) },
 *   }
 * -> 'class' becomes KEYWORD, 'MyClass' becomes TYPE and is registered globally.
 *
 * Populate after creation:
 *   const map = createSyntaxCaptureMap();
 *   map.groups['1'] = { tokenType: TokenType.KEYWORD, register: null };
 *
 * @returns {Object}
 */
export function createSyntaxCaptureMap() {
  return {
    groups: {}, // { [groupIndex: string]: { tokenType: TokenType, register: SymbolRegister | null } }
  };
}

/**
 * SymbolRegister - registers a matched string into the runtime symbol table.
 *
 * Once registered, subsequent occurrences of that string as an IDENTIFIER are
 * re-colored with the registered TokenType instead of plain IDENTIFIER.
 *
 * scope:
 *   GLOBAL -> symbol persists for the whole document (or until the next parse).
 *   STATE  -> symbol is removed from the table when the SyntaxState that
 *            registered it is popped from the stack. Use for block-scoped
 *            symbols (e.g. a class defined inside a function in C++).
 *
 * When symbolHoisting is true on the SyntaxDefinition, scope has no effect —
 * all symbols are treated as global because the pre-scan fills the table before
 * real highlighting begins.
 *
 * @param {string} tokenType
 * @param {'global'|'state'} scope
 * @returns {Object}
 */
export function createSymbolRegister(tokenType, scope = RegisterScope.GLOBAL) {
  return { tokenType, scope };
}

/**
 * StateTransition - manipulates the lexer state stack.
 *
 * PUSH + targetStateId -> push the current state, enter targetStateId.
 *                        The current state is restored on the next POP.
 * POP  + popCount      -> exit popCount levels and resume the state below.
 * SET  + targetStateId -> replace the current state without touching the stack.
 *
 * @param {'push'|'pop'|'set'} type
 * @param {string|null} targetStateId  - required for PUSH and SET
 * @param {number}      popCount       - only used for POP (default 1)x
 * @returns {Object}
 */
export function createSyntaxStateTransition(type = TransitionType.PUSH, targetStateId = null, popCount = 1) {
  return {
    type,
    targetStateId,
    popCount,
  };
}

/**
 * TokenStyle - visual properties for one TokenType.
 *
 * @param {string} tokenType  - TokenType value or custom string
 * @param {string} color      - hex color string, e.g. '#569cd6'
 * @param {Object} [opts]     - { bold?: bool, italic?: bool, underline?: bool, underlineStyle?: string }
 * @returns {Object}
 */
export function createTokenStyle(tokenType, color, opts = {}) {
  return {
    tokenType,
    color,
    bold:      opts.bold      ?? false,
    italic:    opts.italic    ?? false,
    underline: opts.underline ?? false,
    underlineStyle: opts.underlineStyle ?? null, // gets directly set into the 'text-decoration-style' css props 
  };
}

/**
 * @param {string} stateId
 * @param {string} tokenType
 * @param {string} color
 * @param {Object} [opts]
 * @returns {Object}
 */
export function createStateTokenStyle(stateId, tokenType, color, opts = {}) {
  return {
    stateId,
    tokenType,
    color,
    bold:      opts.bold      ?? false,
    italic:    opts.italic    ?? false,
    underline: opts.underline ?? false,
  };
}

/**
 * StyleOverride - overrides the color for one specific rule in one specific state.
 *
 * Takes precedence over the global TokenStyle for that TokenType.
 * Identified by stateId (SyntaxState.id) + ruleId (SyntaxStateRule.id).
 *
 * @param {string} stateId
 * @param {string} ruleId
 * @param {Object} tokenStyle  - createTokenStyle(…)
 * @returns {Object}
 */
export function createStyleOverride(stateId, ruleId, tokenStyle) {
  return { stateId, ruleId, style: tokenStyle };
}

/**
 * StyleCustomRule - an own pattern of a style: recolors whole tokens whose text matches,
 * optionally only tokens of one type and / or in one state. The language is not changed,
 * so it also works for built-in languages and the style stays shareable.
 *
 * @param {Object} [opts]
 * @param {'keywords'|'regex'} [opts.patternType] - PatternType.KEYWORDS (word list) or PatternType.REGEX (whole token)
 * @param {string[]|string} [opts.pattern]
 * @param {boolean} [opts.caseInsensitive]
 * @param {string|null} [opts.tokenType] - null: every type
 * @param {string|null} [opts.stateId] - null: every state
 * @param {string} [opts.color]
 * @returns {Object}
 */
export function createStyleCustomRule(opts = {}) {
  const patternType = opts.patternType === PatternType.REGEX ? PatternType.REGEX : PatternType.KEYWORDS;
  return {
    id: generateStyleCustomRuleId(),
    patternType,
    pattern: opts.pattern ?? (patternType === PatternType.REGEX ? '' : []),
    caseInsensitive: opts.caseInsensitive ?? false,
    tokenType: opts.tokenType ?? null,
    stateId: opts.stateId ?? null,
    color: opts.color ?? '#d4d4d4',
    bold: opts.bold ?? false,
    italic: opts.italic ?? false,
    underline: opts.underline ?? false,
  };
}

export function dublicateSyntaxDefinitionById(project, id, nameFactory = null) {
  const source = findSyntaxDefinition(id, project.languages);
  if (!source) {
    eventBus.emit('toast:show', {
      message: t('data.languages.duplicateFailed'),
      type: 'error'
    });
    return;
  }

  const copy = JSON.parse(JSON.stringify(source));
  delete copy.id;

  const newName = toLanguageName(nameFactory?.(source) ?? t('data.languages.copyName', { name: source.name }));

  let created = createSyntaxDefinition(newName);

  created = {
    ...created,
    ...copy,
    name: newName,
    // a new language: not the times of the source (built-in ones have 0)
    createdAt: created.createdAt,
    lastOpenedAt: created.lastOpenedAt,
  };

  created.builtIn = false;

  // the styles of the source (own and built-in ones) belong to the copy too. The states and
  // rules keep their ids, so per-state / per-rule colors still match.
  const styles = getHighlightStylesForLang(project, source.id).map(style => {
    const styleCopy = JSON.parse(JSON.stringify(style));
    styleCopy.id = generateHighlightStyleId();
    styleCopy.langId = created.id;
    delete styleCopy.builtIn;
    return styleCopy;
  });

  // one undo step for the language and its styles
  notifyOpenProjectChange(p => {
    p.languages ??= [];
    p.languages.push(created);
    if (styles.length) {
      p.languagesStyles ??= [];
      p.languagesStyles.push(...styles);
    }
  }, 'languages');

  eventBus.emit('save:request');
  eventBus.emit('toast:show', {
    message: t('data.languages.duplicated'),
    type: 'success'
  });
}

// ─── SyntaxDefinition Accessors ───────────────────────────────────────────────

/**
 * Returns all custom languages belonging to a project.
 * @param {Object} project
 * @returns {Object[]}
 */
export function getLanguages(project) {
  return project?.languages ?? [];
}

/** @returns {Object[]} */
export function getPresetLanguages() {
  return session.get('languagePresets') ?? [];
}

/**
 * @param {string} id
 * @param {Object[]|null} [list] - defaults to searching nowhere; pass project.languages explicitly
 * @returns {Object|null}
 */
export function findSyntaxDefinition(id, list = null) {
  const outList = list ?? [];
  const result = outList.find(l => l.id === id) ?? null;
  if (result)
    return result;

  const presets = getPresetLanguages();
  return presets.find(l => l.id === id) ?? null;
}

/**
 * @brief Searchs for a lang with matching alias (case insensitive)
 * @param {string} alias
 * @param {Object[]|null} [list]
 * @returns {Object|null}
 */
export function findSyntaxDefinitionByAlias(alias, list = null) {
  const outList = list ?? [];
  const lower = alias.toLowerCase();

  const matches = (l) => Array.isArray(l.aliases) && l.aliases.some(a => a.toLowerCase() === lower);

  const result = outList.find(matches) ?? null;
  if (result)
    return result;

  return getPresetLanguages().find(matches) ?? null;
}

/**
 * @brief Searchs for a lang with matching name or alias (case insensitive)
 * @param {string} name
 * @param {Object[]|null} [list]
 * @returns {Object|null}
 */
export function findSyntaxDefinitionByName(name, list = null) {
  const outList = list ?? [];
  const q = name.toLowerCase();

  const matches = (l) => {
    const matchesName = typeof l.name === 'string' && l.name.toLowerCase() === q;
    const matchesAlias = Array.isArray(l.aliases) && l.aliases.some(a => a.toLowerCase() === q);
    return matchesName || matchesAlias;
  };

  const result = outList.find(matches) ?? null;
  if (result)
    return result;

  return getPresetLanguages().find(matches) ?? null;
}

/**
 * Finds built-in languages whose name/aliases overlap with the given name
 * and aliases (case insensitive). A custom language is found first by
 * findSyntaxDefinitionByName(), so it replaces the built-in one for every
 * overlapping code block tag.
 * @param {string} name
 * @param {string[]} aliases
 * @returns {{ lang: Object, matches: string[] }[]}
 */
export function getBuiltInLanguageOverlaps(name, aliases = []) {
  const ownNames = new Set([name, ...aliases].filter(Boolean).map(n => n.toLowerCase()));

  return getPresetLanguages()
    .map(lang => ({
      lang,
      matches: [lang.name, ...(lang.aliases ?? [])].filter(n => ownNames.has(n.toLowerCase())),
    }))
    .filter(overlap => overlap.matches.length > 0);
}

/**
 * @param {Object} project
 * @param {Object} def
 */
export function addSyntaxDefinition(project, def) {
  notifyOpenProjectChange(p => {
    p.languages ??= [];
    p.languages.push(def);
  }, 'languages');
}

/**
 * @param {Object} project
 * @param {string} id
 * @returns {boolean}
 */
export function removeSyntaxDefinition(project, id) {
  const langs = getLanguages(project);
  const idx = langs.findIndex(l => l.id === id);
  if (idx === -1)
    return false;

  const lang = langs[idx];
  const removedStyleIds = [id, ...(lang?.styles?.map(s => s.id) ?? [])];

  notifyOpenProjectChange(p => {
    p.languagesStyles = p.languagesStyles.filter(s => {
      if (s.langId !== id) 
        return true;
      removedStyleIds.push(s.id);
      return false;
    });

    p.themes?.forEach(th => { 
      if (th.settings?.langStyleIds?.[id]?.id !== undefined) 
        delete th.settings.langStyleIds[id]?.id; 
    });
    
    p.languages.splice(p.languages.findIndex(l => l.id === id), 1);
    p.session ??= createProjectSession();
    p.session.deletedLanguageIds[id] = true;
  }, 'languages');

  // sents event to clear SyntaxHighlighter 
  eventBus.emit('syntaxDefinitionManager:removedStyle', { langId: id, styleIds: removedStyleIds });
  return true;
}

/**
 * @param {Object} project
 * @param {string} id
 * @param {Object} changes
 * @param {object} [options] - passed to notifyProjectChange (e.g. { trackChange: false })
 * @returns {boolean}
 */
export function updateSyntaxDefinition(project, id, changes, options = {}) {
  const def = findSyntaxDefinition(id, project?.languages);
  if (!def)
    return false;

  notifyOpenProjectChange(p => {
    Object.assign(findSyntaxDefinition(id, p.languages), changes);
  }, 'languages', options);
  return true;
}

// ─── Names ────────────────────────────────────────────────────────────────────

/**
 * Language names and aliases are code block tags (```name): no whitespace. Whitespace (e.g. of
 * older files) becomes '-'.
 * @param {string} value
 * @returns {string}
 */
export function toLanguageName(value) {
  return String(value ?? '').trim().replace(/\s+/g, '-');
}

/**
 * Aliases repaired like toLanguageName, empty and duplicate ones (case insensitive) removed.
 * @param {string[]} aliases
 * @returns {string[]}
 */
export function toLanguageAliases(aliases) {
  const seen = new Set();
  return (Array.isArray(aliases) ? aliases : [])
    .filter(alias => typeof alias === 'string')
    .map(toLanguageName)
    .filter(alias => {
      const key = alias.toLowerCase();
      if (!alias || seen.has(key))
        return false;
      seen.add(key);
      return true;
    });
}

// ─── Examples ─────────────────────────────────────────────────────────────────

/**
 * Adds an example to a language (at the end, or after `afterId`).
 * @param {Object} project
 * @param {string} defId
 * @param {string} name
 * @param {string} [code]
 * @param {string|null} [afterId]
 * @returns {Object|null} the created example
 */
export function addSyntaxExample(project, defId, name, code = '', afterId = null) {
  const def = findSyntaxDefinition(defId, project?.languages);
  if (!def)
    return null;

  const example = createSyntaxExample(name, code);
  notifyOpenProjectChange(p => {
    const target = findSyntaxDefinition(defId, p.languages);
    target.examples ??= [];
    const index = afterId ? target.examples.findIndex(e => e.id === afterId) : -1;
    if (index === -1)
      target.examples.push(example);
    else
      target.examples.splice(index + 1, 0, example);
  }, 'languages');
  return example;
}

/**
 * @param {Object} project
 * @param {string} defId
 * @param {string} exampleId
 * @param {{ name?: string, code?: string }} changes
 * @returns {boolean}
 */
export function updateSyntaxExample(project, defId, exampleId, changes) {
  const def = findSyntaxDefinition(defId, project?.languages);
  if (!def?.examples?.some(e => e.id === exampleId))
    return false;

  notifyOpenProjectChange(p => {
    const example = findSyntaxDefinition(defId, p.languages).examples.find(e => e.id === exampleId);
    Object.assign(example, changes);
  }, 'languages');
  return true;
}

/**
 * Code of an example while it is typed (language editor preview). Own extension
 * 'languages:examples', so the listeners of openProject:languages (tree, properties) don't render
 * on every key; typing in a row is one undo step.
 * @param {Object} project
 * @param {string} defId
 * @param {string} exampleId
 * @param {string} code
 * @returns {boolean}
 */
export function updateSyntaxExampleCode(project, defId, exampleId, code) {
  const example = findSyntaxDefinition(defId, project?.languages)?.examples?.find(e => e.id === exampleId);
  if (!example || example.code === code)
    return false;

  notifyOpenProjectChange(p => {
    findSyntaxDefinition(defId, p.languages).examples.find(e => e.id === exampleId).code = code;
  }, 'languages:examples', { history: { key: `exampleCode:${exampleId}` } });
  return true;
}

/**
 * Removes an example; if it was the card preview, the first example is used again.
 * @param {Object} project
 * @param {string} defId
 * @param {string} exampleId
 * @returns {boolean}
 */
export function removeSyntaxExample(project, defId, exampleId) {
  const def = findSyntaxDefinition(defId, project?.languages);
  if (!def?.examples?.some(e => e.id === exampleId))
    return false;

  notifyOpenProjectChange(p => {
    const target = findSyntaxDefinition(defId, p.languages);
    target.examples = target.examples.filter(e => e.id !== exampleId);
    if (target.previewExampleId === exampleId)
      target.previewExampleId = null;
  }, 'languages');
  return true;
}

/**
 * Example shown on the theme cards / previews (getPreviewExample); null = the first one.
 * @param {Object} project
 * @param {string} defId
 * @param {string|null} exampleId
 * @returns {boolean}
 */
export function setSyntaxPreviewExample(project, defId, exampleId) {
  const def = findSyntaxDefinition(defId, project?.languages);
  if (!def)
    return false;

  notifyOpenProjectChange(p => {
    findSyntaxDefinition(defId, p.languages).previewExampleId = exampleId ?? null;
  }, 'languages');
  return true;
}

/**
 * @param {Object} def
 * @param {string} query
 * @returns {boolean}
 */
export function syntaxDefinitionMatchesSearch(def, query) {
  if (!query)
    return true;

  const q = query.toLowerCase();
  if ((q === 'builtin' || q === 'built in' || q === t('common.builtIn').toLowerCase()) && def.builtIn)
    return true;
  return def.name.toLowerCase().includes(q) || def.aliases.some(a => a.toLowerCase().includes(q));
}

// ─── SyntaxState Accessors ────────────────────────────────────────────────────

/**
 * @param {Object} project
 * @param {string} defId
 * @param {string} name
 * @returns {Object|null} the created state
 */
export function addSyntaxState(project, defId, name) {
  const def = findSyntaxDefinition(defId, project?.languages);
  if (!def)
    return null;

  const s = createSyntaxState(name);
  notifyOpenProjectChange(p => {
    findSyntaxDefinition(defId, p.languages).states.push(s);
  }, 'languages');
  return s;
}

/**
 * Removes a state and sets every reference to it (inner state, include,
 * transition target) to null. The root state can't be removed.
 * @param {Object} project
 * @param {string} defId
 * @param {string} stateId
 * @returns {boolean}
 */
export function removeSyntaxState(project, defId, stateId) {
  const def = findSyntaxDefinition(defId, project?.languages);
  if (!def || def.rootStateId === stateId)
    return false;

  const idx = def.states.findIndex(s => s.id === stateId);
  if (idx === -1)
    return false;

  notifyOpenProjectChange(p => {
    const liveDef = findSyntaxDefinition(defId, p.languages);
    liveDef.states.splice(liveDef.states.findIndex(s => s.id === stateId), 1);
    for (const ref of getSyntaxStateReferences(liveDef, stateId))
      _clearStateReference(ref);
  }, 'languages');
  return true;
}

/**
 * @param {Object} project
 * @param {string} defId
 * @param {string} stateId
 * @param {Object} changes - e.g. { name } / { onUnmatched }
 * @returns {boolean}
 */
export function updateSyntaxState(project, defId, stateId, changes) {
  const def = findSyntaxDefinition(defId, project?.languages);
  if (!findSyntaxState(def, stateId))
    return false;

  notifyOpenProjectChange(p => {
    Object.assign(findSyntaxState(findSyntaxDefinition(defId, p.languages), stateId), changes);
  }, 'languages');
  return true;
}

/**
 * Where a state is used by rules of the language.
 * field: 'innerStateId' | 'includeStateId' | 'action' | 'beginAction' | 'endAction' (transition target)
 * @param {Object} def
 * @param {string} stateId
 * @returns {{ state: Object, rule: Object, field: string }[]}
 */
export function getSyntaxStateReferences(def, stateId) {
  const refs = [];
  for (const state of def?.states ?? []) {
    for (const rule of state.rules ?? []) {
      if (rule.innerStateId === stateId)
        refs.push({ state, rule, field: 'innerStateId' });
      if (rule.includeStateId === stateId)
        refs.push({ state, rule, field: 'includeStateId' });
      for (const field of ['action', 'beginAction', 'endAction']) {
        if (rule[field]?.transition?.targetStateId === stateId)
          refs.push({ state, rule, field });
      }
    }
  }
  return refs;
}

function _clearStateReference({ rule, field }) {
  if (field === 'innerStateId' || field === 'includeStateId')
    rule[field] = null;
  else if (rule[field]?.transition)
    rule[field].transition.targetStateId = null;
}

/**
 * True if `name` is free for a state of the language (state names are matched
 * by imported styles, so they must be unique).
 * @param {Object} def
 * @param {string} name
 * @param {string|null} [exceptStateId]
 * @returns {boolean}
 */
export function isSyntaxStateNameFree(def, name, exceptStateId = null) {
  const lower = name.trim().toLowerCase();
  return !(def?.states ?? []).some(s => s.id !== exceptStateId && s.name.trim().toLowerCase() === lower);
}

/**
 * True if `name` is free for a rule of the state (rule names are matched by imported styles).
 * @param {Object} state
 * @param {string} name
 * @param {string|null} [exceptRuleId]
 * @returns {boolean}
 */
export function isSyntaxRuleNameFree(state, name, exceptRuleId = null) {
  const lower = name.trim().toLowerCase();
  return !(state?.rules ?? []).some(r => r.id !== exceptRuleId && r.name.trim().toLowerCase() === lower);
}

/**
 * `base`, or `base 2`, `base 3`, … - the first one not in `names` (case insensitive).
 * @param {string} base
 * @param {string[]} names
 * @returns {string}
 */
export function getFreeSyntaxName(base, names) {
  const used = new Set(names.map(n => n.trim().toLowerCase()));
  if (!used.has(base.toLowerCase()))
    return base;
  for (let i = 2; ; i++) {
    if (!used.has(`${base} ${i}`.toLowerCase()))
      return `${base} ${i}`;
  }
}

/** Allowed custom token type: starts with a-z, then a-z, 0-9 or '-' (used in CSS class names). */

/**
 * @param {string} name
 * @returns {boolean}
 */
export function isValidTokenTypeName(name) {
  return typeof name === 'string' && TOKEN_TYPE_NAME_REGEX.test(name);
}

/**
 * All token types a language uses that are not built-in (TokenType), sorted.
 * @param {Object} def
 * @returns {string[]}
 */
export function getCustomTokenTypes(def) {
  const builtIn = new Set(Object.values(TokenType));
  const found = new Set();
  const add = type => {
    if (typeof type === 'string' && type && !builtIn.has(type))
      found.add(type);
  };
  const addAction = action => {
    if (!action)
      return;
    add(action.tokenType);
    add(action.register?.tokenType);
    for (const cap of Object.values(action.captures?.groups ?? {})) {
      add(cap?.tokenType);
      add(cap?.register?.tokenType);
    }
  };

  for (const state of def?.states ?? []) {
    for (const rule of state.rules ?? []) {
      addAction(rule.action);
      addAction(rule.beginAction);
      addAction(rule.endAction);
      add(rule.contentTokenType);
      (rule.context?.afterTokenType ?? []).forEach(add);
      (rule.context?.notAfterTokenType ?? []).forEach(add);
    }
  }
  (def?.predefinedSymbols ?? []).forEach(sym => add(sym.tokenType));
  return [...found].sort();
}

// ─── SyntaxStateRule Accessors ────────────────────────────────────────────────

export function findSyntaxStateRule(syntaxState, ruleId) {
  return syntaxState?.rules?.find(r => r.id === ruleId) ?? null;
}

/**
 * @param {Object} project
 * @param {string} defId
 * @param {string} stateId
 * @param {string} name
 * @returns {Object|null} the created rule
 */
export function addSyntaxStateRule(project, defId, stateId, name) {
  const def = findSyntaxDefinition(defId, project?.languages);
  const syntaxState = findSyntaxState(def, stateId);
  if (!syntaxState)
    return null;

  const rule = createSyntaxStateRule(name);
  notifyOpenProjectChange(p => {
    const liveDef = findSyntaxDefinition(defId, p.languages);
    findSyntaxState(liveDef, stateId).rules.push(rule);
  }, 'languages');
  return rule;
}

/**
 * @param {Object} project
 * @param {string} defId
 * @param {string} stateId
 * @param {string} ruleId
 * @returns {boolean}
 */
export function removeSyntaxStateRule(project, defId, stateId, ruleId) {
  const def = findSyntaxDefinition(defId, project?.languages);
  const syntaxState = findSyntaxState(def, stateId);
  const rule = findSyntaxStateRule(syntaxState, ruleId);
  if (!rule)
    return false;

  notifyOpenProjectChange(p => {
    const liveDef = findSyntaxDefinition(defId, p.languages);
    const liveState = findSyntaxState(liveDef, stateId);
    liveState.rules.splice(liveState.rules.findIndex(r => r.id === ruleId), 1);
  }, 'languages');
  return true;
}

/**
 * @param {Object} project
 * @param {string} defId
 * @param {string} stateId
 * @param {string} ruleId
 * @param {Object} changes
 * @returns {boolean}
 */
export function updateSyntaxStateRule(project, defId, stateId, ruleId, changes) {
  const def = findSyntaxDefinition(defId, project?.languages);
  const syntaxState = findSyntaxState(def, stateId);
  const rule = findSyntaxStateRule(syntaxState, ruleId);
  if (!rule)
    return false;

  notifyOpenProjectChange(p => {
    const liveDef = findSyntaxDefinition(defId, p.languages);
    const liveState = findSyntaxState(liveDef, stateId);
    Object.assign(findSyntaxStateRule(liveState, ruleId), changes);
  }, 'languages');
  return true;
}

/**
 * Moves a rule to `toIndex` of the target state (same or another state).
 * In another state the rule gets a free name if its name is taken there.
 * @param {Object} project
 * @param {string} defId
 * @param {string} fromStateId
 * @param {string} ruleId
 * @param {string} toStateId
 * @param {number} toIndex - index in the target list after the rule was taken out
 * @returns {boolean}
 */
export function moveSyntaxStateRule(project, defId, fromStateId, ruleId, toStateId, toIndex) {
  const def = findSyntaxDefinition(defId, project?.languages);
  const fromState = findSyntaxState(def, fromStateId);
  const toState = findSyntaxState(def, toStateId);
  const fromIndex = fromState?.rules?.findIndex(r => r.id === ruleId) ?? -1;
  if (fromIndex === -1 || !toState)
    return false;

  const targetLength = toState.rules.length - (fromStateId === toStateId ? 1 : 0);
  const index = Math.max(0, Math.min(toIndex, targetLength));
  if (fromStateId === toStateId && index === fromIndex)
    return false;

  notifyOpenProjectChange(p => {
    const liveDef = findSyntaxDefinition(defId, p.languages);
    const liveFrom = findSyntaxState(liveDef, fromStateId);
    const liveTo = findSyntaxState(liveDef, toStateId);
    const [rule] = liveFrom.rules.splice(liveFrom.rules.findIndex(r => r.id === ruleId), 1);
    if (fromStateId !== toStateId && !isSyntaxRuleNameFree(liveTo, rule.name))
      rule.name = getFreeSyntaxName(rule.name, liveTo.rules.map(r => r.name));
    liveTo.rules.splice(index, 0, rule);
  }, 'languages');
  return true;
}

/**
 * Moves a state to another position in the list of states (only the order changes, the root
 * state stays the root).
 * @param {Object} project
 * @param {string} defId
 * @param {string} stateId
 * @param {number} toIndex - index in the states without the moved one
 * @returns {boolean} false if nothing changed
 */
export function moveSyntaxState(project, defId, stateId, toIndex) {
  const def = findSyntaxDefinition(defId, project?.languages);
  const fromIndex = def?.states?.findIndex(s => s.id === stateId) ?? -1;
  if (fromIndex === -1)
    return false;

  const index = Math.max(0, Math.min(toIndex, def.states.length - 1));
  if (index === fromIndex)
    return false;

  notifyOpenProjectChange(p => {
    const liveDef = findSyntaxDefinition(defId, p.languages);
    const [state] = liveDef.states.splice(liveDef.states.findIndex(s => s.id === stateId), 1);
    liveDef.states.splice(index, 0, state);
  }, 'languages');
  return true;
}

/**
 * Inserts a copy of a rule (new id, free name) right after it.
 * @param {Object} project
 * @param {string} defId
 * @param {string} stateId
 * @param {string} ruleId
 * @param {(name: string) => string} [nameFactory] - name of the copy before it is made unique
 * @returns {Object|null} the copy
 */
export function duplicateSyntaxStateRule(project, defId, stateId, ruleId, nameFactory = null) {
  const def = findSyntaxDefinition(defId, project?.languages);
  const syntaxState = findSyntaxState(def, stateId);
  const rule = findSyntaxStateRule(syntaxState, ruleId);
  if (!rule)
    return null;

  const copy = JSON.parse(JSON.stringify(rule));
  copy.id = generateSyntaxStateRuleId();
  copy.name = getFreeSyntaxName(nameFactory?.(rule.name) ?? rule.name, syntaxState.rules.map(r => r.name));

  notifyOpenProjectChange(p => {
    const liveState = findSyntaxState(findSyntaxDefinition(defId, p.languages), stateId);
    liveState.rules.splice(liveState.rules.findIndex(r => r.id === ruleId) + 1, 0, copy);
  }, 'languages');
  return copy;
}

/**
 * Inserts a rule (e.g. pasted) into a state: a new id, a free name.
 * @param {Object} project
 * @param {string} defId
 * @param {string} stateId
 * @param {Object} rule - not changed
 * @param {string|null} [afterRuleId] - insert after this rule, else at the end
 * @returns {Object|null} the inserted rule
 */
export function insertSyntaxStateRule(project, defId, stateId, rule, afterRuleId = null) {
  const syntaxState = findSyntaxState(findSyntaxDefinition(defId, project?.languages), stateId);
  if (!syntaxState || !rule)
    return null;

  const copy = JSON.parse(JSON.stringify(rule));
  copy.id = generateSyntaxStateRuleId();
  copy.name = getFreeSyntaxName(rule.name, syntaxState.rules.map(r => r.name));

  notifyOpenProjectChange(p => {
    const rules = findSyntaxState(findSyntaxDefinition(defId, p.languages), stateId).rules;
    const after = afterRuleId ? rules.findIndex(r => r.id === afterRuleId) : -1;
    rules.splice(after === -1 ? rules.length : after + 1, 0, copy);
  }, 'languages');
  return copy;
}

/**
 * Inserts a state (e.g. pasted) with its rules: new ids, a free name. References of
 * its rules to the state itself (by its old id) point to the new state.
 * @param {Object} project
 * @param {string} defId
 * @param {Object} syntaxState - not changed
 * @param {string|null} [afterStateId] - insert after this state, else at the end
 * @returns {Object|null} the inserted state
 */
export function insertSyntaxState(project, defId, syntaxState, afterStateId = null) {
  const def = findSyntaxDefinition(defId, project?.languages);
  if (!def || !syntaxState)
    return null;

  const copy = JSON.parse(JSON.stringify(syntaxState));
  copy.id = generateSyntaxStateId();
  copy.name = getFreeSyntaxName(syntaxState.name, def.states.map(s => s.name));
  copy.rules.forEach(rule => { rule.id = generateSyntaxStateRuleId(); });
  for (const ref of getSyntaxStateReferences({ states: [copy] }, syntaxState.id))
    _setStateReference(ref, copy.id);

  notifyOpenProjectChange(p => {
    const states = findSyntaxDefinition(defId, p.languages).states;
    const after = afterStateId ? states.findIndex(s => s.id === afterStateId) : -1;
    states.splice(after === -1 ? states.length : after + 1, 0, copy);
  }, 'languages');
  return copy;
}

/**
 * Points the state references of a rule (or of every rule of a state) to `targetDef`:
 * the same id if it exists there, else the state with the same name, else null.
 * Changes the given object.
 * @param {Object} ruleOrState
 * @param {Object} sourceDef - language the rule comes from (states with id + name are enough)
 * @param {Object} targetDef
 */
export function remapSyntaxStateReferences(ruleOrState, sourceDef, targetDef) {
  const isState = Array.isArray(ruleOrState.rules);
  const holder = { states: [isState ? ruleOrState : { rules: [ruleOrState] }] };
  for (const source of sourceDef?.states ?? []) {
    // a state's references to itself are set by insertSyntaxState
    if ((isState && source.id === ruleOrState.id) || findSyntaxState(targetDef, source.id))
      continue;
    const target = findSyntaxStateByName(targetDef, source.name);
    for (const ref of getSyntaxStateReferences(holder, source.id))
      _setStateReference(ref, target?.id ?? null);
  }
}

function _setStateReference({ rule, field }, stateId) {
  if (field === 'innerStateId' || field === 'includeStateId')
    rule[field] = stateId;
  else if (rule[field]?.transition)
    rule[field].transition.targetStateId = stateId;
}

// ─── HighlightStyle Accessors ─────────────────────────────────────────────────

export function findHighlightStyle(project, styleId) {
  return project?.languagesStyles?.find(s => s.id === styleId)
     ?? (session.get('languageStylePresets') ?? []).find(s => s.id === styleId)
     ?? null;
}

export function isHighlightStylesBuiltIn(styleId) {
  const preset = session.get('languageStylePresets');
  return preset.some((p) => p.id === styleId);
}
/**
 * @param {Object} project
 * @param {string} langId - works for built-in AND custom languages, since styles
 *   are stored independently of the language definition.
 * @returns {Object[]}
 */
export function getHighlightStylesForLang(project, langId) {
  const own = project?.languagesStyles?.filter(s => s.langId === langId) ?? [];
  const presets = (session.get('languageStylePresets') ?? []).filter(s => s.langId === langId);
  return [...own, ...presets];
}

// colors of a new style (VS Code Dark+ / Light+), every token type except linebreak
const DEFAULT_TOKEN_COLORS = {
  dark: {
    keyword: '#569cd6', identifier: '#9cdcfe', type: '#4ec9b0', variable: '#9cdcfe', function: '#dcdcaa',
    parameter: '#9cdcfe', property: '#9cdcfe', operator: '#d4d4d4', punctuation: '#d4d4d4', number: '#b5cea8',
    string: '#ce9178', comment: '#6a9955', regexp: '#d16969', escape: '#d7ba7d', interpolation: '#569cd6',
    decorator: '#dcdcaa', namespace: '#4ec9b0', literal: '#569cd6', whitespace: '#5b6372', other: '#d4d4d4',
  },
  light: {
    keyword: '#0000ff', identifier: '#001080', type: '#267f99', variable: '#001080', function: '#795e26',
    parameter: '#001080', property: '#001080', operator: '#000000', punctuation: '#000000', number: '#098658',
    string: '#a31515', comment: '#008000', regexp: '#811f3f', escape: '#ee0000', interpolation: '#0000ff',
    decorator: '#795e26', namespace: '#267f99', literal: '#0000ff', whitespace: '#9aa0aa', other: '#000000',
  },
};

/**
 * Token styles a new style starts with (comments italic).
 * @param {boolean} [dark=true] - Dark+ colors, else Light+
 * @returns {Object[]}
 */
export function createDefaultTokenStyles(dark = true) {
  const colors = DEFAULT_TOKEN_COLORS[dark ? 'dark' : 'light'];
  return Object.entries(colors).map(([tokenType, color]) =>
    createTokenStyle(tokenType, color, { italic: tokenType === TokenType.COMMENT }));
}

/**
 * Adds a style that starts with the default colors (createDefaultTokenStyles).
 * @param {Object} project
 * @param {string} langId
 * @param {string} name
 * @param {{ dark?: boolean }} [options] - dark: Dark+ (default) or Light+ colors, e.g. by the app mode
 * @returns {Object} the created style
 */
export function addHighlightStyle(project, langId, name, { dark = true } = {}) {
  const style = createHighlightStyle(langId, name);
  style.tokenStyles = createDefaultTokenStyles(dark);
  notifyOpenProjectChange(p => {
    p.languagesStyles ??= [];
    p.languagesStyles.push(style);
  }, 'languagesStyles');
  return style;
}

/**
 * Copies a style (also a built-in one) into the project.
 * @param {Object} project
 * @param {string} styleId
 * @param {string} name
 * @returns {Object|null} the copy
 */
export function duplicateHighlightStyle(project, styleId, name, options = {}) {
  const source = findHighlightStyle(project, styleId);
  if (!source)
    return null;

  const copy = JSON.parse(JSON.stringify(source));
  copy.id = generateHighlightStyleId();
  copy.name = name;
  delete copy.builtIn;

  notifyOpenProjectChange(p => {
    p.languagesStyles ??= [];
    p.languagesStyles.push(copy);
  }, 'languagesStyles', options);
  return copy;
}

/**
 * Changes the token style of one token type (created if missing). Quick changes of the same
 * type in a row are one undo step (e.g. dragging in the color picker).
 * @param {Object} project
 * @param {string} styleId - a project style (built-in ones are read only)
 * @param {string} tokenType
 * @param {{ color?: string, bold?: boolean, italic?: boolean, underline?: boolean }} changes
 * @param {string} [fallbackColor] - color of a new token style without a color change
 * @returns {boolean}
 */
export function updateHighlightTokenStyle(project, styleId, tokenType, changes, fallbackColor = null) {
  if (!project?.languagesStyles?.some(s => s.id === styleId))
    return false;

  notifyOpenProjectChange(p => {
    const style = p.languagesStyles.find(s => s.id === styleId);
    style.tokenStyles ??= [];
    let tokenStyle = style.tokenStyles.find(ts => ts.tokenType === tokenType);
    if (!tokenStyle) {
      tokenStyle = createTokenStyle(tokenType, changes.color ?? fallbackColor);
      style.tokenStyles.push(tokenStyle);
    }
    Object.assign(tokenStyle, changes);
  }, 'languagesStyles', { history: { key: `tokenStyle:${styleId}:${tokenType}` } });
  return true;
}

/**
 * @param {Object} project
 * @param {string} styleId
 * @returns {boolean}
 */
export function removeHighlightStyle(project, styleId) {
  const style = project?.languagesStyles?.find(s => s.id === styleId);
  if (!style)
    return false;

  eventBus.emit('syntaxDefinitionManager:removedStyle', { langId: style.langId, styleIds: [styleId] });

  notifyOpenProjectChange(p => {
    const idx = p.languagesStyles?.findIndex(s => s.id === styleId) ?? -1;
    if (idx !== -1)
      p.languagesStyles.splice(idx, 1);

    p.themes?.forEach(th => {
      if (th.settings?.langStyleIds?.[style.langId]?.id === styleId)
        delete th.settings.langStyleIds[style.langId]?.id;
    });
  }, 'languagesStyles');
  return true;
}

/**
 * Sets or replaces the TokenStyle for a given tokenType within a style.
 * @param {Object} project
 * @param {string} styleId
 * @param {string} tokenType
 * @param {string} color
 * @param {Object} [opts]
 * @returns {boolean}
 */
export function setHighlightStyleTokenStyle(project, styleId, tokenType, color, opts = {}) {
  const style = findHighlightStyle(project, styleId);
  if (!style)
    return false;

  notifyOpenProjectChange(() => {
    const existing = style.tokenStyles.find(t => t.tokenType === tokenType);
    if (existing)
      Object.assign(existing, createTokenStyle(tokenType, color, opts));
    else
      style.tokenStyles.push(createTokenStyle(tokenType, color, opts));
  }, 'languagesStyles');
  return true;
}

/**
 * Sets or replaces the StateTokenStyle for a given tokenType within a style.
 * @param {Object} project
 * @param {string} styleId
 * @param {string} stateId
 * @param {string} tokenType
 * @param {string} color
 * @param {Object} [opts]
 * @returns {boolean}
 */
export function setHighlightStyleStateTokenStyle(project, styleId, stateId, tokenType, color, opts = {}) {
  const style = findHighlightStyle(project, styleId);
  if (!style)
    return false;

  notifyOpenProjectChange(() => {
    const existing = style.stateTokenStyles.find(s => s.stateId === stateId && s.tokenType === tokenType);
    if (existing)
      Object.assign(existing, createStateTokenStyle(stateId, tokenType, color, opts));
    else
      style.stateTokenStyles.push(createStateTokenStyle(stateId, tokenType, color, opts));
  }, 'languagesStyles');
  return true;
}

/**
 * @param {Object} project
 * @param {string} styleId
 * @param {string} stateId
 * @param {string} ruleId
 * @param {Object} tokenStyle
 * @returns {boolean}
 */
export function setStyleOverride(project, styleId, stateId, ruleId, tokenStyle) {
  const style = findHighlightStyle(project, styleId);
  if (!style)
    return false;

  notifyOpenProjectChange(() => {
    const existing = style.overrides.find(o => o.stateId === stateId && o.ruleId === ruleId);
    if (existing)
      existing.style = tokenStyle;
    else
      style.overrides.push(createStyleOverride(stateId, ruleId, tokenStyle));
  }, 'languagesStyles');
  return true;
}

/**
 * @param {Object} project
 * @param {string} styleId - a project style
 * @param {string} name
 * @returns {boolean}
 */
export function renameHighlightStyle(project, styleId, name) {
  if (!project?.languagesStyles?.some(s => s.id === styleId))
    return false;
  notifyOpenProjectChange(p => {
    p.languagesStyles.find(s => s.id === styleId).name = name;
  }, 'languagesStyles');
  return true;
}

/**
 * Changes the color of one token type in one state (created from `base` if missing). Quick
 * changes of the same entry in a row are one undo step.
 * @param {Object} project
 * @param {string} styleId - a project style
 * @param {string} stateId
 * @param {string} tokenType
 * @param {{ color?: string, bold?: boolean, italic?: boolean, underline?: boolean }} changes
 * @param {{ color: string, bold?: boolean, italic?: boolean, underline?: boolean }} [base] - look of a new entry
 * @returns {boolean}
 */
export function updateHighlightStateTokenStyle(project, styleId, stateId, tokenType, changes, base = null) {
  if (!project?.languagesStyles?.some(s => s.id === styleId))
    return false;

  notifyOpenProjectChange(p => {
    const style = p.languagesStyles.find(s => s.id === styleId);
    style.stateTokenStyles ??= [];
    let entry = style.stateTokenStyles.find(s => s.stateId === stateId && s.tokenType === tokenType);
    if (!entry) {
      entry = createStateTokenStyle(stateId, tokenType, changes.color ?? base?.color, base ?? {});
      style.stateTokenStyles.push(entry);
    }
    Object.assign(entry, changes);
  }, 'languagesStyles', { history: { key: `stateTokenStyle:${styleId}:${stateId}:${tokenType}` } });
  return true;
}

/**
 * @param {Object} project
 * @param {string} styleId
 * @param {string} stateId
 * @param {string} tokenType
 * @returns {boolean}
 */
export function removeHighlightStateTokenStyle(project, styleId, stateId, tokenType) {
  const style = project?.languagesStyles?.find(s => s.id === styleId);
  if (!style?.stateTokenStyles?.some(s => s.stateId === stateId && s.tokenType === tokenType))
    return false;

  notifyOpenProjectChange(p => {
    const target = p.languagesStyles.find(s => s.id === styleId);
    target.stateTokenStyles = target.stateTokenStyles.filter(s => !(s.stateId === stateId && s.tokenType === tokenType));
  }, 'languagesStyles');
  return true;
}

/**
 * Changes the look of one rule in one state (created from `base` if missing). Quick changes of
 * the same override in a row are one undo step.
 * @param {Object} project
 * @param {string} styleId - a project style
 * @param {string} stateId
 * @param {string} ruleId
 * @param {{ color?: string, bold?: boolean, italic?: boolean, underline?: boolean }} changes
 * @param {Object} [base] - createTokenStyle(…) of a new override
 * @returns {boolean}
 */
export function updateStyleOverride(project, styleId, stateId, ruleId, changes, base = null) {
  if (!project?.languagesStyles?.some(s => s.id === styleId))
    return false;

  notifyOpenProjectChange(p => {
    const style = p.languagesStyles.find(s => s.id === styleId);
    style.overrides ??= [];
    let override = style.overrides.find(o => o.stateId === stateId && o.ruleId === ruleId);
    if (!override) {
      override = createStyleOverride(stateId, ruleId, { ...(base ?? createTokenStyle(TokenType.OTHER, changes.color)) });
      style.overrides.push(override);
    }
    Object.assign(override.style, changes);
  }, 'languagesStyles', { history: { key: `styleOverride:${styleId}:${stateId}:${ruleId}` } });
  return true;
}

/**
 * @param {Object} project
 * @param {string} styleId
 * @param {string} stateId
 * @param {string} ruleId
 * @returns {boolean}
 */
export function removeStyleOverride(project, styleId, stateId, ruleId) {
  const style = project?.languagesStyles?.find(s => s.id === styleId);
  if (!style?.overrides?.some(o => o.stateId === stateId && o.ruleId === ruleId))
    return false;

  notifyOpenProjectChange(p => {
    const target = p.languagesStyles.find(s => s.id === styleId);
    target.overrides = target.overrides.filter(o => !(o.stateId === stateId && o.ruleId === ruleId));
  }, 'languagesStyles');
  return true;
}

/**
 * @param {Object} project
 * @param {string} styleId - a project style
 * @param {Object} rule - createStyleCustomRule(…), added at the end (lowest priority of the custom rules)
 * @returns {Object|null} the rule
 */
export function addStyleCustomRule(project, styleId, rule) {
  if (!project?.languagesStyles?.some(s => s.id === styleId))
    return null;
  notifyOpenProjectChange(p => {
    const style = p.languagesStyles.find(s => s.id === styleId);
    style.customRules ??= [];
    style.customRules.push(rule);
  }, 'languagesStyles');
  return rule;
}

/**
 * Changes a custom rule (pattern, filters, look). Quick changes of one rule are one undo step.
 * @param {Object} project
 * @param {string} styleId
 * @param {string} ruleId
 * @param {Object} changes
 * @returns {boolean}
 */
export function updateStyleCustomRule(project, styleId, ruleId, changes) {
  const style = project?.languagesStyles?.find(s => s.id === styleId);
  if (!style?.customRules?.some(r => r.id === ruleId))
    return false;
  notifyOpenProjectChange(p => {
    const rule = p.languagesStyles.find(s => s.id === styleId).customRules.find(r => r.id === ruleId);
    Object.assign(rule, changes);
  }, 'languagesStyles', { history: { key: `styleCustomRule:${styleId}:${ruleId}` } });
  return true;
}

export function removeStyleCustomRule(project, styleId, ruleId) {
  const style = project?.languagesStyles?.find(s => s.id === styleId);
  if (!style?.customRules?.some(r => r.id === ruleId))
    return false;
  notifyOpenProjectChange(p => {
    const target = p.languagesStyles.find(s => s.id === styleId);
    target.customRules = target.customRules.filter(r => r.id !== ruleId);
  }, 'languagesStyles');
  return true;
}

/**
 * Moves a custom rule up (-1) or down (1): the first matching rule wins.
 * @returns {boolean}
 */
export function moveStyleCustomRule(project, styleId, ruleId, direction) {
  const rules = project?.languagesStyles?.find(s => s.id === styleId)?.customRules ?? [];
  const index = rules.findIndex(r => r.id === ruleId);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= rules.length)
    return false;
  notifyOpenProjectChange(p => {
    const list = p.languagesStyles.find(s => s.id === styleId).customRules;
    const [rule] = list.splice(index, 1);
    list.splice(target, 0, rule);
  }, 'languagesStyles');
  return true;
}

/**
 * Collects the names of every state/rule a style references, so the style
 * can be matched against a language whose ids differ (e.g. built-in
 * languages get new state/rule ids on every app start).
 * @param {Object} style
 * @param {Object|null} lang - the language the style belongs to
 * @returns {{ langName: string|null, states: Object, rules: Object }}
 */
export function buildHighlightStyleRefs(style, lang) {
  const refs = { langName: lang?.name ?? null, states: {}, rules: {} };

  const addState = (stateId) => {
    const s = findSyntaxState(lang, stateId);
    if (s)
      refs.states[stateId] = s.name;
    return s;
  };

  style.stateTokenStyles?.forEach(sts => addState(sts.stateId));
  style.customRules?.forEach(r => r.stateId && addState(r.stateId));
  style.overrides?.forEach(o => {
    const s = addState(o.stateId);
    const rule = findSyntaxStateRule(s, o.ruleId);
    if (rule)
      refs.rules[o.ruleId] = rule.name;
  });

  return refs;
}

/**
 * Checks element by element whether a style fits a language. States/rules
 * are resolved by id first, then by name (via `refs`). Returns a copy of the
 * style with its ids remapped onto `lang`; elements that couldn't be
 * resolved are kept unchanged so they can still be adjusted later.
 * @param {Object} style
 * @param {Object} lang
 * @param {Object|null} [refs] - see buildHighlightStyleRefs
 * @returns {{ style: Object, total: number, missing: number }}
 */
export function matchHighlightStyleToLang(style, lang, refs = null) {
  const copy = JSON.parse(JSON.stringify(style));
  copy.langId = lang?.id ?? null;

  let missing = 0;

  const resolveState = (stateId) => {
    const name = refs?.states?.[stateId];
    return findSyntaxState(lang, stateId)
      ?? (name != null ? findSyntaxStateByName(lang, name) : null);
  };

  copy.stateTokenStyles.forEach(sts => {
    const s = resolveState(sts.stateId);
    if (!s) {
      missing++;
      return;
    }
    sts.stateId = s.id;
  });

  copy.overrides.forEach(o => {
    const s = resolveState(o.stateId);
    const name = refs?.rules?.[o.ruleId];
    const rule = findSyntaxStateRule(s, o.ruleId)
      ?? (name != null ? s?.rules?.find(r => r.name === name) ?? null : null);

    if (!s || !rule) {
      missing++;
      return;
    }
    o.stateId = s.id;
    o.ruleId = rule.id;
  });

  // a custom rule without a state filter fits every language
  copy.customRules ??= [];
  const stateRules = copy.customRules.filter(r => r.stateId);
  stateRules.forEach(r => {
    const s = resolveState(r.stateId);
    if (!s) {
      missing++;
      return;
    }
    r.stateId = s.id;
  });

  return {
    style: copy,
    total: copy.stateTokenStyles.length + copy.overrides.length + stateRules.length,
    missing,
  };
}

/**
 * @param {Object} project
 * @param {string} syntaxDefinitionId
 * @param {string} highlightStyleId
 * @returns {number} id of the style. defaults to 0 if the style was not found
 */
export function highlightStyleIdToIndex(project, langId, highlightStyleId) {
  const styles = getHighlightStylesForLang(project, langId);
  const index = styles.findIndex(s => s.id === highlightStyleId);
  return index >= 0 ? index : 0;
}

// ─── Navigation ───────────────────────────────────────────────────────────────

export function openSyntaxDefinitionEditor(project, lang) {
  if (!lang)
    return;
  updateSyntaxDefinition(project, lang.id, { lastOpenedAt: Date.now() }, { trackChange: false });
  eventBus.emit('save:request');
  eventBus.emit('navigate:languageEditor', { langId: lang.id });
}