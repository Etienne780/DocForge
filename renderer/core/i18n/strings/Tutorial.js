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

  showText: {
    en: 'Show text',
    de: 'Text anzeigen'
  },

  hideText: {
    en: 'Hide text',
    de: 'Text ausblenden'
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

      state: {
        vars: ['state'],
        en: 'State `{state}` created',
        de: 'Zustand `{state}` angelegt'
      },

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

      predefined: {
        vars: ['symbol', 'type'],
        en: 'Predefined symbol `{symbol}` as `{type}`',
        de: 'Vordefiniertes Symbol `{symbol}` als `{type}`'
      },

      previewTab: {
        en: 'Back in the tab Preview',
        de: 'Zurück im Tab Vorschau'
      },

      color: {
        vars: ['type'],
        en: 'Color of `{type}` changed',
        de: 'Farbe von `{type}` geändert'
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
          en: 'In this tutorial you build a small programming language step by step and teach DocForge how to color it:\n`func name(params) … cnuf` with `if (…) … else if (…) … fi`.\n\nOn the way you get to know the three building blocks of the language editor: states, rules and transitions. You also learn about symbols and how to change the colors.\n\nThe tutorial creates the new language **{name}** in the open project. You can delete it under **Appearance** afterwards.',
          de: 'In diesem Tutorial baust du Schritt für Schritt eine kleine Programmiersprache und bringst DocForge bei, sie farbig darzustellen:\n`func name(params) … cnuf` mit `if (…) … else if (…) … fi`.\n\nDabei lernst du die drei Bausteine des Spracheditors kennen: Zustände, Regeln und Übergänge. Außerdem lernst du Symbole kennen und wie du die Farben änderst.\n\nDas Tutorial legt dafür die neue Sprache **{name}** im offenen Projekt an. Du kannst sie danach unter **Darstellung** wieder löschen.'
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
          en: 'A language is made of **states**. Each state has a list of **rules**. A rule looks for a certain piece of text and gives it a color.\n\nDocForge reads the code from left to right. The state tells **which part of the code** it is in right now, e.g. "in the function head". At every position it tries the rules of this state from top to bottom, and the first rule that fits wins.\n\nA state is only left when a rule says so. This is called a **transition**. So plan one state for each part of the code, e.g. function head, parameters and function body.',
          de: 'Eine Sprache besteht aus **Zuständen**. Jeder Zustand hat eine Liste von **Regeln**. Eine Regel sucht ein bestimmtes Stück Text und gibt ihm eine Farbe.\n\nDocForge liest den Code von links nach rechts. Der Zustand sagt, **in welchem Teil des Codes** es sich gerade befindet, z. B. „im Funktionskopf“. An jeder Stelle probiert es die Regeln dieses Zustands von oben nach unten aus, und die erste passende Regel gewinnt.\n\nEin Zustand wird nur verlassen, wenn eine Regel das sagt. Das nennt sich **Übergang**. Plane deshalb für jeden Teil des Codes einen eigenen Zustand, z. B. Funktionskopf, Parameter und Funktionsrumpf.'
        },
      },

      preview: {

        title: {
          en: 'The example code',
          de: 'Der Beispielcode'
        },

        text: {
          en: 'The preview shows the example code, colored with your language. Only text that a rule found gets a color.\n\nThe state `general` is already prepared. It finds numbers, the words `return`, `true`, `false` and `mod`, names (e.g. of variables), arithmetic signs and punctuation. But no other state uses it yet, so everything is still grey.\n\nMove the mouse over a word to see what type it has, which rule found it and in which states DocForge is at that point.',
          de: 'Die Vorschau zeigt den Beispielcode, gefärbt mit deiner Sprache. Nur Text, den eine Regel gefunden hat, bekommt eine Farbe.\n\nDer Zustand `general` ist schon vorbereitet. Er findet Zahlen, die Wörter `return`, `true`, `false` und `mod`, Namen (z. B. von Variablen), Rechenzeichen und Satzzeichen. Bisher verwendet ihn aber noch kein anderer Zustand, deshalb ist alles grau.\n\nFahre mit der Maus über ein Wort, um zu sehen, welchen Typ es hat, welche Regel es gefunden hat und in welchen Zuständen DocForge an dieser Stelle ist.'
        },
      },

      properties: {

        title: {
          en: 'Properties',
          de: 'Eigenschaften'
        },

        text: {
          en: 'Select a state or a rule in the tree to edit it here. The panel is split into sections. For a rule you mostly need two of them:\n**Pattern**: what the rule looks for.\n**Action**: what kind of text the match is (token type, this decides the color), whether DocForge should remember it (symbol) and whether it switches to another state afterwards (transition).\n\nFrom now on you build the language yourself. If you get stuck, **Do it for me** does the current step for you.',
          de: 'Wähle links einen Zustand oder eine Regel aus, um sie hier zu bearbeiten. Das Panel ist in Abschnitte aufgeteilt. Bei einer Regel brauchst du meistens zwei davon:\n**Muster**: wonach die Regel sucht.\n**Aktion**: was für eine Art Text der Treffer ist (Token-Typ, er bestimmt die Farbe), ob sich DocForge ihn merken soll (Symbol) und ob danach in einen anderen Zustand gewechselt wird (Übergang).\n\nAb jetzt baust du die Sprache selbst. Wenn du nicht weiterkommst, erledigt **Für mich erledigen** den aktuellen Schritt.'
        },
      },

      funcStart: {

        title: {
          en: 'Start of a function',
          de: 'Anfang einer Funktion'
        },

        text: {
          vars: ['pattern'],
          en: 'Now you create your first rule in the state `root`, the state DocForge is in at the start of the code.\n1. Click **Add rule** below `root` in the tree.\n2. Name the new rule `funcStart` and select it.\n3. In the section **Pattern**, enter `{pattern}` into the field **Regex**.\n4. In the section **Action**, choose `keyword` as **Token type**.\n\nA regex is a search pattern: letters stand for themselves, some characters have a special meaning. `\\b` means "a word starts or ends here". Without it the pattern would also find the `func` in `myfunc` and `funcs` in the last line and start a function there.\n\nThe next steps only name the section and field, e.g. **Pattern › Regex**.',
          de: 'Jetzt legst du deine erste Regel im Zustand `root` an, dem Zustand, in dem DocForge am Anfang des Codes ist.\n1. Klicke im Baum unter `root` auf **Regel hinzufügen**.\n2. Nenne die neue Regel `funcStart` und wähle sie aus.\n3. Trage im Abschnitt **Muster** `{pattern}` in das Feld **Regex** ein.\n4. Wähle im Abschnitt **Aktion** `keyword` als **Token-Typ**.\n\nEine Regex ist ein Suchmuster: Buchstaben stehen für sich selbst, einige Zeichen haben eine besondere Bedeutung. `\\b` bedeutet „hier beginnt oder endet ein Wort“. Ohne `\\b` würde das Muster auch das `func` in `myfunc` und `funcs` in der letzten Zeile finden und dort eine Funktion starten.\n\nDie nächsten Schritte nennen nur noch Abschnitt und Feld, z. B. **Muster › Regex**.'
        },
      },

      funcHeader: {

        title: {
          en: 'Into the function head',
          de: 'In den Funktionskopf'
        },

        text: {
          en: '1. Create the state `funcHeader` (**Add state** at the top of the tree).\n2. Select `funcStart` again and set **Action › Transition** to `push` → `funcHeader`.\n\n**push** means: switch to the new state and remember the old one, to come back to it later. For this DocForge puts the states on top of each other like a pile, the **stack**. The top one is the current state, below it lie the ones it can go back to.',
          de: '1. Lege den Zustand `funcHeader` an (**Zustand hinzufügen** oben im Baum).\n2. Wähle wieder `funcStart` aus und stelle **Aktion › Übergang** auf `push` → `funcHeader`.\n\n**push** heißt: Wechsle in den neuen Zustand und merke dir den alten, um später dorthin zurückzukehren. Dafür legt DocForge die Zustände wie einen Stapel übereinander, den **Stack**. Der oberste ist der aktuelle Zustand, darunter liegen die, zu denen es zurückkehren kann.'
        },
      },

      stuck: {

        title: {
          en: 'A state does not end by itself',
          de: 'Ein Zustand endet nicht von selbst'
        },

        text: {
          en: 'After `func` everything is grey now, even the last line. DocForge switched to `funcHeader`. This state has no rules yet, so nothing is found anymore, and no rule leads out of it again.\n\nMove the mouse over a word: the tooltip shows the stack `root › funcHeader`. The last entry, `funcHeader`, is the current state.',
          de: 'Nach `func` ist jetzt alles grau, sogar die letzte Zeile. DocForge ist in `funcHeader` gewechselt. Dieser Zustand hat noch keine Regeln, also wird nichts mehr gefunden, und keine Regel führt wieder hinaus.\n\nFahre mit der Maus über ein Wort: Der Tooltip zeigt den Stack `root › funcHeader`. Der letzte Eintrag, `funcHeader`, ist der aktuelle Zustand.'
        },
      },

      funcName: {

        title: {
          en: 'The function name',
          de: 'Der Funktionsname'
        },

        text: {
          vars: ['pattern'],
          en: 'Add the rule `funcName` to `funcHeader`:\n**Pattern › Regex**: `{pattern}`\n**Action › Token type**: `function`\n\nThis pattern finds a whole word that starts with a letter or `_`.\n\nThen check **Action › Register the match as symbol**, with the type `function` and the scope `global`. This way DocForge remembers the name: when it shows up again later, it gets the same color as here. `global` means the name is known everywhere, also after the function.',
          de: 'Füge `funcHeader` die Regel `funcName` hinzu:\n**Muster › Regex**: `{pattern}`\n**Aktion › Token-Typ**: `function`\n\nDieses Muster findet ein ganzes Wort, das mit einem Buchstaben oder `_` beginnt.\n\nAktiviere dann **Aktion › Treffer als Symbol registrieren**, mit dem Typ `function` und der Gültigkeit `global`. So merkt sich DocForge den Namen: Taucht er später wieder auf, bekommt er dieselbe Farbe wie hier. `global` heißt, der Name ist überall bekannt, auch nach der Funktion.'
        },
      },

      paramsOpen: {

        title: {
          en: 'From the head to the parameters',
          de: 'Vom Kopf zu den Parametern'
        },

        text: {
          vars: ['pattern'],
          en: '1. Create the state `funcParams`.\n2. Add the rule `paramsOpen` to `funcHeader`:\n**Pattern › Regex**: `{pattern}`\n**Action › Token type**: `punctuation`\n**Action › Transition**: `set` → `funcParams`\n\nThe `\\` in front is needed because `(` has a special meaning in a regex.\n\n**set** means: switch to the new state without remembering the old one. The function head is done, the parameters come next, and DocForge never has to go back into the head. With push, `funcHeader` would stay on the stack, and at the end of the function DocForge would land in the head again.',
          de: '1. Lege den Zustand `funcParams` an.\n2. Füge `funcHeader` die Regel `paramsOpen` hinzu:\n**Muster › Regex**: `{pattern}`\n**Aktion › Token-Typ**: `punctuation`\n**Aktion › Übergang**: `set` → `funcParams`\n\nDas `\\` davor ist nötig, weil `(` in einer Regex eine besondere Bedeutung hat.\n\n**set** heißt: Wechsle in den neuen Zustand, ohne dir den alten zu merken. Der Funktionskopf ist fertig, danach kommen die Parameter, und in den Kopf muss DocForge nie zurück. Mit push bliebe `funcHeader` auf dem Stack liegen, und am Ende der Funktion würde DocForge wieder im Kopf landen.'
        },
      },

      param: {

        title: {
          en: 'Parameters',
          de: 'Parameter'
        },

        text: {
          vars: ['pattern'],
          en: 'Add the rule `param` to `funcParams`:\n**Pattern › Regex**: `{pattern}`\n**Action › Token type**: `parameter`\n**Action › Register the match as symbol**: type `parameter`, scope `state`\n\nWith the scope `state` the symbol belongs to the state the rule is in, here `funcParams`. The name stays known as long as this place in the stack exists. So the parameters are only known inside the function.',
          de: 'Füge `funcParams` die Regel `param` hinzu:\n**Muster › Regex**: `{pattern}`\n**Aktion › Token-Typ**: `parameter`\n**Aktion › Treffer als Symbol registrieren**: Typ `parameter`, Gültigkeit `Zustand`\n\nMit der Gültigkeit `Zustand` gehört das Symbol zu dem Zustand, in dem die Regel steht, hier `funcParams`. Der Name bleibt bekannt, solange dieser Platz im Stack besteht. Die Parameter sind also nur innerhalb der Funktion bekannt.'
        },
      },

      paramsClose: {

        title: {
          en: 'From the parameters to the body',
          de: 'Von den Parametern zum Rumpf'
        },

        text: {
          vars: ['pattern'],
          en: '1. Create the state `funcBody`.\n2. Add the rule `paramsClose` to `funcParams`:\n**Pattern › Regex**: `{pattern}`\n**Action › Token type**: `punctuation`\n**Action › Transition**: `set` → `funcBody`\n\nThe comma is still grey: the rules of `general` only apply in states that include them. Add one more rule as the last rule of `funcParams`, set **General › Rule type** to **Include** and choose `general` under **Include › Include the rules of state**. An include takes over all rules of another state at this position.\n\nAs `funcParams` switches to `funcBody` with set, the place in the stack stays the same: the parameters are still known in the function body.',
          de: '1. Lege den Zustand `funcBody` an.\n2. Füge `funcParams` die Regel `paramsClose` hinzu:\n**Muster › Regex**: `{pattern}`\n**Aktion › Token-Typ**: `punctuation`\n**Aktion › Übergang**: `set` → `funcBody`\n\nDas Komma ist noch grau: Die Regeln von `general` gelten nur in Zuständen, die sie einbinden. Füge `funcParams` noch eine Regel als letzte Regel hinzu, stelle **Allgemein › Regeltyp** auf **Include** und wähle unter **Include › Regeln dieses Zustands einbinden** `general`. Ein Include übernimmt an dieser Stelle alle Regeln eines anderen Zustands.\n\nWeil `funcParams` mit set zu `funcBody` wechselt, bleibt der Platz im Stack derselbe: Die Parameter sind auch im Funktionsrumpf noch bekannt.'
        },
      },

      funcEnd: {

        title: {
          en: 'End of the function',
          de: 'Ende der Funktion'
        },

        text: {
          vars: ['pattern'],
          en: 'Add the rule `funcEnd` to `funcBody`:\n**Pattern › Regex**: `{pattern}`\n**Action › Token type**: `keyword`\n**Action › Transition**: `pop`\n\n**pop** means: leave the current state and go back to the one that was remembered. Head, parameters and body were connected one after another with set, so the stack is just `root › funcBody`. One pop is enough and DocForge is back in `root`.',
          de: 'Füge `funcBody` die Regel `funcEnd` hinzu:\n**Muster › Regex**: `{pattern}`\n**Aktion › Token-Typ**: `keyword`\n**Aktion › Übergang**: `pop`\n\n**pop** heißt: Verlasse den aktuellen Zustand und kehre zu dem zurück, der gemerkt wurde. Kopf, Parameter und Rumpf wurden mit set nacheinander verbunden, deshalb ist der Stack nur `root › funcBody`. Ein pop genügt, und DocForge ist wieder in `root`.'
        },
      },

      includes: {

        title: {
          en: 'Reuse rules with Include',
          de: 'Regeln mit Include wiederverwenden'
        },

        text: {
          en: 'Include `general` as the last rule of `funcBody` and of `root`.\n\nThen look at the preview: `year` in the body is found by the rule `identifiers` of `general`. But it was registered as parameter before, so it gets the color of `parameter`. In the last line `isLeapYear` is a `function`, because it was registered as global. `year` is a plain name there: it was only known inside the function.',
          de: 'Binde `general` als letzte Regel in `funcBody` und in `root` ein.\n\nSieh dir dann die Vorschau an: `year` im Rumpf wird von der Regel `identifiers` aus `general` gefunden. Es wurde aber vorher als Parameter registriert und bekommt deshalb die Farbe von `parameter`. In der letzten Zeile ist `isLeapYear` eine `function`, weil es global registriert wurde. `year` ist dort dagegen ein normaler Name: Es war nur innerhalb der Funktion bekannt.'
        },
      },

      symbols: {

        title: {
          en: 'Predefined symbols',
          de: 'Vordefinierte Symbole'
        },

        text: {
          vars: ['symbol', 'type'],
          en: 'In the last line `{symbol}` is still a plain name: it is used, but never declared in the code, so no rule can register it. For names like this, e.g. built-in functions, there are **predefined symbols**. They are known from the start.\n1. Open the tab **Symbols** above the preview.\n2. Click **Add symbol** under **Predefined symbols**.\n3. Type `{symbol}` as **Name** and choose `{type}` as **Token type**.\n4. Switch back to the tab **Preview**: `{symbol}` now gets the color of a function.\n\nBelow, under **Registered in the example**, you see the symbols your rules registered, e.g. `isLeapYear` and `year`. You can only read this list, it changes with your rules.',
          de: 'In der letzten Zeile ist `{symbol}` noch ein normaler Name: Er wird benutzt, aber nirgends im Code deklariert, also kann ihn keine Regel registrieren. Für solche Namen, z. B. eingebaute Funktionen, gibt es **vordefinierte Symbole**. Sie sind von Anfang an bekannt.\n1. Öffne über der Vorschau den Tab **Symbole**.\n2. Klicke unter **Vordefinierte Symbole** auf **Symbol hinzufügen**.\n3. Trage `{symbol}` als **Name** ein und wähle `{type}` als **Token-Typ**.\n4. Wechsle zurück zum Tab **Vorschau**: `{symbol}` bekommt jetzt die Farbe einer Funktion.\n\nDarunter, unter **Im Beispiel registriert**, siehst du die Symbole, die deine Regeln registriert haben, z. B. `isLeapYear` und `year`. Diese Liste kannst du nur lesen, sie ändert sich mit deinen Regeln.'
        },
      },

      ifStart: {

        title: {
          en: 'The first match wins',
          de: 'Der erste Treffer gewinnt'
        },

        text: {
          vars: ['pattern'],
          en: '1. Create the state `condition`.\n2. Add the rule `ifStart` to `funcBody`:\n**Pattern › Regex**: `{pattern}`\n**Action › Token type**: `keyword`\n**Action › Transition**: `push` → `condition`\n\n`if` is not recognized as keyword yet: the new rule is below the include, so the rule `identifiers` of `general` finds `if` first. Remember: the first rule that fits wins. Move `ifStart` above the include (drag it or use **Move up**).\n\npush fits here, because after the if block DocForge should go back to the function body.',
          de: '1. Lege den Zustand `condition` an.\n2. Füge `funcBody` die Regel `ifStart` hinzu:\n**Muster › Regex**: `{pattern}`\n**Aktion › Token-Typ**: `keyword`\n**Aktion › Übergang**: `push` → `condition`\n\n`if` wird noch nicht als Schlüsselwort erkannt: Die neue Regel steht unter dem Include, deshalb findet die Regel `identifiers` aus `general` das `if` zuerst. Denk dran: Die erste passende Regel gewinnt. Schiebe `ifStart` über das Include (ziehen oder **Nach oben**).\n\nHier passt push, weil DocForge nach dem if-Block in den Funktionsrumpf zurückkehren soll.'
        },
      },

      condition: {

        title: {
          en: 'The condition',
          de: 'Die Bedingung'
        },

        text: {
          vars: ['pattern'],
          en: '1. Create the state `ifBody`.\n2. Add the rule `condEnd` to `condition`:\n**Pattern › Regex**: `{pattern}`\n**Action › Token type**: `punctuation`\n**Action › Transition**: `set` → `ifBody`\n\nAfter that include `general` as the last rule.\n\nCondition and block follow each other like head and body of the function, so set again.',
          de: '1. Lege den Zustand `ifBody` an.\n2. Füge `condition` die Regel `condEnd` hinzu:\n**Muster › Regex**: `{pattern}`\n**Aktion › Token-Typ**: `punctuation`\n**Aktion › Übergang**: `set` → `ifBody`\n\nBinde danach `general` als letzte Regel ein.\n\nBedingung und Block folgen aufeinander wie Kopf und Rumpf der Funktion, deshalb wieder set.'
        },
      },

      ifBody: {

        title: {
          en: 'else if, else and fi',
          de: 'else if, else und fi'
        },

        text: {
          vars: ['elseIf', 'else', 'fi'],
          en: 'Add these rules to `ifBody`, in this order (regex, token type, transition):\n`elseIf`: `{elseIf}`, keyword, `set` → `condition`\n`else`: `{else}`, keyword\n`fi`: `{fi}`, keyword, `pop`\n\nThen include `general` as the last rule. `\\s+` stands for one or more spaces.\n\n`elseIf` has to be above `else`. Otherwise the rule `else` finds the word `else` of `else if` first, and `else if` is not recognized as a whole.',
          de: 'Füge `ifBody` diese Regeln hinzu, in dieser Reihenfolge (Regex, Token-Typ, Übergang):\n`elseIf`: `{elseIf}`, keyword, `set` → `condition`\n`else`: `{else}`, keyword\n`fi`: `{fi}`, keyword, `pop`\n\nBinde danach `general` als letzte Regel ein. `\\s+` steht für ein oder mehrere Leerzeichen.\n\n`elseIf` muss über `else` stehen. Sonst findet die Regel `else` zuerst das Wort `else` aus `else if`, und `else if` wird nicht als Ganzes erkannt.'
        },
      },

      beginEnd: {

        title: {
          en: 'Why not Begin/End?',
          de: 'Warum nicht Begin/End?'
        },

        text: {
          en: 'A rule of the type **Begin/End** has one pattern for the start and one for the end. That looks like a good fit for an if block, but it does not work here:\n\nWith Begin/End only the settings for start, end and the inner state count. Without an inner state the text in between stays in the current state.\n\nThe end only closes the block, it does not lead on to the next section. The text of the end also belongs to the block: an end `else if` would take the `if` away from the next block.\n\nDocForge also only looks for the end of the innermost open block, like with nested brackets: while an if is open, the end of the function is not found.\n\nUse Begin/End for things with a clear start and end, like text in quotes and comments. For sections that follow each other, like if / else if / fi, use rules with set.',
          de: 'Eine Regel vom Typ **Begin/End** hat ein Muster für den Anfang und eins für das Ende. Das wirkt für einen if-Block passend, funktioniert hier aber nicht:\n\nBei Begin/End zählen nur die Einstellungen für Anfang, Ende und den inneren Zustand. Ohne inneren Zustand bleibt der Text dazwischen im aktuellen Zustand.\n\nDas Ende schließt nur den Block, es führt nicht in den nächsten Abschnitt weiter. Außerdem gehört der Text des Endes zum Block: Ein Ende `else if` würde dem nächsten Block das `if` wegnehmen.\n\nZudem sucht DocForge nur nach dem Ende des innersten offenen Blocks, wie bei verschachtelten Klammern: Solange ein if offen ist, wird das Ende der Funktion nicht gefunden.\n\nNimm Begin/End für Dinge mit klarem Anfang und Ende, etwa Text in Anführungszeichen und Kommentare. Für Abschnitte, die aufeinander folgen, wie if / else if / fi, nimm Regeln mit set.'
        },
      },

      colors: {

        title: {
          en: 'Colors',
          de: 'Farben'
        },

        text: {
          vars: ['type'],
          en: 'Which color a token type gets is set in a **style**. So you do not have to leave the language editor while building, it has a quick way to change the colors: click **Colors** above the preview and change the color of `{type}`.\n\nThe quick colors only cover the basics. For everything else there is a separate **style editor**: colors for single states and rules, and more styles for the same language. You open it with **Open in style editor** at the bottom of the colors panel.',
          de: 'Welche Farbe ein Token-Typ bekommt, legt ein **Stil** fest. Damit du beim Bauen den Spracheditor nicht verlassen musst, gibt es hier einen schnellen Weg, die Farben zu ändern: Klicke über der Vorschau auf **Farben** und ändere die Farbe von `{type}`.\n\nDie schnellen Farben decken nur das Wichtigste ab. Für alles Weitere gibt es einen eigenen **Stil-Editor**: Farben für einzelne Zustände und Regeln und weitere Stile für dieselbe Sprache. Du öffnest ihn mit **Im Stil-Editor öffnen** unten im Farben-Panel.'
        },
      },

      debug: {

        title: {
          en: 'The debugger',
          de: 'Der Debugger'
        },

        text: {
          en: 'Switch the preview to **Debug**. The debugger goes through the code step by step and shows for each step which rules were tried and what happened. This helps you find out why something does not get the color you expect.',
          de: 'Schalte die Vorschau auf **Debug**. Der Debugger geht den Code Schritt für Schritt durch und zeigt bei jedem Schritt, welche Regeln ausprobiert wurden und was passiert ist. So findest du heraus, warum etwas nicht die erwartete Farbe hat.'
        },
      },

      debugDetails: {

        title: {
          en: 'Step through the code',
          de: 'Schritt für Schritt durch den Code'
        },

        text: {
          en: 'Go on with **F10** or the buttons of the step bar. Below you see the rules that were tried, the result and the column **Stack & symbols**: the stack of states and the names DocForge remembered in each state.\n\nWatch `year`: it is remembered in `funcParams`, still known in `funcBody` after the set, and gone after `cnuf`.',
          de: 'Gehe mit **F10** oder den Knöpfen der Schrittleiste weiter. Darunter siehst du die ausprobierten Regeln, das Ergebnis und die Spalte **Stack & Symbole**: den Stack der Zustände und die Namen, die sich DocForge in jedem Zustand gemerkt hat.\n\nAchte auf `year`: Es wird in `funcParams` gemerkt, ist nach dem set in `funcBody` noch bekannt und nach `cnuf` verschwunden.'
        },
      },

      finish: {

        title: {
          en: 'Done',
          de: 'Geschafft'
        },

        text: {
          vars: ['name'],
          en: 'Your language works. In short:\n• one state for each part of the code\n• push: go in and come back later, set: go on to the next part, pop: go back\n• `\\b` around keywords, so only whole words are found\n• add shared rules with an include to every state that needs them\n• the first rule that fits wins, so the order matters\n• with the scope `state` a symbol is only known as long as its part of the code is open\n• predefined symbols for names that are never declared, e.g. built-in functions\n• quick colors in the preview, everything else in the style editor\n\nYou can start this tutorial again from the **Help** menu in the title bar. Keep the language **{name}** to try things out, or delete it now together with its style.',
          de: 'Deine Sprache funktioniert. Kurz zusammengefasst:\n• ein Zustand pro Teil des Codes\n• push: hineingehen und später zurückkommen, set: zum nächsten Teil weitergehen, pop: zurückgehen\n• `\\b` um Schlüsselwörter, damit nur ganze Wörter gefunden werden\n• gemeinsame Regeln per Include in jeden Zustand einbinden, der sie braucht\n• die erste passende Regel gewinnt, die Reihenfolge zählt also\n• mit der Gültigkeit `Zustand` ist ein Symbol nur bekannt, solange sein Teil des Codes offen ist\n• vordefinierte Symbole für Namen, die nie deklariert werden, z. B. eingebaute Funktionen\n• schnelle Farben in der Vorschau, alles Weitere im Stil-Editor\n\nDu kannst dieses Tutorial jederzeit über das **Hilfe**-Menü in der Titelleiste neu starten. Behalte die Sprache **{name}** zum Ausprobieren oder lösche sie jetzt mitsamt ihrem Stil.'
        },

        keep: {
          en: 'Keep language',
          de: 'Sprache behalten'
        },

        delete: {
          en: 'Delete language',
          de: 'Sprache löschen'
        },
      },
    },
  },

  docEditor: {

    title: {
      en: 'Doc editor tutorial',
      de: 'Tutorial: Doc-Editor'
    },

    tabName: {
      en: 'Tutorial',
      de: 'Tutorial'
    },

    linkName: {
      en: 'Port',
      de: 'Port'
    },

    undoCreate: {
      en: 'Create tutorial tab',
      de: 'Tutorial-Tab anlegen'
    },

    undoDelete: {
      en: 'Delete tutorial tab',
      de: 'Tutorial-Tab löschen'
    },

    undoApply: {
      vars: ['step'],
      en: 'Tutorial: {step}',
      de: 'Tutorial: {step}'
    },

    names: {

      welcome: {
        en: 'Welcome',
        de: 'Willkommen'
      },

      config: {
        en: 'Configuration',
        de: 'Konfiguration'
      },

      options: {
        en: 'Options',
        de: 'Optionen'
      },

      installation: {
        en: 'Installation',
        de: 'Installation'
      },

      windows: {
        en: 'Windows',
        de: 'Windows'
      },
    },

    // Markdown of the example entries (the anchor step looks for the line "## Port")
    content: {

      welcome: {
        en: '# Welcome\n\nThis is the documentation of a small example server. You extend it in this tutorial.\n',
        de: '# Willkommen\n\nDas ist die Dokumentation eines kleinen Beispiel-Servers. In diesem Tutorial baust du sie aus.\n'
      },

      config: {
        en: '# Configuration\n\nThe server reads its settings from the file `config.json`.\n',
        de: '# Konfiguration\n\nDer Server liest seine Einstellungen aus der Datei `config.json`.\n'
      },

      options: {
        en: '# Options\n\n## Port\n\nThe server runs on port `8080` by default.\n\n## Log level\n\nPossible values: `info`, `warn`, `error`.\n',
        de: '# Optionen\n\n## Port\n\nDer Server läuft standardmäßig auf Port `8080`.\n\n## Log-Level\n\nMögliche Werte: `info`, `warn`, `error`.\n'
      },

      installation: {
        en: '## Requirements\n\n- **Node.js** 20 or newer\n- Git',
        de: '## Voraussetzungen\n\n- **Node.js** 20 oder neuer\n- Git'
      },

      useLink: {
        vars: ['slug'],
        en: 'You can change the port under [[{slug}]].',
        de: 'Den Port kannst du unter [[{slug}]] ändern.'
      },

      internal: {
        en: 'Only for the team: the test server runs on port `9090`.',
        de: 'Nur für das Team: Der Testserver läuft auf Port `9090`.'
      },
    },

    guard: {

      text: {
        vars: ['name'],
        en: 'The tutorial continues in the tab **{name}**.',
        de: 'Das Tutorial geht im Tab **{name}** weiter.'
      },

      action: {
        vars: ['name'],
        en: 'Open {name}',
        de: '{name} öffnen'
      },

      missing: {
        vars: ['name'],
        en: 'The tab **{name}** of the tutorial was deleted.',
        de: 'Der Tab **{name}** des Tutorials wurde gelöscht.'
      },

      create: {
        en: 'Create it again',
        de: 'Neu anlegen'
      },
    },

    check: {

      open: {
        vars: ['name'],
        en: '**{name}** open',
        de: '**{name}** geöffnet'
      },

      entry: {
        vars: ['name'],
        en: 'Entry **{name}** created',
        de: 'Eintrag **{name}** angelegt'
      },

      heading: {
        en: 'A heading `##`',
        de: 'Eine Überschrift `##`'
      },

      list: {
        en: 'A list',
        de: 'Eine Liste'
      },

      bold: {
        en: 'Bold text',
        de: 'Fetter Text'
      },

      previewMode: {
        en: 'Only the preview shown',
        de: 'Nur die Vorschau gezeigt'
      },

      splitMode: {
        en: 'Back to the split view',
        de: 'Zurück zur geteilten Ansicht'
      },

      child: {
        vars: ['name', 'parent'],
        en: '**{name}** below **{parent}**',
        de: '**{name}** unter **{parent}**'
      },

      moved: {
        vars: ['name', 'parent'],
        en: '**{name}** is inside **{parent}**',
        de: '**{name}** liegt in **{parent}**'
      },

      type: {
        vars: ['name', 'type'],
        en: '**{name}** has the type **{type}**',
        de: '**{name}** hat den Typ **{type}**'
      },

      linkHere: {
        vars: ['slug', 'name'],
        en: 'Link `{slug}` to an anchor in **{name}**',
        de: 'Link `{slug}` auf einen Anker in **{name}**'
      },

      usage: {
        vars: ['slug'],
        en: '`[[{slug}]]` used',
        de: '`[[{slug}]]` verwendet'
      },

      tag: {
        vars: ['tag'],
        en: 'Tag `{tag}` in the project settings',
        de: 'Tag `{tag}` in den Projekteinstellungen'
      },

      marked: {
        vars: ['tag'],
        en: 'Text marked with `{tag}`',
        de: 'Text mit `{tag}` markiert'
      },

      filtered: {
        vars: ['tag'],
        en: 'Preview filtered without `{tag}`',
        de: 'Vorschau ohne `{tag}` gefiltert'
      },

      filterReset: {
        en: 'Everything shown again',
        de: 'Wieder alles angezeigt'
      },

      exportOpened: {
        en: 'Export window opened',
        de: 'Export-Fenster geöffnet'
      },

      exportClosed: {
        en: 'Closed again',
        de: 'Wieder geschlossen'
      },
    },

    steps: {

      intro: {

        title: {
          en: 'Welcome to the doc editor',
          de: 'Willkommen im Doc-Editor'
        },

        text: {
          vars: ['tab'],
          en: 'This is where you write your documentation. This tutorial shows the most important parts: entries and their structure, writing with the toolbar, links between entries and tags for different versions of an export.\n\nIt works in a new tab **{tab}** with three example entries, so your own content stays untouched. At the end you can delete the tab again.\n\nYou do most steps yourself. If you get stuck, **Do it for me** does the step for you.',
          de: 'Hier schreibst du deine Dokumentation. Dieses Tutorial zeigt das Wichtigste: Einträge und ihre Struktur, Schreiben mit der Werkzeugleiste, Links zwischen Einträgen und Tags für verschiedene Fassungen eines Exports.\n\nEs arbeitet in einem neuen Tab **{tab}** mit drei Beispiel-Einträgen, dein eigener Inhalt bleibt unberührt. Am Ende kannst du den Tab wieder löschen.\n\nDie meisten Schritte machst du selbst. Kommst du nicht weiter, erledigt **Für mich erledigen** den Schritt für dich.'
        },

        next: {
          en: 'Start',
          de: 'Starten'
        },
      },

      tabs: {

        title: {
          en: 'Tabs',
          de: 'Tabs'
        },

        text: {
          vars: ['tab'],
          en: 'A project is split into **tabs**, e.g. one for the user guide and one for the developer docs. Every tab has its own entries. Here you switch the tab, ☰ opens the tab manager: there you create, rename, sort and delete tabs.\n\nThe tutorial now works in the tab **{tab}**.',
          de: 'Ein Projekt ist in **Tabs** aufgeteilt, z. B. einer für das Handbuch und einer für die Entwickler-Doku. Jeder Tab hat eigene Einträge. Hier wechselst du den Tab, ☰ öffnet die Tab-Verwaltung: Dort legst du Tabs an, benennst sie um, sortierst und löschst sie.\n\nDas Tutorial arbeitet jetzt im Tab **{tab}**.'
        },
      },

      tree: {

        title: {
          en: 'The entries',
          de: 'Die Einträge'
        },

        text: {
          en: 'Every **entry** is a page written in Markdown. Entries can have child entries, so they form a tree. A click opens an entry, **⋯** or a right click opens its menu: add a child entry, rename, settings, copy, delete and more. Hold **Shift** to see the most important actions right in the row.\n\nThe search field above filters the tree by name.',
          de: 'Jeder **Eintrag** ist eine Seite in Markdown. Einträge können Untereinträge haben, so entsteht ein Baum. Ein Klick öffnet einen Eintrag, **⋯** oder ein Rechtsklick öffnet sein Menü: Untereintrag hinzufügen, umbenennen, Einstellungen, kopieren, löschen und mehr. Hältst du **Umschalt** gedrückt, siehst du die wichtigsten Aktionen direkt in der Zeile.\n\nDas Suchfeld darüber filtert den Baum nach Namen.'
        },
      },

      create: {

        title: {
          en: 'Create an entry',
          de: 'Einen Eintrag anlegen'
        },

        text: {
          vars: ['installation'],
          en: 'Click **+** and create an entry named **{installation}**. In the window you can also choose where it goes and which type it gets. The defaults are fine for now.',
          de: 'Klicke auf **+** und lege einen Eintrag namens **{installation}** an. Im Fenster kannst du auch wählen, wo er hinkommt und welchen Typ er bekommt. Für jetzt passen die Vorgaben.'
        },
      },

      write: {

        title: {
          en: 'Write',
          de: 'Schreiben'
        },

        text: {
          vars: ['installation'],
          en: 'Write in **{installation}**. The text is Markdown: `##` starts a heading, `-` a list item, `**text**` makes text bold.\n\nYou do not have to remember this: the buttons of the toolbar insert it for you. Select text or put the cursor in a line and click e.g. **H2**, **B** or the list button. The preview on the right updates while you type.',
          de: 'Schreibe in **{installation}**. Der Text ist Markdown: `##` beginnt eine Überschrift, `-` einen Listenpunkt, `**Text**` macht Text fett.\n\nDas musst du dir nicht merken: Die Knöpfe der Werkzeugleiste fügen es für dich ein. Markiere Text oder setze den Cursor in eine Zeile und klicke z. B. auf **H2**, **B** oder den Listen-Knopf. Die Vorschau rechts aktualisiert sich beim Tippen.'
        },
      },

      modes: {

        title: {
          en: 'Views',
          de: 'Ansichten'
        },

        text: {
          en: 'On the right of the toolbar you choose the view: editor and preview side by side, only the editor or only the preview. Show **only the preview** once, then go back to the **split view**.',
          de: 'Rechts in der Werkzeugleiste wählst du die Ansicht: Editor und Vorschau nebeneinander, nur den Editor oder nur die Vorschau. Zeige einmal **nur die Vorschau** und wechsle dann zurück zur **geteilten Ansicht**.'
        },
      },

      child: {

        title: {
          en: 'Child entries',
          de: 'Untereinträge'
        },

        text: {
          vars: ['installation', 'windows', 'addChild'],
          en: 'Create the entry **{windows}** below **{installation}**: open the menu of **{installation}** with **⋯** or a right click and choose **{addChild}**.',
          de: 'Lege den Eintrag **{windows}** unter **{installation}** an: Öffne das Menü von **{installation}** mit **⋯** oder einem Rechtsklick und wähle **{addChild}**.'
        },
      },

      drag: {

        title: {
          en: 'Drag & drop',
          de: 'Ziehen und ablegen'
        },

        text: {
          vars: ['options', 'config'],
          en: 'You move entries with the mouse. Drag **{options}** onto **{config}**: dropped in the middle of a row it becomes a child entry, at the top or bottom edge it goes above or below.',
          de: 'Einträge verschiebst du mit der Maus. Ziehe **{options}** auf **{config}**: Lässt du es in der Mitte einer Zeile los, wird es ein Untereintrag, am oberen oder unteren Rand landet es davor oder dahinter.'
        },
      },

      type: {

        title: {
          en: 'Entry types',
          de: 'Eintragstypen'
        },

        text: {
          vars: ['config', 'page', 'merged', 'folder', 'settings'],
          en: 'The type of an entry decides how it shows up in the export. A **{page}** is a page of its own. With **{merged}** the child entries are added to the page as sections. A **{folder}** only groups its child entries, its own text is not exported.\n\nOpen the **{settings}** of **{config}** (menu **⋯**) and set the type to **{merged}**. The tree marks merged entries with an icon.',
          de: 'Der Typ eines Eintrags bestimmt, wie er im Export erscheint. Eine **{page}** ist eine eigene Seite. Bei **{merged}** werden die Untereinträge als Abschnitte an die Seite angehängt. Ein **{folder}** gruppiert nur seine Untereinträge, sein eigener Text wird nicht exportiert.\n\nÖffne die **{settings}** von **{config}** (Menü **⋯**) und stelle den Typ auf **{merged}**. Der Baum zeigt zusammengeführte Einträge mit einem Symbol.'
        },
      },

      linkHere: {

        title: {
          en: 'Link to a place',
          de: 'Auf eine Stelle verlinken'
        },

        text: {
          vars: ['options', 'slug', 'linkHere'],
          en: 'Links between entries use a short name, the **slug**. If an entry is renamed or moved, its links keep working.\n\nOpen **{options}**, put the cursor at the end of the line `## Port` and click **{linkHere}** in the toolbar. Enter the name `Port`: slug and anchor become `{slug}`. DocForge inserts the anchor `{#{slug}}` at the cursor.',
          de: 'Links zwischen Einträgen nutzen einen kurzen Namen, den **Slug**. Wird ein Eintrag umbenannt oder verschoben, funktionieren seine Links weiter.\n\nÖffne **{options}**, setze den Cursor ans Ende der Zeile `## Port` und klicke in der Werkzeugleiste auf **{linkHere}**. Gib als Namen `Port` ein: Slug und Anker werden zu `{slug}`. DocForge fügt den Anker `{#{slug}}` am Cursor ein.'
        },
      },

      useLink: {

        title: {
          en: 'Use the link',
          de: 'Den Link verwenden'
        },

        text: {
          vars: ['installation', 'slug'],
          en: 'Open **{installation}** and write `[[{slug}]]` somewhere in the text. After `[[` a list of all links appears. In the preview it becomes a link, a click on it opens the target.\n\nWith `[[{slug}|text]]` the link shows your own text.',
          de: 'Öffne **{installation}** und schreibe irgendwo in den Text `[[{slug}]]`. Nach `[[` erscheint eine Liste aller Links. In der Vorschau wird daraus ein Link, ein Klick darauf öffnet das Ziel.\n\nMit `[[{slug}|Text]]` zeigt der Link deinen eigenen Text.'
        },
      },

      backlinks: {

        title: {
          en: 'Links at a glance',
          de: 'Links im Überblick'
        },

        text: {
          en: 'On the right under **Contents** you see the headings of the open entry. If other entries link to it, they are listed below under **Linked from**.\n\nThe tab **Links** lists all links of the project and shows broken ones, e.g. when a target was deleted. **Search** searches the text of all entries.',
          de: 'Rechts unter **Inhalt** siehst du die Überschriften des geöffneten Eintrags. Verlinken andere Einträge auf ihn, stehen sie darunter bei **Verlinkt von**.\n\nDer Tab **Links** zeigt alle Links des Projekts und markiert defekte, z. B. wenn ein Ziel gelöscht wurde. **Suche** durchsucht den Text aller Einträge.'
        },
      },

      tag: {

        title: {
          en: 'Tags',
          de: 'Tags'
        },

        text: {
          vars: ['tag'],
          en: 'With **tags** you make different versions of one documentation, e.g. one for customers and one for the team. First add the tag `{tag}` to the list: **Edit** › **Project Settings**, section **Tags**, then save.\n\nThe list is optional, but with it DocForge marks typos in tag names.',
          de: 'Mit **Tags** machst du verschiedene Fassungen einer Dokumentation, z. B. eine für Kunden und eine fürs Team. Lege zuerst den Tag `{tag}` in der Liste an: **Bearbeiten** › **Projekteinstellungen**, Bereich **Tags**, dann speichern.\n\nDie Liste ist optional, aber mit ihr markiert DocForge Tippfehler in Tag-Namen.'
        },
      },

      mark: {

        title: {
          en: 'Mark text',
          de: 'Text markieren'
        },

        text: {
          vars: ['installation', 'tag'],
          en: 'In **{installation}**, put `<!-- tag: {tag} -->` before a sentence and `<!-- /tag -->` after it. The marked text is only part of an export that includes the tag `{tag}`.\n\nWhole entries get a tag condition in their settings instead.',
          de: 'Setze in **{installation}** `<!-- tag: {tag} -->` vor einen Satz und `<!-- /tag -->` dahinter. Der markierte Text ist nur in einem Export enthalten, der den Tag `{tag}` einschließt.\n\nGanze Einträge bekommen stattdessen eine Tag-Bedingung in ihren Einstellungen.'
        },
      },

      filter: {

        title: {
          en: 'Preview filter',
          de: 'Vorschau-Filter'
        },

        text: {
          vars: ['tag'],
          en: 'The eye button above the preview shows what an export with certain tags contains. Open it, choose **Selected tags** and leave `{tag}` unselected: the marked text disappears from the preview. Then choose **Everything (unfiltered)** again.',
          de: 'Der Augen-Knopf über der Vorschau zeigt, was ein Export mit bestimmten Tags enthält. Öffne ihn, wähle **Ausgewählte Tags** und lass `{tag}` abgewählt: Der markierte Text verschwindet aus der Vorschau. Wähle danach wieder **Alles (ungefiltert)**.'
        },
      },

      export: {

        title: {
          en: 'Export',
          de: 'Exportieren'
        },

        text: {
          en: 'Open **File** › **Export**. There you choose the format, e.g. HTML or PDF, what is exported (the project, one tab or one entry) and which tags are included. You can save these settings as an **export profile**. The preview in the window shows the result.\n\nClose the window again for now.',
          de: 'Öffne **Datei** › **Exportieren**. Dort wählst du das Format, z. B. HTML oder PDF, was exportiert wird (das Projekt, ein Tab oder ein Eintrag) und welche Tags dabei sind. Diese Einstellungen kannst du als **Export-Profil** speichern. Die Vorschau im Fenster zeigt das Ergebnis.\n\nSchließe das Fenster für jetzt wieder.'
        },
      },

      finish: {

        title: {
          en: 'Done',
          de: 'Geschafft'
        },

        text: {
          vars: ['tab'],
          en: 'You know the basics now. A few more tips:\n• the quick search in the title bar finds entries and tabs\n• entries can be copied, cut and pasted with their menu or the usual shortcuts\n• **Edit** › **Undo** undoes every change, also the ones of this tutorial\n\nYou can start this tutorial again from the **Help** menu. Keep the tab **{tab}** to try things out, or delete it now together with its link.',
          de: 'Jetzt kennst du das Wichtigste. Noch ein paar Tipps:\n• die Schnellsuche in der Titelleiste findet Einträge und Tabs\n• Einträge kopierst, schneidest und fügst du über ihr Menü oder die üblichen Tastenkürzel ein\n• **Bearbeiten** › **Rückgängig** macht jede Änderung rückgängig, auch die dieses Tutorials\n\nDu kannst dieses Tutorial jederzeit über das **Hilfe**-Menü neu starten. Behalte den Tab **{tab}** zum Ausprobieren oder lösche ihn jetzt mitsamt seinem Link.'
        },

        keep: {
          en: 'Keep tab',
          de: 'Tab behalten'
        },

        delete: {
          en: 'Delete tab',
          de: 'Tab löschen'
        },
      },
    },
  },

  projectHub: {

    title: {
      en: 'Project hub tutorial',
      de: 'Tutorial: Project Hub'
    },

    check: {

      createOpened: {
        en: 'Window opened',
        de: 'Fenster geöffnet'
      },

      createClosed: {
        en: 'Window closed again',
        de: 'Fenster wieder geschlossen'
      },

      searched: {
        en: 'Search text entered',
        de: 'Suchtext eingegeben'
      },

      searchCleared: {
        en: 'Search field cleared again',
        de: 'Suchfeld wieder geleert'
      },
    },

    steps: {

      intro: {

        title: {
          en: 'Welcome to DocForge',
          de: 'Willkommen bei DocForge'
        },

        text: {
          en: 'This is the **project hub**, the start page of DocForge. From here you create new projects and open the ones you worked on.\n\nThis short tutorial shows you around. Some steps you do yourself; if you get stuck, **Do it for me** does the step for you.',
          de: 'Das ist der **Project Hub**, die Startseite von DocForge. Hier legst du neue Projekte an und öffnest die, an denen du gearbeitet hast.\n\nDieses kurze Tutorial zeigt dir alles. Einige Schritte machst du selbst. Kommst du nicht weiter, erledigt **Für mich erledigen** den Schritt für dich.'
        },

        next: {
          en: 'Start',
          de: 'Starten'
        },
      },

      templates: {

        title: {
          en: 'Templates',
          de: 'Vorlagen'
        },

        text: {
          vars: ['startNew', 'createTemplate'],
          en: 'Under **{startNew}** you find the templates a new project starts from: an empty project or a prepared example.\n\nYou can also make your own templates from a project, e.g. with **{createTemplate}** on a recent project. Your own templates can be renamed and deleted with **⋯** or a right click.\n\nA click on the header folds a section in or out.',
          de: 'Unter **{startNew}** findest du die Vorlagen, mit denen ein neues Projekt beginnt: ein leeres Projekt oder ein vorbereitetes Beispiel.\n\nDu kannst aus einem Projekt auch eigene Vorlagen machen, z. B. mit **{createTemplate}** bei einem zuletzt geöffneten Projekt. Eigene Vorlagen benennst du über **⋯** oder einen Rechtsklick um oder löschst sie.\n\nEin Klick auf die Überschrift klappt einen Bereich ein oder aus.'
        },
      },

      create: {

        title: {
          en: 'Create a project',
          de: 'Ein Projekt anlegen'
        },

        text: {
          en: 'Click a template. A window opens where you name the project and choose where it is saved: as a single **file** or as a **folder** with one Markdown file per entry, e.g. to keep it in Git.\n\nTake a look and close the window again for now.',
          de: 'Klicke auf eine Vorlage. Es öffnet sich ein Fenster, in dem du das Projekt benennst und wählst, wo es gespeichert wird: als einzelne **Datei** oder als **Ordner** mit einer Markdown-Datei pro Eintrag, z. B. um es in Git zu verwalten.\n\nSieh es dir an und schließe das Fenster für jetzt wieder.'
        },

        textWeb: {
          en: 'Click a template. A window opens where you name the new project. In the browser, projects are kept in the app; to save one as a file, export it.\n\nTake a look and close the window again for now.',
          de: 'Klicke auf eine Vorlage. Es öffnet sich ein Fenster, in dem du das neue Projekt benennst. Im Browser bleiben Projekte in der App; um eines als Datei zu sichern, exportierst du es.\n\nSieh es dir an und schließe das Fenster für jetzt wieder.'
        },
      },

      recent: {

        title: {
          en: 'Recent projects',
          de: 'Zuletzt geöffnete Projekte'
        },

        text: {
          vars: ['recent', 'rename', 'reveal', 'createTemplate', 'remove'],
          en: 'Under **{recent}** you find every project you created, opened or imported, the latest first. A click opens it.\n\n**⋯** or a right click opens its menu: **{rename}**, **{reveal}**, **{createTemplate}** and **{remove}**. Removing takes it off the list; the file can be moved to the recycle bin as well.',
          de: 'Unter **{recent}** findest du jedes Projekt, das du angelegt, geöffnet oder importiert hast, das neueste zuerst. Ein Klick öffnet es.\n\n**⋯** oder ein Rechtsklick öffnet sein Menü: **{rename}**, **{reveal}**, **{createTemplate}** und **{remove}**. Entfernen nimmt es von der Liste, die Datei kann dabei auch in den Papierkorb wandern.'
        },
      },

      recentWeb: {

        text: {
          vars: ['recent', 'rename', 'createTemplate', 'remove'],
          en: 'Under **{recent}** you find every project you created, opened or imported, the latest first. A click opens it.\n\n**⋯** or a right click opens its menu: **{rename}**, **{createTemplate}** and **{remove}**. Removing takes it off the list.',
          de: 'Unter **{recent}** findest du jedes Projekt, das du angelegt, geöffnet oder importiert hast, das neueste zuerst. Ein Klick öffnet es.\n\n**⋯** oder ein Rechtsklick öffnet sein Menü: **{rename}**, **{createTemplate}** und **{remove}**. Entfernen nimmt es von der Liste.'
        },
      },

      search: {

        title: {
          en: 'Search',
          de: 'Suchen'
        },

        text: {
          en: 'The search field filters templates and recent projects at the same time. Type something, then clear the field again.',
          de: 'Das Suchfeld filtert Vorlagen und zuletzt geöffnete Projekte zugleich. Tippe etwas ein und leere das Feld danach wieder.'
        },
      },

      import: {

        title: {
          en: 'Import',
          de: 'Importieren'
        },

        text: {
          vars: ['import'],
          en: '**{import}** brings in an existing DocForge project, e.g. one you got from someone else. It then shows up under the recent projects.',
          de: '**{import}** holt ein vorhandenes DocForge-Projekt herein, z. B. eines, das du von jemand anderem bekommen hast. Danach steht es bei den zuletzt geöffneten Projekten.'
        },
      },

      finish: {

        title: {
          en: 'Done',
          de: 'Geschafft'
        },

        text: {
          en: 'That is the project hub. A few more tips:\n• **File** › **Preferences** sets the language, the look of the app and more\n• the logo in the title bar always brings you back here\n• the other parts of the app have their own tutorial, it starts the first time you open them\n\nYou can start this tutorial again from the **Help** menu. Ready for your first project?',
          de: 'Das ist der Project Hub. Noch ein paar Tipps:\n• **Datei** › **Einstellungen** legt die Sprache, das Aussehen der App und mehr fest\n• das Logo in der Titelleiste bringt dich immer hierher zurück\n• die anderen Bereiche der App haben ein eigenes Tutorial, es startet beim ersten Öffnen\n\nDu kannst dieses Tutorial jederzeit über das **Hilfe**-Menü neu starten. Bereit für dein erstes Projekt?'
        },

        create: {
          en: 'Create project',
          de: 'Projekt erstellen'
        },
      },
    },
  },

  appearanceManager: {

    title: {
      en: 'Appearance manager tutorial',
      de: 'Tutorial: Darstellung'
    },

    undoRestore: {
      en: 'Tutorial: previous theme',
      de: 'Tutorial: vorheriges Theme'
    },

    guard: {

      text: {
        en: 'The tutorial continues with every section shown.',
        de: 'Das Tutorial geht weiter, wenn alle Bereiche angezeigt werden.'
      },

      action: {
        vars: ['all'],
        en: 'Show {all}',
        de: '{all} anzeigen'
      },
    },

    check: {

      showDoc: {
        en: 'Only doc themes shown',
        de: 'Nur Doc-Themes angezeigt'
      },

      showAll: {
        en: 'Everything shown again',
        de: 'Wieder alles angezeigt'
      },

      themeUsed: {
        en: 'Another theme in use',
        de: 'Anderes Theme in Verwendung'
      },
    },

    steps: {

      intro: {

        title: {
          en: 'Welcome to the appearance manager',
          de: 'Willkommen in der Darstellung'
        },

        text: {
          en: 'Here you decide how your project looks: the **doc theme** sets the colors and fonts of the preview and the export, **languages** define how code blocks are highlighted, and **styles** set the colors of a language.\n\nEverything here belongs to the open project. This tutorial shows you around; if you get stuck, **Do it for me** does a step for you.',
          de: 'Hier legst du fest, wie dein Projekt aussieht: Das **Doc-Theme** bestimmt Farben und Schriften der Vorschau und des Exports, **Sprachen** legen fest, wie Codeblöcke hervorgehoben werden, und **Stile** bestimmen die Farben einer Sprache.\n\nAlles hier gehört zum geöffneten Projekt. Dieses Tutorial zeigt dir alles. Kommst du nicht weiter, erledigt **Für mich erledigen** einen Schritt für dich.'
        },

        next: {
          en: 'Start',
          de: 'Starten'
        },
      },

      sections: {

        title: {
          en: 'Sections',
          de: 'Bereiche'
        },

        text: {
          vars: ['all', 'doc'],
          en: 'The bar on the left shows all sections at once or only one of them. Click **{doc}** to see only the doc themes, then **{all}** to see everything again.',
          de: 'Die Leiste links zeigt alle Bereiche auf einmal oder nur einen davon. Klicke auf **{doc}**, um nur die Doc-Themes zu sehen, und danach auf **{all}**, um wieder alles zu sehen.'
        },
      },

      themes: {

        title: {
          en: 'Doc themes',
          de: 'Doc-Themes'
        },

        text: {
          vars: ['duplicate'],
          en: 'Each card shows the main colors of a theme. Built-in themes can\'t be changed: **{duplicate}** one with **⋯** or a right click to get your own copy.\n\nA click on one of your own themes opens it in the theme editor. There you change colors, fonts and spacing with a live preview.',
          de: 'Jede Karte zeigt die wichtigsten Farben eines Themes. Eingebaute Themes lassen sich nicht ändern: Mit **{duplicate}** über **⋯** oder einen Rechtsklick bekommst du eine eigene Kopie.\n\nEin Klick auf eines deiner eigenen Themes öffnet es im Theme-Editor. Dort änderst du Farben, Schriften und Abstände mit Live-Vorschau.'
        },
      },

      useTheme: {

        title: {
          en: 'Use a theme',
          de: 'Ein Theme verwenden'
        },

        text: {
          vars: ['useTheme'],
          en: 'The active theme is marked on its card. Click **{useTheme}** on another card: the preview and the export of the project use it from now on.\n\nAt the end of the tutorial you can go back to your previous theme.',
          de: 'Das aktive Theme ist auf seiner Karte markiert. Klicke auf einer anderen Karte auf **{useTheme}**: Vorschau und Export des Projekts verwenden ab jetzt dieses Theme.\n\nAm Ende des Tutorials kannst du zu deinem vorherigen Theme zurückkehren.'
        },
      },

      languages: {

        title: {
          en: 'Languages',
          de: 'Sprachen'
        },

        text: {
          vars: ['duplicate', 'manageStyles'],
          en: 'A language decides how a code block is highlighted, e.g. one tagged `cpp`. Each card shows a short example.\n\nBuilt-in languages can\'t be changed, but **{duplicate}** gives you a copy to adapt. A click on your own language opens the language editor. **{manageStyles}** in the **⋯** menu lists the color styles of a language.',
          de: 'Eine Sprache bestimmt, wie ein Codeblock hervorgehoben wird, z. B. einer mit `cpp`. Jede Karte zeigt ein kurzes Beispiel.\n\nEingebaute Sprachen lassen sich nicht ändern, aber **{duplicate}** gibt dir eine Kopie zum Anpassen. Ein Klick auf deine eigene Sprache öffnet den Spracheditor. **{manageStyles}** im **⋯**-Menü listet die Farbstile einer Sprache.'
        },
      },

      styles: {

        title: {
          en: 'Styles',
          de: 'Stile'
        },

        text: {
          en: 'A style sets the colors of one language: keywords, strings, comments and so on. A language can have several styles.\n\nA click on your own style opens the style editor, where you change the colors with a live preview. Built-in styles can be duplicated like themes.',
          de: 'Ein Stil legt die Farben einer Sprache fest: Schlüsselwörter, Strings, Kommentare und so weiter. Eine Sprache kann mehrere Stile haben.\n\nEin Klick auf deinen eigenen Stil öffnet den Stil-Editor, dort änderst du die Farben mit Live-Vorschau. Eingebaute Stile lassen sich wie Themes duplizieren.'
        },
      },

      search: {

        title: {
          en: 'Search and sort',
          de: 'Suchen und Sortieren'
        },

        text: {
          en: 'The search field filters the cards of every section. The buttons next to it sort them: unsorted, newest first or from A to Z.',
          de: 'Das Suchfeld filtert die Karten aller Bereiche. Die Knöpfe daneben sortieren sie: unsortiert, neueste zuerst oder von A bis Z.'
        },
      },

      import: {

        title: {
          en: 'Share with other projects',
          de: 'Mit anderen Projekten teilen'
        },

        text: {
          vars: ['import', 'export'],
          en: 'Themes, languages and styles belong to one project. To use them in another one, save them with **{export}** in the **⋯** menu of a card and bring them in there with **{import}** in the header of the section.',
          de: 'Themes, Sprachen und Stile gehören zu einem Projekt. Um sie in einem anderen zu nutzen, speicherst du sie mit **{export}** im **⋯**-Menü einer Karte und holst sie dort mit **{import}** im Kopf des Bereichs herein.'
        },
      },

      finish: {

        title: {
          en: 'Done',
          de: 'Geschafft'
        },

        text: {
          en: 'That is the appearance manager. The theme editor, the language editor and the style editor each have their own tutorial, it starts the first time you open them.\n\nYou can start this tutorial again from the **Help** menu.',
          de: 'Das ist die Darstellung. Theme-Editor, Spracheditor und Stil-Editor haben jeweils ein eigenes Tutorial, es startet beim ersten Öffnen.\n\nDu kannst dieses Tutorial jederzeit über das **Hilfe**-Menü neu starten.'
        },

        keep: {
          en: 'Keep theme',
          de: 'Theme behalten'
        },

        restore: {
          en: 'Previous theme',
          de: 'Vorheriges Theme'
        },
      },
    },
  },

  themeEditor: {

    title: {
      en: 'Theme editor tutorial',
      de: 'Tutorial: Theme-Editor'
    },

    themeName: {
      en: 'Tutorial',
      de: 'Tutorial'
    },

    undoCreate: {
      en: 'Create tutorial theme',
      de: 'Tutorial-Theme anlegen'
    },

    guard: {

      text: {
        vars: ['name'],
        en: 'The tutorial continues in the theme **{name}**.',
        de: 'Das Tutorial geht im Theme **{name}** weiter.'
      },

      action: {
        vars: ['name'],
        en: 'Open {name}',
        de: '{name} öffnen'
      },

      missing: {
        vars: ['name'],
        en: 'The theme **{name}** of the tutorial was deleted.',
        de: 'Das Theme **{name}** des Tutorials wurde gelöscht.'
      },

      create: {
        en: 'Create it again',
        de: 'Neu anlegen'
      },
    },

    check: {

      color: {
        en: 'Accent color changed',
        de: 'Akzentfarbe geändert'
      },

      previewProject: {
        en: 'Own project shown',
        de: 'Eigenes Projekt angezeigt'
      },

      previewShowcase: {
        en: 'Showcase shown again',
        de: 'Wieder das Beispiel angezeigt'
      },

      searchOff: {
        en: 'Search switched off',
        de: 'Suche ausgeschaltet'
      },

      reset: {
        en: 'Accent color reset',
        de: 'Akzentfarbe zurückgesetzt'
      },
    },

    steps: {

      intro: {

        title: {
          en: 'Welcome to the theme editor',
          de: 'Willkommen im Theme-Editor'
        },

        text: {
          vars: ['name'],
          en: 'A doc theme sets how your documentation looks in the preview and the export: colors, fonts, the layout and the spacing.\n\nThis tutorial works in a new theme **{name}**, so the theme you opened stays untouched. At the end you can delete it again.\n\nYou do most steps yourself. If you get stuck, **Do it for me** does the step for you.',
          de: 'Ein Doc-Theme bestimmt, wie deine Dokumentation in der Vorschau und im Export aussieht: Farben, Schriften, Layout und Abstände.\n\nDieses Tutorial arbeitet in einem neuen Theme **{name}**, das Theme, das du geöffnet hast, bleibt unberührt. Am Ende kannst du es wieder löschen.\n\nDie meisten Schritte machst du selbst. Kommst du nicht weiter, erledigt **Für mich erledigen** den Schritt für dich.'
        },

        next: {
          en: 'Start',
          de: 'Starten'
        },
      },

      tabs: {

        title: {
          en: 'The settings',
          de: 'Die Einstellungen'
        },

        text: {
          vars: ['appearance', 'layout', 'spacing', 'mapping'],
          en: 'The settings are split into tabs: **{appearance}** for the colors, **{layout}** for the parts of the page and the fonts, **{spacing}** for line heights, gaps and padding, and **{mapping}** for the colors of code blocks.\n\nEvery change shows up in the preview on the right right away.',
          de: 'Die Einstellungen sind auf Tabs verteilt: **{appearance}** für die Farben, **{layout}** für die Teile der Seite und die Schriften, **{spacing}** für Zeilenhöhen, Lücken und Innenabstände und **{mapping}** für die Farben von Codeblöcken.\n\nJede Änderung zeigt sich sofort in der Vorschau rechts.'
        },
      },

      color: {

        title: {
          en: 'Change a color',
          de: 'Eine Farbe ändern'
        },

        text: {
          vars: ['appearance', 'accent'],
          en: 'In **{appearance}**, click the color next to **{accent}** and pick another one. The color picker also shows the other colors of the theme, so they are easy to reuse.\n\nWhile the mouse is over a color, the parts of the preview that use it blink.',
          de: 'Klicke in **{appearance}** auf die Farbe neben **{accent}** und wähle eine andere. Der Farbwähler zeigt auch die anderen Farben des Themes, so lassen sie sich leicht wiederverwenden.\n\nSolange die Maus über einer Farbe ist, blinken die Stellen der Vorschau, die sie verwenden.'
        },
      },

      preview: {

        title: {
          en: 'The preview',
          de: 'Die Vorschau'
        },

        text: {
          vars: ['showcase', 'project'],
          en: '**{showcase}** shows a page with every kind of content, so you see the whole theme. Click **{project}** to see the theme with your own documentation, then go back to **{showcase}**.',
          de: '**{showcase}** zeigt eine Seite mit jeder Art von Inhalt, so siehst du das ganze Theme. Klicke auf **{project}**, um das Theme mit deiner eigenen Dokumentation zu sehen, und danach wieder auf **{showcase}**.'
        },
      },

      search: {

        title: {
          en: 'Switch parts on and off',
          de: 'Teile ein- und ausschalten'
        },

        text: {
          vars: ['layout', 'search'],
          en: 'Open **{layout}** and switch off **{search}**: the exported documentation then has no search field, and the settings that belong to it are hidden.\n\nOther parts like the sidebar or the table of contents work the same way.',
          de: 'Öffne **{layout}** und schalte **{search}** aus: Die exportierte Dokumentation hat dann kein Suchfeld, und die zugehörigen Einstellungen werden ausgeblendet.\n\nAndere Teile wie die Seitenleiste oder das Inhaltsverzeichnis funktionieren genauso.'
        },
      },

      spacing: {

        title: {
          en: 'Spacing',
          de: 'Abstände'
        },

        text: {
          vars: ['spacing'],
          en: '**{spacing}** sets the line heights, the gaps between blocks and the padding, e.g. to make a page more compact.',
          de: '**{spacing}** legt Zeilenhöhen, Lücken zwischen Blöcken und Innenabstände fest, z. B. um eine Seite kompakter zu machen.'
        },
      },

      reset: {

        title: {
          en: 'Copy, paste and reset',
          de: 'Kopieren, einfügen und zurücksetzen'
        },

        text: {
          vars: ['appearance', 'accent', 'copy', 'paste', 'reset'],
          en: 'Right click a setting for **{copy}**, **{paste}** and **{reset}**: a copied color can be pasted into any other color field, also in another theme.\n\nIn **{appearance}**, right click **{accent}** and choose **{reset}** to get the default color back.',
          de: 'Ein Rechtsklick auf eine Einstellung bietet **{copy}**, **{paste}** und **{reset}**: Eine kopierte Farbe lässt sich in jedes andere Farbfeld einfügen, auch in einem anderen Theme.\n\nKlicke in **{appearance}** mit rechts auf **{accent}** und wähle **{reset}**, um die Standardfarbe zurückzubekommen.'
        },
      },

      mapping: {

        title: {
          en: 'Colors of code blocks',
          de: 'Farben von Codeblöcken'
        },

        text: {
          vars: ['mapping'],
          en: 'In **{mapping}** you choose for every language which style colors its code blocks in this theme, e.g. a light style for a light theme. A click on a language shows its styles, the preview shows its example code.',
          de: 'In **{mapping}** wählst du für jede Sprache, welcher Stil ihre Codeblöcke in diesem Theme einfärbt, z. B. einen hellen Stil für ein helles Theme. Ein Klick auf eine Sprache zeigt ihre Stile, die Vorschau zeigt ihren Beispielcode.'
        },
      },

      resetAll: {

        title: {
          en: 'Reset a tab',
          de: 'Einen Tab zurücksetzen'
        },

        text: {
          vars: ['reset'],
          en: '**{reset}** sets every value of the open tab back to its default, after asking first.',
          de: '**{reset}** setzt nach einer Rückfrage alle Werte des offenen Tabs auf ihren Standard zurück.'
        },
      },

      finish: {

        title: {
          en: 'Done',
          de: 'Geschafft'
        },

        text: {
          vars: ['name'],
          en: 'You know the theme editor now. To use a theme in your project, click **Use theme** on its card in the appearance manager. **Edit** › **Undo** undoes every change, also the ones of this tutorial.\n\nYou can start this tutorial again from the **Help** menu. Keep the theme **{name}** to try things out, or delete it now.',
          de: 'Jetzt kennst du den Theme-Editor. Um ein Theme im Projekt zu verwenden, klicke in der Darstellung auf seiner Karte auf **Theme verwenden**. **Bearbeiten** › **Rückgängig** macht jede Änderung rückgängig, auch die dieses Tutorials.\n\nDu kannst dieses Tutorial jederzeit über das **Hilfe**-Menü neu starten. Behalte das Theme **{name}** zum Ausprobieren oder lösche es jetzt.'
        },

        keep: {
          en: 'Keep theme',
          de: 'Theme behalten'
        },

        delete: {
          en: 'Delete theme',
          de: 'Theme löschen'
        },
      },
    },
  },

  languageStyleEditor: {

    title: {
      en: 'Style editor tutorial',
      de: 'Tutorial: Stil-Editor'
    },

    styleName: {
      en: 'Tutorial',
      de: 'Tutorial'
    },

    undoCreate: {
      en: 'Create tutorial style',
      de: 'Tutorial-Stil anlegen'
    },

    guard: {

      text: {
        vars: ['name'],
        en: 'The tutorial continues in the style **{name}**.',
        de: 'Das Tutorial geht im Stil **{name}** weiter.'
      },

      action: {
        vars: ['name'],
        en: 'Open {name}',
        de: '{name} öffnen'
      },

      missing: {
        vars: ['name'],
        en: 'The style **{name}** of the tutorial was deleted.',
        de: 'Der Stil **{name}** des Tutorials wurde gelöscht.'
      },

      create: {
        en: 'Create it again',
        de: 'Neu anlegen'
      },
    },

    check: {

      color: {
        vars: ['keyword'],
        en: 'Color of `{keyword}` changed',
        de: 'Farbe von `{keyword}` geändert'
      },

      bold: {
        vars: ['keyword'],
        en: '`{keyword}` is bold',
        de: '`{keyword}` ist fett'
      },

      picked: {
        en: 'Word in the preview clicked',
        de: 'Wort in der Vorschau angeklickt'
      },

      scoped: {
        en: 'Own color added',
        de: 'Eigene Farbe hinzugefügt'
      },
    },

    steps: {

      intro: {

        title: {
          en: 'Welcome to the style editor',
          de: 'Willkommen im Stil-Editor'
        },

        text: {
          vars: ['name'],
          en: 'A style sets the colors of one language in code blocks: keywords, strings, comments and so on.\n\nThis tutorial works in a copy **{name}** of the style you opened, so it stays untouched. At the end you can delete the copy again.\n\nYou do most steps yourself. If you get stuck, **Do it for me** does the step for you.',
          de: 'Ein Stil legt die Farben einer Sprache in Codeblöcken fest: Schlüsselwörter, Strings, Kommentare und so weiter.\n\nDieses Tutorial arbeitet in einer Kopie **{name}** des Stils, den du geöffnet hast, er bleibt unberührt. Am Ende kannst du die Kopie wieder löschen.\n\nDie meisten Schritte machst du selbst. Kommst du nicht weiter, erledigt **Für mich erledigen** den Schritt für dich.'
        },

        next: {
          en: 'Start',
          de: 'Starten'
        },
      },

      header: {

        title: {
          en: 'Name and background',
          de: 'Name und Hintergrund'
        },

        text: {
          vars: ['background'],
          en: 'At the top you rename the style and see its language. **{background}** chooses the doc theme whose code background the preview uses, or an own color to try the style on. The background is not saved with the style.',
          de: 'Oben benennst du den Stil um und siehst seine Sprache. **{background}** wählt das Doc-Theme, dessen Code-Hintergrund die Vorschau verwendet, oder eine eigene Farbe zum Ausprobieren. Der Hintergrund wird nicht mit dem Stil gespeichert.'
        },
      },

      types: {

        title: {
          en: 'Token types',
          de: 'Token-Typen'
        },

        text: {
          en: 'The list has one color per token type, the language decides which text gets which type. The types in the example come first, with how often they appear; the others are folded in below. The search field filters the list.',
          de: 'Die Liste hat eine Farbe pro Token-Typ, die Sprache bestimmt, welcher Text welchen Typ bekommt. Die Typen aus dem Beispiel stehen oben, mit ihrer Anzahl, die übrigen sind darunter eingeklappt. Das Suchfeld filtert die Liste.'
        },
      },

      color: {

        title: {
          en: 'Change a color',
          de: 'Eine Farbe ändern'
        },

        text: {
          vars: ['keyword'],
          en: 'Click the color in the row `{keyword}` and pick another one. The preview shows the new color right away.',
          de: 'Klicke auf die Farbe in der Zeile `{keyword}` und wähle eine andere. Die Vorschau zeigt die neue Farbe sofort.'
        },
      },

      bold: {

        title: {
          en: 'Bold, italic, underline',
          de: 'Fett, kursiv, unterstrichen'
        },

        text: {
          vars: ['keyword'],
          en: '**B**, **I** and **U** next to a type make it bold, italic or underlined. Make `{keyword}` bold.',
          de: '**B**, **I** und **U** neben einem Typ machen ihn fett, kursiv oder unterstrichen. Mach `{keyword}` fett.'
        },
      },

      pick: {

        title: {
          en: 'Click a word',
          de: 'Ein Wort anklicken'
        },

        text: {
          en: 'Click a word in the preview, e.g. a keyword: the list selects the color it has. A card shows its type, the state of the language it is in and the rule that found it.',
          de: 'Klicke ein Wort in der Vorschau an, z. B. ein Schlüsselwort: Die Liste wählt die Farbe aus, die es hat. Eine Karte zeigt seinen Typ, den Zustand der Sprache, in dem es steht, und die Regel, die es gefunden hat.'
        },
      },

      scoped: {

        title: {
          en: 'A color only here',
          de: 'Eine Farbe nur hier'
        },

        text: {
          en: 'The card of the clicked word can give it its own color: only for its type in this state, only for this rule, or with an own rule only for this word. The new color goes to the advanced area of the list.\n\nAdd one of them.',
          de: 'Die Karte des angeklickten Worts kann ihm eine eigene Farbe geben: nur für seinen Typ in diesem Zustand, nur für diese Regel oder mit einer eigenen Regel nur für dieses Wort. Die neue Farbe kommt in den erweiterten Bereich der Liste.\n\nFüge eine davon hinzu.'
        },
      },

      advanced: {

        title: {
          en: 'Advanced',
          de: 'Erweitert'
        },

        text: {
          vars: ['customRules'],
          en: 'Here are the colors for states and rules, and **{customRules}**: they find words or a regular expression, optionally only for one type or in one state, e.g. to color the control keywords of a built-in language differently. The arrows set which own rule is checked first.',
          de: 'Hier stehen die Farben für Zustände und Regeln sowie **{customRules}**: Sie finden Wörter oder einen regulären Ausdruck, auf Wunsch nur für einen Typ oder in einem Zustand, z. B. um die Steuer-Schlüsselwörter einer eingebauten Sprache anders einzufärben. Die Pfeile legen fest, welche eigene Regel zuerst geprüft wird.'
        },
      },

      text: {

        title: {
          en: 'Try your own code',
          de: 'Eigenen Code ausprobieren'
        },

        text: {
          vars: ['original'],
          en: 'Choose one of the examples of the language here, or type or paste your own code into the preview. Changes to the text are not saved, **{original}** shows the example again.',
          de: 'Hier wählst du eines der Beispiele der Sprache, oder du tippst oder fügst eigenen Code in die Vorschau ein. Änderungen am Text werden nicht gespeichert, **{original}** zeigt wieder das Beispiel.'
        },
      },

      finish: {

        title: {
          en: 'Done',
          de: 'Geschafft'
        },

        text: {
          vars: ['name'],
          en: 'You know the style editor now. Which style a code block uses is set per doc theme, in the theme editor under **Languages**. **Edit** › **Undo** undoes every change, also the ones of this tutorial.\n\nYou can start this tutorial again from the **Help** menu. Keep the style **{name}** to try things out, or delete it now.',
          de: 'Jetzt kennst du den Stil-Editor. Welchen Stil ein Codeblock verwendet, legst du pro Doc-Theme im Theme-Editor unter **Sprachen** fest. **Bearbeiten** › **Rückgängig** macht jede Änderung rückgängig, auch die dieses Tutorials.\n\nDu kannst dieses Tutorial jederzeit über das **Hilfe**-Menü neu starten. Behalte den Stil **{name}** zum Ausprobieren oder lösche ihn jetzt.'
        },

        keep: {
          en: 'Keep style',
          de: 'Stil behalten'
        },

        delete: {
          en: 'Delete style',
          de: 'Stil löschen'
        },
      },
    },
  },
};
