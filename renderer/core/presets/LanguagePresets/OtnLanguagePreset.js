import {
  createSyntaxDefinition,
  createSyntaxExample,
  createSyntaxState,
  createSyntaxStateRule,
  createSyntaxRuleAction,
  createSyntaxStateTransition,
  createHighlightStyle,
  createTokenStyle,
  createPredefinedSymbol,
  RuleType,
  PatternType,
  TokenType,
  TransitionType,
  OnUnmatched,
} from '@data/SyntaxDefinitionManager.js';

function addRule(syntaxState, name, setup) {
  const rule = createSyntaxStateRule(name);
  setup(rule);
  syntaxState.rules.push(rule);
  return rule;
}

function newState(def, name) {
  const state = createSyntaxState(name);
  def.states.push(state);
  return state;
}

function action(tokenType, transition = null) {
  const result = createSyntaxRuleAction();
  result.tokenType = tokenType;
  result.transition = transition;
  return result;
}

function push(stateId) {
  return createSyntaxStateTransition(TransitionType.PUSH, stateId);
}

function pop(count = 1) {
  return createSyntaxStateTransition(TransitionType.POP, null, count);
}

function include(state) {
  return { includeStateId: state.id };
}

export function createOtnLanguage() {
  const def = createSyntaxDefinition('OTN');

  def.aliases = ['otn'];
  def.id = 'OtnLang';
  def.builtIn = true;
  def.symbolHoisting = false;

  const root = def.states.find(s => s.id === def.rootStateId);

  // Built-in symbols.
  const predefined = [
    ['int', TokenType.TYPE],
    ['int64', TokenType.TYPE],
    ['uint64', TokenType.TYPE],
    ['float', TokenType.TYPE],
    ['double', TokenType.TYPE],
    ['bool', TokenType.TYPE],
    ['String', TokenType.TYPE],
    ['string', TokenType.TYPE],
    ['object', TokenType.TYPE],
    ['list', TokenType.TYPE],
    ['any', TokenType.TYPE],
    ['Ref', TokenType.KEYWORD],
    ['true', TokenType.LITERAL],
    ['false', TokenType.LITERAL],
    ['version', TokenType.KEYWORD],
    ['defType', TokenType.KEYWORD],
    ['defName', TokenType.KEYWORD],
    ['object', TokenType.KEYWORD],
  ];

  def.predefinedSymbols = predefined.map(([name, type]) =>
    createPredefinedSymbol(name, type)
  );

  // States.
  const shared = newState(def, 'shared_rules');
  const strDouble = newState(def, 'string_double');
  const strEscape = newState(def, 'string_escape');
  const blockComment = newState(def, 'block_comment');

  // object_entries: matches object headers ("Name[N] {") and everything that
  // stands after them as a plain data row (numbers / strings already come
  // from "shared", commas / semicolons / brackets too, see below).
  // Used by root AND objectBody via INCLUDE, so objects are matched inside
  // and OUTSIDE of an "@object: {}" block.
  const objectEntries = newState(def, 'object_entries');

  const objectBody = newState(def, 'object_body');
  const objectFields = newState(def, 'object_fields');

  const defType = newState(def, 'def_type');
  const defName = newState(def, 'def_name');

  // String escapes.
  strEscape.onUnmatched = OnUnmatched.CHARACTER;

  addRule(strEscape, 'escape_sequence', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern =
      /\\(?:[\\abfnrtv"']|[0-7]{1,3}|x[0-9a-fA-F]{2})/.source;
    r.action = action(TokenType.ESCAPE);
  });

  strDouble.onUnmatched = OnUnmatched.CHARACTER;

  addRule(strDouble, 'include_escape', r => {
    r.type = RuleType.INCLUDE;
    r.includeStateId = strEscape.id;
  });

  // Comments.
  blockComment.onUnmatched = OnUnmatched.CHARACTER;
  blockComment.contentTokenType = TokenType.COMMENT;

  addRule(shared, 'line_comment', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\/\/.*/.source;
    r.action = action(TokenType.COMMENT);
  });

  addRule(shared, 'block_comment', r => {
    r.type = RuleType.BEGIN_END;
    r.begin = /\/\*/.source;
    r.end = /\*\//.source;
    r.beginAction = action(
      TokenType.COMMENT,
      push(blockComment.id)
    );
    r.endAction = action(
      TokenType.COMMENT,
      pop()
    );
    r.contentTokenType = TokenType.COMMENT;
    r.innerStateId = blockComment.id;
  });

  // Strings.
  addRule(shared, 'string_double', r => {
    r.type = RuleType.BEGIN_END;
    r.begin = '"';
    r.end = '"';
    r.beginAction = action(
      TokenType.STRING,
      push(strDouble.id)
    );
    r.endAction = action(
      TokenType.STRING,
      pop()
    );
    r.contentTokenType = TokenType.STRING;
    r.innerStateId = strDouble.id;
  });

  // References in 'any' values (since version 2): "Name#index" or
  // "defTypeId#index", also inside of lists. Must come before "number", so the
  // @defType ID is not colored as a number; the index after "#" is then
  // matched by "number" as usual.
  addRule(shared, 'any_reference_target', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /(?:[A-Za-z_]\w*|\d+)(?=#\d)/.source;
    r.action = action(TokenType.TYPE);
  });

  addRule(shared, 'any_reference_index', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /#(?=\d)/.source;
    r.action = action(TokenType.OPERATOR);
  });

  // Numbers.
  addRule(shared, 'number', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern =
      /-?(?:\d+\.\d+|\d+)(?:[eE][+-]?\d+)?/.source;
    r.action = action(TokenType.NUMBER);
  });

  addRule(shared, 'boolean', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b(?:true|false)\b/.source;
    r.action = action(TokenType.LITERAL);
  });

  // Generic punctuation that can show up almost everywhere: commas /
  // semicolons as value separators, "[" "]" for array literals in data rows
  // (nested to any depth, e.g. "[[1, 2], [3]]"; no depth has to be counted
  // here, so one token per bracket is enough).
  addRule(shared, 'comma', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /,/.source;
    r.action = action(TokenType.PUNCTUATION);
  });

  addRule(shared, 'semicolon', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /;/.source;
    r.action = action(TokenType.PUNCTUATION);
  });

  addRule(shared, 'bracket_open', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\[/.source;
    r.action = action(TokenType.PUNCTUATION);
  });

  addRule(shared, 'bracket_close', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\]/.source;
    r.action = action(TokenType.PUNCTUATION);
  });

  // Directives.
  addRule(shared, 'version_directive', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /@version\b/.source;
    r.action = action(TokenType.KEYWORD);
  });

  addRule(shared, 'def_type_directive', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /@defType\b/.source;
    r.action = action(
      TokenType.KEYWORD,
      push(defType.id)
    );
  });

  addRule(shared, 'def_name_directive', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /@defName\b/.source;
    r.action = action(
      TokenType.KEYWORD,
      push(defName.id)
    );
  });

  // Fallback: @object without a "{" right after it.
  addRule(shared, 'object_directive', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /@object\b/.source;
    r.action = action(TokenType.KEYWORD);
  });

  // ── object_entries ───────────────────────────────────────────────────
  // Object header, e.g. "Weapon[3] {" or "Enemies[2] {".
  addRule(objectEntries, 'object_name', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /[A-Za-z_]\w*(?=\s*\[\s*\d+\s*\]\s*\{)/.source;
    r.action = action(TokenType.FUNCTION);
  });

  addRule(objectEntries, 'row_count', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\[\s*\d+\s*\]/.source;
    r.action = action(TokenType.NUMBER);
  });

  addRule(objectEntries, 'object_open', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\{/.source;
    r.action = action(
      TokenType.PUNCTUATION,
      push(objectFields.id)
    );
  });

  // ── root ─────────────────────────────────────────────────────────────
  addRule(root, 'object_block', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /@object\s*:\s*\{/.source;
    r.action = action(
      TokenType.KEYWORD,
      push(objectBody.id)
    );
  });

  addRule(root, 'include_object_entries', r => {
    r.type = RuleType.INCLUDE;
    r.includeStateId = objectEntries.id;
  });

  // ── object_body ──────────────────────────────────────────────────────
  // Closing "}" of the WHOLE @object block -> back to root.
  addRule(objectBody, 'object_close', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\}/.source;
    r.action = action(
      TokenType.PUNCTUATION,
      pop()
    );
  });

  addRule(objectBody, 'include_object_entries', r => {
    r.type = RuleType.INCLUDE;
    r.includeStateId = objectEntries.id;
  });

  // ── object_fields ────────────────────────────────────────────────────
  // Field type before "/": number, "Ref<Type>" or identifier, followed by any
  // number of "[]" (arrays nested to any depth, e.g. "Ref<Weapon>[][]/grid"),
  // then the separator "/".
  addRule(objectFields, 'field_type', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern =
      /(?:\d+|Ref<[A-Za-z_]\w*>|[A-Za-z_]\w*)(?=(?:\s*\[\])*\s*\/)/.source;
    r.action = action(TokenType.TYPE);
  });

  // Array marker "[]" after the type: matches one pair per call and is hit again
  // for each further one ("[][][]" ...), so any nesting depth works.
  addRule(objectFields, 'field_array', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\[\]/.source;
    r.action = action(TokenType.PUNCTUATION);
  });

  addRule(objectFields, 'field_separator', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\//.source;
    r.action = action(TokenType.OPERATOR);
  });

  // Field name right after "/": identifier OR numeric index (reference into
  // the @defName table, e.g. "1/0", "0/1").
  addRule(objectFields, 'field_name', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /(?<=\/)\s*(?:[A-Za-z_]\w*|\d+)/.source;
    r.action = action(TokenType.VARIABLE);
  });

  // End of the field declarations: the list closes directly with "}" (NO ";"
  // before it, e.g. "0/id, 0/level, 1/0\n};"). pop() goes back to the state that
  // pushed objectFields (root OR object_body, stack based, right for both).
  addRule(objectFields, 'field_close', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\}/.source;
    r.action = action(
      TokenType.PUNCTUATION,
      pop()
    );
  });

  addRule(objectFields, 'include_shared', r => {
    r.type = RuleType.INCLUDE;
    r.includeStateId = shared.id;
  });

  // @defType.
  addRule(defType, 'colon', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /:/.source;
    r.action = action(TokenType.PUNCTUATION);
  });

  addRule(defType, 'type_name', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern =
      /\b(?:int|int64|uint64|float|double|bool|String|string|object|list|any|Ref)\b/
        .source;
    r.action = action(TokenType.TYPE);
  });

  // Object names in @defType (since version 2, e.g. "Weapon = 3"): used as
  // column type and in references, so they get the type color too.
  addRule(defType, 'definition_name', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /[A-Za-z_]\w*(?=\s*=)/.source;
    r.action = action(TokenType.TYPE);
  });

  addRule(defType, 'equals', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /=/.source;
    r.action = action(TokenType.OPERATOR);
  });

  addRule(defType, 'number', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b\d+\b/.source;
    r.action = action(TokenType.NUMBER);
  });

  addRule(defType, 'comma', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /,/.source;
    r.action = action(TokenType.PUNCTUATION);
  });

  addRule(defType, 'end', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /;/.source;
    r.action = action(
      TokenType.PUNCTUATION,
      pop()
    );
  });

  // @defName.
  addRule(defName, 'colon', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /:/.source;
    r.action = action(TokenType.PUNCTUATION);
  });

  addRule(defName, 'definition_name', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /[A-Za-z_]\w*(?=\s*=)/.source;
    r.action = action(TokenType.VARIABLE);
  });

  addRule(defName, 'equals', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /=/.source;
    r.action = action(TokenType.OPERATOR);
  });

  addRule(defName, 'number', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b\d+\b/.source;
    r.action = action(TokenType.NUMBER);
  });

  addRule(defName, 'comma', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /,/.source;
    r.action = action(TokenType.PUNCTUATION);
  });

  addRule(defName, 'end', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /;/.source;
    r.action = action(
      TokenType.PUNCTUATION,
      pop()
    );
  });

  // Root rules (after object_block / include_object_entries).
  addRule(root, 'include_shared', r => {
    r.type = RuleType.INCLUDE;
    r.includeStateId = shared.id;
  });

  addRule(root, 'identifier', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /[A-Za-z_]\w*/.source;
    r.action = action(TokenType.IDENTIFIER);
  });

  // object_body needs access to "shared" too (numbers, strings, comments,
  // generic punctuation for data rows).
  addRule(objectBody, 'include_shared', r => {
    r.type = RuleType.INCLUDE;
    r.includeStateId = shared.id;
  });

  def.examples = [createSyntaxExample('Example', `// OTN does not support comments natively - these are for explanation only.

@version: 2;
@defType: int = 0, float = 1, String = 2, Weapon = 3;
@defName: name = 0, value = 1;

@object: {
  Weapon[3] {
    int/name, float/damage, String/type
  };
  1, 15.5, "Sword";
  2, 8.0, "Dagger";
  3, 22.0, "Axe";

  Player[2] {
    String/name, int/health, Ref<Weapon>/weapon
  };
  "Alice", 100, 1;
  "Bob", 80, 3;

  // Type/Name as numeric references to @defType / @defName
  Enemies[2] {
    0/id, 0/1, 1/0
  };
  0, 20, 0;
  1, 20, 1;

  // Arrays nested to any depth, in the type and in the data
  Inventory[1] {
    int/owner, Ref<Weapon>[][]/weaponGrid
  };
  1, [[1, 2], [3]];

  // Object column type via the @defType ID (3 = Weapon)
  Shop[1] {
    String/name, 3[]/stock
  };
  "Smithy", [0, 2];

  // 'any' values can reference rows of other objects:
  // Name#index or defTypeId#index, also in lists
  Loot[3] {
    int/id, any/content
  };
  0, Weapon#2;
  1, 3#0;
  2, [Weapon#1, 50, "Gold"];
};

// Objects also work OUTSIDE of an @object block
Standalone[1] {
  int/value
};
42;`)];

  return def;
}

export function createOtnLanguageStyles(otnDef) {
  const darkStyle = createHighlightStyle(otnDef.id, 'Dark+');
  darkStyle.builtIn = true;

  darkStyle.tokenStyles = [
    createTokenStyle(TokenType.KEYWORD, '#569cd6'),
    createTokenStyle(TokenType.TYPE, '#4ec9b0'),
    createTokenStyle(TokenType.IDENTIFIER, '#9cdcfe'),
    createTokenStyle(TokenType.VARIABLE, '#d7ba7d'),
    createTokenStyle(TokenType.FUNCTION, '#dcdcaa'),
    createTokenStyle(TokenType.OPERATOR, '#d4d4d4'),
    createTokenStyle(TokenType.PUNCTUATION, '#808080'),
    createTokenStyle(TokenType.NUMBER, '#b5cea8'),
    createTokenStyle(TokenType.STRING, '#ce9178'),
    createTokenStyle(TokenType.LITERAL, '#569cd6'),
    createTokenStyle(TokenType.COMMENT, '#6a9955', {
      italic: true,
    }),
    createTokenStyle(TokenType.ESCAPE, '#d7ba7d'),
    createTokenStyle(TokenType.OTHER, '#d4d4d4'),
  ];

  const lightStyle = createHighlightStyle(otnDef.id, 'Light+');
  lightStyle.tokenStyles = [
    createTokenStyle(TokenType.KEYWORD,     '#0000ff'),
    createTokenStyle(TokenType.TYPE,        '#267f99'),
    createTokenStyle(TokenType.IDENTIFIER,  '#001080'),
    createTokenStyle(TokenType.VARIABLE,    '#af00db'),
    createTokenStyle(TokenType.FUNCTION,    '#795e26'),
    createTokenStyle(TokenType.OPERATOR,    '#000000'),
    createTokenStyle(TokenType.PUNCTUATION, '#000000'),
    createTokenStyle(TokenType.NUMBER,      '#098658'),
    createTokenStyle(TokenType.STRING,      '#a31515'),
    createTokenStyle(TokenType.LITERAL,     '#0000ff'),
    createTokenStyle(TokenType.COMMENT,     '#008000', { italic: true }),
    createTokenStyle(TokenType.ESCAPE,      '#ee0000'),
    createTokenStyle(TokenType.OTHER,       '#000000'),
  ];

  const oneDarkStyle = createHighlightStyle(otnDef.id, 'One Dark');
  oneDarkStyle.tokenStyles = [
    createTokenStyle(TokenType.KEYWORD,     '#c678dd'),
    createTokenStyle(TokenType.TYPE,        '#e5c07b'),
    createTokenStyle(TokenType.IDENTIFIER,  '#abb2bf'),
    createTokenStyle(TokenType.VARIABLE,    '#e06c75'),
    createTokenStyle(TokenType.FUNCTION,    '#61afef'),
    createTokenStyle(TokenType.OPERATOR,    '#56b6c2'),
    createTokenStyle(TokenType.PUNCTUATION, '#abb2bf'),
    createTokenStyle(TokenType.NUMBER,      '#d19a66'),
    createTokenStyle(TokenType.STRING,      '#98c379'),
    createTokenStyle(TokenType.LITERAL,     '#d19a66'),
    createTokenStyle(TokenType.COMMENT,     '#7f848e', { italic: true }),
    createTokenStyle(TokenType.ESCAPE,      '#56b6c2'),
    createTokenStyle(TokenType.OTHER,       '#abb2bf'),
  ];

  const monokaiStyle = createHighlightStyle(otnDef.id, 'Monokai');
  monokaiStyle.tokenStyles = [
    createTokenStyle(TokenType.KEYWORD,     '#f92672'),
    createTokenStyle(TokenType.TYPE,        '#66d9ef', { italic: true }),
    createTokenStyle(TokenType.IDENTIFIER,  '#f8f8f2'),
    createTokenStyle(TokenType.VARIABLE,    '#fd971f'),
    createTokenStyle(TokenType.FUNCTION,    '#a6e22e'),
    createTokenStyle(TokenType.OPERATOR,    '#f92672'),
    createTokenStyle(TokenType.PUNCTUATION, '#f8f8f2'),
    createTokenStyle(TokenType.NUMBER,      '#ae81ff'),
    createTokenStyle(TokenType.STRING,      '#e6db74'),
    createTokenStyle(TokenType.LITERAL,     '#ae81ff'),
    createTokenStyle(TokenType.COMMENT,     '#88846f'),
    createTokenStyle(TokenType.ESCAPE,      '#ae81ff'),
    createTokenStyle(TokenType.OTHER,       '#f8f8f2'),
  ];

  const draculaStyle = createHighlightStyle(otnDef.id, 'Dracula');
  draculaStyle.tokenStyles = [
    createTokenStyle(TokenType.KEYWORD,     '#ff79c6'),
    createTokenStyle(TokenType.TYPE,        '#8be9fd', { italic: true }),
    createTokenStyle(TokenType.IDENTIFIER,  '#f8f8f2'),
    createTokenStyle(TokenType.VARIABLE,    '#ffb86c'),
    createTokenStyle(TokenType.FUNCTION,    '#50fa7b'),
    createTokenStyle(TokenType.OPERATOR,    '#ff79c6'),
    createTokenStyle(TokenType.PUNCTUATION, '#f8f8f2'),
    createTokenStyle(TokenType.NUMBER,      '#bd93f9'),
    createTokenStyle(TokenType.STRING,      '#f1fa8c'),
    createTokenStyle(TokenType.LITERAL,     '#bd93f9'),
    createTokenStyle(TokenType.COMMENT,     '#6272a4'),
    createTokenStyle(TokenType.ESCAPE,      '#ff79c6'),
    createTokenStyle(TokenType.OTHER,       '#f8f8f2'),
  ];

  const githubLightStyle = createHighlightStyle(otnDef.id, 'GitHub Light');
  githubLightStyle.tokenStyles = [
    createTokenStyle(TokenType.KEYWORD,     '#cf222e'),
    createTokenStyle(TokenType.TYPE,        '#953800'),
    createTokenStyle(TokenType.IDENTIFIER,  '#24292f'),
    createTokenStyle(TokenType.VARIABLE,    '#0550ae'),
    createTokenStyle(TokenType.FUNCTION,    '#8250df'),
    createTokenStyle(TokenType.OPERATOR,    '#cf222e'),
    createTokenStyle(TokenType.PUNCTUATION, '#24292f'),
    createTokenStyle(TokenType.NUMBER,      '#0550ae'),
    createTokenStyle(TokenType.STRING,      '#0a3069'),
    createTokenStyle(TokenType.LITERAL,     '#0550ae'),
    createTokenStyle(TokenType.COMMENT,     '#6e7781'),
    createTokenStyle(TokenType.ESCAPE,      '#116329'),
    createTokenStyle(TokenType.OTHER,       '#24292f'),
  ];

  return [darkStyle, lightStyle, oneDarkStyle, monokaiStyle, draculaStyle, githubLightStyle];
}