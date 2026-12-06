/**
 * Texts of the language editor (views/languageEditor).
 * Format: see core/i18n/I18n.js
 */
export default {

  openFailed: {
    en: 'Failed to open Language-editor',
    de: 'Der Sprach-Editor konnte nicht geöffnet werden'
  },

  none: {
    en: '— none —',
    de: '— keiner —'
  },

  header: {
    name: {
      en: 'Language name',
      de: 'Name der Sprache'
    },

    settings: {
      en: 'Settings',
      de: 'Einstellungen'
    },

    settingsTitle: {
      en: 'Name, aliases and lexer settings of the language',
      de: 'Name, Aliase und Lexer-Einstellungen der Sprache'
    },

    previewStyle: {
      en: "Preview style",
      de: "Style Vorschau",
    },

    previewStyleTitle: {
      en: 'Only changes how the preview looks here. Styles are created and edited in the style editor.',
      de: 'Ändert nur, wie die Vorschau hier aussieht. Styles werden im Style-Editor erstellt und bearbeitet.'
    },

    openStyleEditor: {
      en: 'Open in the style editor',
      de: 'Im Style-Editor öffnen'
    },

    noStyle: {
      en: 'No style',
      de: 'Kein Style'
    },

    projectStyles: {
      en: 'Project',
      de: 'Projekt'
    },

    builtInStyles: {
      en: 'Built-in',
      de: 'Eingebaut'
    },

    newStyle: {
      en: '+ New style',
      de: '+ Neuer Style'
    },

    createStyle: {
      vars: ['name'],
      en: 'Create style "{name}"',
      de: 'Style „{name}“ erstellen'
    },

    newStyleName: {
      en: 'Style',
      de: 'Style'
    },
  },

  settings: {
    title: {
      en: 'Language settings',
      de: 'Spracheinstellungen'
    },

    name: {
      en: 'Name',
      de: 'Name'
    },

    aliases: {
      en: 'Aliases',
      de: 'Aliase'
    },

    aliasesHint: {
      en: 'Code blocks with the name or one of these aliases (```cpp) use this language.',
      de: 'Codeblöcke mit dem Namen oder einem dieser Aliase (```cpp) verwenden diese Sprache.'
    },

    addAlias: {
      en: 'Add an alias…',
      de: 'Alias hinzufügen…'
    },

    add: {
      en: 'Add',
      de: 'Hinzufügen'
    },

    noAliases: {
      en: 'No aliases',
      de: 'Keine Aliase'
    },

    removeAlias: {
      vars: ['alias'],
      en: 'Remove {alias}',
      de: '{alias} entfernen'
    },

    lexer: {
      en: 'Lexer',
      de: 'Lexer'
    },

    symbolHoisting: {
      en: 'Symbol hoisting',
      de: 'Symbol-Hoisting'
    },

    symbolHoistingHint: {
      en: 'Scans the code once beforehand, so registered symbols (e.g. function names) are known before they are declared.',
      de: 'Liest den Code vorher einmal durch, damit registrierte Symbole (z. B. Funktionsnamen) schon vor ihrer Deklaration bekannt sind.'
    },
  },

  sidebar: {
    statesAndRules: {
      en: "States & Rules",
      de: "Zustände & Regeln",
    },

    rule: {
      en: "Rule",
      de: "Regel",
    },

    state: {
      en: 'State',
      de: 'Zustand'
    },
  },

  ruleType: {
    match: {
      en: 'Match',
      de: 'Match'
    },

    beginEnd: {
      en: 'Begin / End',
      de: 'Begin / End'
    },

    include: {
      en: 'Include',
      de: 'Include'
    },
  },

  tokenTypes: {
    builtIn: {
      en: 'Built-in',
      de: 'Eingebaut'
    },

    custom: {
      en: 'Custom',
      de: 'Eigene'
    },

    create: {
      vars: ['name'],
      en: 'Create token type "{name}"',
      de: 'Token-Typ „{name}“ anlegen'
    },

    invalid: {
      en: 'Only a-z, 0-9 and -, starting with a letter',
      de: 'Nur a-z, 0-9 und -, beginnend mit einem Buchstaben'
    },
  },

  tree: {
    addState: {
      en: 'Add state',
      de: 'Zustand hinzufügen'
    },

    expandAll: {
      en: 'Expand all',
      de: 'Alle aufklappen'
    },

    collapseAll: {
      en: 'Collapse all',
      de: 'Alle zuklappen'
    },

    search: {
      en: 'Filter states and rules…',
      de: 'Zustände und Regeln filtern…'
    },

    empty: {
      en: 'No states.',
      de: 'Keine Zustände.'
    },

    noMatches: {
      en: 'No matching states or rules.',
      de: 'Keine passenden Zustände oder Regeln.'
    },

    root: {
      en: 'ROOT',
      de: 'ROOT'
    },

    rootTitle: {
      en: 'The lexer starts in this state',
      de: 'Der Lexer startet in diesem Zustand'
    },

    ruleCount: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} rule', other: '{count} rules' },
      de: { one: '{count} Regel', other: '{count} Regeln' }
    },

    addRule: {
      en: 'Add rule',
      de: 'Regel hinzufügen'
    },

    drag: {
      en: 'Drag to move',
      de: 'Ziehen zum Verschieben'
    },

    rename: {
      en: 'Rename',
      de: 'Umbenennen'
    },

    duplicate: {
      en: 'Duplicate',
      de: 'Duplizieren'
    },

    delete: {
      en: 'Delete',
      de: 'Löschen'
    },

    moreShift: {
      en: 'More actions (hold Shift for quick actions)',
      de: 'Weitere Aktionen (Shift halten für Schnellaktionen)'
    },

    moveUp: {
      en: 'Move up',
      de: 'Nach oben'
    },

    moveDown: {
      en: 'Move down',
      de: 'Nach unten'
    },

    moveTo: {
      en: 'Move to state',
      de: 'In Zustand verschieben'
    },

    makeRoot: {
      en: 'Make root state',
      de: 'Zum Start-Zustand machen'
    },

    deleteState: {
      en: 'Delete state',
      de: 'Zustand löschen'
    },

    rootNoDelete: {
      en: 'Make another state the root first',
      de: 'Zuerst einen anderen Zustand zum Start-Zustand machen'
    },

    deleteStateTitle: {
      en: 'Delete state',
      de: 'Zustand löschen'
    },

    deleteStateMessage: {
      vars: ['name', 'count'],
      plural: 'count',
      en: { one: 'Delete the state "{name}" and its {count} rule?', other: 'Delete the state "{name}" and its {count} rules?' },
      de: { one: 'Den Zustand „{name}“ und seine {count} Regel löschen?', other: 'Den Zustand „{name}“ und seine {count} Regeln löschen?' }
    },

    deleteStateRefs: {
      vars: ['rules'],
      en: 'These rules lead into it and will point to no state: {rules}.',
      de: 'Diese Regeln führen in ihn und zeigen danach auf keinen Zustand: {rules}.'
    },

    newStateName: {
      en: 'state',
      de: 'state'
    },

    newRuleName: {
      en: 'rule',
      de: 'rule'
    },

    copyName: {
      vars: ['name'],
      en: '{name} copy',
      de: '{name} Kopie'
    },
  },

  props: {
    expandAll: {
      en: 'Expand all sections',
      de: 'Alle Abschnitte aufklappen'
    },

    collapseAll: {
      en: 'Collapse all sections',
      de: 'Alle Abschnitte zuklappen'
    },

    nothingSelected: {
      en: 'Select a state or a rule on the left.',
      de: 'Links einen Zustand oder eine Regel auswählen.'
    },

    ruleName: {
      en: 'Rule name',
      de: 'Name der Regel'
    },

    stateName: {
      en: 'State name',
      de: 'Name des Zustands'
    },

    nameEmpty: {
      en: 'The name must not be empty.',
      de: 'Der Name darf nicht leer sein.'
    },

    nameTaken: {
      en: 'This name is already used here.',
      de: 'Dieser Name wird hier schon verwendet.'
    },

    ruleOf: {
      vars: ['index', 'count'],
      en: 'rule {index} of {count}',
      de: 'Regel {index} von {count}'
    },

    stateInfo: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} rule · the first match wins', other: '{count} rules · the first match wins' },
      de: { one: '{count} Regel · der erste Treffer gewinnt', other: '{count} Regeln · der erste Treffer gewinnt' }
    },

    general: {
      en: 'General',
      de: 'Allgemein'
    },

    ruleType: {
      en: 'Rule type',
      de: 'Regeltyp'
    },

    caseInsensitive: {
      en: 'Case insensitive',
      de: 'Groß-/Kleinschreibung ignorieren'
    },

    pattern: {
      en: 'Pattern',
      de: 'Muster'
    },

    patternType: {
      en: 'Pattern type',
      de: 'Mustertyp'
    },

    patternRegex: {
      en: 'Regex',
      de: 'Regex'
    },

    patternKeywords: {
      en: 'Keywords',
      de: 'Keywords'
    },

    patternWord: {
      en: 'Word',
      de: 'Wort'
    },

    regex: {
      en: 'Regex',
      de: 'Regex'
    },

    regexEmpty: {
      en: 'empty',
      de: 'leer'
    },

    regexValid: {
      vars: ['count'],
      plural: 'count',
      en: { one: 'valid · {count} capture group', other: 'valid · {count} capture groups' },
      de: { one: 'gültig · {count} Capture-Gruppe', other: 'gültig · {count} Capture-Gruppen' }
    },

    openRegexEditor: {
      en: 'Open in the regex editor (test, check)',
      de: 'Im Regex-Editor öffnen (testen, prüfen)'
    },

    word: {
      en: 'Word',
      de: 'Wort'
    },

    wordHint: {
      en: 'Matches the word as a whole word (not inside other words).',
      de: 'Trifft das Wort als ganzes Wort (nicht innerhalb anderer Wörter).'
    },

    keywords: {
      en: 'Keywords',
      de: 'Keywords'
    },

    keywordCount: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} word', other: '{count} words' },
      de: { one: '{count} Wort', other: '{count} Wörter' }
    },

    keywordsShown: {
      vars: ['shown', 'count'],
      en: '{shown} of {count}',
      de: '{shown} von {count}'
    },

    keywordsSearch: {
      en: 'Search keywords…',
      de: 'Keywords suchen…'
    },

    keywordsAdd: {
      en: 'Add keywords (separated by spaces)…',
      de: 'Keywords hinzufügen (durch Leerzeichen getrennt)…'
    },

    keywordsEditText: {
      en: 'Edit as text…',
      de: 'Als Text bearbeiten…'
    },

    keywordsEmpty: {
      en: 'No keywords yet.',
      de: 'Noch keine Keywords.'
    },

    keywordsNoMatch: {
      en: 'No matching keywords.',
      de: 'Keine passenden Keywords.'
    },

    removeKeyword: {
      en: 'Remove keyword',
      de: 'Keyword entfernen'
    },

    add: {
      en: 'Add',
      de: 'Hinzufügen'
    },

    symbolTag: {
      en: 'symbol',
      de: 'Symbol'
    },

    action: {
      en: 'Action',
      de: 'Aktion'
    },

    tokenType: {
      en: 'Token type',
      de: 'Token-Typ'
    },

    wholeMatch: {
      en: 'whole match',
      de: 'ganzer Treffer'
    },

    tokenTypeWithCaptures: {
      en: 'Used for the text that no capture group covers.',
      de: 'Gilt für den Text, den keine Capture-Gruppe abdeckt.'
    },

    captures: {
      en: 'Capture groups',
      de: 'Capture-Gruppen'
    },

    capturesShort: {
      en: 'captures',
      de: 'Captures'
    },

    groupsInPattern: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} group in the pattern', other: '{count} groups in the pattern' },
      de: { one: '{count} Gruppe im Muster', other: '{count} Gruppen im Muster' }
    },

    addCapture: {
      vars: ['group'],
      en: 'Capture group #{group}',
      de: 'Capture-Gruppe #{group}'
    },

    removeCapture: {
      en: 'Remove capture group',
      de: 'Capture-Gruppe entfernen'
    },

    groupMissing: {
      en: 'not in the pattern',
      de: 'nicht im Muster'
    },

    registerMatch: {
      en: 'Register the match as symbol',
      de: 'Treffer als Symbol registrieren'
    },

    registerCapture: {
      en: 'Register as symbol',
      de: 'Als Symbol registrieren'
    },

    scopeGlobal: {
      en: 'global',
      de: 'global'
    },

    scopeState: {
      en: 'state',
      de: 'Zustand'
    },

    transition: {
      en: 'Transition',
      de: 'Übergang'
    },

    transitionNone: {
      en: 'none',
      de: 'keiner'
    },

    transitionPush: {
      en: 'push',
      de: 'push'
    },

    transitionPop: {
      en: 'pop',
      de: 'pop'
    },

    transitionSet: {
      en: 'set',
      de: 'set'
    },

    transitionHint: {
      none: {
        en: 'The state stays the same.',
        de: 'Der Zustand bleibt gleich.'
      },

      push: {
        en: 'Enters the state; the current one comes back with the next pop.',
        de: 'Wechselt in den Zustand; der aktuelle kommt mit dem nächsten pop zurück.'
      },

      pop: {
        en: 'Leaves the current state and goes back to the one below.',
        de: 'Verlässt den aktuellen Zustand und geht zum darunterliegenden zurück.'
      },

      set: {
        en: 'Replaces the current state without changing the stack.',
        de: 'Ersetzt den aktuellen Zustand, ohne den Stack zu ändern.'
      },
    },

    popCount: {
      en: 'Levels',
      de: 'Ebenen'
    },

    beginEnd: {
      en: 'Begin / End',
      de: 'Begin / End'
    },

    begin: {
      en: 'Begin regex',
      de: 'Begin-Regex'
    },

    end: {
      en: 'End regex',
      de: 'End-Regex'
    },

    endReplacedByDynamic: {
      en: 'Not used while the dynamic end is on.',
      de: 'Wird nicht verwendet, solange das dynamische Ende an ist.'
    },

    dynamicEnd: {
      en: 'Dynamic end',
      de: 'Dynamisches Ende'
    },

    dynamicEndTemplate: {
      en: 'Capture group and end template',
      de: 'Capture-Gruppe und End-Vorlage'
    },

    dynamicEndHint: {
      en: 'Builds the end from a capture group of the begin regex, ${0} is its text (e.g. raw strings).',
      de: 'Baut das Ende aus einer Capture-Gruppe der Begin-Regex, ${0} ist deren Text (z. B. Raw-Strings).'
    },

    innerState: {
      en: 'Inner state',
      de: 'Innerer Zustand'
    },

    innerStateHint: {
      en: 'Active between begin and end.',
      de: 'Aktiv zwischen Begin und End.'
    },

    contentTokenType: {
      en: 'Content token type',
      de: 'Token-Typ des Inhalts'
    },

    beginAction: {
      en: 'Begin action',
      de: 'Begin-Aktion'
    },

    endAction: {
      en: 'End action',
      de: 'End-Aktion'
    },

    endActionHint: {
      en: 'The end leaves the inner state first. push / set then go on from the state the begin was in, pop leaves the given levels (the inner state counts).',
      de: 'Das Ende verlässt zuerst den inneren Zustand. push / set gehen danach vom Zustand aus weiter, in dem das Begin stand, pop verlässt die angegebenen Ebenen (der innere Zustand zählt mit).'
    },

    include: {
      en: 'Include',
      de: 'Include'
    },

    includeState: {
      en: 'Include the rules of state',
      de: 'Regeln dieses Zustands einbinden'
    },

    includeHint: {
      vars: ['name'],
      en: 'All rules of {name} are tried here, in their order.',
      de: 'Alle Regeln von {name} werden hier in ihrer Reihenfolge versucht.'
    },

    context: {
      en: 'Context guard',
      de: 'Kontext-Bedingung'
    },

    onlyAfter: {
      en: 'Only after token type',
      de: 'Nur nach Token-Typ'
    },

    neverAfter: {
      en: 'Never after token type',
      de: 'Nie nach Token-Typ'
    },

    contextHint: {
      en: 'Checks the type of the token right before, e.g. regex literals only after an operator.',
      de: 'Prüft den Typ des Tokens direkt davor, z. B. Regex-Literale nur nach einem Operator.'
    },

    addType: {
      en: 'Add…',
      de: 'Hinzufügen…'
    },

    removeType: {
      vars: ['type'],
      en: 'Remove {type}',
      de: '{type} entfernen'
    },

    typeCount: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} type', other: '{count} types' },
      de: { one: '{count} Typ', other: '{count} Typen' }
    },

    on: {
      en: 'on',
      de: 'an'
    },

    off: {
      en: 'off',
      de: 'aus'
    },

    lookahead: {
      en: 'Balanced lookahead',
      de: 'Balanced Lookahead'
    },

    lookaheadEnabled: {
      en: 'Only when balanced brackets follow',
      de: 'Nur wenn ausgeglichene Klammern folgen'
    },

    lookaheadHint: {
      en: 'After the pattern an open delimiter must follow, its matching close delimiter (also nested) and then "after".',
      de: 'Nach dem Muster muss ein öffnendes Zeichen folgen, das passende schließende (auch verschachtelt) und danach „After“.'
    },

    open: {
      en: 'Open',
      de: 'Öffnend'
    },

    close: {
      en: 'Close',
      de: 'Schließend'
    },

    after: {
      en: 'After (regex)',
      de: 'After (Regex)'
    },

    skipBefore: {
      en: 'Skip whitespace before open',
      de: 'Leerraum vor dem öffnenden Zeichen überspringen'
    },

    skipAfter: {
      en: 'Skip whitespace after close',
      de: 'Leerraum nach dem schließenden Zeichen überspringen'
    },

    onUnmatched: {
      en: 'When no rule matches',
      de: 'Wenn keine Regel passt'
    },

    unmatchedOther: {
      en: 'Emit as "other"',
      de: 'Als „other“ ausgeben'
    },

    unmatchedSkip: {
      en: 'Skip',
      de: 'Überspringen'
    },

    onUnmatchedHint: {
      en: 'Inside a begin / end rule the content token type is used instead.',
      de: 'Innerhalb einer Begin/End-Regel wird stattdessen der Token-Typ des Inhalts verwendet.'
    },

    makeRoot: {
      en: 'Make root state',
      de: 'Zum Start-Zustand machen'
    },

    enteredFrom: {
      en: 'Entered from',
      de: 'Erreicht von'
    },

    leadsTo: {
      en: 'Leads to',
      de: 'Führt zu'
    },

    rules: {
      en: 'Rules',
      de: 'Regeln'
    },

    how: {
      inner: {
        en: 'inner state',
        de: 'innerer Zustand'
      },

      include: {
        en: 'include',
        de: 'include'
      },

      push: {
        en: 'push',
        de: 'push'
      },

      set: {
        en: 'set',
        de: 'set'
      },
    },

    rootStart: {
      en: 'The lexer starts in this state.',
      de: 'Der Lexer startet in diesem Zustand.'
    },

    notEntered: {
      en: 'No rule leads into this state.',
      de: 'Keine Regel führt in diesen Zustand.'
    },

    noTransitions: {
      en: 'No rule leads to another state.',
      de: 'Keine Regel führt in einen anderen Zustand.'
    },

    noRules: {
      en: 'No rules: everything becomes content.',
      de: 'Keine Regeln: alles wird zu Inhalt.'
    },
  },

  preview: {
    tabPreview: {
      en: 'Preview',
      de: 'Vorschau'
    },

    tabSymbols: {
      en: 'Symbols',
      de: 'Symbole'
    },

    wordWrap: {
      en: 'Word wrap',
      de: 'Zeilenumbruch'
    },

    whitespace: {
      en: 'Show whitespace',
      de: 'Leerzeichen anzeigen'
    },

    colors: {
      en: 'Colors',
      de: 'Farben'
    },

    colorsTitle: {
      en: 'Quick colors of the preview style',
      de: 'Schnelle Farben des Vorschau-Stils'
    },

    inputLabel: {
      en: 'Example code',
      de: 'Beispielcode'
    },

    // status bar
    tokens: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} token', other: '{count} tokens' },
      de: { one: '{count} Token', other: '{count} Tokens' }
    },

    position: {
      vars: ['line', 'col'],
      en: 'Ln {line}, Col {col}',
      de: 'Zeile {line}, Spalte {col}'
    },

    // tooltip
    tipType: {
      en: 'Type',
      de: 'Typ'
    },

    tipRule: {
      en: 'Rule',
      de: 'Regel'
    },

    tipNoRule: {
      en: '— (no rule)',
      de: '— (keine Regel)'
    },

    tipState: {
      en: 'State',
      de: 'Zustand'
    },

    tipCtrlClick: {
      en: 'Ctrl+Click selects the rule',
      de: 'Strg+Klick wählt die Regel'
    },

    hits: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} match in the example', other: '{count} matches in the example' },
      de: { one: '{count} Treffer im Beispiel', other: '{count} Treffer im Beispiel' }
    },
  },

  debug: {
    modeLive: {
      en: 'Live',
      de: 'Live'
    },

    modeDebug: {
      en: 'Debug',
      de: 'Debug'
    },

    modeLiveTitle: {
      en: 'Live preview: type to test the language',
      de: 'Live-Vorschau: tippen, um die Sprache zu testen'
    },

    modeDebugTitle: {
      en: 'Debugger: go through the rules step by step',
      de: 'Debugger: die Regeln Schritt für Schritt durchgehen'
    },

    restart: {
      en: 'Restart',
      de: 'Neu starten'
    },

    back: {
      en: 'Step back',
      de: 'Schritt zurück'
    },

    step: {
      en: 'Step',
      de: 'Schritt'
    },

    runToRule: {
      en: 'Run to the next match of the selected rule',
      de: 'Bis zum nächsten Treffer der gewählten Regel'
    },

    toEnd: {
      en: 'To the end',
      de: 'Zum Ende'
    },

    stop: {
      en: 'Leave debug mode',
      de: 'Debug-Modus verlassen'
    },

    stepCount: {
      vars: ['current', 'total'],
      en: 'step {current} / {total}',
      de: 'Schritt {current} / {total}'
    },

    stepSlider: {
      en: 'Step of the debug run',
      de: 'Schritt des Debug-Laufs'
    },

    mark: {
      en: 'Mark:',
      de: 'Markiert:'
    },

    markNone: {
      en: 'select a rule',
      de: 'Regel auswählen'
    },

    markTitle: {
      en: 'The marks on the timeline are the matches of the rule selected on the left',
      de: 'Die Markierungen auf der Zeitleiste sind die Treffer der links gewählten Regel'
    },

    status: {
      en: 'Debug run · switch to Live to edit the text',
      de: 'Debug-Lauf · zum Bearbeiten des Textes auf Live wechseln'
    },

    truncated: {
      vars: ['max'],
      en: 'Only the first {max} steps are recorded',
      de: 'Nur die ersten {max} Schritte werden aufgezeichnet'
    },

    empty: {
      en: 'Nothing to go through: the example has no text',
      de: 'Nichts zum Durchgehen: Das Beispiel hat keinen Text'
    },

    failed: {
      en: 'The debug run failed',
      de: 'Der Debug-Lauf ist fehlgeschlagen'
    },

    triedIn: {
      en: 'Rules tried in',
      de: 'Versuchte Regeln in'
    },

    result: {
      en: 'Result',
      de: 'Ergebnis'
    },

    stack: {
      en: 'Stack & symbols',
      de: 'Stack & Symbole'
    },

    stackTitle: {
      en: 'After this step, the top is the current state. Each state shows the symbols registered in it, the global ones are at the bottom',
      de: 'Nach diesem Schritt, oben ist der aktuelle State. Jeder State zeigt die in ihm registrierten Symbole, die globalen stehen unten'
    },

    stackSearch: {
      en: 'Search symbols',
      de: 'Symbole suchen'
    },

    globalScope: {
      en: 'Global',
      de: 'Global'
    },

    rootScopeTitle: {
      en: 'Symbols registered in the root state are global',
      de: 'Im Root-State registrierte Symbole sind global'
    },

    noScopeSymbols: {
      en: 'No symbols',
      de: 'Keine Symbole'
    },

    sourcePredefined: {
      en: 'predefined',
      de: 'vordefiniert'
    },

    sourceHoisted: {
      en: 'hoisted',
      de: 'vorab'
    },

    resultMatch: {
      vars: ['text'],
      en: 'matched “{text}”',
      de: 'passt auf „{text}“'
    },

    resultEmptyMatch: {
      en: 'matched (empty)',
      de: 'passt (leer)'
    },

    resultNoMatch: {
      en: 'no match',
      de: 'kein Treffer'
    },

    resultGuard: {
      vars: ['type'],
      en: 'context guard (after {type})',
      de: 'Context Guard (nach {type})'
    },

    resultLookahead: {
      en: 'balanced lookahead not met',
      de: 'Balanced Lookahead nicht erfüllt'
    },

    resultInclude: {
      vars: ['state'],
      en: 'tries the rules of {state}',
      de: 'versucht die Regeln von {state}'
    },

    resultMissing: {
      en: 'included state is missing',
      de: 'eingebundener State fehlt'
    },

    resultNotTried: {
      en: 'not tried',
      de: 'nicht versucht'
    },

    endPattern: {
      en: 'end pattern',
      de: 'End-Pattern'
    },

    noRule: {
      en: 'no rule matched',
      de: 'keine Regel passt'
    },

    contentToken: {
      vars: ['type'],
      en: '→ content token ({type})',
      de: '→ Content-Token ({type})'
    },

    content: {
      en: 'content',
      de: 'Content'
    },

    phaseBegin: {
      en: 'begin',
      de: 'Begin'
    },

    phaseEnd: {
      en: 'end',
      de: 'End'
    },

    noTokens: {
      en: 'no tokens',
      de: 'keine Tokens'
    },

    keyRange: {
      en: 'Position',
      de: 'Position'
    },

    rangeValue: {
      vars: ['line', 'from', 'to'],
      en: 'Ln {line}, Col {from}–{to}',
      de: 'Z. {line}, Sp. {from}–{to}'
    },

    keyRule: {
      en: 'Rule',
      de: 'Regel'
    },

    keyVia: {
      en: 'Via',
      de: 'Über'
    },

    keyRegion: {
      en: 'Region',
      de: 'Bereich'
    },

    keyCaptures: {
      en: 'Captures',
      de: 'Captures'
    },

    keyRegister: {
      en: 'Registers',
      de: 'Registriert'
    },

    keyLookup: {
      en: 'Symbol',
      de: 'Symbol'
    },

    keyTransition: {
      en: 'Transition',
      de: 'Transition'
    },

    atLineEnd: {
      en: 'at the end of the line',
      de: 'am Zeilenende'
    },

    registerValue: {
      vars: ['name', 'type', 'scope'],
      en: '+ {name} as {type} ({scope})',
      de: '+ {name} als {type} ({scope})'
    },

    lookupValue: {
      vars: ['name', 'type'],
      en: '{name} → {type} (lookup)',
      de: '{name} → {type} (Lookup)'
    },

    transitionPush: {
      vars: ['states'],
      en: 'push {states}',
      de: 'push {states}'
    },

    transitionPop: {
      vars: ['count', 'state'],
      en: 'pop {count} → {state}',
      de: 'pop {count} → {state}'
    },

    transitionSet: {
      vars: ['state'],
      en: 'set {state}',
      de: 'set {state}'
    },

    next: {
      en: 'Next',
      de: 'Nächster'
    },
  },

  examples: {
    header: {
      en: 'Examples · saved with the language',
      de: 'Beispiele · werden mit der Sprache gespeichert'
    },

    none: {
      en: 'No example',
      de: 'Kein Beispiel'
    },

    lines: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} line', other: '{count} lines' },
      de: { one: '{count} Zeile', other: '{count} Zeilen' }
    },

    newName: {
      en: 'Example',
      de: 'Beispiel'
    },

    copyName: {
      vars: ['name'],
      en: '{name} (copy)',
      de: '{name} (Kopie)'
    },

    new: {
      en: 'New example',
      de: 'Neues Beispiel'
    },

    useAsCardPreview: {
      en: 'Use as card preview',
      de: 'Als Karten-Vorschau verwenden'
    },

    cardPreview: {
      en: 'Shown on the language cards',
      de: 'Wird auf den Sprach-Karten gezeigt'
    },

    rename: {
      en: 'Rename',
      de: 'Umbenennen'
    },

    duplicate: {
      en: 'Duplicate',
      de: 'Duplizieren'
    },

    delete: {
      en: 'Delete',
      de: 'Löschen'
    },

    deleteTitle: {
      en: 'Delete example',
      de: 'Beispiel löschen'
    },

    deleteMessage: {
      vars: ['name'],
      en: 'Delete the example "{name}"?',
      de: 'Das Beispiel „{name}“ löschen?'
    },
  },

  colors: {
    title: {
      en: 'Colors',
      de: 'Farben'
    },

    close: {
      en: 'Close',
      de: 'Schließen'
    },

    used: {
      en: 'Used in the example',
      de: 'Im Beispiel verwendet'
    },

    other: {
      vars: ['count'],
      en: 'Other token types ({count})',
      de: 'Andere Token-Typen ({count})'
    },

    bold: {
      en: 'Bold',
      de: 'Fett'
    },

    italic: {
      en: 'Italic',
      de: 'Kursiv'
    },

    underline: {
      en: 'Underline',
      de: 'Unterstrichen'
    },

    builtIn: {
      en: 'Built-in styles can not be changed. Copy it to change the colors.',
      de: 'Eingebaute Stile können nicht geändert werden. Kopiere ihn, um die Farben zu ändern.'
    },

    copy: {
      en: 'Copy to edit',
      de: 'Zum Bearbeiten kopieren'
    },

    copyName: {
      vars: ['name'],
      en: '{name} (copy)',
      de: '{name} (Kopie)'
    },

    noStyle: {
      en: 'The language has no style yet.',
      de: 'Die Sprache hat noch keinen Stil.'
    },

    createStyle: {
      en: 'Create style',
      de: 'Style erstellen'
    },

    footer: {
      en: 'Per-state and per-rule colors and more styles:',
      de: 'Farben pro Zustand und Regel und weitere Stile:'
    },

    openStyleEditor: {
      en: 'Open in style editor',
      de: 'Im Stil-Editor öffnen'
    },
  },

  symbols: {
    predefined: {
      en: 'Predefined symbols',
      de: 'Vordefinierte Symbole'
    },

    predefinedHint: {
      en: 'Known from the start, e.g. built-in functions',
      de: 'Von Anfang an bekannt, z. B. eingebaute Funktionen'
    },

    add: {
      en: 'Add symbol',
      de: 'Symbol hinzufügen'
    },

    registered: {
      en: 'Registered in the example',
      de: 'Im Beispiel registriert'
    },

    registeredHint: {
      en: 'read only · from rules with "Register"',
      de: 'nur lesen · aus Regeln mit „Registrieren“'
    },

    name: {
      en: 'Name',
      de: 'Name'
    },

    tokenType: {
      en: 'Token type',
      de: 'Token-Typ'
    },

    scope: {
      en: 'Scope',
      de: 'Gültigkeit'
    },

    scopeGlobal: {
      en: 'global',
      de: 'global'
    },

    scopeState: {
      en: 'state',
      de: 'Zustand'
    },

    delete: {
      en: 'Delete',
      de: 'Löschen'
    },

    emptyPredefined: {
      en: 'No predefined symbols.',
      de: 'Keine vordefinierten Symbole.'
    },

    emptyRegistered: {
      en: 'The example registers no symbols.',
      de: 'Das Beispiel registriert keine Symbole.'
    },

    newName: {
      en: 'name',
      de: 'name'
    },

    search: {
      en: 'Search symbols',
      de: 'Symbole suchen'
    },

    noMatches: {
      en: 'No symbol matches the search.',
      de: 'Kein Symbol passt zur Suche.'
    },

    sortBy: {
      vars: ['column'],
      en: 'Sort by {column}',
      de: 'Nach {column} sortieren'
    },

    sortAsc: {
      vars: ['column'],
      en: 'Sorted by {column}, ascending (click: descending)',
      de: 'Nach {column} sortiert, aufsteigend (Klick: absteigend)'
    },

    sortDesc: {
      vars: ['column'],
      en: 'Sorted by {column}, descending (click: original order)',
      de: 'Nach {column} sortiert, absteigend (Klick: ursprüngliche Reihenfolge)'
    },
  },

  keywordText: {
    title: {
      en: 'Edit keywords as text',
      de: 'Keywords als Text bearbeiten'
    },

    apply: {
      en: 'Apply',
      de: 'Übernehmen'
    },

    separator: {
      en: 'Separator',
      de: 'Trennzeichen'
    },

    separatorHint: {
      en: '\\n is a line break, \\t a tab, everything else is used as typed (e.g. ", " or "|"). Changing it rewrites the text.',
      de: '\\n ist ein Zeilenumbruch, \\t ein Tab, alles andere gilt wie eingegeben (z. B. ", " oder "|"). Eine Änderung schreibt den Text um.'
    },

    count: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} word', other: '{count} words' },
      de: { one: '{count} Wort', other: '{count} Wörter' }
    },

    countWithDuplicates: {
      vars: ['count', 'duplicates'],
      plural: 'count',
      en: { one: '{count} word ({duplicates} duplicates are removed)', other: '{count} words ({duplicates} duplicates are removed)' },
      de: { one: '{count} Wort ({duplicates} Duplikate werden entfernt)', other: '{count} Wörter ({duplicates} Duplikate werden entfernt)' }
    },

    noSeparator: {
      en: 'Enter a separator first.',
      de: 'Zuerst ein Trennzeichen eingeben.'
    },

    duplicatesRemoved: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} duplicate removed', other: '{count} duplicates removed' },
      de: { one: '{count} Duplikat entfernt', other: '{count} Duplikate entfernt' }
    },
  },

  regexEditor: {
    title: {
      en: 'Regex editor',
      de: 'Regex-Editor'
    },

    titleOf: {
      vars: ['field', 'rule'],
      en: '{field} of "{rule}"',
      de: '{field} von „{rule}“'
    },

    apply: {
      en: 'Apply',
      de: 'Übernehmen'
    },

    applyInvalid: {
      en: 'The regex is invalid: the highlighter never matches it.',
      de: 'Die Regex ist ungültig: Der Highlighter findet damit nie etwas.'
    },

    diagramControls: {
      en: 'Mouse wheel: zoom · Drag: move · Double click: zoom to a part, on the background: start view',
      de: 'Mausrad: zoomen · Ziehen: verschieben · Doppelklick: auf ein Element zoomen, auf den Hintergrund: Startansicht'
    },

    debugToggle: {
      en: 'Step debugger: go through the regex step by step',
      de: 'Schritt-Debugger: die Regex Schritt für Schritt durchgehen'
    },

    diagramFit: {
      en: 'Fit the whole diagram',
      de: 'Ganzes Diagramm einpassen'
    },

    diagramCenter: {
      en: 'Center',
      de: 'Zentrieren'
    },

    diagramZoomIn: {
      en: 'Zoom in',
      de: 'Vergrößern'
    },

    diagramZoomOut: {
      en: 'Zoom out',
      de: 'Verkleinern'
    },

    diagramInvalid: {
      en: 'No diagram: the regex is invalid.',
      de: 'Kein Diagramm: Die Regex ist ungültig.'
    },

    debug: {
      restart: { en: 'Restart', de: 'Neu starten' },
      back: { en: 'Step back', de: 'Schritt zurück' },
      step: { en: 'Step', de: 'Schritt' },
      toEnd: { en: 'To the end', de: 'Zum Ende' },
      stop: { en: 'Close the step debugger', de: 'Schritt-Debugger schließen' },
      stepCount: { vars: ['current', 'total'], en: 'step {current} / {total}', de: 'Schritt {current} / {total}' },
      slider: { en: 'Step of the run', de: 'Schritt des Laufs' },
      startTitle: {
        en: 'The run starts at the selected match, without one at the cursor in the example (one try at that position, like the lexer)',
        de: 'Der Lauf startet am gewählten Treffer, ohne Treffer am Cursor im Beispiel (ein Versuch an dieser Stelle, wie beim Lexer)'
      },
      startMatch: { vars: ['line', 'col'], en: 'Start: match, Ln {line}, Col {col}', de: 'Start: Treffer, Z. {line}, Sp. {col}' },
      startCaret: { vars: ['line', 'col'], en: 'Start: cursor, Ln {line}, Col {col}', de: 'Start: Cursor, Z. {line}, Sp. {col}' },
      noRun: { en: 'No steps: the regex is invalid.', de: 'Keine Schritte: Die Regex ist ungültig.' },
      unavailable: { en: 'The step debugger is not available for this regex.', de: 'Für diese Regex ist der Schritt-Debugger nicht verfügbar.' },
      limit: {
        vars: ['count'],
        en: 'stopped after {count} steps (catastrophic backtracking?)',
        de: 'nach {count} Schritten abgebrochen (katastrophales Backtracking?)'
      },
      lookbehindNote: {
        en: 'lookbehind: matches like JavaScript, the groups inside it can differ in special cases',
        de: 'Lookbehind: passt wie in JavaScript, die Gruppen darin können in Sonderfällen abweichen'
      },
      summaryMatch: { vars: ['text', 'from', 'to'], en: 'Match {text} from col {from} to {to}', de: 'Treffer {text} von Sp. {from} bis {to}' },
      summaryNoMatch: {
        vars: ['col', 'node'],
        en: 'No match: got furthest to col {col} at {node}',
        de: 'Kein Treffer: am weitesten gekommen bis Sp. {col} bei {node}'
      },
      summaryNoMatchStart: { en: 'No match: already the first part doesn\'t fit', de: 'Kein Treffer: Schon der erste Teil passt nicht' },
      stepMatch: { vars: ['node', 'text', 'col'], en: '{node} matches {text} at col {col}', de: '{node} passt auf {text} ab Sp. {col}' },
      stepMatchEmpty: { vars: ['node', 'col'], en: '{node} holds at col {col}', de: '{node} trifft zu bei Sp. {col}' },
      stepFail: { vars: ['node', 'col', 'char'], en: '{node} doesn\'t match {char} at col {col}', de: '{node} passt nicht auf {char} bei Sp. {col}' },
      lineEnd: { en: 'the line end', de: 'das Zeilenende' },
      stepBacktrack: { vars: ['node', 'col'], en: 'Back: next option {node} at col {col}', de: 'Zurück: nächste Möglichkeit {node} bei Sp. {col}' },
      stepEnter: { vars: ['node', 'col'], en: 'Enter {node} at col {col}', de: 'Betritt {node} bei Sp. {col}' },
      stepExit: { vars: ['node', 'text'], en: '{node} captures {text}', de: '{node} fängt {text}' },
    },

    diagram: {
      anyChar: { en: 'any char', de: 'beliebiges Zeichen' },
      nothing: { en: 'nothing', de: 'nichts' },
      lineStart: { en: 'line start', de: 'Zeilenanfang' },
      lineEnd: { en: 'line end', de: 'Zeilenende' },
      wordBoundary: { en: 'word boundary', de: 'Wortgrenze' },
      notWordBoundary: { en: 'no word boundary', de: 'keine Wortgrenze' },
      digit: { en: 'digit', de: 'Ziffer' },
      notDigit: { en: 'not a digit', de: 'keine Ziffer' },
      word: { en: 'word char', de: 'Wortzeichen' },
      notWord: { en: 'not a word char', de: 'kein Wortzeichen' },
      space: { en: 'whitespace', de: 'Leerraum' },
      notSpace: { en: 'not whitespace', de: 'kein Leerraum' },
      oneOf: { en: 'one of', de: 'eins von' },
      noneOf: { en: 'none of', de: 'keins von' },
      group: { vars: ['n'], en: 'group #{n}', de: 'Gruppe #{n}' },
      groupNamed: { vars: ['n', 'name'], en: 'group #{n} {name}', de: 'Gruppe #{n} {name}' },
      nonCapturing: { en: 'group', de: 'Gruppe' },
      notSet: { en: 'not set', de: 'nicht gesetzt' },
      lookahead: { en: 'followed by', de: 'gefolgt von' },
      negLookahead: { en: 'not followed by', de: 'nicht gefolgt von' },
      lookbehind: { en: 'preceded by', de: 'nach' },
      negLookbehind: { en: 'not preceded by', de: 'nicht nach' },
      backref: { vars: ['ref'], en: 'same as group #{ref}', de: 'wie Gruppe #{ref}' },
      backrefNamed: { vars: ['name'], en: 'same as group {name}', de: 'wie Gruppe {name}' },
      exactly: { vars: ['n'], en: '{n}×', de: '{n}×' },
      between: { vars: ['min', 'max'], en: '{min}–{max}×', de: '{min}–{max}×' },
      atLeast: { vars: ['min'], en: '{min}+×', de: '{min}+×' },
      lazy: { en: 'lazy', de: 'faul' },
    },

    pattern: {
      en: 'Regex',
      de: 'Regex'
    },

    flagsTitle: {
      en: 'Flags of the highlighter: g and d always, i with "Ignore case" of the rule. Never u.',
      de: 'Flags des Highlighters: g und d immer, i mit „Groß-/Kleinschreibung ignorieren“ der Regel. Nie u.'
    },

    flagsAfterTitle: {
      en: 'Without flags: the highlighter tests ^(?:regex) on the rest of the line behind the closing bracket.',
      de: 'Ohne Flags: Der Highlighter prüft ^(?:Regex) am Rest der Zeile hinter der schließenden Klammer.'
    },

    error: {
      en: 'Error',
      de: 'Fehler'
    },

    warning: {
      en: 'Warning',
      de: 'Warnung'
    },

    issueSelect: {
      en: 'Click to select the place in the regex',
      de: 'Klicken, um die Stelle in der Regex zu markieren'
    },

    example: {
      en: 'Example',
      de: 'Beispiel'
    },

    tabGiven: {
      en: 'Given',
      de: 'Vorgegeben'
    },

    tabOwn: {
      en: 'Own',
      de: 'Eigenes'
    },

    ownPlaceholder: {
      en: 'Type or paste a text to test the regex on',
      de: 'Text zum Testen der Regex eingeben oder einfügen'
    },

    modeAll: {
      en: 'All matches',
      de: 'Alle Treffer'
    },

    modeAllTitle: {
      en: 'Every match of a line, like a normal search',
      de: 'Jeder Treffer einer Zeile, wie bei einer normalen Suche'
    },

    modeLexer: {
      en: 'Like the lexer',
      de: 'Wie der Lexer'
    },

    modeLexerTitle: {
      en: 'Only matches that start where the lexer tries the rule',
      de: 'Nur Treffer, die dort beginnen, wo der Lexer die Regel versucht'
    },

    hintLexer: {
      en: 'Matches start at the line start, right behind a match or one char further. An approximation: the other rules of the language can take positions before this rule is tried.',
      de: 'Treffer beginnen am Zeilenanfang, direkt hinter einem Treffer oder ein Zeichen weiter. Eine Annäherung: Die anderen Regeln der Sprache können Positionen schlucken, bevor diese Regel versucht wird.'
    },

    hintAfter: {
      en: 'The highlighter tests this regex at the start of the rest of the line behind the closing bracket. Shown here: every match of a line.',
      de: 'Der Highlighter prüft diese Regex am Anfang des Zeilenrests hinter der schließenden Klammer. Hier gezeigt: jeder Treffer einer Zeile.'
    },

    count: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} match', other: '{count} matches' },
      de: { one: '{count} Treffer', other: '{count} Treffer' }
    },

    countTruncated: {
      vars: ['count'],
      en: 'first {count} matches',
      de: 'erste {count} Treffer'
    },

    countSelected: {
      vars: ['index', 'count'],
      en: '{index} / {count}',
      de: '{index} / {count}'
    },

    prevMatch: {
      en: 'Previous match',
      de: 'Vorheriger Treffer'
    },

    nextMatch: {
      en: 'Next match',
      de: 'Nächster Treffer'
    },

    groupWholeMatch: {
      en: 'The group contains the whole match',
      de: 'Die Gruppe enthält den ganzen Treffer'
    },

    moreMatches: {
      vars: ['count'],
      plural: 'count',
      en: { one: '… and {count} more match (marked in the text)', other: '… and {count} more matches (marked in the text)' },
      de: { one: '… und {count} weiterer Treffer (im Text markiert)', other: '… und {count} weitere Treffer (im Text markiert)' }
    },

    noMatch: {
      en: 'No match.',
      de: 'Kein Treffer.'
    },

    noMatchInvalid: {
      en: 'No matches: the regex is invalid.',
      de: 'Keine Treffer: Die Regex ist ungültig.'
    },

    timeout: {
      en: 'Stopped: the regex takes too long on this text (catastrophic backtracking?). The highlighter would hang too.',
      de: 'Abgebrochen: Die Regex braucht für diesen Text zu lange (katastrophales Backtracking?). Der Highlighter würde ebenfalls hängen.'
    },

    position: {
      vars: ['line', 'col'],
      en: 'Ln {line}, Col {col}',
      de: 'Z. {line}, Sp. {col}'
    },

    emptyMatch: {
      en: 'empty',
      de: 'leer'
    },

    groupUnset: {
      en: 'not set',
      de: 'nicht gesetzt'
    },

    check: {
      invalid: {
        vars: ['error'],
        en: 'Does not compile with the flags of the highlighter: {error}',
        de: 'Lässt sich mit den Flags des Highlighters nicht kompilieren: {error}'
      },

      inlineFlags: {
        en: 'Inline flags like (?i) don\'t exist in JavaScript. For case-insensitive matching use the "Ignore case" checkbox of the rule.',
        de: 'Inline-Flags wie (?i) gibt es in JavaScript nicht. Für Groß-/Kleinschreibung das Häkchen „Groß-/Kleinschreibung ignorieren“ der Regel nutzen.'
      },

      lineBreak: {
        en: 'The highlighter matches line by line: a line break is never part of the text and never matches.',
        de: 'Der Highlighter sucht zeilenweise: Ein Zeilenumbruch ist nie Teil des Textes und matcht nie.'
      },

      anyIncludingLineBreak: {
        en: 'Matches any char, but the highlighter matches line by line: it never continues on the next line.',
        de: 'Passt auf jedes Zeichen, aber der Highlighter sucht zeilenweise: Es geht nie in der nächsten Zeile weiter.'
      },

      lookaheadTrailingSpace: {
        en: 'Whitespace at the end of a lookahead: the highlighter matches line by line, the lookahead never sees the next line.',
        de: 'Leerraum am Ende eines Lookaheads: Der Highlighter sucht zeilenweise, der Lookahead sieht nie die nächste Zeile.'
      },

      unicodeProperty: {
        vars: ['text'],
        en: '{text} needs the u flag, which the highlighter doesn\'t use: here it means the plain text. Use a class like [A-Za-zÀ-ÖØ-öø-ÿ_] instead.',
        de: '{text} braucht das Flag u, das der Highlighter nicht verwendet: Hier bedeutet es den Text selbst. Stattdessen eine Klasse wie [A-Za-zÀ-ÖØ-öø-ÿ_] verwenden.'
      },

      unicodeCodePoint: {
        vars: ['text'],
        en: '{text} needs the u flag, which the highlighter doesn\'t use: here it is the letter u with a quantifier. Use \\uXXXX instead.',
        de: '{text} braucht das Flag u, das der Highlighter nicht verwendet: Hier ist es der Buchstabe u mit einem Quantor. Stattdessen \\uXXXX verwenden.'
      },

      emptyMatch: {
        en: 'Can match an empty text: without a state change the lexer doesn\'t get on at that place (the highlighter gives up after a few tries).',
        de: 'Kann leer matchen: Ohne Zustandswechsel kommt der Lexer an dieser Stelle nicht weiter (der Highlighter gibt nach einigen Versuchen auf).'
      },

      lookbehindLine: {
        en: 'The lookbehind only sees the text to the left in the same line, never the previous line.',
        de: 'Der Lookbehind sieht nur den Text links davon in derselben Zeile, nie die vorige Zeile.'
      },

      astralInClass: {
        en: 'A character outside the BMP (e.g. an emoji) is two chars without the u flag: in a class each half counts on its own.',
        de: 'Ein Zeichen außerhalb der BMP (z. B. ein Emoji) sind ohne Flag u zwei Zeichen: In einer Klasse zählt jede Hälfte einzeln.'
      },

      astralQuantified: {
        en: 'A character outside the BMP (e.g. an emoji) is two chars without the u flag: the quantifier only repeats its second half.',
        de: 'Ein Zeichen außerhalb der BMP (z. B. ein Emoji) sind ohne Flag u zwei Zeichen: Der Quantor wiederholt nur seine zweite Hälfte.'
      },
    },
  },

};
