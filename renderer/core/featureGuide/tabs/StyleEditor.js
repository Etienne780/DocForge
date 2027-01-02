// Feature guide: Style editor (format: see ../FeatureTabs.js)
export default {
  id: 'style-editor',
  title: { en: 'Style editor', de: 'Stil-Editor' },
  entries: [
    {
      id: 'style',
      title: { en: 'What a style is', de: 'Was ein Stil ist' },
      content: {
        en: [
          'The **language** says what a word in the code is, e.g. “`if` is a keyword”. The **style** says which color it gets, e.g. “keyword is purple and bold”. They are separate, so you can show the same language in different colors.',
          '**Example:** for JavaScript there are the styles “Dark+” and “Light+”, among others. A dark doc theme uses the first one, a light one the second. The rules for JavaScript are the same.',
          '**Built-in:** Dark+, Light+, One Dark, Monokai, Dracula, GitHub Light.',
          '**Create your own style:**',
          [
            '1. In Appearance, click “+ New style” at “Language Styles” and choose the language. Or duplicate a built-in one and only change a few colors.',
            'n. Set the colors, see [Colors per token type](#style-types).',
            'n. In the theme editor under [Languages](#theme-languages), set that your doc theme uses this style. Only then you see it in the docs.',
          ],
        ],
        de: [
          'Die **Sprache** sagt, was ein Wort im Code ist, z. B. „`if` ist ein keyword“. Der **Stil** sagt, welche Farbe das bekommt, z. B. „keyword ist lila und fett“. Beides ist getrennt, damit du dieselbe Sprache in verschiedenen Farben zeigen kannst.',
          '**Beispiel:** Zu JavaScript gibt es u. a. die Stile „Dark+“ und „Light+“. Ein dunkles Doc-Theme benutzt den ersten, ein helles den zweiten. Die Regeln für JavaScript sind dieselben.',
          '**Mitgeliefert:** Dark+, Light+, One Dark, Monokai, Dracula, GitHub Light.',
          '**Eigenen Stil anlegen:**',
          [
            '1. In der Darstellung bei „Sprachstile“ auf „+ Neuer Stil“ klicken und die Sprache wählen. Oder einen mitgelieferten duplizieren und nur ein paar Farben ändern.',
            'n. Farben einstellen, siehe [Farben pro Token-Typ](#style-types).',
            'n. Im Theme-Editor unter [Sprachen](#theme-languages) festlegen, dass dein Doc-Theme diesen Stil benutzt. Erst dann siehst du ihn in der Doku.',
          ],
        ],
      },
      keywords: {
        en: 'color scheme, code colors, dracula, monokai, one dark',
        de: 'Farbschema, Codefarben, Dracula, Monokai, One Dark',
      },
    },
    {
      id: 'style-types',
      title: { en: 'Colors per token type', de: 'Farben pro Token-Typ' },
      content: {
        en: [
          'Here every [token type](#token-types) gets its color and, if you like, **bold**, *italic* or underlined. It then counts for everything of this type.',
          '**Example:** comments should be gray and italic.',
          [
            '1. Click a comment in the preview. The type comment is selected on the left.',
            'n. Click the color field and choose gray.',
            'n. Turn on “Italic”.',
          ],
          'So you don\'t have to know what the type is called: just click the word you don\'t like.',
          'The types from the example are at the top of the list, all others below. You can also paste your own code into the preview to try the colors. It isn\'t saved.',
          '![Style editor](features/style-editor.webp)',
        ],
        de: [
          'Hier bekommt jeder [Token-Typ](#token-types) seine Farbe und auf Wunsch **fett**, *kursiv* oder unterstrichen. Das gilt dann für alles mit diesem Typ.',
          '**Beispiel:** Kommentare sollen grau und kursiv sein.',
          [
            '1. In der Vorschau auf einen Kommentar klicken. Der Typ comment wird links ausgewählt.',
            'n. Auf das Farbfeld klicken und Grau wählen.',
            'n. „Kursiv“ einschalten.',
          ],
          'Du musst also nicht wissen, wie der Typ heißt: Klicke einfach auf das Wort, das dir nicht gefällt.',
          'Oben in der Liste stehen die Typen aus dem Beispiel, darunter alle weiteren. In der Vorschau darfst du auch eigenen Code einfügen, um die Farben auszuprobieren. Er wird nicht gespeichert.',
          '![Stil-Editor](features/style-editor.webp)',
        ],
      },
      keywords: {
        en: 'keyword color, italic comments, click word',
        de: 'Farbe Keyword, Kommentar kursiv, Wort anklicken',
      },
    },
    {
      id: 'style-overrides',
      title: { en: 'Color only in a state or for a rule', de: 'Farbe nur in einem Zustand oder für eine Regel' },
      content: {
        en: [
          'Sometimes the same type should look different at a certain place. For that you give it a color that only counts in one [state](#language-basics) or only for one rule.',
          '**Example 1, only in a state:** in JavaScript all texts have the type string. But texts in backticks (`` `Hello` ``) should look different from `"Hello"`. You make string orange in the state `template_literal`. All other texts keep their color.',
          '**Example 2, only for a rule:** in C++ both the `include` in `#include <vector>` and `return` have the type keyword. You give the rule `preproc_keyword` that finds `include` its own color, and `return` stays as it is.',
          '**How to do it:**',
          [
            '1. Click the word in the preview.',
            'n. Choose “Own color for … only in state …” or “Own color only for rule …”.',
            'n. Set the color.',
          ],
          'The entries are then on the left under “Advanced”. If you remove one, the color of the type counts again.',
        ],
        de: [
          'Manchmal soll derselbe Typ an einer bestimmten Stelle anders aussehen. Dafür gibst du ihm eine Farbe, die nur in einem [Zustand](#language-basics) oder nur für eine bestimmte Regel gilt.',
          '**Beispiel 1, nur im Zustand:** In JavaScript haben alle Texte den Typ string. Texte in Backticks (`` `Hello` ``) sollen aber anders aussehen als `"Hello"`. Du gibst string im Zustand `template_literal` die Farbe Orange. Alle anderen Texte behalten ihre Farbe.',
          '**Beispiel 2, nur für eine Regel:** In C++ haben das `include` in `#include <vector>` und `return` beide den Typ keyword. Du gibst der Regel `preproc_keyword`, die `include` findet, eine eigene Farbe, und `return` bleibt, wie es ist.',
          '**So geht es:**',
          [
            '1. In der Vorschau auf das Wort klicken.',
            'n. „Eigene Farbe für … nur im Zustand …“ oder „Eigene Farbe nur für Regel …“ wählen.',
            'n. Die Farbe einstellen.',
          ],
          'Die Einträge stehen danach links unter „Erweitert“. Entfernst du einen, gilt wieder die Farbe des Typs.',
        ],
      },
      keywords: {
        en: 'exception, only here, advanced, override',
        de: 'Ausnahme, nur hier, Erweitert, Override',
      },
    },
    {
      id: 'style-words',
      title: { en: 'Own rules for words', de: 'Eigene Regeln für Wörter' },
      content: {
        en: [
          'With this a certain word gets its own color without changing the language. It also works for built-in languages.',
          '**Example 1, words:** `return` should be red, so you see right away where a function ends.',
          [
            '1. Click `return` in the preview and choose “Own rule for "return"”, or “New rule” under “Own rules” on the left.',
            'n. Set the color to red.',
            'n. At “Edit words” you can add more, e.g. `break` and `throw`.',
          ],
          '**Example 2, regex:** C++ has `int8_t`, `uint8_t`, `int16_t` and many more. Instead of listing all of them, switch to “Regex” and write `u?int(8|16|32|64)_t`. The regex has to match the **whole word**.',
          '**Limit it:** with “Only type” keyword, a `return` in a comment doesn\'t get red, because the word has the type comment there. “Only in state” works the same way.',
          'If two own rules match, the upper one counts. You can change that with the arrows at “Order”.',
        ],
        de: [
          'Damit bekommt ein ganz bestimmtes Wort eine eigene Farbe, ohne dass du die Sprache ändern musst. Das geht auch bei mitgelieferten Sprachen.',
          '**Beispiel 1, Wörter:** `return` soll rot sein, damit man sofort sieht, wo eine Funktion endet.',
          [
            '1. In der Vorschau auf `return` klicken und „Eigene Regel für „return““ wählen, oder links unter „Eigene Regeln“ auf „Neue Regel“.',
            'n. Die Farbe auf Rot stellen.',
            'n. Bei „Wörter bearbeiten“ kannst du weitere dazuschreiben, z. B. `break` und `throw`.',
          ],
          '**Beispiel 2, Regex:** In C++ gibt es `int8_t`, `uint8_t`, `int16_t` und viele mehr. Statt alle aufzuzählen, stellst du auf „Regex“ und schreibst `u?int(8|16|32|64)_t`. Der Regex muss auf das **ganze Wort** passen.',
          '**Einschränken:** Mit „Nur Typ“ keyword wird ein `return` im Kommentar nicht rot, denn dort hat das Wort den Typ comment. „Nur im Zustand“ funktioniert genauso.',
          'Passen zwei eigene Regeln, gilt die obere. Ändern kannst du das mit den Pfeilen bei „Reihenfolge“.',
        ],
      },
      keywords: {
        en: 'color single word, if else, todo, word list',
        de: 'einzelnes Wort färben, if else, TODO, Wortliste',
      },
    },
    {
      id: 'style-priority',
      title: { en: 'What has priority', de: 'Was Vorrang hat' },
      content: {
        en: [
          'A word can have “earned” several colors at once. Then the most exact one counts. The order from strong to weak:',
          [
            '| Rank | Color from | Example: `return` |',
            '|---|---|---|',
            '| 1 | [Own rule](#style-words) | “the word `return` is red” |',
            '| 2 | [Rule of the language](#style-overrides) | “everything from the rule keywords is blue” |',
            '| 3 | [State](#style-overrides) | “keyword in class_body is green” |',
            '| 4 | [Token type](#style-types) | “keyword is purple” |',
          ],
          'If all four are set, `return` is red. If you delete the own rule, it becomes blue, then green, then purple.',
          '**The color doesn\'t change?** Move the mouse over the word in the preview. “Color from” in the tooltip says which of the four wins right now. That is where you have to change it.',
        ],
        de: [
          'Ein Wort kann mehrere Farben gleichzeitig „verdient“ haben. Dann gilt die genaueste. Die Reihenfolge von stark nach schwach:',
          [
            '| Rang | Farbe von | Beispiel: `return` |',
            '|---|---|---|',
            '| 1 | [Eigene Regel](#style-words) | „das Wort `return` ist rot“ |',
            '| 2 | [Regel der Sprache](#style-overrides) | „alles von der Regel keywords ist blau“ |',
            '| 3 | [Zustand](#style-overrides) | „keyword in class_body ist grün“ |',
            '| 4 | [Token-Typ](#style-types) | „keyword ist lila“ |',
          ],
          'Sind alle vier gesetzt, ist `return` rot. Löschst du die eigene Regel, wird es blau, dann grün, dann lila.',
          '**Farbe ändert sich nicht?** Fahre in der Vorschau mit der Maus über das Wort. Im Tooltip steht bei „Farbe von“, welche der vier gerade gewinnt. Dort musst du sie ändern.',
        ],
      },
      keywords: {
        en: 'order, priority, wrong color, overrides',
        de: 'Reihenfolge, Priorität, falsche Farbe, überschreibt',
      },
    },
    {
      id: 'style-background',
      title: { en: 'Preview background', de: 'Hintergrund der Vorschau' },
      content: {
        en: [
          'A style only sets the colors of the text. The background of the code block comes from the doc theme. To see whether your colors are easy to read there, choose a doc theme at “Background” at the top.',
          '**Example:** light yellow is easy to read on a dark background. If you choose a light theme as background, you see right away that you can hardly read it there.',
          'With “Own background color” you test any color. The choice is only for testing and isn\'t saved.',
        ],
        de: [
          'Ein Stil legt nur die Farben der Schrift fest. Der Hintergrund des Codeblocks kommt aus dem Doc-Theme. Damit du siehst, ob man deine Farben dort gut lesen kann, wählst du oben bei „Hintergrund“ ein Doc-Theme aus.',
          '**Beispiel:** Hellgelb ist auf dunklem Grund gut zu lesen. Wählst du als Hintergrund ein helles Theme, siehst du sofort, dass man es dort kaum noch erkennt.',
          'Mit „Eigene Hintergrundfarbe“ testest du eine beliebige Farbe. Die Auswahl dient nur zum Testen und wird nicht gespeichert.',
        ],
      },
      keywords: {
        en: 'light background, dark, readability',
        de: 'heller Hintergrund, dunkel, Lesbarkeit',
      },
    },
    {
      id: 'share-styles',
      title: { en: 'Import and export styles', de: 'Stile importieren und exportieren' },
      content: {
        en: [
          'You can save a style as a `.dflangstyle` file and open it in another project.',
          [
            '1. Choose “Export” in the menu of the style in Appearance.',
            'n. In the other project, drag the file onto the app or choose “Import”.',
            'n. Choose the language it should count for.',
          ],
          'A style always belongs to a language. That is why the app checks during the import whether the types, states and rules of the style exist in the chosen language.',
          '**Example:** you import a style for C++ into the language C. The app shows “12/15 match”: three colors refer to something that only exists in C++, e.g. the state class_body. They do no harm, you can adjust them in the style editor.',
        ],
        de: [
          'Einen Stil kannst du als `.dflangstyle`-Datei speichern und in einem anderen Projekt öffnen.',
          [
            '1. In der Darstellung im Menü des Stils „Exportieren“ wählen.',
            'n. Die Datei im anderen Projekt auf die App ziehen oder „Importieren“ wählen.',
            'n. Die Sprache auswählen, für die er gelten soll.',
          ],
          'Ein Stil gehört immer zu einer Sprache. Beim Import prüft die App deshalb, ob die Typen, Zustände und Regeln aus dem Stil in der gewählten Sprache vorkommen.',
          '**Beispiel:** Du importierst einen Stil für C++ in die Sprache C. Die App zeigt „12/15 passen“: Drei Farben beziehen sich auf etwas, das es nur in C++ gibt, z. B. den Zustand class_body. Sie stören nicht, du kannst sie im Stil-Editor anpassen.',
        ],
      },
      keywords: {
        en: 'share, does not match, target language',
        de: 'teilen, passt nicht, Zielsprache',
      },
    },
  ],
};
