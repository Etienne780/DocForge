import { eventBus } from '@core/EventBus.js';
import { state } from '@core/State.js';
import { viewManager } from '@core/ViewManager.js';
import { t } from '@core/i18n/I18n.js';
import { confirmLeaveEditors, getEditorBackRoute } from '@common/EditorLeaveGuard.js';
import { getOpenProject, notifyOpenProjectChange } from '@data/ProjectManager.js';
import {
  TokenType,
  RuleType,
  PatternType,
  TransitionType,
  RegisterScope,
  createSyntaxDefinition,
  createSyntaxState,
  createSyntaxStateRule,
  createSyntaxRuleAction,
  createSyntaxExample,
  createSymbolRegister,
  createPredefinedSymbol,
  createSyntaxStateTransition,
  createHighlightStyle,
  createDefaultTokenStyles,
  findHighlightStyle,
  updateHighlightTokenStyle,
  findSyntaxDefinition,
  removeSyntaxDefinition,
  toLanguageName,
  updateSyntaxDefinition,
  openSyntaxDefinitionEditor,
} from '@data/SyntaxDefinitionManager.js';
import { getFreeName } from '@common/Common.js';
import { getRulePatternSource, getRuleRegexFlags } from '@data/SyntaxDefinitionTypes.js';
import { LANG_EDITOR_EVENTS, getEditedLanguage, getPreviewStyleId, setPreviewStyleId } from '@views/languageEditor/components/helpers/LangEditorHelper.js';
import { defineTutorial } from '../TutorialDefinition.js';

/*
 * Tutorial of the language editor: builds the language "Tutorial" step by step
 * (func name(params) … cnuf with if (…) … else if (…) … fi). Every build step is a list of
 * specs; the checks, the highlighted element and "Do it for me" are made from them.
 */

const tx = (key, vars) => t(`tutorial.languageEditor.${key}`, vars);

const LANGUAGE_EDITOR_ROUTE = 'navigate:languageEditor';
const GENERAL = 'general';
const IDENTIFIER_PATTERN = '\\b[A-Za-z_]\\w*\\b';

const EXAMPLE_CODE = `func isLeapYear(year, strict)
  if (year mod 400 = 0)
    return true
  else if (year mod 100 = 0)
    return false
  fi
  return year mod 4 = 0
cnuf

print(isLeapYear(2024), year, myfunc, funcs)
`;

// ─── Build specs ──────────────────────────────────────────────────────────────
// rule:    { state, name, pattern, finds, notIn?, tokenType?, register?: { type, scope }, transition?: { type, target? }, above?: string[] }
//          finds: text the pattern must match completely, notIn: text it must not match anywhere
//          above: rule names ('@include' = the include of general) it has to stand above
// include: { state, include: 'general' } - an include rule of general, the last rule of the state
// state:   { newState } - a state the user creates, first spec of the step

const SPECS = {
  funcStart: [
    { state: 'root', name: 'funcStart', pattern: '\\bfunc\\b', finds: 'func', notIn: 'myfunc funcs', tokenType: TokenType.KEYWORD },
  ],
  funcHeader: [
    { newState: 'funcHeader' },
    { state: 'root', name: 'funcStart', transition: { type: TransitionType.PUSH, target: 'funcHeader' } },
  ],
  funcName: [
    { state: 'funcHeader', name: 'funcName', pattern: IDENTIFIER_PATTERN, finds: 'isLeapYear', tokenType: TokenType.FUNCTION,
      register: { type: TokenType.FUNCTION, scope: RegisterScope.GLOBAL } },
  ],
  paramsOpen: [
    { newState: 'funcParams' },
    { state: 'funcHeader', name: 'paramsOpen', pattern: '\\(', finds: '(', tokenType: TokenType.PUNCTUATION,
      transition: { type: TransitionType.SET, target: 'funcParams' } },
  ],
  param: [
    { state: 'funcParams', name: 'param', pattern: IDENTIFIER_PATTERN, finds: 'year', tokenType: TokenType.PARAMETER,
      register: { type: TokenType.PARAMETER, scope: RegisterScope.STATE } },
  ],
  paramsClose: [
    { newState: 'funcBody' },
    { state: 'funcParams', name: 'paramsClose', pattern: '\\)', finds: ')', tokenType: TokenType.PUNCTUATION,
      transition: { type: TransitionType.SET, target: 'funcBody' } },
    { state: 'funcParams', include: GENERAL },
  ],
  funcEnd: [
    { state: 'funcBody', name: 'funcEnd', pattern: '\\bcnuf\\b', finds: 'cnuf', notIn: 'cnufs', tokenType: TokenType.KEYWORD,
      transition: { type: TransitionType.POP } },
  ],
  includes: [
    { state: 'funcBody', include: GENERAL },
    { state: 'root', include: GENERAL },
  ],
  ifStart: [
    { newState: 'condition' },
    { state: 'funcBody', name: 'ifStart', pattern: '\\bif\\b', finds: 'if', notIn: 'lift iffy', tokenType: TokenType.KEYWORD,
      transition: { type: TransitionType.PUSH, target: 'condition' }, above: ['@include'] },
  ],
  condition: [
    { newState: 'ifBody' },
    { state: 'condition', name: 'condEnd', pattern: '\\)', finds: ')', tokenType: TokenType.PUNCTUATION,
      transition: { type: TransitionType.SET, target: 'ifBody' } },
    { state: 'condition', include: GENERAL },
  ],
  ifBody: [
    { state: 'ifBody', name: 'elseIf', pattern: '\\belse\\s+if\\b', finds: 'else if', tokenType: TokenType.KEYWORD,
      transition: { type: TransitionType.SET, target: 'condition' }, above: ['else'] },
    { state: 'ifBody', name: 'else', pattern: '\\belse\\b', finds: 'else', tokenType: TokenType.KEYWORD },
    { state: 'ifBody', name: 'fi', pattern: '\\bfi\\b', finds: 'fi', notIn: 'final first', tokenType: TokenType.KEYWORD,
      transition: { type: TransitionType.POP } },
    { state: 'ifBody', include: GENERAL },
  ],
};

const patternOf = (key, index = 0) => SPECS[key][index].pattern;

// the symbols step: `print` is never declared in the example, so it is predefined
const PREDEFINED = { name: 'print', tokenType: TokenType.FUNCTION };
// the colors step: the token type whose color the user changes
const COLOR_TYPE = TokenType.KEYWORD;
const COLOR_CHOICES = ['#e5c07b', '#c678dd'];

// ─── Language lookups ─────────────────────────────────────────────────────────

const sameName = (a, b) => a?.trim().toLowerCase() === b.toLowerCase();
const findState = (lang, name) => lang?.states.find(s => sameName(s.name, name)) ?? null;
const findRule = (syntaxState, name) => syntaxState?.rules.find(r => r.type !== RuleType.INCLUDE && sameName(r.name, name)) ?? null;

function findInclude(lang, syntaxState, target) {
  const targetId = findState(lang, target)?.id;
  return syntaxState?.rules.find(r => r.type === RuleType.INCLUDE && targetId && r.includeStateId === targetId) ?? null;
}

/** Pattern of a match rule as the highlighter compiles it, null if it is empty or doesn't compile. */
function compileRule(rule) {
  const source = getRulePatternSource(rule);
  if (!source)
    return null;
  try {
    return new RegExp(source, getRuleRegexFlags(rule));
  } catch {
    return null;
  }
}

function isPatternOk(rule, spec) {
  if (!rule || rule.type !== RuleType.MATCH)
    return false;
  const regex = compileRule(rule);
  if (!regex)
    return false;
  const found = regex.exec(spec.finds);
  if (!found || found.index !== 0 || found[0] !== spec.finds)
    return false;
  if (!spec.notIn)
    return true;
  regex.lastIndex = 0;
  const wrong = regex.exec(spec.notIn);
  return !wrong || wrong[0] === '';
}

function isTransitionOk(lang, rule, transition) {
  const actual = rule?.action?.transition;
  if (!actual || actual.type !== transition.type)
    return false;
  if (transition.type === TransitionType.POP)
    return (actual.popCount ?? 1) === 1;
  const target = findState(lang, transition.target);
  return !!target && actual.targetStateId === target.id;
}

function isRegisterOk(rule, register) {
  const actual = rule?.action?.register;
  return !!actual && actual.tokenType === register.type && (actual.scope ?? RegisterScope.GLOBAL) === register.scope;
}

/** True if `rule` stands above every rule of `names` that exists in the state. */
function isAboveOk(lang, syntaxState, rule, names) {
  const index = syntaxState.rules.indexOf(rule);
  return names.every(name => {
    const other = name === '@include' ? findInclude(lang, syntaxState, GENERAL) : findRule(syntaxState, name);
    return !other || syntaxState.rules.indexOf(other) > index;
  });
}

// ─── Checks ───────────────────────────────────────────────────────────────────

/** @returns {{ label: string, done: boolean, part: string, spec: Object }[]} */
function specChecks(ctx, specs) {
  const lang = getEditedLanguage(ctx.langId);
  const checks = [];
  const add = (spec, part, label, done) => checks.push({ spec, part, label, done: !!done });

  for (const spec of specs) {
    if (spec.newState) {
      add(spec, 'state', tx('check.state', { state: spec.newState }), findState(lang, spec.newState));
      continue;
    }

    const syntaxState = findState(lang, spec.state);

    if (spec.include) {
      const include = findInclude(lang, syntaxState, spec.include);
      add(spec, 'include', tx('check.include', { target: spec.include, state: spec.state }),
        include && syntaxState.rules.at(-1) === include);
      continue;
    }

    const rule = findRule(syntaxState, spec.name);
    add(spec, 'rule', tx('check.rule', { rule: spec.name, state: spec.state }), rule);
    if (spec.pattern) {
      add(spec, 'pattern', spec.notIn
        ? tx('check.patternNotIn', { finds: spec.finds, notIn: spec.notIn })
        : tx('check.pattern', { finds: spec.finds }), isPatternOk(rule, spec));
    }
    if (spec.tokenType)
      add(spec, 'tokenType', tx('check.tokenType', { type: spec.tokenType }), rule?.action?.tokenType === spec.tokenType);
    if (spec.register) {
      add(spec, 'register', tx('check.register', { type: spec.register.type, scope: t(`languageEditor.props.${spec.register.scope === RegisterScope.STATE ? 'scopeState' : 'scopeGlobal'}`) }),
        isRegisterOk(rule, spec.register));
    }
    if (spec.transition) {
      add(spec, 'transition', spec.transition.type === TransitionType.POP
        ? tx('check.transitionPop')
        : tx('check.transition', { type: spec.transition.type, state: spec.transition.target }), isTransitionOk(lang, rule, spec.transition));
    }
    for (const name of spec.above ?? []) {
      add(spec, 'above', name === '@include'
        ? tx('check.aboveInclude', { rule: spec.name })
        : tx('check.above', { rule: spec.name, other: name }), rule && isAboveOk(lang, syntaxState, rule, [name]));
    }
  }
  return checks;
}

// ─── Target ───────────────────────────────────────────────────────────────────

const inEditor = selector => document.querySelector(`.language-editor ${selector}`);
const stateRow = stateId => inEditor(`.lang-tree__row--state[data-state-id="${CSS.escape(stateId)}"]`);
const ruleRow = ruleId => inEditor(`.lang-tree__row--rule[data-rule-id="${CSS.escape(ruleId)}"]`);
const addStateButton = () => inEditor('.lang-sidebar-left__header .icon-button');
const propertiesPanel = () => inEditor('.lang-sidebar-right');

/** Where the user has to act next for the first open check of a build step. */
function specTarget(ctx, specs) {
  const lang = getEditedLanguage(ctx.langId);
  const open = specChecks(ctx, specs).find(check => !check.done);
  if (!open)
    return propertiesPanel();

  const { spec, part } = open;
  if (part === 'state')
    return addStateButton();
  const syntaxState = findState(lang, spec.state);
  if (!syntaxState)
    return addStateButton();
  if (part === 'include' || part === 'rule')
    return stateRow(syntaxState.id);
  if (part === 'transition' && spec.transition.target && !findState(lang, spec.transition.target))
    return addStateButton();

  const rule = findRule(syntaxState, spec.name);
  const row = ruleRow(rule.id);
  if (part === 'above')
    return row ?? stateRow(syntaxState.id);
  if (row && !row.classList.contains('is-selected'))
    return row;
  return propertiesPanel();
}

// ─── Do it for me ─────────────────────────────────────────────────────────────

function moveBefore(rules, rule, other) {
  rules.splice(rules.indexOf(rule), 1);
  rules.splice(rules.indexOf(other), 0, rule);
}

/** Applies the specs of a build step as one undo step and selects its last rule. */
function applySpecs(ctx, specs, label) {
  let selection = null;
  notifyOpenProjectChange(project => {
    const lang = findSyntaxDefinition(ctx.langId, project.languages);
    if (!lang)
      return;
    const ensureState = name => {
      let syntaxState = findState(lang, name);
      if (!syntaxState) {
        syntaxState = createSyntaxState(name);
        lang.states.push(syntaxState);
      }
      return syntaxState;
    };

    for (const spec of specs) {
      if (spec.newState) {
        ensureState(spec.newState);
        continue;
      }
      const syntaxState = ensureState(spec.state);
      if (spec.include) {
        const target = ensureState(spec.include);
        let include = findInclude(lang, syntaxState, spec.include);
        if (!include) {
          include = createSyntaxStateRule(getFreeName(spec.include, syntaxState.rules.map(r => r.name)));
          include.type = RuleType.INCLUDE;
          include.includeStateId = target.id;
        } else {
          syntaxState.rules.splice(syntaxState.rules.indexOf(include), 1);
        }
        syntaxState.rules.push(include);
        selection = { stateId: syntaxState.id, ruleId: include.id };
        continue;
      }

      let rule = findRule(syntaxState, spec.name);
      if (!rule) {
        rule = createSyntaxStateRule(spec.name);
        syntaxState.rules.push(rule);
      }
      rule.type = RuleType.MATCH;
      rule.action ??= createSyntaxRuleAction();
      if (spec.pattern && !isPatternOk(rule, spec)) {
        rule.patternType = PatternType.REGEX;
        rule.pattern = spec.pattern;
        rule.caseInsensitive = false;
      }
      if (spec.tokenType)
        rule.action.tokenType = spec.tokenType;
      if (spec.register)
        rule.action.register = createSymbolRegister(spec.register.type, spec.register.scope);
      if (spec.transition) {
        const targetId = spec.transition.target ? ensureState(spec.transition.target).id : null;
        rule.action.transition = createSyntaxStateTransition(spec.transition.type, targetId, 1);
      }
      selection = { stateId: syntaxState.id, ruleId: rule.id };
    }

    // order: "above" rules before the others, includes stay last
    for (const spec of specs.filter(s => !s.newState)) {
      const syntaxState = findState(lang, spec.state);
      const rule = spec.name && findRule(syntaxState, spec.name);
      for (const name of spec.above ?? []) {
        const other = name === '@include' ? findInclude(lang, syntaxState, GENERAL) : findRule(syntaxState, name);
        if (rule && other && syntaxState.rules.indexOf(other) < syntaxState.rules.indexOf(rule))
          moveBefore(syntaxState.rules, rule, other);
      }
    }
  }, 'languages', { history: { label: tx('undoApply', { step: label }) } });

  if (selection)
    eventBus.emit(LANG_EDITOR_EVENTS.select, selection);
}

/** One build step of the tutorial. */
function buildStep(key, textVars = () => ({})) {
  return {
    title: () => tx(`steps.${key}.title`),
    text: () => tx(`steps.${key}.text`, { pattern: SPECS[key].find(s => s.pattern)?.pattern ?? '', ...textVars() }),
    target: ctx => specTarget(ctx, SPECS[key]),
    checks: ctx => specChecks(ctx, SPECS[key]),
    apply: ctx => applySpecs(ctx, SPECS[key], tx(`steps.${key}.title`)),
  };
}

// ─── Symbols and colors ───────────────────────────────────────────────────────

const previewTab = tab => inEditor(`.lang-preview__tab[data-tab="${tab}"]`);
const isTabActive = tab => !!previewTab(tab)?.classList.contains('is-active');

function hasPredefinedSymbol(ctx) {
  const lang = getEditedLanguage(ctx.langId);
  return !!lang?.predefinedSymbols?.some(s => s.name?.trim() === PREDEFINED.name && s.tokenType === PREDEFINED.tokenType);
}

/** Add `print` in the Symbols tab, then go back to the Preview tab to see it colored. */
const symbolsStep = {
  title: () => tx('steps.symbols.title'),
  text: () => tx('steps.symbols.text', { symbol: PREDEFINED.name, type: PREDEFINED.tokenType }),
  target: ctx => {
    if (hasPredefinedSymbol(ctx))
      return previewTab('preview');
    return isTabActive('symbols') ? inEditor('.lang-preview__symbols') : previewTab('symbols');
  },
  checks: ctx => {
    const added = hasPredefinedSymbol(ctx);
    return [
      { label: tx('check.predefined', { symbol: PREDEFINED.name, type: PREDEFINED.tokenType }), done: added },
      { label: tx('check.previewTab'), done: added && isTabActive('preview') },
    ];
  },
  apply: ctx => {
    if (!hasPredefinedSymbol(ctx)) {
      notifyOpenProjectChange(project => {
        const lang = findSyntaxDefinition(ctx.langId, project.languages);
        if (!lang)
          return;
        lang.predefinedSymbols ??= [];
        const symbol = lang.predefinedSymbols.find(s => s.name?.trim() === PREDEFINED.name);
        if (symbol)
          symbol.tokenType = PREDEFINED.tokenType;
        else
          lang.predefinedSymbols.push(createPredefinedSymbol(PREDEFINED.name, PREDEFINED.tokenType));
      }, 'languages', { history: { label: tx('undoApply', { step: tx('steps.symbols.title') }) } });
    }
    previewTab('preview')?.click();
  },
};

function previewStyleColor(ctx) {
  const project = getOpenProject();
  const lang = getEditedLanguage(ctx.langId);
  if (!project || !lang)
    return null;
  const style = findHighlightStyle(project, getPreviewStyleId(project, lang));
  return style?.tokenStyles?.find(ts => ts.tokenType === COLOR_TYPE)?.color ?? null;
}

const colorsButton = () => inEditor('.lang-preview__colors-button');

/** Change the color of `keyword` in the quick colors (done when it differs from the color the step started with). */
const colorsStep = {
  title: () => tx('steps.colors.title'),
  text: () => tx('steps.colors.text', { type: COLOR_TYPE }),
  target: () => {
    if (!colorsButton()?.classList.contains('is-active'))
      return colorsButton();
    return inEditor(`.lang-preview__color-row[data-token-type="${COLOR_TYPE}"]`) ?? inEditor('.lang-preview__drawer');
  },
  checks: ctx => {
    const color = previewStyleColor(ctx);
    if (ctx.colorAtStart === undefined)
      ctx.colorAtStart = color;
    return [{ label: tx('check.color', { type: COLOR_TYPE }), done: !!color && color !== ctx.colorAtStart }];
  },
  apply: ctx => {
    if (isTabActive('symbols'))
      previewTab('preview')?.click();
    if (!colorsButton()?.classList.contains('is-active'))
      colorsButton()?.click();
    const project = getOpenProject();
    const lang = getEditedLanguage(ctx.langId);
    const current = previewStyleColor(ctx);
    const color = COLOR_CHOICES.find(c => c !== current && c !== ctx.colorAtStart);
    if (project && lang)
      updateHighlightTokenStyle(project, getPreviewStyleId(project, lang), COLOR_TYPE, { color });
  },
};

function infoStep(key, target = null, textVars = () => ({})) {
  return {
    title: () => tx(`steps.${key}.title`),
    text: ctx => tx(`steps.${key}.text`, { name: languageName(ctx), ...textVars() }),
    target: target ? () => target() : null,
  };
}

// ─── Tutorial language ────────────────────────────────────────────────────────

function languageName(ctx) {
  return getEditedLanguage(ctx.langId)?.name ?? tx('languageName');
}

function matchRule(name, pattern, tokenType, patternType = PatternType.REGEX) {
  const rule = createSyntaxStateRule(name);
  rule.patternType = patternType;
  rule.pattern = pattern;
  rule.action.tokenType = tokenType;
  return rule;
}

/** The language of the tutorial: root (empty), general (prepared), an example and a style. */
function createTutorialLanguage() {
  const project = getOpenProject();
  const lang = createSyntaxDefinition(toLanguageName(getFreeName(tx('languageName'), (project.languages ?? []).map(l => l.name))));
  const general = createSyntaxState(GENERAL);
  general.rules.push(
    matchRule('numbers', '\\b\\d+\\b', TokenType.NUMBER),
    matchRule('keywords', ['return', 'true', 'false', 'mod'], TokenType.KEYWORD, PatternType.KEYWORDS),
    matchRule('identifiers', IDENTIFIER_PATTERN, TokenType.IDENTIFIER),
    matchRule('operators', '[=+\\-*/<>]', TokenType.OPERATOR),
    matchRule('punctuation', '[(),]', TokenType.PUNCTUATION),
  );
  lang.states.push(general);
  lang.examples.push(createSyntaxExample(tx('exampleName'), EXAMPLE_CODE));

  const style = createHighlightStyle(lang.id, tx('styleName'));
  style.tokenStyles = createDefaultTokenStyles(state.get('isDarkMode') !== false);

  notifyOpenProjectChange(p => {
    p.languages ??= [];
    p.languages.push(lang);
    p.languagesStyles ??= [];
    p.languagesStyles.push(style);
  }, 'languages', { history: { label: tx('undoCreate') } });
  setPreviewStyleId(project, lang.id, style.id);
  return lang;
}

function isLanguageOpen(ctx) {
  const route = viewManager.getCurrentRoute();
  return route?.event === LANGUAGE_EDITOR_ROUTE && route.props?.langId === ctx.langId;
}

async function openLanguage(ctx) {
  const project = getOpenProject();
  const lang = getEditedLanguage(ctx.langId);
  if (!project || !lang || isLanguageOpen(ctx))
    return;
  if (viewManager.getCurrentRoute()?.event !== LANGUAGE_EDITOR_ROUTE) {
    openSyntaxDefinitionEditor(project, lang);
    return;
  }

  // a navigate event doesn't build the shown view again: ask like a navigation, then force it
  const props = { langId: lang.id };
  if (!(await confirmLeaveEditors(LANGUAGE_EDITOR_ROUTE, props)))
    return;
  updateSyntaxDefinition(project, lang.id, { lastOpenedAt: Date.now() }, { trackChange: false });
  await viewManager.show(LANGUAGE_EDITOR_ROUTE, props, { force: true });
}

/**
 * Deletes the tutorial language with its styles (no leave dialog: it is gone) and opens the language
 * the tutorial started in, else goes back like the back button. The editor is built again: a navigate
 * event wouldn't do it.
 */
async function deleteTutorialLanguage(ctx) {
  const project = getOpenProject();
  if (!project)
    return;
  if (getEditedLanguage(ctx.langId))
    removeSyntaxDefinition(project, ctx.langId);

  const source = ctx.sourceId && ctx.sourceId !== ctx.langId
    ? (project.languages ?? []).find(lang => lang.id === ctx.sourceId) ?? null
    : null;
  const { event, props } = source
    ? { event: LANGUAGE_EDITOR_ROUTE, props: { langId: source.id } }
    : getEditorBackRoute();
  if (event === viewManager.getCurrentRoute()?.event)
    await viewManager.show(event, props, { force: true });
  else
    eventBus.emit(event, props);
}

// ─── Steps ────────────────────────────────────────────────────────────────────

export const languageEditorTutorial = defineTutorial({
  id: 'languageEditor',
  viewId: 'languageEditor',
  title: () => tx('title'),
  createContext: () => ({ langId: null, sourceId: viewManager.getCurrentRoute()?.props?.langId ?? null }),

  // the steps after the first one work on the tutorial language
  guard: ctx => {
    if (!ctx.langId || !getEditedLanguage(ctx.langId) || isLanguageOpen(ctx))
      return null;
    const name = languageName(ctx);
    return { text: tx('guard.text', { name }), actionLabel: tx('guard.action', { name }), action: () => openLanguage(ctx) };
  },

  steps: [
    {
      title: () => tx('steps.intro.title'),
      backdrop: true,
      text: ctx => tx('steps.intro.text', { name: ctx.langId ? languageName(ctx) : tx('languageName') }),
      nextLabel: () => tx('steps.intro.next'),
      onNext: ctx => {
        if (!getOpenProject())
          return false;
        if (!ctx.langId || !getEditedLanguage(ctx.langId))
          ctx.langId = createTutorialLanguage().id;
        // the steps point at things in both
        state.set('langSidebarLeftOpen', true);
        state.set('langSidebarRightOpen', true);
        return openLanguage(ctx);
      },
    },
    infoStep('tree', () => inEditor('.lang-sidebar-left')),
    infoStep('preview', () => inEditor('.language-editor__preview-area')),
    infoStep('properties', propertiesPanel),
    buildStep('funcStart'),
    buildStep('funcHeader'),
    infoStep('stuck', () => inEditor('.language-editor__preview-area')),
    buildStep('funcName'),
    buildStep('paramsOpen'),
    buildStep('param'),
    buildStep('paramsClose'),
    buildStep('funcEnd'),
    buildStep('includes'),
    symbolsStep,
    buildStep('ifStart'),
    buildStep('condition'),
    buildStep('ifBody', () => ({
      elseIf: patternOf('ifBody', 0),
      else: patternOf('ifBody', 1),
      fi: patternOf('ifBody', 2),
    })),
    infoStep('beginEnd'),
    colorsStep,
    {
      title: () => tx('steps.debug.title'),
      text: () => tx('steps.debug.text'),
      target: () => inEditor('.lang-preview__mode-button[data-mode="debug"]'),
      checks: () => [{ label: tx('check.debug'), done: !!inEditor('.lang-preview__mode-button[data-mode="debug"].is-active') }],
      apply: () => inEditor('.lang-preview__mode-button[data-mode="debug"]')?.click(),
    },
    infoStep('debugDetails', () => inEditor('.lang-debug__details')),
    {
      ...infoStep('finish'),
      nextLabel: () => tx('steps.finish.keep'),
      secondary: {
        label: () => tx('steps.finish.delete'),
        visible: ctx => !!getEditedLanguage(ctx.langId),
        action: ctx => deleteTutorialLanguage(ctx),
      },
    },
  ],
});
