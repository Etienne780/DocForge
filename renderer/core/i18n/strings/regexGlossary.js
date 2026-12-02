/**
 * Texts of the regex glossary in the regex editor (@common/regexEditor/RegexGlossary.js).
 * Entries: title, text (what it does and when to use it), ex1 / ex2 (notes of the two examples),
 * hl (optional: how the syntax highlighter handles it). Format: see core/i18n/I18n.js.
 * Regex syntax with braces needs the escape: \p{L} is written '\\p\\{L}'.
 */
export default {

  title: { en: 'Regex glossary', de: 'Regex-Glossar' },
  search: { en: 'Search, e.g. "optional", "?" or "word"', de: 'Suchen, z. B. „optional“, „?“ oder „Wort“' },
  empty: { en: 'Nothing found.', de: 'Nichts gefunden.' },
  copy: { en: 'Copy the regex', de: 'Regex kopieren' },
  copied: { en: 'Copied', de: 'Kopiert' },
  noMatch: { en: 'no match', de: 'kein Treffer' },
  highlighter: { en: 'In the highlighter', de: 'Im Highlighter' },
  toggle: { en: 'Regex glossary: what each part means, with examples', de: 'Regex-Glossar: was jeder Teil bedeutet, mit Beispielen' },
  close: { en: 'Close the glossary', de: 'Glossar schließen' },

  categories: {
    chars: { en: 'Characters', de: 'Zeichen' },
    classes: { en: 'Character classes', de: 'Zeichenklassen' },
    anchors: { en: 'Anchors and boundaries', de: 'Anker und Grenzen' },
    quantifiers: { en: 'Quantifiers (repeat)', de: 'Quantoren (Wiederholung)' },
    groups: { en: 'Groups and alternatives', de: 'Gruppen und Alternativen' },
    lookaround: { en: 'Lookaround', de: 'Lookaround' },
    flags: { en: 'Flags', de: 'Flags' },
    recipes: { en: 'Common patterns', de: 'Häufige Muster' },
  },

  entries: {
    // ─── Characters ───────────────────────────────────────────────────────
    literal: {
      title: { en: 'Plain characters', de: 'Normale Zeichen' },
      text: {
        en: 'Letters and digits match themselves, case-sensitive. Use them for fixed words; to find a word only as a whole word, add \\b around it.',
        de: 'Buchstaben und Ziffern matchen sich selbst, mit Groß-/Kleinschreibung. Für feste Wörter; soll das Wort nur als ganzes Wort gelten, \\b drumherum setzen.'
      },
      ex1: { en: 'finds "cat"', de: 'findet „cat“' },
      ex2: { en: 'also finds the "if" in "gift": use \\bif\\b', de: 'findet auch das „if“ in „gift“: \\bif\\b verwenden' },
    },
    escape: {
      title: { en: 'Escape special characters', de: 'Sonderzeichen escapen' },
      text: {
        en: 'These characters have a meaning in a regex: . * + ? ^ $ { } ( ) [ ] | \\ /. A backslash in front makes them plain text. Needed for operators, brackets, dots in file names …',
        de: 'Diese Zeichen haben in einer Regex eine Bedeutung: . * + ? ^ $ { } ( ) [ ] | \\ /. Ein Backslash davor macht sie zu normalem Text. Nötig für Operatoren, Klammern, Punkte in Dateinamen …'
      },
      ex1: { en: 'only the dots, not every char', de: 'nur die Punkte, nicht jedes Zeichen' },
      ex2: { en: 'the brackets as text', de: 'die Klammern als Text' },
    },
    dot: {
      title: { en: 'Any character', de: 'Beliebiges Zeichen' },
      text: {
        en: 'Matches exactly one character, anything but a line break. Together with * it takes as much as possible ("greedy"), often more than wanted: then use a negated class like [^"]* or a lazy .*?.',
        de: 'Matcht genau ein Zeichen, alles außer einem Zeilenumbruch. Mit * nimmt es so viel wie möglich („gierig“), oft mehr als gewollt: dann eine negierte Klasse wie [^"]* oder ein faules .*? verwenden.'
      },
      ex1: { en: '"abc" and "a-c", not "ac"', de: '„abc“ und „a-c“, nicht „ac“' },
      ex2: { en: 'greedy: one match from the first to the last quote', de: 'gierig: ein Treffer vom ersten bis zum letzten Anführungszeichen' },
    },
    digit: {
      title: { en: 'Digit / no digit', de: 'Ziffer / keine Ziffer' },
      text: {
        en: '\\d is one digit 0–9, \\D every other character. For numbers mostly \\d+.',
        de: '\\d ist eine Ziffer 0–9, \\D jedes andere Zeichen. Für Zahlen meist \\d+.'
      },
      ex1: { en: 'the numbers', de: 'die Zahlen' },
      ex2: { en: 'everything between them', de: 'alles dazwischen' },
    },
    word: {
      title: { en: 'Word character / no word character', de: 'Wortzeichen / kein Wortzeichen' },
      text: {
        en: '\\w is a letter A–Z / a–z, a digit or _ (only ASCII: no umlauts), \\W every other character. Typical for names: \\w+.',
        de: '\\w ist ein Buchstabe A–Z / a–z, eine Ziffer oder _ (nur ASCII: keine Umlaute), \\W jedes andere Zeichen. Typisch für Namen: \\w+.'
      },
      ex1: { en: '"foo_bar" and "42"', de: '„foo_bar“ und „42“' },
      ex2: { en: 'ö and ß are no word chars: the word falls apart', de: 'ö und ß sind keine Wortzeichen: das Wort zerfällt' },
    },
    space: {
      title: { en: 'Whitespace / no whitespace', de: 'Leerraum / kein Leerraum' },
      text: {
        en: '\\s is a space, a tab or another blank, \\S everything else. \\s* between parts allows any spacing, \\S+ takes a run without spaces.',
        de: '\\s ist ein Leerzeichen, Tab oder anderer Leerraum, \\S alles andere. \\s* zwischen Teilen erlaubt beliebige Abstände, \\S+ nimmt eine Folge ohne Leerzeichen.'
      },
      ex1: { en: 'the spaces and the tab', de: 'die Leerzeichen und der Tab' },
      ex2: { en: 'the parts between the spaces', de: 'die Teile zwischen den Leerzeichen' },
    },
    tab: {
      title: { en: 'Tab', de: 'Tab' },
      text: {
        en: 'A tab character. Useful for indentation in formats where tabs matter (e.g. Makefiles).',
        de: 'Ein Tab-Zeichen. Nützlich für Einrückungen in Formaten, in denen Tabs zählen (z. B. Makefiles).'
      },
      ex1: { en: 'the tab between a and b', de: 'der Tab zwischen a und b' },
      ex2: { en: 'the tabs at the line start', de: 'die Tabs am Zeilenanfang' },
    },
    newline: {
      title: { en: 'Line break', de: 'Zeilenumbruch' },
      text: {
        en: '\\n is a line feed, \\r a carriage return. In normal JavaScript they match the end of a line.',
        de: '\\n ist ein Zeilenvorschub, \\r ein Wagenrücklauf. In normalem JavaScript matchen sie das Zeilenende.'
      },
      ex1: { en: 'no match: there is no line break in a line', de: 'kein Treffer: In einer Zeile gibt es keinen Umbruch' },
      ex2: { en: 'instead: $ for the line end', de: 'stattdessen: $ für das Zeilenende' },
      hl: {
        en: 'Every line is matched on its own: \\n and \\r never match. Use $ for the line end; something that goes on in the next line needs a begin / end rule.',
        de: 'Jede Zeile wird einzeln gesucht: \\n und \\r matchen nie. Für das Zeilenende $ nehmen; was in der nächsten Zeile weitergeht, braucht eine Begin-/End-Regel.'
      },
    },
    code: {
      title: { en: 'Character by its code', de: 'Zeichen über seinen Code' },
      text: {
        en: '\\xHH is the character with the hex code HH, \\uHHHH with the code HHHH. For characters that are hard to type or invisible.',
        de: '\\xHH ist das Zeichen mit dem Hex-Code HH, \\uHHHH mit dem Code HHHH. Für Zeichen, die schwer zu tippen oder unsichtbar sind.'
      },
      ex1: { en: '\\x41 is "A"', de: '\\x41 ist „A“' },
      ex2: { en: '\\u00e4 is "ä"', de: '\\u00e4 ist „ä“' },
    },

    // ─── Classes ──────────────────────────────────────────────────────────
    set: {
      title: { en: 'One of these characters', de: 'Eins dieser Zeichen' },
      text: {
        en: 'Square brackets match exactly one of the listed characters. For a choice of single characters; for whole words use a|b.',
        de: 'Eckige Klammern matchen genau eins der aufgezählten Zeichen. Für eine Auswahl einzelner Zeichen; für ganze Wörter a|b verwenden.'
      },
      ex1: { en: 'every vowel', de: 'jeder Vokal' },
      ex2: { en: '"gray" and "grey", not "groy"', de: '„gray“ und „grey“, nicht „groy“' },
    },
    range: {
      title: { en: 'Range of characters', de: 'Bereich von Zeichen' },
      text: {
        en: 'A-B inside brackets is every character from A to B (by code). Several ranges can follow each other.',
        de: 'A-B in Klammern ist jedes Zeichen von A bis B (nach Code). Mehrere Bereiche können hintereinander stehen.'
      },
      ex1: { en: 'only lowercase: the capitals are missing', de: 'nur Kleinbuchstaben: die Großbuchstaben fehlen' },
      ex2: { en: 'hex digits', de: 'Hex-Ziffern' },
    },
    negated: {
      title: { en: 'None of these characters', de: 'Keins dieser Zeichen' },
      text: {
        en: 'A ^ right after [ turns the class around: every character except the listed ones. Great for "up to the next quote": "[^"]*".',
        de: 'Ein ^ direkt nach [ dreht die Klasse um: jedes Zeichen außer den aufgezählten. Ideal für „bis zum nächsten Anführungszeichen“: "[^"]*".'
      },
      ex1: { en: 'everything between the spaces', de: 'alles zwischen den Leerzeichen' },
      ex2: { en: 'each string on its own (compare ".*")', de: 'jeder String einzeln (vgl. ".*")' },
    },
    classSpecial: {
      title: { en: 'Special characters in a class', de: 'Sonderzeichen in einer Klasse' },
      text: {
        en: 'Inside [ ] most special characters are plain text (. * + ?). Escape only ] and \\, - unless it is first or last, and ^ at the start.',
        de: 'In [ ] sind die meisten Sonderzeichen normaler Text (. * + ?). Escapen muss man nur ] und \\, - wenn es nicht am Anfang oder Ende steht, und ^ am Anfang.'
      },
      ex1: { en: 'the punctuation', de: 'die Satzzeichen' },
      ex2: { en: 'word chars and the dash: a CSS name', de: 'Wortzeichen und Bindestrich: ein CSS-Name' },
    },
    anyChar: {
      title: { en: 'Really any character', de: 'Wirklich jedes Zeichen' },
      text: {
        en: '[\\s\\S] (or [^]) is every character including line breaks, unlike the dot. Used for text over several lines.',
        de: '[\\s\\S] (oder [^]) ist jedes Zeichen inklusive Zeilenumbruch, anders als der Punkt. Für Text über mehrere Zeilen.'
      },
      ex1: { en: 'in a line it matches like .', de: 'innerhalb einer Zeile wie .' },
      ex2: { en: '[^] is the same', de: '[^] ist dasselbe' },
      hl: {
        en: 'Lines are matched one by one, so it never goes on into the next line. For blocks over several lines use a begin / end rule.',
        de: 'Zeilen werden einzeln gesucht, es geht also nie in die nächste Zeile weiter. Für Blöcke über mehrere Zeilen eine Begin-/End-Regel nehmen.'
      },
    },

    // ─── Anchors ──────────────────────────────────────────────────────────
    start: {
      title: { en: 'Line start', de: 'Zeilenanfang' },
      text: {
        en: '^ matches the start of the text, takes no character. For things that only count at the start: headings, directives, comments.',
        de: '^ trifft den Anfang des Textes, nimmt kein Zeichen. Für Dinge, die nur am Anfang zählen: Überschriften, Direktiven, Kommentare.'
      },
      ex1: { en: 'only the # at the line start', de: 'nur das # am Zeilenanfang' },
      ex2: { en: 'indented comment at the start, not the one after code', de: 'eingerückter Kommentar am Anfang, nicht der nach Code' },
      hl: {
        en: 'Every line is its own text: ^ is the start of each line. But a rule is only tried where the lexer is: ^ in the middle of a line never matches.',
        de: 'Jede Zeile ist ein eigener Text: ^ ist der Anfang jeder Zeile. Eine Regel wird aber nur dort versucht, wo der Lexer gerade steht: ^ mitten in der Zeile trifft nie.'
      },
    },
    end: {
      title: { en: 'Line end', de: 'Zeilenende' },
      text: {
        en: '$ matches the end of the text, takes no character. For "up to the end" or things at the end of a line.',
        de: '$ trifft das Ende des Textes, nimmt kein Zeichen. Für „bis zum Ende“ oder Dinge am Zeilenende.'
      },
      ex1: { en: 'only the ; at the end', de: 'nur das ; am Ende' },
      ex2: { en: 'spaces at the end', de: 'Leerzeichen am Ende' },
      hl: {
        en: '$ is the end of each line. The lexer never tries a rule at the very end of a line: a rule that is only $ (empty) doesn\'t match there, as an end of a begin / end rule it works.',
        de: '$ ist das Ende jeder Zeile. Der Lexer versucht am Zeilenende selbst keine Regel mehr: Eine Regel nur aus $ (leer) trifft dort nicht, als End einer Begin-/End-Regel funktioniert es.'
      },
    },
    wordBoundary: {
      title: { en: 'Word boundary', de: 'Wortgrenze' },
      text: {
        en: '\\b sits between a word character and something else (or the start / end). Takes no character. The way to find whole words: \\bword\\b.',
        de: '\\b liegt zwischen einem Wortzeichen und etwas anderem (oder Anfang / Ende). Nimmt kein Zeichen. Der Weg zu ganzen Wörtern: \\bwort\\b.'
      },
      ex1: { en: 'only the whole word "cat"', de: 'nur das ganze Wort „cat“' },
      ex2: { en: 'only "22", the 1 sticks to the a', de: 'nur „22“, die 1 hängt am a' },
    },
    notWordBoundary: {
      title: { en: 'No word boundary', de: 'Keine Wortgrenze' },
      text: {
        en: '\\B is everywhere \\b is not: inside a word. For parts that must sit inside a word.',
        de: '\\B ist überall, wo \\b nicht ist: mitten im Wort. Für Teile, die innerhalb eines Worts liegen müssen.'
      },
      ex1: { en: 'the "cat" inside "concat"', de: 'das „cat“ in „concat“' },
      ex2: { en: 'the "oo" in "foot", not at the end of "foo"', de: 'das „oo“ in „foot“, nicht am Ende von „foo“' },
    },

    // ─── Quantifiers ──────────────────────────────────────────────────────
    star: {
      title: { en: 'Zero or more', de: 'Null oder mehr' },
      text: {
        en: 'The part before it as often as possible, also not at all. Good for optional repeats like spaces (\\s*). Alone it can match empty: as a rule that doesn\'t move the lexer.',
        de: 'Der Teil davor so oft wie möglich, auch gar nicht. Gut für optionale Wiederholungen wie Leerzeichen (\\s*). Allein kann es leer matchen: Als Regel bringt das den Lexer nicht weiter.'
      },
      ex1: { en: '"a", "ab" and "abbb"', de: '„a“, „ab“ und „abbb“' },
      ex2: { en: 'the = with any spaces around it', de: 'das = mit beliebigen Leerzeichen drumherum' },
    },
    plus: {
      title: { en: 'One or more', de: 'Eins oder mehr' },
      text: {
        en: 'The part before it at least once, as often as possible. The usual choice for words and numbers: \\w+, \\d+.',
        de: 'Der Teil davor mindestens einmal, so oft wie möglich. Die übliche Wahl für Wörter und Zahlen: \\w+, \\d+.'
      },
      ex1: { en: 'each whole number', de: 'jede ganze Zahl' },
      ex2: { en: '"ab" and "abbb", not the "a" alone', de: '„ab“ und „abbb“, nicht das „a“ allein' },
    },
    optional: {
      title: { en: 'Optional', de: 'Optional' },
      text: {
        en: 'The part before it once or not at all. For a sign, a plural s, a different spelling. After another quantifier it means "lazy" (see below).',
        de: 'Der Teil davor einmal oder gar nicht. Für ein Vorzeichen, ein Plural-s, eine andere Schreibweise. Nach einem anderen Quantor bedeutet es „faul“ (siehe unten).'
      },
      ex1: { en: 'both spellings', de: 'beide Schreibweisen' },
      ex2: { en: 'numbers with or without minus', de: 'Zahlen mit oder ohne Minus' },
    },
    exactly: {
      title: { en: 'Exactly n times', de: 'Genau n-mal' },
      text: {
        en: 'The part before it exactly n times. For fixed lengths: years, hex pairs, codes.',
        de: 'Der Teil davor genau n-mal. Für feste Längen: Jahreszahlen, Hex-Paare, Codes.'
      },
      ex1: { en: 'the year, not "12"', de: 'die Jahreszahl, nicht „12“' },
      ex2: { en: '"ff" and "0a", not the single "1"', de: '„ff“ und „0a“, nicht die einzelne „1“' },
    },
    between: {
      title: { en: 'Between n and m times', de: 'Zwischen n- und m-mal' },
      text: {
        en: '{n,m} is n to m times, {n,} at least n times. As many as possible within that.',
        de: '{n,m} ist n- bis m-mal, {n,} mindestens n-mal. Innerhalb davon so viele wie möglich.'
      },
      ex1: { en: '"12", "123" and "123" of "1234"', de: '„12“, „123“ und „123“ aus „1234“' },
      ex2: { en: 'two a or more', de: 'zwei a oder mehr' },
    },
    lazy: {
      title: { en: 'Lazy (as few as possible)', de: 'Faul (so wenig wie möglich)' },
      text: {
        en: 'A ? after *, + or ? makes it take as little as possible. Use it when "up to the next …" is meant and a negated class doesn\'t fit.',
        de: 'Ein ? nach *, + oder ? lässt ihn so wenig wie möglich nehmen. Verwenden, wenn „bis zum nächsten …“ gemeint ist und eine negierte Klasse nicht passt.'
      },
      ex1: { en: 'lazy: each tag on its own', de: 'faul: jeder Tag einzeln' },
      ex2: { en: 'greedy for comparison: everything at once', de: 'gierig zum Vergleich: alles auf einmal' },
    },

    // ─── Groups ───────────────────────────────────────────────────────────
    capture: {
      title: { en: 'Capture group', de: 'Capture-Gruppe' },
      text: {
        en: 'Round brackets group parts (for a quantifier or |) and remember the matched text as group 1, 2 … In a rule you color each group on its own with the captures of the action.',
        de: 'Runde Klammern fassen Teile zusammen (für einen Quantor oder |) und merken sich den Text als Gruppe 1, 2 … In einer Regel färbst du jede Gruppe einzeln über die Captures der Aktion.'
      },
      ex1: { en: 'group 1 = name, group 2 = value', de: 'Gruppe 1 = Name, Gruppe 2 = Wert' },
      ex2: { en: 'the group repeated, it keeps the last "ab"', de: 'Gruppe wiederholt, sie behält das letzte „ab“' },
    },
    nonCapture: {
      title: { en: 'Group without capture', de: 'Gruppe ohne Capture' },
      text: {
        en: '(?: ) only groups, it remembers nothing. Use it when you only need the brackets for | or a quantifier: the numbers of the other groups stay the same.',
        de: '(?: ) gruppiert nur, merkt sich nichts. Verwenden, wenn die Klammern nur für | oder einen Quantor nötig sind: Die Nummern der anderen Gruppen bleiben gleich.'
      },
      ex1: { en: '"ab" repeated, no group', de: '„ab“ wiederholt, keine Gruppe' },
      ex2: { en: 'whole words "if" and "for", not "form"', de: 'ganze Wörter „if“ und „for“, nicht „form“' },
    },
    named: {
      title: { en: 'Named group', de: 'Benannte Gruppe' },
      text: {
        en: 'Like a capture group, with a name. Easier to read in long patterns; it still has its number.',
        de: 'Wie eine Capture-Gruppe, mit Namen. In langen Mustern besser lesbar; sie hat trotzdem ihre Nummer.'
      },
      ex1: { en: 'key and value', de: 'Schlüssel und Wert' },
      ex2: { en: 'year and month', de: 'Jahr und Monat' },
    },
    alternation: {
      title: { en: 'Or (alternatives)', de: 'Oder (Alternativen)' },
      text: {
        en: 'a|b matches a or b. The first alternative that fits wins, not the longest: put longer ones first (int|in). In a bigger pattern put it in a group: (?:a|b).',
        de: 'a|b matcht a oder b. Die erste passende Alternative gewinnt, nicht die längste: längere zuerst schreiben (int|in). In einem größeren Muster in eine Gruppe setzen: (?:a|b).'
      },
      ex1: { en: '"cat" and "dog"', de: '„cat“ und „dog“' },
      ex2: { en: 'only "in": the first alternative wins', de: 'nur „in“: die erste Alternative gewinnt' },
    },
    backref: {
      title: { en: 'Same text again (back-reference)', de: 'Gleicher Text nochmal (Rückverweis)' },
      text: {
        en: '\\1 matches exactly the text group 1 matched. For things that have to be the same on both sides: quotes, doubled words.',
        de: '\\1 matcht genau den Text, den Gruppe 1 gefunden hat. Für Dinge, die auf beiden Seiten gleich sein müssen: Anführungszeichen, doppelte Wörter.'
      },
      ex1: { en: 'strings with the same quote at both ends', de: 'Strings mit gleichem Anführungszeichen an beiden Enden' },
      ex2: { en: 'a doubled word', de: 'ein doppeltes Wort' },
    },
    namedBackref: {
      title: { en: 'Back-reference by name', de: 'Rückverweis per Name' },
      text: {
        en: '\\k<name> matches the text of the named group again. Like \\1, but readable.',
        de: '\\k<name> matcht den Text der benannten Gruppe nochmal. Wie \\1, aber lesbar.'
      },
      ex1: { en: 'both strings', de: 'beide Strings' },
      ex2: { en: 'only the tag with the same closing tag', de: 'nur der Tag mit passendem Schluss-Tag' },
    },

    // ─── Lookaround ───────────────────────────────────────────────────────
    lookahead: {
      title: { en: 'Followed by', de: 'Gefolgt von' },
      text: {
        en: '(?= ) checks what comes next, without taking it. For "a name, but only before a bracket" (function calls) or a unit after a number.',
        de: '(?= ) prüft, was danach kommt, ohne es zu nehmen. Für „ein Name, aber nur vor einer Klammer“ (Funktionsaufrufe) oder eine Einheit nach einer Zahl.'
      },
      ex1: { en: 'only "print", the bracket stays', de: 'nur „print“, die Klammer bleibt' },
      ex2: { en: 'the number before "px"', de: 'die Zahl vor „px“' },
    },
    negLookahead: {
      title: { en: 'Not followed by', de: 'Nicht gefolgt von' },
      text: {
        en: '(?! ) holds when the text does not come next. Careful with quantifiers before it: they go back one char and find a shorter match.',
        de: '(?! ) gilt, wenn der Text danach nicht kommt. Vorsicht mit Quantoren davor: Sie gehen ein Zeichen zurück und finden einen kürzeren Treffer.'
      },
      ex1: { en: 'the "foo" of "foobaz"', de: 'das „foo“ von „foobaz“' },
      ex2: { en: 'also the "1" of "10px": \\d+ went back', de: 'auch die „1“ von „10px“: \\d+ ist zurückgegangen' },
    },
    lookbehind: {
      title: { en: 'Preceded by', de: 'Nach (Lookbehind)' },
      text: {
        en: '(?<= ) checks what comes before, without taking it. For a value after a sign: $40, @user.',
        de: '(?<= ) prüft, was davor steht, ohne es zu nehmen. Für einen Wert nach einem Zeichen: $40, @user.'
      },
      ex1: { en: 'only the number after $', de: 'nur die Zahl nach $' },
      ex2: { en: 'the name after @', de: 'der Name nach @' },
      hl: {
        en: 'It only sees the text to the left in the same line, never the line before.',
        de: 'Er sieht nur den Text links davon in derselben Zeile, nie die vorige Zeile.'
      },
    },
    negLookbehind: {
      title: { en: 'Not preceded by', de: 'Nicht nach' },
      text: {
        en: '(?<! ) holds when the text does not come before. Typical: a quote that is not escaped.',
        de: '(?<! ) gilt, wenn der Text nicht davor steht. Typisch: ein Anführungszeichen, das nicht escaped ist.'
      },
      ex1: { en: 'only the last quote, the first has a \\ before it', de: 'nur das letzte Anführungszeichen, vor dem ersten steht ein \\' },
      ex2: { en: 'the 7, not the 5 after the minus', de: 'die 7, nicht die 5 nach dem Minus' },
      hl: {
        en: 'It only sees the text to the left in the same line.',
        de: 'Er sieht nur den Text links davon in derselben Zeile.'
      },
    },

    // ─── Flags ────────────────────────────────────────────────────────────
    ignoreCase: {
      title: { en: 'Ignore case', de: 'Groß-/Kleinschreibung ignorieren' },
      text: {
        en: 'With the flag i upper and lower case are the same. For languages like SQL or BASIC.',
        de: 'Mit dem Flag i sind Groß- und Kleinbuchstaben gleich. Für Sprachen wie SQL oder BASIC.'
      },
      ex1: { en: 'every spelling of "select"', de: 'jede Schreibweise von „select“' },
      ex2: { en: '[a-z] also takes capitals', de: '[a-z] nimmt auch Großbuchstaben' },
      hl: {
        en: 'Set by the "Ignore case" checkbox of the rule. Inline flags like (?i) don\'t exist in JavaScript.',
        de: 'Wird über das Häkchen „Groß-/Kleinschreibung ignorieren“ der Regel gesetzt. Inline-Flags wie (?i) gibt es in JavaScript nicht.'
      },
    },
    notUsed: {
      title: { en: 'Flags the highlighter doesn\'t use', de: 'Flags, die der Highlighter nicht nutzt' },
      text: {
        en: 'u (Unicode: \\p\\{L}, \\u{…}, emojis as one char), m (^ / $ per line) and s (. with line breaks) are normal JavaScript flags.',
        de: 'u (Unicode: \\p\\{L}, \\u{…}, Emojis als ein Zeichen), m (^ / $ pro Zeile) und s (. mit Zeilenumbruch) sind normale JavaScript-Flags.'
      },
      ex1: { en: 'without u \\p\\{L} is the text "p\\{L}", not a letter', de: 'ohne u ist \\p\\{L} der Text „p\\{L}“, kein Buchstabe' },
      ex2: { en: 'm is not needed: every line is matched alone', de: 'm ist nicht nötig: jede Zeile wird allein gesucht' },
      hl: {
        en: 'The highlighter always uses g and d, i only with the checkbox, never u, m or s. For letters with umlauts use a class like [A-Za-zÀ-ÖØ-öø-ÿ_].',
        de: 'Der Highlighter nutzt immer g und d, i nur mit dem Häkchen, nie u, m oder s. Für Buchstaben mit Umlauten eine Klasse wie [A-Za-zÀ-ÖØ-öø-ÿ_] verwenden.'
      },
    },

    // ─── Recipes ──────────────────────────────────────────────────────────
    identifier: {
      title: { en: 'Name (identifier)', de: 'Name (Bezeichner)' },
      text: {
        en: 'A letter or _ at the start, then word characters. Add $ or other characters the language allows.',
        de: 'Ein Buchstabe oder _ am Anfang, dann Wortzeichen. $ oder andere Zeichen ergänzen, die die Sprache erlaubt.'
      },
      ex1: { en: '"let", "_foo" and "bar2"', de: '„let“, „_foo“ und „bar2“' },
      ex2: { en: 'JavaScript names with $', de: 'JavaScript-Namen mit $' },
    },
    number: {
      title: { en: 'Number', de: 'Zahl' },
      text: {
        en: 'Digits with an optional decimal part. Hex, binary or exponents as their own alternatives, the longest kinds first.',
        de: 'Ziffern mit optionalem Nachkommateil. Hex, Binär oder Exponent als eigene Alternativen, die längeren Formen zuerst.'
      },
      ex1: { en: 'whole and decimal numbers', de: 'ganze und Kommazahlen' },
      ex2: { en: 'hex numbers', de: 'Hex-Zahlen' },
    },
    string: {
      title: { en: 'String with escapes', de: 'String mit Escapes' },
      text: {
        en: 'A quote, then either a char that is no quote / backslash or a backslash with any char, then the quote. So \\" doesn\'t end the string. For strings over several lines use a begin / end rule.',
        de: 'Ein Anführungszeichen, dann entweder ein Zeichen, das kein Anführungszeichen / Backslash ist, oder ein Backslash mit beliebigem Zeichen, dann das Anführungszeichen. So beendet \\" den String nicht. Für Strings über mehrere Zeilen eine Begin-/End-Regel.'
      },
      ex1: { en: 'the whole string with the escaped quotes', de: 'der ganze String mit den escapten Anführungszeichen' },
      ex2: { en: 'simple strings without escapes', de: 'einfache Strings ohne Escapes' },
    },
    lineComment: {
      title: { en: 'Comment up to the line end', de: 'Kommentar bis zum Zeilenende' },
      text: {
        en: 'The start of the comment, then .* takes the rest of the line. Block comments over several lines need a begin / end rule.',
        de: 'Der Anfang des Kommentars, dann nimmt .* den Rest der Zeile. Blockkommentare über mehrere Zeilen brauchen eine Begin-/End-Regel.'
      },
      ex1: { en: 'from // to the end', de: 'von // bis zum Ende' },
      ex2: { en: 'shell comments', de: 'Shell-Kommentare' },
    },
    keywords: {
      title: { en: 'Keywords', de: 'Schlüsselwörter' },
      text: {
        en: 'A group of alternatives with \\b on both sides, so parts of other words don\'t count. In the language editor the pattern type "Keywords" does exactly that for you.',
        de: 'Eine Gruppe von Alternativen mit \\b auf beiden Seiten, damit Teile anderer Wörter nicht zählen. Im Sprach-Editor macht der Mustertyp „Keywords“ genau das für dich.'
      },
      ex1: { en: 'the three keywords', de: 'die drei Schlüsselwörter' },
      ex2: { en: '"true", not the one in "untrue"', de: '„true“, nicht das in „untrue“' },
    },
    call: {
      title: { en: 'Function call', de: 'Funktionsaufruf' },
      text: {
        en: 'A name followed by an opening bracket, checked with a lookahead so the bracket stays for the next rule. \\s* allows a space before it.',
        de: 'Ein Name, gefolgt von einer öffnenden Klammer, per Lookahead geprüft, damit die Klammer für die nächste Regel bleibt. \\s* erlaubt ein Leerzeichen davor.'
      },
      ex1: { en: '"print" and "f"', de: '„print“ und „f“' },
      ex2: { en: 'methods after a dot', de: 'Methoden nach einem Punkt' },
    },
  },
};
