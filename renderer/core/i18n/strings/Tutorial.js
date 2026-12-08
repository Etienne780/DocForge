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
          en: 'Your language works. In short:\n• one state for each part of the code\n• push: go in and come back later, set: go on to the next part, pop: go back\n• `\\b` around keywords, so only whole words are found\n• add shared rules with an include to every state that needs them\n• the first rule that fits wins, so the order matters\n• with the scope `state` a symbol is only known as long as its part of the code is open\n• predefined symbols for names that are never declared, e.g. built-in functions\n• quick colors in the preview, everything else in the style editor\n\nYou can start this tutorial again from the **Help** menu in the title bar. Delete the language **{name}** under **Appearance** when you no longer need it.',
          de: 'Deine Sprache funktioniert. Kurz zusammengefasst:\n• ein Zustand pro Teil des Codes\n• push: hineingehen und später zurückkommen, set: zum nächsten Teil weitergehen, pop: zurückgehen\n• `\\b` um Schlüsselwörter, damit nur ganze Wörter gefunden werden\n• gemeinsame Regeln per Include in jeden Zustand einbinden, der sie braucht\n• die erste passende Regel gewinnt, die Reihenfolge zählt also\n• mit der Gültigkeit `Zustand` ist ein Symbol nur bekannt, solange sein Teil des Codes offen ist\n• vordefinierte Symbole für Namen, die nie deklariert werden, z. B. eingebaute Funktionen\n• schnelle Farben in der Vorschau, alles Weitere im Stil-Editor\n\nDu kannst dieses Tutorial jederzeit über das **Hilfe**-Menü in der Titelleiste neu starten. Lösche die Sprache **{name}** unter **Darstellung**, wenn du sie nicht mehr brauchst.'
        },
      },
    },
  },
};
