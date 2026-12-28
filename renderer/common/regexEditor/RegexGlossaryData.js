/**
 * Entries of the regex glossary (RegexGlossary.js). The texts are in i18n
 * (strings/RegexGlossary.js): `regexGlossary.categories.<category>` and
 * `regexGlossary.entries.<id>.{ title, text, ex1, ex2, hl? }`; hl = note about the highlighter.
 *
 * Example: `pattern` is tested on `text` with the real engine (line by line, like the editor),
 * `flags` only for the flag examples ('i').
 *
 * @typedef {{ pattern: string, text: string, flags?: string }} GlossaryExample
 * @typedef {{ id: string, token: string, hl?: boolean, examples: GlossaryExample[] }} GlossaryEntry
 * @type {Array<{ category: string, entries: GlossaryEntry[] }>}
 */
export const REGEX_GLOSSARY = [
  {
    category: 'chars',
    entries: [
      { id: 'literal', token: 'abc', examples: [
        { pattern: 'cat', text: 'the cat sat' },
        { pattern: 'if', text: 'if (gift) {}' },
      ] },
      { id: 'escape', token: String.raw`\.  \(  \\`, examples: [
        { pattern: String.raw`\.`, text: 'a.b.c' },
        { pattern: String.raw`\(\)`, text: 'call() and call(x)' },
      ] },
      { id: 'dot', token: '.', examples: [
        { pattern: 'a.c', text: 'abc a-c ac' },
        { pattern: '".*"', text: 'say "hi" and "bye"' },
      ] },
      { id: 'digit', token: String.raw`\d  \D`, examples: [
        { pattern: String.raw`\d+`, text: 'room 42, floor 3' },
        { pattern: String.raw`\D+`, text: 'room 42, floor 3' },
      ] },
      { id: 'word', token: String.raw`\w  \W`, examples: [
        { pattern: String.raw`\w+`, text: 'foo_bar = 42;' },
        { pattern: String.raw`\w+`, text: 'Größe' },
      ] },
      { id: 'space', token: String.raw`\s  \S`, examples: [
        { pattern: String.raw`\s+`, text: 'a  b\tc' },
        { pattern: String.raw`\S+`, text: 'let  x = 1' },
      ] },
      { id: 'tab', token: String.raw`\t`, examples: [
        { pattern: String.raw`\t`, text: 'a\tb' },
        { pattern: String.raw`^\t+`, text: '\t\tindented' },
      ] },
      { id: 'newline', token: String.raw`\n  \r`, hl: true, examples: [
        { pattern: String.raw`;\n`, text: 'a;\nb;' },
        { pattern: ';$', text: 'a;\nb;' },
      ] },
      { id: 'code', token: '\\x41  \\u00e4', examples: [
        { pattern: '\\x41', text: 'ABC' },
        { pattern: '\\u00e4', text: 'Bär' },
      ] },
    ],
  },
  {
    category: 'classes',
    entries: [
      { id: 'set', token: '[abc]', examples: [
        { pattern: '[aeiou]', text: 'regex' },
        { pattern: 'gr[ae]y', text: 'gray grey groy' },
      ] },
      { id: 'range', token: '[a-z]', examples: [
        { pattern: '[a-z]+', text: 'Hello World' },
        { pattern: '[0-9a-fA-F]+', text: '#ff00AA' },
      ] },
      { id: 'negated', token: '[^abc]', examples: [
        { pattern: '[^ ]+', text: 'split by spaces' },
        { pattern: '"[^"]*"', text: 'say "hi" and "bye"' },
      ] },
      { id: 'classSpecial', token: String.raw`[.\-\]]`, examples: [
        { pattern: '[.,;]', text: 'a, b; c.' },
        { pattern: String.raw`[\w-]+`, text: 'my-class_name' },
      ] },
      { id: 'anyChar', token: String.raw`[\s\S]`, hl: true, examples: [
        { pattern: String.raw`a[\s\S]c`, text: 'a c a\nc' },
        { pattern: String.raw`[^]`, text: 'ab' },
      ] },
    ],
  },
  {
    category: 'anchors',
    entries: [
      { id: 'start', token: '^', hl: true, examples: [
        { pattern: '^#+', text: '# title\n## sub\nno # here' },
        { pattern: String.raw`^\s*//`, text: '  // comment\nx = 1 // not at the start' },
      ] },
      { id: 'end', token: '$', hl: true, examples: [
        { pattern: ';$', text: 'a;\nb; c' },
        { pattern: String.raw`\s+$`, text: 'trailing   ' },
      ] },
      { id: 'wordBoundary', token: String.raw`\b`, examples: [
        { pattern: String.raw`\bcat\b`, text: 'cat concat cats' },
        { pattern: String.raw`\b\d+\b`, text: 'a1 22 b' },
      ] },
      { id: 'notWordBoundary', token: String.raw`\B`, examples: [
        { pattern: String.raw`\Bcat`, text: 'cat concat' },
        { pattern: String.raw`oo\B`, text: 'foo foot' },
      ] },
    ],
  },
  {
    category: 'quantifiers',
    entries: [
      { id: 'star', token: '*', examples: [
        { pattern: 'ab*', text: 'a ab abbb' },
        { pattern: String.raw`\s*=\s*`, text: 'x=1, y = 2' },
      ] },
      { id: 'plus', token: '+', examples: [
        { pattern: String.raw`\d+`, text: '1 22 333' },
        { pattern: 'ab+', text: 'a ab abbb' },
      ] },
      { id: 'optional', token: '?', examples: [
        { pattern: 'colou?r', text: 'color colour' },
        { pattern: String.raw`-?\d+`, text: '5 -12' },
      ] },
      { id: 'exactly', token: '{n}', examples: [
        { pattern: String.raw`\d{4}`, text: 'year 2026, day 12' },
        { pattern: '[0-9a-f]{2}', text: 'ff 0a 1' },
      ] },
      { id: 'between', token: '{n,m}  {n,}', examples: [
        { pattern: String.raw`\d{2,3}`, text: '1 12 123 1234' },
        { pattern: 'a{2,}', text: 'a aa aaaa' },
      ] },
      { id: 'lazy', token: '*?  +?  ??', examples: [
        { pattern: '<.+?>', text: '<b>bold</b>' },
        { pattern: '<.+>', text: '<b>bold</b>' },
      ] },
    ],
  },
  {
    category: 'groups',
    entries: [
      { id: 'capture', token: '( … )', examples: [
        { pattern: String.raw`(\w+)=(\d+)`, text: 'x=1 y=22' },
        { pattern: '(ab)+', text: 'ababab' },
      ] },
      { id: 'nonCapture', token: '(?: … )', examples: [
        { pattern: '(?:ab)+', text: 'ababab' },
        { pattern: String.raw`\b(?:if|for)\b`, text: 'if for form' },
      ] },
      { id: 'named', token: '(?<name> … )', examples: [
        { pattern: String.raw`(?<key>\w+):(?<value>\w+)`, text: 'a:1 b:2' },
        { pattern: String.raw`(?<year>\d{4})-(?<month>\d{2})`, text: '2026-12' },
      ] },
      { id: 'alternation', token: 'a|b', examples: [
        { pattern: 'cat|dog', text: 'cat dog bird' },
        { pattern: 'in|int', text: 'int' },
      ] },
      { id: 'backref', token: String.raw`\1`, examples: [
        { pattern: String.raw`(["'])\w*\1`, text: `"a" 'b' "c'` },
        { pattern: String.raw`\b(\w+) \1\b`, text: 'the the end' },
      ] },
      { id: 'namedBackref', token: String.raw`\k<name>`, examples: [
        { pattern: String.raw`(?<q>["']).*?\k<q>`, text: `"a" 'b'` },
        { pattern: String.raw`<(?<tag>\w+)>.*?</\k<tag>>`, text: '<b>x</b> <i>y</b>' },
      ] },
    ],
  },
  {
    category: 'lookaround',
    entries: [
      { id: 'lookahead', token: '(?= … )', examples: [
        { pattern: String.raw`\w+(?=\()`, text: 'print(x) y' },
        { pattern: String.raw`\d+(?=px)`, text: '10px 20em' },
      ] },
      { id: 'negLookahead', token: '(?! … )', examples: [
        { pattern: String.raw`\bfoo(?!bar)`, text: 'foobar foobaz' },
        { pattern: String.raw`\d+(?!px)`, text: '10px 20em' },
      ] },
      { id: 'lookbehind', token: '(?<= … )', hl: true, examples: [
        { pattern: String.raw`(?<=\$)\d+`, text: 'costs $40 or 30' },
        { pattern: String.raw`(?<=@)\w+`, text: '@user says hi' },
      ] },
      { id: 'negLookbehind', token: '(?<! … )', hl: true, examples: [
        { pattern: String.raw`(?<!\\)"`, text: String.raw`a\"b"` },
        { pattern: String.raw`(?<!-)\b\d+`, text: '-5 7' },
      ] },
    ],
  },
  {
    category: 'flags',
    entries: [
      { id: 'ignoreCase', token: 'i', hl: true, examples: [
        { pattern: 'select', text: 'SELECT Select select', flags: 'i' },
        { pattern: '[a-z]+', text: 'Hello', flags: 'i' },
      ] },
      { id: 'notUsed', token: 'u  m  s', hl: true, examples: [
        { pattern: String.raw`\p{L}`, text: 'p{L} ä' },
        { pattern: '^b', text: 'a\nb' },
      ] },
    ],
  },
  {
    category: 'recipes',
    entries: [
      { id: 'identifier', token: String.raw`[A-Za-z_]\w*`, examples: [
        { pattern: String.raw`[A-Za-z_]\w*`, text: 'let _foo = bar2;' },
        { pattern: String.raw`[A-Za-z_$][\w$]*`, text: '$el = jQuery' },
      ] },
      { id: 'number', token: String.raw`\d+(?:\.\d+)?`, examples: [
        { pattern: String.raw`\d+(?:\.\d+)?`, text: '1 2.5 10.25' },
        { pattern: '0[xX][0-9a-fA-F]+', text: '0xFF 0x1a 12' },
      ] },
      { id: 'string', token: String.raw`"(?:[^"\\]|\\.)*"`, examples: [
        { pattern: String.raw`"(?:[^"\\]|\\.)*"`, text: String.raw`say "hi \"you\"" ok` },
        { pattern: `'[^']*'`, text: `'a' + 'b'` },
      ] },
      { id: 'lineComment', token: '//.*', examples: [
        { pattern: '//.*', text: 'x = 1; // note' },
        { pattern: '#.*', text: 'echo hi # shell comment' },
      ] },
      { id: 'keywords', token: String.raw`\b(?:if|else)\b`, examples: [
        { pattern: String.raw`\b(?:if|else|return)\b`, text: 'if (x) return y; else z' },
        { pattern: String.raw`\b(?:true|false)\b`, text: 'true untrue' },
      ] },
      { id: 'call', token: String.raw`\w+(?=\s*\()`, examples: [
        { pattern: String.raw`\b\w+(?=\s*\()`, text: 'print (x); y = f(1)' },
        { pattern: String.raw`\.\w+(?=\()`, text: 'a.map(f).length' },
      ] },
    ],
  },
];
