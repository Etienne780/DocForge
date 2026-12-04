/**
 * Texts of the tutorials (common/tutorial). Step texts use a small markup: `code`, **bold**,
 * a blank line starts a new paragraph, a single line break stays a line break.
 * Format: see core/i18n/I18n.js
 */
export default {

  count: {
    vars: ['current', 'total'],
    en: '{current} / {total}',
    de: '{current} / {total}'
  },

  back: {
    en: 'Back',
    de: 'Zurück'
  },

  skip: {
    en: 'Skip',
    de: 'Überspringen'
  },

  next: {
    en: 'Next',
    de: 'Weiter'
  },

  finish: {
    en: 'Finish',
    de: 'Fertig'
  },

  doItForMe: {
    en: 'Do it for me',
    de: 'Für mich erledigen'
  },

  close: {
    en: 'Close tutorial',
    de: 'Tutorial schließen'
  },

  restartTip: {
    en: 'You can start the tutorial again from the Help menu.',
    de: 'Du kannst das Tutorial jederzeit über das Hilfe-Menü neu starten.'
  },

  languageEditor: {

    title: {
      en: 'Language editor tutorial',
      de: 'Tutorial: Spracheditor'
    },

    languageName: {
      en: 'Tutorial',
      de: 'Tutorial'
    },

    exampleName: {
      en: 'Example',
      de: 'Beispiel'
    },

    styleName: {
      en: 'Style',
      de: 'Stil'
    },

    undoCreate: {
      en: 'Create tutorial language',
      de: 'Tutorial-Sprache anlegen'
    },

    undoApply: {
      vars: ['step'],
      en: 'Tutorial: {step}',
      de: 'Tutorial: {step}'
    },

    guard: {

      text: {
        vars: ['name'],
        en: 'The tutorial continues in the language **{name}**.',
        de: 'Das Tutorial geht in der Sprache **{name}** weiter.'
      },

      action: {
        vars: ['name'],
        en: 'Open {name}',
        de: '{name} öffnen'
      },
    },

    check: {

      rule: {
        vars: ['rule', 'state'],
        en: 'Rule `{rule}` in `{state}`',
        de: 'Regel `{rule}` in `{state}`'
      },

      pattern: {
        vars: ['finds'],
        en: 'Regex finds `{finds}`',
        de: 'Regex findet `{finds}`'
      },

      patternNotIn: {
        vars: ['finds', 'notIn'],
        en: 'Regex finds `{finds}`, but nothing in `{notIn}`',
        de: 'Regex findet `{finds}`, aber nichts in `{notIn}`'
      },

      tokenType: {
        vars: ['type'],
        en: 'Token type `{type}`',
        de: 'Token-Typ `{type}`'
      },

      register: {
        vars: ['type', 'scope'],
        en: 'Registered as `{type}`, scope `{scope}`',
        de: 'Registriert als `{type}`, Gültigkeit `{scope}`'
      },

      transition: {
        vars: ['type', 'state'],
        en: 'Transition `{type}` → `{state}`',
        de: 'Übergang `{type}` → `{state}`'
      },

      transitionPop: {
        en: 'Transition `pop`',
        de: 'Übergang `pop`'
      },

      include: {
        vars: ['target', 'state'],
        en: 'Include of `{target}` as the last rule of `{state}`',
        de: 'Include von `{target}` als letzte Regel von `{state}`'
      },

      aboveInclude: {
        vars: ['rule'],
        en: '`{rule}` above the include',
        de: '`{rule}` über dem Include'
      },

      above: {
        vars: ['rule', 'other'],
        en: '`{rule}` above `{other}`',
        de: '`{rule}` über `{other}`'
      },

      debug: {
        en: 'Debug mode is on',
        de: 'Debug-Modus ist an'
      },
    },

    steps: {

      intro: {

        title: {
          en: 'Build your own language',
          de: 'Eine eigene Sprache bauen'
        },

        text: {
          vars: ['name'],
          en: 'In this tutorial you build a small language step by step:\n`func name(params) … cnuf` with `if (…) … else if (…) … fi`.\n\nOn the way you learn how states, rules and transitions work together.\n\nThe tutorial creates the new language **{name}** in the open project. You can delete it under **Appearance** afterwards.',
          de: 'In diesem Tutorial baust du Schritt für Schritt eine kleine Sprache:\n`func name(params) … cnuf` mit `if (…) … else if (…) … fi`.\n\nDabei lernst du, wie Zustände, Regeln und Übergänge zusammenspielen.\n\nDas Tutorial legt dafür die neue Sprache **{name}** im offenen Projekt an. Du kannst sie danach unter **Darstellung** wieder löschen.'
        },

        next: {
          en: 'Create language',
          de: 'Sprache anlegen'
        },
      },

      tree: {

        title: {
          en: 'States and rules',
          de: 'Zustände und Regeln'
        },

        text: {
          en: 'A language is made of **states**, each with a list of **rules**.\n\nA state is not a function that parses something and returns. It only says **where** the lexer is right now. At every position all rules of the current state are tried from top to bottom, the first match wins. A state never ends by itself, only a rule with a transition leaves it.\n\nSo plan one state per section of the code, e.g. function head, parameter list and body.',
          de: 'Eine Sprache besteht aus **Zuständen**, jeder mit einer Liste von **Regeln**.\n\nEin Zustand ist keine Funktion, die etwas parst und zurückkehrt. Er sagt nur, **wo** der Lexer gerade steht. An jeder Stelle werden alle Regeln des aktuellen Zustands von oben nach unten versucht, der erste Treffer gewinnt. Ein Zustand endet nie von selbst, nur eine Regel mit Übergang verlässt ihn.\n\nPlane deshalb pro Abschnitt des Codes einen eigenen Zustand, z. B. Funktionskopf, Parameterliste und Rumpf.'
        },
      },

      preview: {

        title: {
          en: 'The example code',
          de: 'Der Beispielcode'
        },

        text: {
          en: 'The preview shows the example code, highlighted with your language. Only text that a rule matched gets a color.\n\nThe state `general` is already prepared: numbers, the keywords `return`, `true`, `false` and `mod`, identifiers, operators and punctuation. No state uses it yet, so everything is still grey.\n\nHover a token to see its type, its rule and the state stack.',
          de: 'Die Vorschau zeigt den Beispielcode, hervorgehoben mit deiner Sprache. Nur Text, den eine Regel getroffen hat, bekommt eine Farbe.\n\nDer Zustand `general` ist schon vorbereitet: Zahlen, die Schlüsselwörter `return`, `true`, `false` und `mod`, Bezeichner, Operatoren und Satzzeichen. Noch nutzt ihn kein Zustand, deshalb ist alles grau.\n\nFahre über ein Token, um seinen Typ, seine Regel und den Zustands-Stack zu sehen.'
        },
      },

      properties: {

        title: {
          en: 'Properties',
          de: 'Eigenschaften'
        },

        text: {
          en: 'Select a state or a rule in the tree to edit it here: pattern, token type, symbols and the transition to another state.\n\nFrom now on you build the language yourself. If you get stuck, **Do it for me** makes the change of the current step.',
          de: 'Wähle links einen Zustand oder eine Regel aus, um sie hier zu bearbeiten: Muster, Token-Typ, Symbole und den Übergang in einen anderen Zustand.\n\nAb jetzt baust du die Sprache selbst. Wenn du nicht weiterkommst, erledigt **Für mich erledigen** die Änderung des aktuellen Schritts.'
        },
      },

      funcStart: {

        title: {
          en: 'Start of a function',
          de: 'Anfang einer Funktion'
        },

        text: {
          vars: ['pattern'],
          en: 'Add a rule to the state `root` (**+** on its row) and name it `funcStart`. Enter the regex `{pattern}` and choose the token type `keyword`.\n\n`\\b` is a word boundary. Without it the pattern would also match inside `myfunc` and `funcs` in the last line and start a function there.',
          de: 'Füge dem Zustand `root` eine Regel hinzu (**+** in seiner Zeile) und nenne sie `funcStart`. Trage die Regex `{pattern}` ein und wähle den Token-Typ `keyword`.\n\n`\\b` ist eine Wortgrenze. Ohne sie würde das Muster auch mitten in `myfunc` und `funcs` in der letzten Zeile treffen und dort eine Funktion starten.'
        },
      },

      funcHeader: {

        title: {
          en: 'Into the function head',
          de: 'In den Funktionskopf'
        },

        text: {
          en: 'Create the state `funcHeader` (**Add state** at the top of the tree). Then select `funcStart` again and set its **Transition** to `push` → `funcHeader`.\n\n**push** means: I go into something and come back later. The current state stays on the stack below it.',
          de: 'Lege den Zustand `funcHeader` an (**Zustand hinzufügen** oben im Baum). Wähle dann wieder `funcStart` aus und stelle den **Übergang** auf `push` → `funcHeader`.\n\n**push** heißt: Ich gehe in etwas hinein und komme später zurück. Der aktuelle Zustand bleibt darunter auf dem Stack liegen.'
        },
      },

      stuck: {

        title: {
          en: 'A state does not end by itself',
          de: 'Ein Zustand endet nicht von selbst'
        },

        text: {
          en: 'After `func` everything is grey now, even the last line: the lexer is in `funcHeader`, which has no rules yet, and nothing leaves it again.\n\nHover a token: the tooltip shows the stack `root › funcHeader`.',
          de: 'Nach `func` ist jetzt alles grau, sogar die letzte Zeile: Der Lexer steht in `funcHeader`, der noch keine Regeln hat, und nichts verlässt ihn wieder.\n\nFahre über ein Token: Der Tooltip zeigt den Stack `root › funcHeader`.'
        },
      },

      funcName: {

        title: {
          en: 'The function name',
          de: 'Der Funktionsname'
        },

        text: {
          vars: ['pattern'],
          en: 'Add the rule `funcName` to `funcHeader`: regex `{pattern}`, token type `function`. Check **Register the match as symbol**, with the type `function` and the scope `global`.\n\nA registered symbol is known from then on: identifiers with the same name get its type. `global` means everywhere, also after the function.',
          de: 'Füge `funcHeader` die Regel `funcName` hinzu: Regex `{pattern}`, Token-Typ `function`. Aktiviere **Treffer als Symbol registrieren**, mit dem Typ `function` und der Gültigkeit `global`.\n\nEin registriertes Symbol ist ab dann bekannt: Bezeichner mit demselben Namen bekommen seinen Typ. `global` heißt überall, auch nach der Funktion.'
        },
      },

      paramsOpen: {

        title: {
          en: 'From the head to the parameters',
          de: 'Vom Kopf zu den Parametern'
        },

        text: {
          vars: ['pattern'],
          en: 'Add the rule `paramsOpen` to `funcHeader`: regex `{pattern}`, token type `punctuation`. Create the state `funcParams` and set the transition of `paramsOpen` to `set` → `funcParams`.\n\n**set** replaces the current state instead of putting a new one on top: the head is done, the parameter list is the next section, there is nothing to come back to. With push, `funcHeader` would stay on the stack and a later pop would land in the head again.',
          de: 'Füge `funcHeader` die Regel `paramsOpen` hinzu: Regex `{pattern}`, Token-Typ `punctuation`. Lege den Zustand `funcParams` an und stelle den Übergang von `paramsOpen` auf `set` → `funcParams`.\n\n**set** ersetzt den aktuellen Zustand, statt einen neuen darauf zu legen: Der Kopf ist fertig, die Parameterliste ist der nächste Abschnitt, es gibt nichts, wohin man zurückkehrt. Mit push bliebe `funcHeader` auf dem Stack, und ein späteres pop würde wieder im Kopf landen.'
        },
      },

      param: {

        title: {
          en: 'Parameters',
          de: 'Parameter'
        },

        text: {
          vars: ['pattern'],
          en: 'Add the rule `param` to `funcParams`: regex `{pattern}`, token type `parameter`. Register the match as `parameter` with the scope `state`.\n\nThe scope `state` writes the symbol into the level of the state that is current when the rule runs, here `funcParams`. The symbol is known as long as this level exists.',
          de: 'Füge `funcParams` die Regel `param` hinzu: Regex `{pattern}`, Token-Typ `parameter`. Registriere den Treffer als `parameter` mit der Gültigkeit `Zustand`.\n\nDie Gültigkeit `Zustand` schreibt das Symbol in die Ebene des Zustands, der gerade aktiv ist, wenn die Regel greift, hier `funcParams`. Das Symbol ist bekannt, solange diese Ebene existiert.'
        },
      },

      paramsClose: {

        title: {
          en: 'From the parameters to the body',
          de: 'Von den Parametern zum Rumpf'
        },

        text: {
          vars: ['pattern'],
          en: 'Add the rule `paramsClose` to `funcParams`: regex `{pattern}`, token type `punctuation`, transition `set` → the new state `funcBody`.\n\nThe comma is still grey: the rules of `general` only count where they are included. Add a rule of the type **Include** as the last rule of `funcParams` and choose `general`.\n\nAs `funcParams` → `funcBody` is a set, the symbol level stays: the parameters are known in the body too.',
          de: 'Füge `funcParams` die Regel `paramsClose` hinzu: Regex `{pattern}`, Token-Typ `punctuation`, Übergang `set` → den neuen Zustand `funcBody`.\n\nDas Komma ist noch grau: Die Regeln von `general` gelten nur dort, wo sie eingebunden sind. Füge als letzte Regel von `funcParams` eine Regel vom Typ **Include** hinzu und wähle `general`.\n\nWeil `funcParams` → `funcBody` ein set ist, bleibt die Symbol-Ebene erhalten: Die Parameter sind auch im Rumpf bekannt.'
        },
      },

      funcEnd: {

        title: {
          en: 'End of the function',
          de: 'Ende der Funktion'
        },

        text: {
          vars: ['pattern'],
          en: 'Add the rule `funcEnd` to `funcBody`: regex `{pattern}`, token type `keyword`, transition `pop`.\n\npop leaves the current state. Head, parameters and body were chained with set, so the stack is just `root › funcBody`: one pop and the lexer is back in `root`.',
          de: 'Füge `funcBody` die Regel `funcEnd` hinzu: Regex `{pattern}`, Token-Typ `keyword`, Übergang `pop`.\n\npop verlässt den aktuellen Zustand. Kopf, Parameter und Rumpf sind mit set verkettet, deshalb ist der Stack nur `root › funcBody`: ein pop, und der Lexer ist wieder in `root`.'
        },
      },

      includes: {

        title: {
          en: 'Reuse rules with Include',
          de: 'Regeln mit Include wiederverwenden'
        },

        text: {
          en: 'Include `general` as the last rule of `funcBody` and of `root`.\n\nThen look at the preview: `year` in the body is an identifier, but it was registered, so it gets the type `parameter`. In the last line `isLeapYear` is a `function` (global symbol), while `year` stays a plain identifier: its level ended with the function.',
          de: 'Binde `general` als letzte Regel in `funcBody` und in `root` ein.\n\nSieh dir dann die Vorschau an: `year` im Rumpf ist ein Bezeichner, wurde aber registriert und bekommt deshalb den Typ `parameter`. In der letzten Zeile ist `isLeapYear` eine `function` (globales Symbol), `year` bleibt dagegen ein normaler Bezeichner: Seine Ebene endete mit der Funktion.'
        },
      },

      ifStart: {

        title: {
          en: 'The first match wins',
          de: 'Der erste Treffer gewinnt'
        },

        text: {
          vars: ['pattern'],
          en: 'Add the rule `ifStart` to `funcBody`: regex `{pattern}`, token type `keyword`, transition `push` → the new state `condition`.\n\nThe new rule is below the include, so the identifier rule of `general` takes `if` first. Move `ifStart` above the include (drag it or use **Move up**).\n\npush, because after the if block the lexer comes back to `funcBody`.',
          de: 'Füge `funcBody` die Regel `ifStart` hinzu: Regex `{pattern}`, Token-Typ `keyword`, Übergang `push` → den neuen Zustand `condition`.\n\nDie neue Regel steht unter dem Include, deshalb nimmt die Bezeichner-Regel von `general` das `if` zuerst. Schiebe `ifStart` über das Include (ziehen oder **Nach oben**).\n\npush, weil der Lexer nach dem if-Block zu `funcBody` zurückkehrt.'
        },
      },

      condition: {

        title: {
          en: 'The condition',
          de: 'Die Bedingung'
        },

        text: {
          vars: ['pattern'],
          en: 'Add the rule `condEnd` to `condition`: regex `{pattern}`, token type `punctuation`, transition `set` → the new state `ifBody`. Then include `general` as the last rule.\n\nCondition and block follow each other like head and body of the function: a chain with set.',
          de: 'Füge `condition` die Regel `condEnd` hinzu: Regex `{pattern}`, Token-Typ `punctuation`, Übergang `set` → den neuen Zustand `ifBody`. Binde danach `general` als letzte Regel ein.\n\nBedingung und Block folgen aufeinander wie Kopf und Rumpf der Funktion: eine Kette mit set.'
        },
      },

      ifBody: {

        title: {
          en: 'else if, else and fi',
          de: 'else if, else und fi'
        },

        text: {
          vars: ['elseIf', 'else', 'fi'],
          en: 'Add these rules to `ifBody`, in this order:\n`elseIf`: `{elseIf}`, keyword, `set` → `condition`\n`else`: `{else}`, keyword\n`fi`: `{fi}`, keyword, `pop`\n\nThen include `general` as the last rule. `elseIf` has to be above `else`, otherwise `else` takes the first word of `else if`.',
          de: 'Füge `ifBody` diese Regeln hinzu, in dieser Reihenfolge:\n`elseIf`: `{elseIf}`, keyword, `set` → `condition`\n`else`: `{else}`, keyword\n`fi`: `{fi}`, keyword, `pop`\n\nBinde danach `general` als letzte Regel ein. `elseIf` muss über `else` stehen, sonst nimmt `else` das erste Wort von `else if`.'
        },
      },

      beginEnd: {

        title: {
          en: 'Why not Begin/End?',
          de: 'Warum nicht Begin/End?'
        },

        text: {
          en: 'A **Begin/End** rule looks like the obvious choice for an if block, but it works differently:\n\nOnly begin, end, the inner state and their actions count. Without an inner state the content stays in the current state.\n\nThe end only closes the block, it is no step into the next section. It also consumes its text: an end `else if` would take the `if` away from the next block.\n\nOnly the end of the innermost open block is looked for, like with brackets: while an if is open, the end of the function is not found.\n\nUse Begin/End for things with a clear start and end, like strings and comments, and chains with set for sections like if / else if / fi.',
          de: 'Eine **Begin/End**-Regel wirkt für einen if-Block naheliegend, funktioniert aber anders:\n\nEs zählen nur Begin, End, der innere Zustand und deren Aktionen. Ohne inneren Zustand bleibt der Inhalt im aktuellen Zustand.\n\nDas Ende schließt nur den Block, es ist kein Schritt in den nächsten Abschnitt. Außerdem verbraucht es seinen Text: ein Ende `else if` würde dem nächsten Block das `if` wegnehmen.\n\nGesucht wird nur das Ende des innersten offenen Blocks, wie bei Klammern: Solange ein if offen ist, wird das Ende der Funktion nicht gefunden.\n\nNimm Begin/End für Dinge mit klarem Anfang und Ende, etwa Strings und Kommentare, und Ketten mit set für Abschnitte wie if / else if / fi.'
        },
      },

      debug: {

        title: {
          en: 'The debugger',
          de: 'Der Debugger'
        },

        text: {
          en: 'Switch the preview to **Debug**. The debugger goes through the code step by step and shows what each rule did.',
          de: 'Schalte die Vorschau auf **Debug**. Der Debugger geht den Code Schritt für Schritt durch und zeigt, was jede Regel getan hat.'
        },
      },

      debugDetails: {

        title: {
          en: 'Step through the code',
          de: 'Durch den Code steppen'
        },

        text: {
          en: 'Go on with **F10** or the buttons of the step bar. Below you see the rules that were tried, the result and the column **Stack & symbols**.\n\nWatch `year`: it is registered in `funcParams`, still known in `funcBody` after the set, and gone after `cnuf`.',
          de: 'Gehe mit **F10** oder den Knöpfen der Schrittleiste weiter. Darunter siehst du die versuchten Regeln, das Ergebnis und die Spalte **Stack & Symbole**.\n\nAchte auf `year`: Es wird in `funcParams` registriert, ist nach dem set in `funcBody` noch bekannt und nach `cnuf` verschwunden.'
        },
      },

      finish: {

        title: {
          en: 'Done',
          de: 'Geschafft'
        },

        text: {
          vars: ['name'],
          en: 'Your language works. In short:\n• one state per section: push to go in and come back, set to go on, pop to leave\n• `\\b` around keywords\n• include shared rules in every state that needs them, the first matching rule wins\n• the scope `state` keeps a symbol as long as its level exists\n\nYou can start this tutorial again from the **Help** menu in the title bar. Delete the language **{name}** under **Appearance** when you no longer need it.',
          de: 'Deine Sprache funktioniert. Kurz zusammengefasst:\n• ein Zustand pro Abschnitt: push zum Hineingehen und Zurückkommen, set zum Weitergehen, pop zum Verlassen\n• `\\b` um Schlüsselwörter\n• gemeinsame Regeln in jeden Zustand einbinden, der sie braucht, die erste passende Regel gewinnt\n• die Gültigkeit `Zustand` hält ein Symbol, solange seine Ebene existiert\n\nDu kannst dieses Tutorial jederzeit über das **Hilfe**-Menü in der Titelleiste neu starten. Lösche die Sprache **{name}** unter **Darstellung**, wenn du sie nicht mehr brauchst.'
        },
      },
    },
  },
};
