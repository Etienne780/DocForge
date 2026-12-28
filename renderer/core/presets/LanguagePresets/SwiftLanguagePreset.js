import {
  createSyntaxDefinition,
  createSyntaxExample,
  createSyntaxState,
  createSyntaxStateRule,
  createSyntaxRuleAction,
  createSyntaxCaptureMap,
  createSymbolRegister,
  createSyntaxStateTransition,
  createDynamicEnd,
  createHighlightStyle,
  createTokenStyle,
  createPredefinedSymbol,
  RuleType,
  PatternType,
  TokenType,
  TransitionType,
  RegisterScope,
  OnUnmatched,
} from '@data/SyntaxDefinitionManager.js';

function addRule(syntaxState, name, setup) {
  const rule = createSyntaxStateRule(name);
  setup(rule);
  syntaxState.rules.push(rule);
  return rule;
}

function newState(def, name) {
  const s = createSyntaxState(name);
  def.states.push(s);
  return s;
}

function action(tokenType, transition = null) {
  const a = createSyntaxRuleAction();
  a.tokenType = tokenType;
  a.transition = transition;
  return a;
}

function captureAction(groups) {
  const a = createSyntaxRuleAction();
  const caps = createSyntaxCaptureMap();
  Object.assign(caps.groups, groups);
  a.captures = caps;
  return a;
}

// `keyword Name` -> KEYWORD + TYPE (registered globally). Further keyword
// groups (e.g. `type Name struct`) can be passed as extra group indices.
function typeDeclarationAction(...extraKeywordGroups) {
  const groups = {
    '1': { tokenType: TokenType.KEYWORD, register: null },
    '2': { tokenType: TokenType.TYPE, register: createSymbolRegister(TokenType.TYPE, RegisterScope.GLOBAL) },
  };
  for (const g of extraKeywordGroups)
    groups[String(g)] = { tokenType: TokenType.KEYWORD, register: null };
  return captureAction(groups);
}

export function createSwiftLanguage() {
  const def = createSyntaxDefinition('Swift');
  def.aliases = ['swift'];
  def.id = 'SwiftLang';
  def.builtIn = true;
  def.symbolHoisting = true;

  const root = def.states.find(s => s.id === def.rootStateId);

  // Predefined symbols
  const predefined = [
    ['Int',           TokenType.TYPE],
    ['Int8',          TokenType.TYPE],
    ['Int16',         TokenType.TYPE],
    ['Int32',         TokenType.TYPE],
    ['Int64',         TokenType.TYPE],
    ['UInt',          TokenType.TYPE],
    ['UInt8',         TokenType.TYPE],
    ['UInt16',        TokenType.TYPE],
    ['UInt32',        TokenType.TYPE],
    ['UInt64',        TokenType.TYPE],
    ['Float',         TokenType.TYPE],
    ['Double',        TokenType.TYPE],
    ['Bool',          TokenType.TYPE],
    ['String',        TokenType.TYPE],
    ['Character',     TokenType.TYPE],
    ['Void',          TokenType.TYPE],
    ['Any',           TokenType.TYPE],
    ['AnyObject',     TokenType.TYPE],
    ['Never',         TokenType.TYPE],
    ['Array',         TokenType.TYPE],
    ['Dictionary',    TokenType.TYPE],
    ['Set',           TokenType.TYPE],
    ['Range',         TokenType.TYPE],
    ['ClosedRange',   TokenType.TYPE],
    ['CountableRange', TokenType.TYPE],
    ['CountableClosedRange', TokenType.TYPE],
    ['Sequence',      TokenType.TYPE],
    ['Collection',    TokenType.TYPE],
    ['IteratorProtocol', TokenType.TYPE],
    ['Optional',      TokenType.TYPE],
    ['ImplicitlyUnwrappedOptional', TokenType.TYPE],
    ['Date',          TokenType.TYPE],
    ['URL',           TokenType.TYPE],
    ['URLComponents', TokenType.TYPE],
    ['URLRequest',    TokenType.TYPE],
    ['HTTPURLResponse', TokenType.TYPE],
    ['Data',          TokenType.TYPE],
    ['UUID',          TokenType.TYPE],
    ['UserDefaults',  TokenType.TYPE],
    ['Notification',  TokenType.TYPE],
    ['NotificationCenter', TokenType.TYPE],
    ['Bundle',        TokenType.TYPE],
    ['Locale',        TokenType.TYPE],
    ['TimeZone',      TokenType.TYPE],
    ['Calendar',      TokenType.TYPE],
    ['DateComponents', TokenType.TYPE],
    ['IndexPath',     TokenType.TYPE],
    ['CGRect',        TokenType.TYPE],
    ['CGSize',        TokenType.TYPE],
    ['CGPoint',       TokenType.TYPE],
    ['NSRange',       TokenType.TYPE],
    ['View',          TokenType.TYPE],
    ['Text',          TokenType.TYPE],
    ['Button',        TokenType.TYPE],
    ['Image',         TokenType.TYPE],
    ['VStack',        TokenType.TYPE],
    ['HStack',        TokenType.TYPE],
    ['ZStack',        TokenType.TYPE],
    ['List',          TokenType.TYPE],
    ['NavigationView', TokenType.TYPE],
    ['TabView',       TokenType.TYPE],
    ['Color',         TokenType.TYPE],
    ['Font',          TokenType.TYPE],
    ['Binding',       TokenType.TYPE],
    ['ObservedObject', TokenType.TYPE],
    ['State',         TokenType.TYPE],
    ['StateObject',   TokenType.TYPE],
    ['Environment',   TokenType.TYPE],
    ['EnvironmentObject', TokenType.TYPE],
    ['Published',     TokenType.TYPE],
    ['App',           TokenType.TYPE],
    ['Scene',         TokenType.TYPE],
    ['WindowGroup',   TokenType.TYPE],
    ['Equatable',     TokenType.TYPE],
    ['Hashable',      TokenType.TYPE],
    ['Codable',       TokenType.TYPE],
    ['Decodable',     TokenType.TYPE],
    ['Encodable',     TokenType.TYPE],
    ['Comparable',    TokenType.TYPE],
    ['Identifiable',  TokenType.TYPE],
    ['CaseIterable',  TokenType.TYPE],
    ['CustomStringConvertible', TokenType.TYPE],
    ['CustomDebugStringConvertible', TokenType.TYPE],
    ['print',         TokenType.FUNCTION],
    ['debugPrint',    TokenType.FUNCTION],
    ['dump',          TokenType.FUNCTION],
    ['assert',        TokenType.FUNCTION],
    ['precondition',  TokenType.FUNCTION],
    ['fatalError',    TokenType.FUNCTION],
    ['abs',           TokenType.FUNCTION],
    ['min',           TokenType.FUNCTION],
    ['max',           TokenType.FUNCTION],
    ['zip',           TokenType.FUNCTION],
    ['true',          TokenType.LITERAL],
    ['false',         TokenType.LITERAL],
    ['nil',           TokenType.LITERAL],
  ];
  def.predefinedSymbols = predefined.map(([n, t]) => createPredefinedSymbol(n, t));

  // States
  const shared = newState(def, 'shared_rules');
  const common = newState(def, 'common_rules');
  const strDouble = newState(def, 'string_double');
  const strEscape = newState(def, 'string_escape');
  const rawString = newState(def, 'raw_string');
  const multilineString = newState(def, 'multiline_string');
  const blockComment = newState(def, 'block_comment');
  const nestedComment = newState(def, 'nested_comment');
  const regexExtended = newState(def, 'regex_extended');

  // String escape sequences
  strEscape.onUnmatched = OnUnmatched.CHARACTER;
  addRule(strEscape, 'escape_sequence', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\\(?:[\\"'nrt0]|u\{[0-9a-fA-F]{1,8}\})/.source;
    r.action = action(TokenType.ESCAPE);
  });
  // String interpolation \( ... ) - one level of nested parentheses
  addRule(strEscape, 'interpolation', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\\\((?:[^()]|\([^()]*\))*\)/.source;
    r.action = action(TokenType.VARIABLE);
  });

  // Double-quoted string content
  strDouble.onUnmatched = OnUnmatched.CHARACTER;
  addRule(strDouble, 'include_escape', r => {
    r.type = RuleType.INCLUDE;
    r.includeStateId = strEscape.id;
  });

  // Raw strings (#"..."#, ##"..."##): no escapes, no interpolation
  rawString.onUnmatched = OnUnmatched.CHARACTER;
  rawString.contentTokenType = TokenType.STRING;

  // Multiline strings
  multilineString.onUnmatched = OnUnmatched.CHARACTER;
  multilineString.contentTokenType = TokenType.STRING;
  addRule(multilineString, 'ml_escape', r => {
    r.type = RuleType.INCLUDE;
    r.includeStateId = strEscape.id;
  });

  // Extended regex literal #/ ... /#
  regexExtended.onUnmatched = OnUnmatched.CHARACTER;
  regexExtended.contentTokenType = TokenType.STRING;

  // Block comments
  blockComment.onUnmatched = OnUnmatched.CHARACTER;
  blockComment.contentTokenType = TokenType.COMMENT;

  nestedComment.onUnmatched = OnUnmatched.CHARACTER;
  nestedComment.contentTokenType = TokenType.COMMENT;

  // Common rules
  // Declared type names -> TYPE (`class func` / `class var` are modifiers)
  addRule(common, 'type_definition', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b(class|struct|enum|protocol|actor|extension)\s+(?!(?:func|var|let|subscript|init|deinit|final|static|override|private|public|internal|open|fileprivate)\b)([A-Za-z_]\w*)/.source;
    r.action = typeDeclarationAction();
  });

  addRule(common, 'typealias_definition', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b(typealias|associatedtype)\s+([A-Za-z_]\w*)/.source;
    r.action = typeDeclarationAction();
  });

  addRule(common, 'macro_definition', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b(macro)\s+([A-Za-z_]\w*)(?=\s*[<(])/.source;
    r.action = captureAction({
      '1': { tokenType: TokenType.KEYWORD, register: null },
      '2': { tokenType: TokenType.FUNCTION, register: createSymbolRegister(TokenType.FUNCTION, RegisterScope.GLOBAL) },
    });
  });

  addRule(common, 'function_definition', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b(func)\s+([A-Za-z_]\w*)/.source;
    r.action = captureAction({
      '1': { tokenType: TokenType.KEYWORD, register: null },
      '2': { tokenType: TokenType.FUNCTION, register: createSymbolRegister(TokenType.FUNCTION, RegisterScope.GLOBAL) },
    });
  });

  addRule(common, 'keywords', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.KEYWORDS;
    r.pattern = [
      'associatedtype', 'class', 'deinit', 'enum', 'extension', 'fileprivate',
      'func', 'import', 'init', 'inout', 'internal', 'let', 'open', 'operator',
      'private', 'protocol', 'public', 'rethrows', 'static', 'struct', 'subscript',
      'typealias', 'var', 'break', 'case', 'continue', 'default', 'defer', 'do',
      'else', 'fallthrough', 'for', 'guard', 'if', 'in', 'repeat', 'return',
      'switch', 'where', 'while', 'as', 'catch', 'is', 'super', 'self',
      'Self', 'throws', 'throw', 'try', 'await', 'async',
      'some', 'any', 'actor', 'distributed', 'nonisolated',
      'precedencegroup', 'prefix', 'postfix', 'infix',
    ];
    r.action = action(TokenType.KEYWORD);
  });

  addRule(common, 'modifiers', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.KEYWORDS;
    r.pattern = [
      'open', 'public', 'internal', 'fileprivate', 'private',
      'static', 'class', 'final', 'override', 'required', 'optional',
      'convenience', 'dynamic', 'lazy', 'weak', 'unowned',
      'mutating', 'nonmutating', 'indirect', 'typealias',
    ];
    r.action = action(TokenType.KEYWORD);
  });

  // Contextual keywords (Swift 5.9+): only when followed by a name, so that
  // `let package = ...` or `func copy()` stay identifiers.
  addRule(common, 'contextual_keywords', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b(?:package|consuming|borrowing|consume|copy|sending|isolated|each|discard)\b(?=[ \t]+[A-Za-z_(\[])/.source;
    r.action = action(TokenType.KEYWORD);
  });

  // Accessors: get { }, set(newValue) { }, willSet, didSet
  addRule(common, 'accessors', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b(?:get|set|willSet|didSet|_read|_modify)\b(?=\s*(?:\{|\(\s*\w+\s*\)\s*\{|(?:async|throws)\b))/.source;
    r.action = action(TokenType.KEYWORD);
  });

  addRule(common, 'property_wrapper', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /@[A-Za-z_]\w*/.source;
    r.action = action(TokenType.DECORATOR);
  });

  // Compiler directives: #if, #available, ...
  addRule(common, 'compiler_directive', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /#(?:if|elseif|else|endif|available|unavailable|sourceLocation|warning|error)\b/.source;
    r.action = action(TokenType.KEYWORD);
  });

  // Macro expansion: #Preview, #externalMacro(...), #selector(...)
  addRule(common, 'macro_expansion', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /#[A-Za-z_]\w*/.source;
    r.action = action(TokenType.DECORATOR);
  });

  // Capitalized call: Person(name:), Text("hi") -> resolves to TYPE if known
  addRule(common, 'capitalized_call', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b[A-Z]\w*(?=\s*\()/.source;
    r.action = action(TokenType.IDENTIFIER);
  });

  addRule(common, 'function_call', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b([A-Za-z_]\w*)(?=\s*\()/.source;
    r.action = captureAction({
      '1': { tokenType: TokenType.FUNCTION, register: null },
    });
  });

  // Closure shorthand arguments $0 and projected values $name
  addRule(common, 'dollar_identifier', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\$\w+/.source;
    r.action = action(TokenType.VARIABLE);
  });

  // Escaped identifier: `default`
  addRule(common, 'escaped_identifier', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /`[A-Za-z_]\w*`/.source;
    r.action = action(TokenType.IDENTIFIER);
  });

  addRule(common, 'identifier', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /[A-Za-z_]\w*/.source;
    r.action = action(TokenType.IDENTIFIER);
  });

  // Shared rules
  addRule(shared, 'line_comment', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\/\/.*/.source;
    r.action = action(TokenType.COMMENT);
  });

  addRule(shared, 'block_comment', r => {
    r.type = RuleType.BEGIN_END;
    r.begin = /\/\*/.source;
    r.end   = /\*\//.source;
    r.beginAction = action(TokenType.COMMENT, createSyntaxStateTransition(TransitionType.PUSH, blockComment.id));
    r.endAction   = action(TokenType.COMMENT, createSyntaxStateTransition(TransitionType.POP));
    r.contentTokenType = TokenType.COMMENT;
    r.innerStateId = blockComment.id;
  });
  // Nested block comments: /* /* ... */ */ (to any depth)
  addRule(blockComment, 'nested_comment', r => {
    r.type = RuleType.BEGIN_END;
    r.begin = /\/\*/.source;
    r.end   = /\*\//.source;
    r.beginAction = action(TokenType.COMMENT, createSyntaxStateTransition(TransitionType.PUSH, nestedComment.id));
    r.endAction   = action(TokenType.COMMENT, createSyntaxStateTransition(TransitionType.POP));
    r.contentTokenType = TokenType.COMMENT;
    r.innerStateId = nestedComment.id;
  });
  addRule(nestedComment, 'include_nested_comment', r => {
    r.type = RuleType.INCLUDE;
    r.includeStateId = blockComment.id;
  });

  // Extended regex literal: #/ ... /# (may span lines)
  addRule(shared, 'regex_extended', r => {
    r.type = RuleType.BEGIN_END;
    r.begin = /(#+)\//.source;
    r.dynamicEnd = createDynamicEnd(1, '\\/${0}');
    r.beginAction = action(TokenType.STRING, createSyntaxStateTransition(TransitionType.PUSH, regexExtended.id));
    r.endAction   = action(TokenType.STRING, createSyntaxStateTransition(TransitionType.POP));
    r.contentTokenType = TokenType.STRING;
    r.innerStateId = regexExtended.id;
  });

  // Bare regex literal /[a-z]+/ (Swift 5.7): only where an expression starts,
  // must not begin with whitespace (so `a / b / c` stays division).
  addRule(shared, 'regex_literal', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\/(?![\s\/*])(?:\\.|\[(?:\\.|[^\]\\])*\]|[^\/\\\[])+(?<!\s)\//.source;
    r.context = { afterTokenType: [TokenType.OPERATOR, TokenType.PUNCTUATION, TokenType.KEYWORD, null] };
    r.action = action(TokenType.STRING);
  });

  addRule(shared, 'raw_multiline_string', r => {
    r.type = RuleType.BEGIN_END;
    r.begin = /(#+)"""/.source;
    r.dynamicEnd = createDynamicEnd(1, '"""${0}');
    r.beginAction = action(TokenType.STRING, createSyntaxStateTransition(TransitionType.PUSH, rawString.id));
    r.endAction   = action(TokenType.STRING, createSyntaxStateTransition(TransitionType.POP));
    r.contentTokenType = TokenType.STRING;
    r.innerStateId = rawString.id;
  });

  addRule(shared, 'raw_string', r => {
    r.type = RuleType.BEGIN_END;
    r.begin = /(#+)"/.source;
    r.dynamicEnd = createDynamicEnd(1, '"${0}');
    r.beginAction = action(TokenType.STRING, createSyntaxStateTransition(TransitionType.PUSH, rawString.id));
    r.endAction   = action(TokenType.STRING, createSyntaxStateTransition(TransitionType.POP));
    r.contentTokenType = TokenType.STRING;
    r.innerStateId = rawString.id;
  });

  addRule(shared, 'multiline_string', r => {
    r.type = RuleType.BEGIN_END;
    r.begin = /"""/.source;
    r.end   = /"""/.source;
    r.beginAction = action(TokenType.STRING, createSyntaxStateTransition(TransitionType.PUSH, multilineString.id));
    r.endAction   = action(TokenType.STRING, createSyntaxStateTransition(TransitionType.POP));
    r.contentTokenType = TokenType.STRING;
    r.innerStateId = multilineString.id;
  });

  addRule(shared, 'string_double', r => {
    r.type = RuleType.BEGIN_END;
    r.begin = '"';
    r.end   = '"';
    r.beginAction = action(TokenType.STRING, createSyntaxStateTransition(TransitionType.PUSH, strDouble.id));
    r.endAction   = action(TokenType.STRING, createSyntaxStateTransition(TransitionType.POP));
    r.contentTokenType = TokenType.STRING;
    r.innerStateId = strDouble.id;
  });

  // Numbers: hex (incl. hex floats 0x1p-2) / bin / oct first, then decimal
  // float (with exponent) and int; `_` separators allowed.
  addRule(shared, 'number_hex', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b0x[0-9a-fA-F][0-9a-fA-F_]*(?:\.[0-9a-fA-F][0-9a-fA-F_]*)?(?:[pP][+-]?\d[\d_]*)?\b/.source;
    r.action = action(TokenType.NUMBER);
  });
  addRule(shared, 'number_bin', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b0b[01][01_]*\b/.source;
    r.action = action(TokenType.NUMBER);
  });
  addRule(shared, 'number_oct', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b0o[0-7][0-7_]*\b/.source;
    r.action = action(TokenType.NUMBER);
  });
  addRule(shared, 'number_float', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b\d[\d_]*(?:\.\d[\d_]*(?:[eE][+-]?\d[\d_]*)?|[eE][+-]?\d[\d_]*)\b/.source;
    r.action = action(TokenType.NUMBER);
  });
  addRule(shared, 'number_int', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\b\d[\d_]*\b/.source;
    r.action = action(TokenType.NUMBER);
  });

  // Operators (longest first)
  addRule(shared, 'operators', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /\.\.\.|\.\.<|===|!==|<<=|>>=|&&|\|\||\?\?|->|==|!=|<=|>=|<<|>>|&[+\-*]=?|[+\-*\/%&|^]=|[+\-*\/%&|^~!<>=?]/.source;
    r.action = action(TokenType.OPERATOR);
  });

  addRule(shared, 'punctuation', r => {
    r.type = RuleType.MATCH;
    r.patternType = PatternType.REGEX;
    r.pattern = /[{}()\[\];,.:]/.source;
    r.action = action(TokenType.PUNCTUATION);
  });

  // Root rules
  addRule(root, 'include_common', r => {
    r.type = RuleType.INCLUDE;
    r.includeStateId = common.id;
  });

  addRule(root, 'include_shared', r => {
    r.type = RuleType.INCLUDE;
    r.includeStateId = shared.id;
  });

  // Example code
  def.examples = [createSyntaxExample('Example', `//
//  Person.swift
//  A Swift example demonstrating language features
//

import Foundation
import SwiftUI

// MARK: - Protocols

/// A protocol for things that can be greeted
protocol Greetable {
    func greet() -> String
}

// MARK: - Structs

/// A simple Person struct
struct Person: Codable, Equatable, Hashable, Greetable {
    // Stored properties
    var name: String
    var age: Int
    var email: String?
    
    // Computed property
    var isAdult: Bool {
        age >= 18
    }
    
    // Method
    func greet() -> String {
        return "Hello, my name is \\(name) and I'm \\(age) years old."
    }
    
    // Mutating method
    mutating func haveBirthday() {
        age += 1
    }
}

// MARK: - Enums

enum Status: String, CaseIterable {
    case active = "Active"
    case inactive = "Inactive"
    case pending = "Pending"
}

enum Result<T> {
    case success(T)
    case failure(Error)
}

// MARK: - Class with inheritance

class Animal {
    let name: String
    
    init(name: String) {
        self.name = name
    }
    
    func speak() -> String {
        return "\\(name) makes a sound"
    }
}

class Dog: Animal {
    override func speak() -> String {
        return "\\(name) barks!"
    }
}

// MARK: - Protocol Extension

extension Greetable {
    func greetWithExclamation() -> String {
        return greet() + "!"
    }
}

// MARK: - Functions

// Simple function
func greetPerson(_ person: Person) -> String {
    return person.greet()
}

// Function with multiple return values (tuple)
func divide(_ a: Int, by b: Int) -> (quotient: Int, remainder: Int) {
    return (a / b, a % b)
}

// Generic function
func identity<T>(_ value: T) -> T {
    return value
}

// Function with variadic parameter
func sum(_ numbers: Int...) -> Int {
    return numbers.reduce(0, +)
}

// Throwing function
func readFile(at path: String) throws -> String {
    guard !path.isEmpty else {
        throw NSError(domain: "FileError", code: 1)
    }
    return "File content"
}

// Async function
func fetchData() async throws -> String {
    try await Task.sleep(nanoseconds: 1_000_000_000)
    return "Data loaded"
}

// MARK: - Extensions

extension String {
    var isEmail: Bool {
        contains("@") && contains(".")
    }
    
    func trimmed() -> String {
        trimmingCharacters(in: .whitespacesAndNewlines)
    }
}

extension Array where Element: Comparable {
    func sortedAscending() -> [Element] {
        sorted(by: <)
    }
}

// MARK: - Main execution

func main() async {
    // MARK: Variables and constants
    let name = "Alice"
    var age = 30
    let isAdult = age >= 18
    
    // Optionals
    var optionalString: String?
    optionalString = "Hello"
    let unwrapped = optionalString ?? "Default"
    
    // Optional binding
    if let value = optionalString {
        print("Value: \\(value)")
    }
    
    // Guard statement
    guard let safeString = optionalString else {
        print("No value")
        return
    }
    print(safeString)
    
    // MARK: Collections
    let numbers = [1, 2, 3, 4, 5]
    let doubled = numbers.map { $0 * 2 }
    let evens = numbers.filter { $0 % 2 == 0 }
    let sum = numbers.reduce(0, +)
    
    // Dictionary
    var personDict: [String: Any] = [
        "name": "Alice",
        "age": 30
    ]
    
    // Set
    let uniqueNumbers: Set<Int> = [1, 2, 3, 3, 4]
    
    // MARK: Control flow
    if age >= 18 {
        print("Adult")
    } else {
        print("Minor")
    }
    
    switch age {
    case 0..<18:
        print("Minor")
    case 18:
        print("Just turned 18")
    default:
        print("Adult")
    }
    
    for i in 0..<5 {
        print("i = \\(i)")
    }
    
    var counter = 0
    while counter < 3 {
        print("counter = \\(counter)")
        counter += 1
    }
    
    repeat {
        print("At least once")
        counter += 1
    } while counter < 5
    
    // MARK: Closures
    let add = { (a: Int, b: Int) -> Int in
        return a + b
    }
    
    let multiply: (Int, Int) -> Int = { $0 * $1 }
    print(add(3, 4))
    print(multiply(3, 4))
    
    // Trailing closure
    let sorted = numbers.sorted { $0 > $1 }
    
    // MARK: Classes and structs
    let person = Person(name: "Alice", age: 30)
    print(person.greet())
    
    var mutablePerson = person
    mutablePerson.haveBirthday()
    
    // MARK: Enums
    let status = Status.active
    print(status.rawValue)
    print(Status.allCases)
    
    // MARK: Optional chaining
    let emailLength = person.email?.count ?? 0
    
    // MARK: Error handling
    do {
        let content = try readFile(at: "data.txt")
        print(content)
    } catch {
        print("Error: \\(error)")
    }
    
    // MARK: Async/await
    do {
        let data = try await fetchData()
        print(data)
    } catch {
        print("Async error: \\(error)")
    }
    
    // MARK: Extensions
    print("test@email.com".isEmail)
    print("  trimmed  ".trimmed())
    
    // MARK: Type casting
    let animal: Animal = Dog(name: "Rex")
    if let dog = animal as? Dog {
        print(dog.speak())
    }
    
    // MARK: Property wrappers
    @propertyWrapper
    struct TwelveOrLess {
        private var number = 0
        
        init() {}
        
        var wrappedValue: Int {
            get { return number }
            set { number = min(newValue, 12) }
        }
    }
}

// MARK: - SwiftUI View

struct ContentView: View {
    @State private var count = 0
    @State private var name = "Alice"
    @ObservedObject var viewModel: Person
    
    var body: some View {
        VStack {
            Text("Hello, \\(name)!")
                .font(.largeTitle)
            Button("Tap me!") {
                count += 1
            }
            Text("Count: \\(count)")
        }
    }
}

// Swift 5.9+ syntax
@Observable final class Settings {
    var volume = 0.75
}

struct Token: ~Copyable {
    let id = 0x1F
}

func process(_ token: consuming Token, label: borrowing String) async throws(ParseError) -> Int {
    let pattern = /[a-z]+\\d*/
    let raw = #"no \\(interpolation) here"#
    if let match = label.firstMatch(of: pattern) { print(match.0, raw) }
    return 1_000 + Int(2.5e3)
}

#Preview {
    ContentView()
}`)];
  return def;
}

export function createSwiftLanguageStyles(swiftDef) {
  // ── Dark ────────────────────────────────────────────────────────
  const darkStyle = createHighlightStyle(swiftDef.id, 'Dark+');
  darkStyle.builtIn = true;
  darkStyle.tokenStyles = [
    createTokenStyle(TokenType.KEYWORD,       '#569cd6'),
    createTokenStyle(TokenType.TYPE,          '#4ec9b0'),
    createTokenStyle(TokenType.IDENTIFIER,    '#9cdcfe'),
    createTokenStyle(TokenType.VARIABLE,      '#9cdcfe'),
    createTokenStyle(TokenType.FUNCTION,      '#dcdcaa'),
    createTokenStyle(TokenType.PARAMETER,     '#9cdcfe', { italic: true }),
    createTokenStyle(TokenType.PROPERTY,      '#9cdcfe'),
    createTokenStyle(TokenType.OPERATOR,      '#d4d4d4'),
    createTokenStyle(TokenType.PUNCTUATION,   '#d4d4d4'),
    createTokenStyle(TokenType.NUMBER,        '#b5cea8'),
    createTokenStyle(TokenType.STRING,        '#ce9178'),
    createTokenStyle(TokenType.COMMENT,       '#6a9955', { italic: true }),
    createTokenStyle(TokenType.ESCAPE,        '#d7ba7d'),
    createTokenStyle(TokenType.DECORATOR,     '#c8c8c8'),
    createTokenStyle(TokenType.NAMESPACE,     '#4ec9b0'),
    createTokenStyle(TokenType.LITERAL,       '#569cd6'),
    createTokenStyle(TokenType.OTHER,         '#d4d4d4'),
  ];

  const lightStyle = createHighlightStyle(swiftDef.id, 'Light+');
  lightStyle.tokenStyles = [
    createTokenStyle(TokenType.KEYWORD,       '#0000ff'),
    createTokenStyle(TokenType.TYPE,          '#267f99'),
    createTokenStyle(TokenType.IDENTIFIER,    '#001080'),
    createTokenStyle(TokenType.VARIABLE,      '#001080'), // \(expr)
    createTokenStyle(TokenType.FUNCTION,      '#795e26'),
    createTokenStyle(TokenType.OPERATOR,      '#000000'),
    createTokenStyle(TokenType.PUNCTUATION,   '#000000'),
    createTokenStyle(TokenType.NUMBER,        '#098658'),
    createTokenStyle(TokenType.STRING,        '#a31515'),
    createTokenStyle(TokenType.COMMENT,       '#008000', { italic: true }),
    createTokenStyle(TokenType.ESCAPE,        '#ee0000'),
    createTokenStyle(TokenType.DECORATOR,     '#795e26'), // @attribute
    createTokenStyle(TokenType.LITERAL,       '#0000ff'),
    createTokenStyle(TokenType.OTHER,         '#000000'),
  ];

  const oneDarkStyle = createHighlightStyle(swiftDef.id, 'One Dark');
  oneDarkStyle.tokenStyles = [
    createTokenStyle(TokenType.KEYWORD,       '#c678dd'),
    createTokenStyle(TokenType.TYPE,          '#e5c07b'),
    createTokenStyle(TokenType.IDENTIFIER,    '#abb2bf'),
    createTokenStyle(TokenType.VARIABLE,      '#e06c75'),
    createTokenStyle(TokenType.FUNCTION,      '#61afef'),
    createTokenStyle(TokenType.OPERATOR,      '#56b6c2'),
    createTokenStyle(TokenType.PUNCTUATION,   '#abb2bf'),
    createTokenStyle(TokenType.NUMBER,        '#d19a66'),
    createTokenStyle(TokenType.STRING,        '#98c379'),
    createTokenStyle(TokenType.COMMENT,       '#7f848e', { italic: true }),
    createTokenStyle(TokenType.ESCAPE,        '#56b6c2'),
    createTokenStyle(TokenType.DECORATOR,     '#61afef'),
    createTokenStyle(TokenType.LITERAL,       '#d19a66'),
    createTokenStyle(TokenType.OTHER,         '#abb2bf'),
  ];

  const monokaiStyle = createHighlightStyle(swiftDef.id, 'Monokai');
  monokaiStyle.tokenStyles = [
    createTokenStyle(TokenType.KEYWORD,       '#f92672'),
    createTokenStyle(TokenType.TYPE,          '#66d9ef', { italic: true }),
    createTokenStyle(TokenType.IDENTIFIER,    '#f8f8f2'),
    createTokenStyle(TokenType.VARIABLE,      '#f8f8f2'),
    createTokenStyle(TokenType.FUNCTION,      '#a6e22e'),
    createTokenStyle(TokenType.OPERATOR,      '#f92672'),
    createTokenStyle(TokenType.PUNCTUATION,   '#f8f8f2'),
    createTokenStyle(TokenType.NUMBER,        '#ae81ff'),
    createTokenStyle(TokenType.STRING,        '#e6db74'),
    createTokenStyle(TokenType.COMMENT,       '#88846f'),
    createTokenStyle(TokenType.ESCAPE,        '#ae81ff'),
    createTokenStyle(TokenType.DECORATOR,     '#a6e22e'),
    createTokenStyle(TokenType.LITERAL,       '#ae81ff'),
    createTokenStyle(TokenType.OTHER,         '#f8f8f2'),
  ];

  const draculaStyle = createHighlightStyle(swiftDef.id, 'Dracula');
  draculaStyle.tokenStyles = [
    createTokenStyle(TokenType.KEYWORD,       '#ff79c6'),
    createTokenStyle(TokenType.TYPE,          '#8be9fd', { italic: true }),
    createTokenStyle(TokenType.IDENTIFIER,    '#f8f8f2'),
    createTokenStyle(TokenType.VARIABLE,      '#f8f8f2'),
    createTokenStyle(TokenType.FUNCTION,      '#50fa7b'),
    createTokenStyle(TokenType.OPERATOR,      '#ff79c6'),
    createTokenStyle(TokenType.PUNCTUATION,   '#f8f8f2'),
    createTokenStyle(TokenType.NUMBER,        '#bd93f9'),
    createTokenStyle(TokenType.STRING,        '#f1fa8c'),
    createTokenStyle(TokenType.COMMENT,       '#6272a4'),
    createTokenStyle(TokenType.ESCAPE,        '#ff79c6'),
    createTokenStyle(TokenType.DECORATOR,     '#50fa7b'),
    createTokenStyle(TokenType.LITERAL,       '#bd93f9'),
    createTokenStyle(TokenType.OTHER,         '#f8f8f2'),
  ];

  const githubLightStyle = createHighlightStyle(swiftDef.id, 'GitHub Light');
  githubLightStyle.tokenStyles = [
    createTokenStyle(TokenType.KEYWORD,       '#cf222e'),
    createTokenStyle(TokenType.TYPE,          '#953800'),
    createTokenStyle(TokenType.IDENTIFIER,    '#24292f'),
    createTokenStyle(TokenType.VARIABLE,      '#24292f'),
    createTokenStyle(TokenType.FUNCTION,      '#8250df'),
    createTokenStyle(TokenType.OPERATOR,      '#cf222e'),
    createTokenStyle(TokenType.PUNCTUATION,   '#24292f'),
    createTokenStyle(TokenType.NUMBER,        '#0550ae'),
    createTokenStyle(TokenType.STRING,        '#0a3069'),
    createTokenStyle(TokenType.COMMENT,       '#6e7781'),
    createTokenStyle(TokenType.ESCAPE,        '#116329'),
    createTokenStyle(TokenType.DECORATOR,     '#8250df'),
    createTokenStyle(TokenType.LITERAL,       '#0550ae'),
    createTokenStyle(TokenType.OTHER,         '#24292f'),
  ];

  return [darkStyle, lightStyle, oneDarkStyle, monokaiStyle, draculaStyle, githubLightStyle];
}