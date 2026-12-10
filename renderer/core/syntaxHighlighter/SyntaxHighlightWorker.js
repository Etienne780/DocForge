import { HIGHLIGHTER_LINES_PER_CHUNK } from '@core/syntaxHighlighter/Constants.js';
import { 
  findRootSyntaxState, 
  TokenType,
  RegisterScope,
  RuleType,
  TransitionType,
  NEVER_MATCH_SOURCE,
  getRulePatternSource,
  getRuleRegexFlags,
} from '@data/SyntaxDefinitionTypes.js';
import { escapeRegex, escapeHTML } from '@common/StringUtils.js';

let lineTabSize = 4;

// empty matches in a row at one position before the char counts as unmatched (endless loop guard,
// e.g. a regex like `a*` while it is typed in the language editor)
const MAX_EMPTY_MATCHES = 32;

// annotate mode (language editor preview): every span gets data-t (token type), data-r (rule id),
// data-s (state id) and data-k (state stack ids, '>' separated); the last chunk carries the stats
let _annotate = false;
/** @type {{ ruleHits: Object<string, number>, typeCounts: Object<string, number>, symbols: Array, tokenCount: number }|null} */
let _stats = null;

// debug mode (language editor debugger): the run is recorded step by step, see DebugStep below.
// Only built when asked for, the normal highlighting has no extra work.
const MAX_DEBUG_STEPS = 20000;
/**
 * @typedef {Object} DebugAttempt
 * @property {string} ruleId
 * @property {string} stateId  - state the rule belongs to
 * @property {string[]} via    - include rule ids that led to the rule (outermost first)
 * @property {'match'|'noMatch'|'guard'|'lookahead'|'include'|'missing'|'notTried'} result
 * @property {'begin'|'end'} [phase] - 'end': the end pattern of the open begin/end rule
 *
 * @typedef {Object} DebugStep
 * @property {'match'|'begin'|'end'|'content'} kind
 * @property {string|null} ruleId
 * @property {number} line - 0-based
 * @property {number} start - offset in the text
 * @property {number} end   - offset in the text (exclusive)
 * @property {string} stateId
 * @property {string[]} stackBefore / stackAfter - state ids, root first
 * @property {DebugAttempt[]} attempts
 * @property {string|null} lastTokenType - the context guards look at it
 * @property {Array<{ start: number, text: string, type: string, className: string, ruleId: string|null }>} tokens
 * @property {Array<{ group: number, text: string, type: string }>} captures
 * @property {Array<{ name: string, type: string, scope: string }>} registered
 * @property {Array<{ name: string, type: string }>} lookups
 * @property {Array<Object<string, string>>} scopes - symbol tables after the step (name -> token type), one per
 *   entry of stackAfter, index 0 = global; unchanged levels share the object of the step before
 * @property {{ type: 'push'|'pop'|'set', states?: string[], count?: number, target?: string }|null} transition
 * @property {boolean} [atLineEnd] - end pattern matched at the end of the line
 * @property {boolean} [blank]     - content step of whitespace only
 * @property {string|null} [regionRuleId] - content step: the begin/end rule whose content it is
 */
/** @type {{ steps: DebugStep[], truncated: boolean, symbols: Array, lineOffsets: number[], styleObject: Object, scopes: Array|null, dirtyScopes: Set<number> }|null} */
let _debug = null;
/** @type {{ captures: Array, registered: Array, lookups: Array }|null} collects the info of one action */
let _stepInfo = null;

self.onmessage = async e => {
  const { syntaxDefinition, style, text, tabSize, annotate, debug } = e.data;
  _annotate = Boolean(annotate);
  _stats = _annotate ? { ruleHits: {}, typeCounts: {}, symbols: [], tokenCount: 0 } : null;
  _debug = null;
  _stepInfo = null;

  if (tabSize && Number(tabSize) != Number.NaN)
    lineTabSize = tabSize;

  try {
    const rootState = findRootSyntaxState(syntaxDefinition);

    if(!rootState) {
      self.postMessage({
        ok: false,
        error: 'root state missing',
      });

      return;
    }

    // a language without any style: no colors, the text is still split into tokens
    const highlightStyle = style ?? { id: null, tokenStyles: [], stateTokenStyles: [], overrides: [] };
    const styleObject = _generateStyleObject(highlightStyle, syntaxDefinition.id, highlightStyle.id ?? 'none');
    const css = _generateCss(highlightStyle, styleObject);
    if (debug)
      _debug = { steps: [], truncated: false, symbols: [], lineOffsets: _lineOffsets(text), styleObject, scopes: null, dirtyScopes: new Set() };
    self.postMessage({
      ok: true,
      done: false,
      type: 'css',
      css: css,
    });

    const preRenderHtml = _createPreRenderHtmlFromText(text, HIGHLIGHTER_LINES_PER_CHUNK);
    self.postMessage({
      ok: true,
      done: false,
      type: 'pre-render',
      html: preRenderHtml,
    });

    if (!Array.isArray(syntaxDefinition.states) || 
      !Array.isArray(syntaxDefinition.predefinedSymbols)) {
      return { 
        ok: false,
        error: 'LexerData incomplete',
        data: null,
      };
    }
    
    const stateMap = Object.fromEntries(syntaxDefinition.states.map(s => [s.id, s]));
    const symbolMap = _generateSymbolMap({
      symbolHoisting: Boolean(syntaxDefinition.symbolHoisting),
      rootState: rootState,
      stateMap: stateMap,
      predefined: syntaxDefinition.predefinedSymbols, 
      text: text,
    });

    if (_debug) {
      const predefined = new Set(syntaxDefinition.predefinedSymbols.map(sym => sym.name));
      _debug.symbols = Object.keys(symbolMap).map(name => ({
        name,
        type: symbolMap[name],
        source: predefined.has(name) ? 'predefined' : 'hoisted',
      }));
    }

    // symbolScopes is a stack of maps: index 0 = global scope.
    // Each additional level corresponds to a pushed state registration.
    // Always stays in sync with stateStack.
    let carry = {
      stateStack:   [rootState],
      symbolScopes: [symbolMap],
      activeBeginRules: [],
    };

    const chunks = _splitIntoChunks(text, HIGHLIGHTER_LINES_PER_CHUNK);

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const result = _lexeChunk(stateMap, carry, chunk.lines, chunk.lineStart);

      if (!result.ok) {
        self.postMessage({
          ok: false,
          error: `Chunk[${chunk.lineStart}-${chunk.lineStart + HIGHLIGHTER_LINES_PER_CHUNK}]: `+ result.error,
        });
        return;
      }
      
      carry = result.carry;
      
      const resultHTML = _createHtmlFromLexerData(styleObject, result.data);

      if (!resultHTML.ok) {
        self.postMessage({
          ok: false,
          error: `Chunk[${chunk.lineStart}-${chunk.lineStart + HIGHLIGHTER_LINES_PER_CHUNK}]: `+ resultHTML.error,
        });
        return;
      }

      const done = (i + 1) === chunks.length;
      self.postMessage({
        ok: true,
        done,
        type: 'chunk',
        lineStart: chunk.lineStart,
        chunkSize: HIGHLIGHTER_LINES_PER_CHUNK,
        html: resultHTML.data,
        stats: done ? _stats : undefined,
        debug: done && _debug ? { steps: _debug.steps, truncated: _debug.truncated, symbols: _debug.symbols } : undefined,
      });
    }
  } catch(error) {
    self.postMessage({
        ok: false,
        error: error.message,
    });
  }
};

function _splitIntoChunks(text, linesPerChunk) {
  const lines = text.split('\n');
  const chunks = [];
  for (let i = 0; i < lines.length; i += linesPerChunk) {
    chunks.push({
      lines: lines.slice(i, i + linesPerChunk),
      lineStart: i,
    });
  }
  return chunks;
}

function _generateSymbolMap({ symbolHoisting, rootState, stateMap, predefined, text }) {
  // Prototype-less maps: names like `toString` or `constructor` must not
  // resolve to Object.prototype members.
  const map = Object.assign(Object.create(null), Object.fromEntries(predefined.map(d => [d.name, d.tokenType])));
 
  if (!symbolHoisting)
    return map;
 
  // Pre-scan: run the same lexer, but only collect global registrations.
  // symbolScopes is only kept in sync with stateStack for push/pop transitions.
  // Inner scopes are discarded after the scan; only `map` is kept.
  const lines       = text.split('\n');
  const stateStack  = [rootState];
  const symbolScopes = [map];
  const activeBeginRules = [];
 
  for (const line of lines) {
    let pos = 0;
    let emptyMatches = 0;
    while (pos < line.length) {
      const currentState = stateStack[stateStack.length - 1];
      let match = _matchRules(currentState, activeBeginRules, stateMap, line, pos, null);
      emptyMatches = match?.length === 0 ? emptyMatches + 1 : 0;
      if (emptyMatches > MAX_EMPTY_MATCHES)
        match = null;

      if (!match) {
        pos++;
        continue;
      }
 
      _collectRegistrations(match, map);
      _applyTransition(match, stateStack, symbolScopes, activeBeginRules, stateMap);
      pos += match.length;
    }
  }
 
  return map;
}

function _collectRegistrations(match, symbolMap) {
  const { rule, match: m, type } = match;
  const action = type === 'begin' ? rule.beginAction :
                 type === 'end'   ? rule.endAction   : rule.action;
 
  if (!action)
    return;

  // Hoisting only applies to the global scope state-scoped registrations
  // are skipped here since they need their stack context. Missing scope
  // means GLOBAL.
  const isGlobal = (reg) => (reg.scope ?? RegisterScope.GLOBAL) === RegisterScope.GLOBAL;
 
  if (action.captures) {
    for (let i = 1; i < m.length; i++) {
      const group = m[i];
      if (group == null) 
        continue;
      
      const cap = action.captures.groups[String(i)];
      if (cap?.register && isGlobal(cap.register)) {
        symbolMap[group] = cap.register.tokenType;
        _recordSymbol(group, cap.register.tokenType, RegisterScope.GLOBAL, rule.id);
      }
    }
    return;
  }

  if (action.register && isGlobal(action.register)) {
    symbolMap[m[0]] = action.register.tokenType;
    _recordSymbol(m[0], action.register.tokenType, RegisterScope.GLOBAL, rule.id);
  }
}

/** Annotate mode: remembers a registered symbol (the first registration of a name + scope). */
function _recordSymbol(name, tokenType, scope, ruleId) {
  if (!_stats)
    return;
  const resolvedScope = scope ?? RegisterScope.GLOBAL;
  if (_stats.symbols.some(sym => sym.name === name && sym.scope === resolvedScope))
    return;
  _stats.symbols.push({ name, tokenType, scope: resolvedScope, ruleId });
}

/** Annotate mode: the state stack of a token as id path. */
function _stackKey(stateStack) {
  return _annotate ? stateStack.map(state => state.id).join('>') : undefined;
}

function _generateCss(highlightStyle, styleObject) {
  const {
    tokenStyles = [],
    stateTokenStyles = [],
    overrides = [],
  } = highlightStyle ?? {};

  const safeTokenStyles = Array.isArray(tokenStyles) ? tokenStyles : [];
  const safeStateTokenStyles = Array.isArray(stateTokenStyles) ? stateTokenStyles : [];
  const safeOverrides = Array.isArray(overrides) ? overrides : [];

  const createClass = (className, classParams) => {
    let params = '';

    if (
      classParams &&
      Array.isArray(classParams) &&
      classParams.length > 0
    ) {
      classParams.forEach(({ name, value, active }) => {
        if (!name ||
          value === undefined ||
          value === null ||
          active === false) {
          return;
        }

        params += `  ${name}: ${value};\n`;
      });
    }

    return `.${className} {\n${params}}\n`;
  };

  const createTokenClass = (generateClassName, tokenStyle) => {
    const ts = tokenStyle;

    return createClass(
      generateClassName(ts.tokenType),
      [
        { name: 'color', value: ts.color },
        { name: 'font-weight', value: 'bold', active: ts.bold },
        { name: 'font-style', value: 'italic', active: ts.italic },
        { name: 'text-decoration-line', value: 'underline', active: ts.underline },
        { name: 'text-decoration-style', value: ts.underlineStyle, active: ts.underlineStyle ?? false },
      ]
    );
  };

  const cssStyles = [];

  safeTokenStyles.forEach((ts) => {
    if (!ts.tokenType || !ts.color)
      return;

    cssStyles.push(
      createTokenClass(
        styleObject.generateClassNameTokenStyle.bind(styleObject),
        ts
      )
    );
  });

  safeStateTokenStyles.forEach((sts) => {
    if (!sts.stateId || !sts.tokenType || !sts.color)
      return;

    cssStyles.push(
      createTokenClass(
        (tokenType) => styleObject.generateClassNameStateTokenStyle(sts.stateId, tokenType),
        sts
      )
    );
  });

  safeOverrides.forEach((o) => {
    if (!o.stateId || !o.ruleId || !o.style)
      return;

    const ts = o.style;

    if (!ts.tokenType || !ts.color)
      return;

    cssStyles.push(
      createTokenClass(
        (tokenType) => styleObject.generateClassNameOverride(o.stateId, o.ruleId),
        ts
      )
    );
  });

  styleObject.customRules.forEach(rule => {
    cssStyles.push(createTokenClass(() => styleObject.generateClassNameCustomRule(rule.id), rule.look));
  });

  cssStyles.push(`.syntax-definition-highlight {
  white-space: pre; 
  tab-size: var(--code-tab-size, ${lineTabSize});
}`);
  
  return cssStyles.join('\n');
}

function _lexeChunk(stateMap, carry, lines, lineBase = 0) {
  // copy state, scoped symbol tables and active begin/end rules from prev
  const stateStack   = [...carry.stateStack];
  const symbolScopes  = carry.symbolScopes.map(scope => Object.assign(Object.create(null), scope));
  const activeBeginRules = [...carry.activeBeginRules];

  const tokens = []; // { line, col, length, tokenType, stateId, ruleId }
  let lastTokenType = null;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    let pos = 0;

    if (line.length === 0) {
      tokens.push({ 
        line: lineIdx,
        col: pos,
        text: '\u00A0',
        length: 1,
        tokenType: TokenType.LINEBREAK,
        stateId: null,
        ruleId: null,
        stack: _stackKey(stateStack),
      });
      if (activeBeginRules.length === 0)
        continue;
    }

    let emptyMatches = 0;
    while (pos < line.length) {
      const currentState = stateStack[stateStack.length - 1];
      const trace = _debug ? [] : null;
      let match = _matchRules(currentState, activeBeginRules, stateMap, line, pos, lastTokenType, trace);
      // a rule matching an empty string doesn't move on: after a few (state changes) the char is unmatched
      emptyMatches = match?.length === 0 ? emptyMatches + 1 : 0;
      if (emptyMatches > MAX_EMPTY_MATCHES)
        match = null;

     if (!match) {
        const ch = line[pos];
        let tokenType = TokenType.OTHER;
        const activeRule = activeBeginRules.length > 0 ? activeBeginRules[activeBeginRules.length - 1].rule : null;
        if (activeRule)
          tokenType = activeRule.contentTokenType ?? TokenType.OTHER;

        const token = {
          line: lineIdx,
          col: pos,
          text: ch,
          length: 1,
          tokenType: tokenType,
          stateId: currentState.id,
          ruleId: null,
          stack: _stackKey(stateStack),
        };
        tokens.push(token);

        if (_debug)
          _recordContentStep(lineBase + lineIdx, token, stateStack, symbolScopes, trace, lastTokenType, activeRule?.id ?? null);

        if (!/\s/.test(ch))
          lastTokenType = tokenType;

        pos++;
        continue;
      }

      if (_stats && match.type !== 'end')
        _stats.ruleHits[match.rule.id] = (_stats.ruleHits[match.rule.id] ?? 0) + 1;

      const stackBefore = _debug ? stateStack.map(state => state.id) : null;
      if (_debug)
        _stepInfo = { captures: [], registered: [], lookups: [] };

      // Captures or tokenType
      const emittedTokens = _applyAction(match, lineIdx, pos, symbolScopes, currentState.id);
      if (_annotate) {
        const stack = _stackKey(stateStack);
        emittedTokens.forEach(token => { token.stack = stack; });
      }
      tokens.push(...emittedTokens);
      const tokenTypeBefore = lastTokenType;
      lastTokenType = emittedTokens.at(-1)?.tokenType ?? lastTokenType;

      // Transition
      _applyTransition(match, stateStack, symbolScopes, activeBeginRules, stateMap);

      if (_debug) {
        _recordRuleStep({
          match, line: lineBase + lineIdx, col: pos, stateId: currentState.id,
          stackBefore, stateStack, symbolScopes, trace, lastTokenType: tokenTypeBefore, tokens: emittedTokens,
        });
      }

      pos += match.length;
    }

    if (activeBeginRules.length > 0) {
      const { rule: activeRule, endRegex } = activeBeginRules[activeBeginRules.length - 1];
      const regex = endRegex ?? _compileEnd(activeRule);
      regex.lastIndex = pos;
      const m = regex.exec(line);
      if (m) {
        const stackBefore = _debug ? stateStack.map(state => state.id) : null;
        const stateId = stateStack[stateStack.length - 1].id;
        if (_debug)
          _stepInfo = { captures: [], registered: [], lookups: [] };

        const endMatch = { rule: activeRule, match: m, length: m[0].length, type: 'end' };
        const emittedTokens = _applyAction(endMatch, lineIdx, m.index, symbolScopes, stateId);
        if (_annotate) {
          const stack = _stackKey(stateStack);
          emittedTokens.forEach(token => { token.stack = stack; });
        }
        tokens.push(...emittedTokens);
        _applyTransition(
          { rule: activeRule, type: 'end', match: m },
          stateStack, symbolScopes, activeBeginRules, stateMap
        );

        if (_debug) {
          _recordRuleStep({
            match: endMatch, line: lineBase + lineIdx, col: m.index, stateId,
            stackBefore, stateStack, symbolScopes, lastTokenType, tokens: emittedTokens, atLineEnd: true,
            trace: [{ ruleId: activeRule.id, stateId: _ownerStateId(stateMap, activeRule.id), via: [], result: 'match', phase: 'end' }],
          });
        }
      }
    }
  }

  return {
    ok: true,
    data:  tokens,
    carry: { stateStack, symbolScopes, activeBeginRules },
  };
}

/**
 * The first rule of `state` (incl. included states) that matches at `pos`; the end pattern of
 * the open begin/end rule goes first.
 * @param {DebugAttempt[]|null} [trace] - debug mode: every tried rule is added in order
 * @param {string[]|null} [via] - debug mode: include rules that led here (null = top level)
 */
function _matchRules(state, activeBeginRules, stateMap, line, pos, lastTokenType, trace = null, via = null) {
  const attempt = (rule, result, phase) => {
    trace?.push({ ruleId: rule.id, stateId: state.id, via: via ?? [], result, ...(phase ? { phase } : {}) });
  };
  // debug: the rules after the matching one were not tried
  const notTried = (fromIndex) => {
    if (!trace)
      return;
    for (let i = fromIndex; i < state.rules.length; i++)
      attempt(state.rules[i], 'notTried');
  };

  if (Array.isArray(activeBeginRules) &&
    activeBeginRules.length > 0) {
    const { rule: activeRule, endRegex } = activeBeginRules[activeBeginRules.length - 1];
    const regex = endRegex ?? _compileEnd(activeRule);
    regex.lastIndex = pos;

    const match = regex.exec(line);
    const isMatch = match && match.index === pos;
    // the end pattern is tried on every include level again: shown once
    if (trace && !via)
      trace.push({ ruleId: activeRule.id, stateId: _ownerStateId(stateMap, activeRule.id), via: [], result: isMatch ? 'match' : 'noMatch', phase: 'end' });
    if (isMatch) {
      notTried(0);
      return { rule: activeRule, match: match, length: match[0].length, type: 'end' };
    }
  }

  for (let index = 0; index < state.rules.length; index++) {
    const rule = state.rules[index];

    // INCLUDE -> recursively into the other state
    if (rule.type === RuleType.INCLUDE) {
      if (rule.context?.afterTokenType &&
          !rule.context.afterTokenType.includes(lastTokenType)) {
        attempt(rule, 'guard');
        continue;
      }

      const included = stateMap[rule.includeStateId];
      if (included) {
        attempt(rule, 'include');
        const m = _matchRules(included, activeBeginRules, stateMap, line, pos, lastTokenType, trace, trace ? [...(via ?? []), rule.id] : null);
        if (m) {
          notTried(index + 1);
          return m;
        }
      } else {
        attempt(rule, 'missing');
      }
      continue;
    }

    // Context-Guard
    if (rule.context.afterTokenType && !rule.context.afterTokenType.includes(lastTokenType)) {
      attempt(rule, 'guard');
      continue;
    }

    if (rule.context.notAfterTokenType &&  rule.context.notAfterTokenType.includes(lastTokenType)) {
      attempt(rule, 'guard');
      continue;
    }

    if (rule.type === RuleType.MATCH) {
      const regex = _compilePattern(rule);
      regex.lastIndex = pos;

      const m = regex.exec(line);
      if (m && m.index === pos) {
        // Optional extra condition: a balanced open/close delimiter pair
        // (to any nesting depth) must follow, then `after` must match right
        // after the closing delimiter. Rules that don't set this field are
        // unaffected - this block is a no-op for them.
        if (rule.balancedLookahead &&
            !_matchBalancedLookahead(rule.balancedLookahead, line, pos + m[0].length)) {
          attempt(rule, 'lookahead');
          continue; // condition failed - try the next rule, as if pattern hadn't matched
        }
        attempt(rule, 'match');
        notTried(index + 1);
        return { rule, match: m, length: m[0].length, type: 'match' };
      }
      attempt(rule, 'noMatch');
      continue;
    }

    if (rule.type === RuleType.BEGIN_END) {
      const beginRegex = _compileBegin(rule);
      beginRegex.lastIndex = pos;

      const match = beginRegex.exec(line);
      if (match && match.index === pos) {
        attempt(rule, 'match', 'begin');
        notTried(index + 1);
        return { rule, match: match, length: match[0].length, type: 'begin' };
      }
      attempt(rule, 'noMatch', 'begin');
    }
  }

  return null;
}

// ─── Debug mode ─────────────────────────────────────────────────────────────

/** Start offset of every line. */
function _lineOffsets(text) {
  const offsets = [0];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\n')
      offsets.push(i + 1);
  }
  return offsets;
}

/** Id of the state a rule belongs to (a begin/end rule can be open in another state). */
function _ownerStateId(stateMap, ruleId) {
  for (const state of Object.values(stateMap)) {
    if (state.rules.some(rule => rule.id === ruleId))
      return state.id;
  }
  return null;
}

function _pushDebugStep(step) {
  if (_debug.steps.length >= MAX_DEBUG_STEPS) {
    _debug.truncated = true;
    return;
  }
  _debug.steps.push(step);
}

/**
 * The symbol tables as they are now: only the levels written or pushed since the last call are
 * copied, the others (and the whole array, if nothing changed) are shared with the step before
 * (postMessage keeps shared objects shared).
 */
function _snapshotScopes(symbolScopes) {
  const prev = _debug.scopes;
  if (prev && prev.length === symbolScopes.length && !_debug.dirtyScopes.size)
    return prev;
  const snapshot = symbolScopes.map((scope, level) =>
    (prev?.[level] && !_debug.dirtyScopes.has(level)) ? prev[level] : Object.assign(Object.create(null), scope));
  _debug.dirtyScopes.clear();
  _debug.scopes = snapshot;
  return snapshot;
}

function _debugToken(line, token) {
  return {
    start: _debug.lineOffsets[line] + token.col,
    text: token.text ?? '',
    type: token.tokenType,
    className: _tokenClassName(_debug.styleObject, token),
    ruleId: token.ruleId ?? null,
  };
}

/** A char no rule matched: joins the content step before it (same line, state and stack). */
function _recordContentStep(line, token, stateStack, symbolScopes, trace, lastTokenType, regionRuleId) {
  if (_debug.truncated)
    return;

  const start = _debug.lineOffsets[line] + token.col;
  const blank = /\s/.test(token.text);
  const stack = stateStack.map(state => state.id);
  const last = _debug.steps.at(-1);
  if (last && last.kind === 'content' && last.line === line && last.end === start
      && last.stateId === token.stateId && last.tokens[0].type === token.tokenType
      && last.stackBefore.join('>') === stack.join('>')) {
    last.end++;
    last.tokens[0].text += token.text;
    last.blank = last.blank && blank;
    return;
  }

  _pushDebugStep({
    kind: 'content',
    ruleId: null,
    line,
    start,
    end: start + 1,
    stateId: token.stateId,
    stackBefore: stack,
    stackAfter: stack,
    attempts: trace ?? [],
    lastTokenType,
    tokens: [_debugToken(line, token)],
    captures: [],
    registered: [],
    lookups: [],
    scopes: _snapshotScopes(symbolScopes),
    transition: null,
    blank,
    regionRuleId,
  });
}

/** A rule matched (match / begin / end). */
function _recordRuleStep({ match, line, col, stateId, stackBefore, stateStack, symbolScopes, trace, lastTokenType, tokens, atLineEnd = false }) {
  const info = _stepInfo ?? { captures: [], registered: [], lookups: [] };
  _stepInfo = null;
  if (_debug.truncated)
    return;

  const stackAfter = stateStack.map(state => state.id);
  let transition = null;
  if (stackAfter.length > stackBefore.length)
    transition = { type: 'push', states: stackAfter.slice(stackBefore.length) };
  else if (stackAfter.length < stackBefore.length)
    transition = { type: 'pop', count: stackBefore.length - stackAfter.length };
  else if (stackAfter.at(-1) !== stackBefore.at(-1))
    transition = { type: 'set', target: stackAfter.at(-1) };

  const start = _debug.lineOffsets[line] + col;
  _pushDebugStep({
    kind: match.type,
    ruleId: match.rule.id,
    line,
    start,
    end: start + match.length,
    stateId,
    stackBefore,
    stackAfter,
    attempts: trace ?? [],
    lastTokenType,
    tokens: tokens.map(token => _debugToken(line, token)),
    captures: info.captures,
    registered: info.registered,
    lookups: info.lookups,
    scopes: _snapshotScopes(symbolScopes),
    transition,
    atLineEnd,
  });
}

/**
 * Checks a MATCH rule's optional `balancedLookahead` condition. Scans forward
 * from `startPos` - after optionally skipping whitespace - expecting
 * `cfg.open`, then counts nested occurrences of `cfg.open`/`cfg.close`
 * until they balance back to depth 0, then (optionally skipping whitespace
 * again) tests `cfg.after` against what follows. `open`/`close` can be any
 * non-empty string (e.g. '/*'/'*\/' or'<<'/'>>'). 
 * Supports arbitrary nesting depth, unlike a hand-written
 * regex. Only ever looks within the current line - delimiters split across
 * lines are not supported.
 */
function _matchBalancedLookahead(cfg, line, startPos) {
  let pos = startPos;

  if (cfg.skipWhitespaceBeforeOpen) {
    while (pos < line.length && /\s/.test(line[pos]))
      pos++;
  }

  const open  = cfg?.open  ?? null;
  const close = cfg?.close ?? null;
  if (!open || !close)
    return false;

  // Reads `length` chars starting at the current `pos`. Closes over `pos`,
  // so it always reflects the current scan position as the loop advances.
  const peek = (length) =>
    (pos + length <= line.length) ? line.substring(pos, pos + length) : null;

  if (peek(open.length) !== open)
    return false;

  let depth = 0;
  while (pos < line.length) {
    if (peek(open.length) === open) {
      depth++;
      pos += open.length;
    } else if (peek(close.length) === close) {
      depth--;
      pos += close.length;
    } else {
      pos++;
    }

    if (depth === 0)
      break;
  }

  if (depth !== 0)
    return false; // ran off the end of the line without balancing

  if (cfg.skipWhitespaceAfterClose) {
    while (pos < line.length && /\s/.test(line[pos]))
      pos++;
  }

  const afterRegex = _compileBalancedAfter(cfg);
  afterRegex.lastIndex = 0;
  return afterRegex.test(line.slice(pos));
}

const _balancedAfterCache = new Map();

function _compileBalancedAfter(cfg) {
  const cached = _balancedAfterCache.get(cfg.after);
  if (cached)
    return cached;

  const regex = new RegExp('^(?:' + cfg.after + ')');
  _balancedAfterCache.set(cfg.after, regex);
  return regex;
}

// keyed by source + flags (not the rule id): an edited rule (language editor) gets its new regex
const _patternCache = new Map();

/**
 * A fresh RegExp (own lastIndex) of a cached compile. An invalid source (e.g. a regex while it is
 * typed in the language editor) never matches instead of failing the whole highlight.
 */
function _compileCached(source, flags) {
  const cacheKey = flags + '/' + source;
  let cached = _patternCache.get(cacheKey);
  if (!cached) {
    try {
      cached = new RegExp(source, flags);
    } catch {
      cached = new RegExp(NEVER_MATCH_SOURCE, flags);
    }
    _patternCache.set(cacheKey, cached);
  }
  return new RegExp(cached.source, cached.flags);
}

function _ruleFlags(rule) {
  return getRuleRegexFlags(rule);
}

function _compilePattern(rule) {
  return _compileCached(getRulePatternSource(rule) ?? NEVER_MATCH_SOURCE, _ruleFlags(rule));
}

function _compileBegin(rule) {
  return _compileCached(rule.begin || NEVER_MATCH_SOURCE, _ruleFlags(rule));
}

function _compileEnd(rule) {
  return _compileCached(rule.end || NEVER_MATCH_SOURCE, _ruleFlags(rule));
}

function _compileDynamicEnd(rule, beginMatch) {
  const captured = beginMatch[rule.dynamicEnd.captureGroup] ?? '';
  const source = rule.dynamicEnd.template.replace('${0}', escapeRegex(captured));
  return _compileCached(source, _ruleFlags(rule));
}

function _resolveSymbol(symbolScopes, name) {
  for (let i = symbolScopes.length - 1; i >= 0; i--) {
    if (symbolScopes[i][name] !== undefined)
      return symbolScopes[i][name];
  }
  return undefined;
}

function _writeSymbol(symbolScopes, name, tokenType, scope, ruleId = null) {
  const targetIndex = (scope === RegisterScope.STATE)
    ? symbolScopes.length - 1
    : 0; // RegisterScope.GLOBAL oder kein scope angegeben
  symbolScopes[targetIndex][name] = tokenType;
  _debug?.dirtyScopes.add(targetIndex);
  _recordSymbol(name, tokenType, scope, ruleId);
  _stepInfo?.registered.push({ name, type: tokenType, scope: scope ?? RegisterScope.GLOBAL });
}

/** Debug mode: a capture group of the current action. */
function _recordCapture(group, text, type) {
  _stepInfo?.captures.push({ group, text, type });
}

/** Debug mode: a token type that came from the symbol table. */
function _recordLookup(name, type) {
  _stepInfo?.lookups.push({ name, type });
}

function _applyAction(match, lineIdx, pos, symbolScopes, currentStateId) {
  const { rule, match: m, type } = match;
  const action = type === 'begin' ? rule.beginAction : 
                 type === 'end'   ? rule.endAction   : rule.action;
  const tokens = [];

  if (!action)
    return tokens;

  if (action.captures) {
    const indices = m.indices;
    if (!indices) {
      // fallback no indizes
      for (let i = 1; i < m.length; i++) {
        const group = m[i];
        if (group == null) 
          continue;
        
        const cap = action.captures.groups[String(i)];
        if (!cap) 
          continue;
        
        if (cap.register) 
          _writeSymbol(symbolScopes, group, cap.register.tokenType, cap.register.scope, rule.id);

        let capTokenType = cap.tokenType ?? TokenType.OTHER;
        const resolved = _resolveSymbol(symbolScopes, group);
        if (capTokenType === TokenType.IDENTIFIER && resolved) {
          capTokenType = resolved;
          _recordLookup(group, resolved);
        }
        _recordCapture(i, group, capTokenType);
        
        const groupCol = pos;
        tokens.push({
          line: lineIdx, 
          col: groupCol, 
          text: group, 
          length: group.length,
          tokenType: capTokenType, 
          stateId: currentStateId, 
          ruleId: rule.id,
        });
      }
      return tokens;
    }
  
    const fullMatch = m[0];
    const matchStart = indices[0][0];
    let lastPos = matchStart;
  
    for (let i = 1; i < m.length; i++) {
      const capIndices = indices[i];
      if (!capIndices) 
        continue;
    
      const start = capIndices[0];
      const end   = capIndices[1];
  
      if (lastPos < start) {
        const beforeText = fullMatch.slice(lastPos - matchStart, start - matchStart);
        if (beforeText) {
          tokens.push({
            line: lineIdx, 
            col: lastPos, 
            text: beforeText, 
            length: beforeText.length,
            tokenType: action.tokenType ?? TokenType.OTHER,
            stateId: currentStateId, 
            ruleId: rule.id,
          });
        }
      }
    
      const group = m[i];
      if (group != null) {
        const cap = action.captures.groups[String(i)];
        if (cap) {
          if (cap.register) 
            _writeSymbol(symbolScopes, group, cap.register.tokenType, cap.register.scope, rule.id);

          let capTokenType = cap.tokenType ?? TokenType.OTHER;
          const resolved = _resolveSymbol(symbolScopes, group);
          if (capTokenType === TokenType.IDENTIFIER && resolved) {
            capTokenType = resolved;
            _recordLookup(group, resolved);
          }
          _recordCapture(i, group, capTokenType);

          tokens.push({
            line: lineIdx, 
            col: start, 
            text: group, 
            length: group.length,
            tokenType: capTokenType,
            stateId: currentStateId, 
            ruleId: rule.id,
          });
        } else {
          _recordCapture(i, group, TokenType.OTHER);
          tokens.push({
            line: lineIdx, 
            col: start, 
            text: group, 
            length: group.length,
            tokenType: TokenType.OTHER,
            stateId: currentStateId, 
            ruleId: rule.id,
          });
        }
      }
      lastPos = end;
    }
  
    const matchEnd = indices[0][1];
    if (lastPos < matchEnd) {
      const afterText = fullMatch.slice(lastPos - matchStart);
      if (afterText) {
        tokens.push({
          line: lineIdx, col: lastPos, text: afterText, length: afterText.length,
          tokenType: action.tokenType ?? TokenType.OTHER,
          stateId: currentStateId, ruleId: rule.id,
        });
      }
    }
    return tokens;
  }

  let tokenType = action.tokenType ?? TokenType.OTHER;

  if (action.register)
    _writeSymbol(symbolScopes, m[0], action.register.tokenType, action.register.scope, rule.id);

  const resolved = _resolveSymbol(symbolScopes, m[0]);
  if (tokenType === TokenType.IDENTIFIER && resolved) {
    tokenType = resolved;
    _recordLookup(m[0], resolved);
  }

  tokens.push({
    line:      lineIdx,
    col:       pos,
    text:      m[0],
    length:    m[0].length,
    tokenType: tokenType,
    stateId:   currentStateId,
    ruleId:    rule.id,
  });

  return tokens;
}

/** A new state with its own symbol table on top. */
function _pushState(stateStack, symbolScopes, target) {
  stateStack.push(target);
  symbolScopes.push(Object.create(null));
  _debug?.dirtyScopes.add(symbolScopes.length - 1);
}

/** Leaves `count` states with their symbol tables (the root always stays). */
function _popStates(stateStack, symbolScopes, count) {
  for (let i = 0; i < count && stateStack.length > 1; i++) {
    stateStack.pop();
    if (symbolScopes.length > 1)
      symbolScopes.pop();
  }
}

function _applyTransition(match, stateStack, symbolScopes, activeBeginRules, stateMap) {
  const { rule, match: m, type } = match;
 
  if (type === 'begin') {
    const explicitT = rule.beginAction?.transition;
    const targetId  = (explicitT?.type === TransitionType.PUSH && explicitT.targetStateId)
      ? explicitT.targetStateId
      : rule.innerStateId;
 
    const target = targetId ? stateMap[targetId] : null;
    if (target)
      _pushState(stateStack, symbolScopes, target);

    // the end leaves the inner state only if the begin entered one
    const endRegex = rule.dynamicEnd ? _compileDynamicEnd(rule, m) : null;
    activeBeginRules.push({ rule, endRegex, pushed: !!target });
    return;
  }
 
  if (type === 'end') {
    const entry = activeBeginRules.pop();
    const explicitT = rule.endAction?.transition;

    // pop: the given levels (the inner state counts); otherwise the inner state is left first and
    // push / set go on from the state the begin was in
    if (explicitT?.type === TransitionType.POP) {
      _popStates(stateStack, symbolScopes, explicitT.popCount ?? 1);
      return;
    }
    if (entry?.pushed)
      _popStates(stateStack, symbolScopes, 1);

    const target = explicitT?.targetStateId ? stateMap[explicitT.targetStateId] : null;
    if (target && explicitT.type === TransitionType.PUSH)
      _pushState(stateStack, symbolScopes, target);
    else if (target && explicitT.type === TransitionType.SET && stateStack.length > 0)
      stateStack[stateStack.length - 1] = target;
    return;
  }
 
  const t = rule.action?.transition;
  if (!t) 
    return;
 
  if (t.type === TransitionType.PUSH && t.targetStateId) {
    const target = stateMap[t.targetStateId];
    if (target)
      _pushState(stateStack, symbolScopes, target);
  } else if (t.type === TransitionType.POP) {
    _popStates(stateStack, symbolScopes, t.popCount ?? 1);
  } else if (t.type === TransitionType.SET && t.targetStateId) {
    const target = stateMap[t.targetStateId];
    if (target && stateStack.length > 0)
      stateStack[stateStack.length - 1] = target;
  }
}

function _generateStyleObject(style, defId, styleId) {
  const {
    tokenStyles = [],
    stateTokenStyles = [],
    overrides = [],
  } = style ?? {};

  const safeTokenStyles = Array.isArray(tokenStyles) ? tokenStyles : [];
  const safeStateTokenStyles = Array.isArray(stateTokenStyles) ? stateTokenStyles : [];
  const safeOverrides = Array.isArray(overrides) ? overrides : [];


  // key = `${stateId}|${ruleId}`
  const overrideMap = new Map();
  for (const ov of safeOverrides) {
    overrideMap.set(`${ov.stateId}|${ov.ruleId}`, true);
  }

  // key = `${stateId}|${tokenType}`
  const stateTokenStyleMap = new Map();
  for (const sts of safeStateTokenStyles) {
    stateTokenStyleMap.set(`${sts.stateId}|${sts.tokenType}`, true);
  }

  // key = tokenType;
  const tokenStyleMap = new Set();
  for (const ts of safeTokenStyles) {
    tokenStyleMap.add(ts.tokenType);
  }

  const getSyntaxDefPrefix = () => {
    return `${defId}_${styleId}`;
  }

  const generateClassNameOverride = (stateId, ruleId) => {
    return `override_${getSyntaxDefPrefix()}_${stateId}_${ruleId}`;
  };

  const generateClassNameStateTokenStyle = (stateId, tokenType) => {
    return `token-state_${getSyntaxDefPrefix()}_${stateId}_${tokenType}`;
  };

  const generateClassNameTokenStyle = (tokenType) => {
    return `token-type_${getSyntaxDefPrefix()}_${tokenType}`;
  };

  const generateClassNameCustomRule = (ruleId) => {
    return `custom-rule_${getSyntaxDefPrefix()}_${ruleId}`;
  };

  return {
    customRules: _compileCustomRules(style?.customRules),
    generateClassNameCustomRule,
    overrideMap,
    stateTokenStyleMap,
    tokenStyleMap,
    
    generateClassNameOverride,
    generateClassNameStateTokenStyle,
    generateClassNameTokenStyle,
  };
}

function _createPreRenderHtmlFromText(text, linesPerChunk) {
  const chunks = _splitIntoChunks(text, linesPerChunk);
  const parts = ['<pre class="syntax-definition-highlight">'];

  chunks.forEach((chunk, i) => {
    const chunkText = chunk.lines.join('\n');
    parts.push(`<span id="syntax-chunk-${i}">${escapeHTML(chunkText)}</span>`);
    if (i < chunks.length - 1)
      parts.push('\n');
  });

  parts.push('</pre>');
  return parts.join('');
}

function _createHtmlFromLexerData(style, lexerResultData) {
  if (!Array.isArray(lexerResultData)) {
    return { ok: false, error: 'Faild to create html from lexer result. Lexer result is not an array', data: null };
  }

  // custom rules test the text of each token before tokens are joined
  if (style.customRules.length)
    lexerResultData.forEach(token => { token.customId = _customRuleId(style, token); });
  const combinedTokens = _combineTokens(lexerResultData);
  const parts = [];
  let currentLine = 0;

  for (const token of combinedTokens) {
    while (currentLine < token.line) {
      parts.push('\n');
      currentLine++;
    }

    const { tokenType, stateId, ruleId } = token;
    const className = _tokenClassName(style, token);

    const text = token.text ?? '';
    if (_annotate) {
      if (tokenType !== TokenType.LINEBREAK) {
        _stats.tokenCount++;
        _stats.typeCounts[tokenType] = (_stats.typeCounts[tokenType] ?? 0) + 1;
      }
      const attrs = ` data-t="${escapeHTML(tokenType ?? '')}" data-r="${escapeHTML(ruleId ?? '')}"`
        + ` data-s="${escapeHTML(stateId ?? '')}" data-k="${escapeHTML(token.stack ?? '')}"`
        + (token.customId ? ` data-c="${escapeHTML(token.customId)}"` : '');
      parts.push(`<span class="${className}"${attrs}>${escapeHTML(text)}</span>`);
    } else {
      parts.push(`<span class="${className}">${escapeHTML(text)}</span>`);
    }
  }

  return { ok: true, error: undefined, data: parts.join('') };
}

/**
 * Custom rules of a style with a test of the whole token text; empty patterns and invalid
 * regexes are left out.
 * @returns {Array<{ id: string, tokenType: string|null, stateId: string|null, test: (text: string) => boolean, look: Object }>}
 */
function _compileCustomRules(rules) {
  if (!Array.isArray(rules))
    return [];
  const compiled = [];
  for (const rule of rules) {
    if (!rule?.id || !rule.color)
      continue;
    const ci = !!rule.caseInsensitive;
    let test = null;
    if (rule.patternType === 'regex') {
      if (typeof rule.pattern !== 'string' || !rule.pattern)
        continue;
      try {
        const regex = new RegExp(`^(?:${rule.pattern})$`, ci ? 'i' : '');
        test = text => regex.test(text);
      } catch {
        continue;
      }
    } else {
      const words = (Array.isArray(rule.pattern) ? rule.pattern : []).filter(Boolean).map(w => ci ? w.toLowerCase() : w);
      if (!words.length)
        continue;
      const set = new Set(words);
      test = text => set.has(ci ? text.toLowerCase() : text);
    }
    compiled.push({ id: rule.id, tokenType: rule.tokenType ?? null, stateId: rule.stateId ?? null, test, look: rule });
  }
  return compiled;
}

/** Id of the first custom rule matching a token, null for none. */
function _customRuleId(style, { tokenType, stateId, text }) {
  if (!style.customRules.length || tokenType === TokenType.LINEBREAK || !text)
    return null;
  for (const rule of style.customRules) {
    if ((!rule.tokenType || rule.tokenType === tokenType) && (!rule.stateId || rule.stateId === stateId) && rule.test(text))
      return rule.id;
  }
  return null;
}

/** CSS class of a token: custom rule > rule override > state color > token type > other. */
function _tokenClassName(style, token) {
  const customId = token.customId !== undefined ? token.customId : _customRuleId(style, token);
  if (customId)
    return style.generateClassNameCustomRule(customId);
  const { tokenType, stateId, ruleId } = token;
  if (ruleId && style.overrideMap.has(`${stateId}|${ruleId}`))
    return style.generateClassNameOverride(stateId, ruleId);
  if (style.stateTokenStyleMap.has(`${stateId}|${tokenType}`))
    return style.generateClassNameStateTokenStyle(stateId, tokenType);
  if (style.tokenStyleMap.has(tokenType))
    return style.generateClassNameTokenStyle(tokenType);
  return style.generateClassNameTokenStyle(TokenType.OTHER);
}

function _combineTokens(tokens) {
  const combinedTokens = [];
 
  if (!Array.isArray(tokens) || tokens.length === 0)
    return combinedTokens;
 
  let currentToken = { ...tokens[0] };
 
  for (let i = 1; i < tokens.length; i++) {
    const tok = tokens[i];

    const canMerge =
      currentToken.stateId   === tok.stateId   &&
      currentToken.tokenType === tok.tokenType  &&
      currentToken.line      === tok.line       &&
      (currentToken.customId ?? null) === (tok.customId ?? null) &&
      currentToken.tokenType !== TokenType.LINEBREAK &&
      // annotate: one span per rule match (tooltip / Ctrl+Click of the language editor)
      (!_annotate || (currentToken.ruleId === tok.ruleId && currentToken.stack === tok.stack));
 
    if (!canMerge) {
      combinedTokens.push(currentToken);
      currentToken = { ...tok };
      continue;
    }
    
    currentToken.text = (currentToken.text ?? '') + (tok.text ?? '');
    currentToken.length += tok.length;
  }
 
  combinedTokens.push(currentToken);
 
  return combinedTokens;
}