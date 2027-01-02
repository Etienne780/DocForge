// Feature guide: Doc editor (format: see ../FeatureTabs.js)
export default {
  id: 'doc-editor',
  title: { en: 'Doc editor', de: 'Doc-Editor' },
  entries: [
    {
      id: 'view-modes',
      title: { en: 'View modes', de: 'Ansichten' },
      content: {
        en: [
          'In the doc editor you write Markdown on the left and see right away how it looks on the right. Depending on what you are doing, you can hide one half:',
          [
            '| View | Good for |',
            '|---|---|',
            '| Split | writing and checking at the same time |',
            '| Editor only | writing a lot of text, small screen |',
            '| Preview only | reading, showing it to someone |',
          ],
          'Switch in the toolbar or in the View menu. If you switch often, give the views their own key under [Change shortcuts](#change-shortcuts).',
          '![Doc editor in the split view](features/doc-editor.webp)',
        ],
        de: [
          'Im Doc-Editor schreibst du links Markdown und siehst rechts sofort, wie es aussieht. Je nachdem, was du gerade machst, kannst du eine Hälfte ausblenden:',
          [
            '| Ansicht | Gut für |',
            '|---|---|',
            '| Geteilt | schreiben und gleichzeitig prüfen |',
            '| Nur Editor | viel Text schreiben, kleiner Bildschirm |',
            '| Nur Vorschau | lesen, jemandem zeigen |',
          ],
          'Umschalten geht in der Toolbar oder im Menü Ansicht. Wechselst du oft, gib den Ansichten unter [Tastenkürzel ändern](#change-shortcuts) eine eigene Taste.',
          '![Doc-Editor in der geteilten Ansicht](features/doc-editor.webp)',
        ],
      },
      keywords: {
        en: 'split, preview, side by side, live preview, preview gone, reading view, editor missing',
        de: 'Split, Vorschau, nebeneinander, Preview, Live-Vorschau, Vorschau weg, Lesemodus, Editor weg',
      },
    },
    {
      id: 'toolbar',
      title: { en: 'Toolbar and “⋯” menu', de: 'Toolbar und „⋯“-Menü' },
      content: {
        en: [
          'The buttons above the editor write the Markdown characters for you. So you don\'t have to know anything by heart.',
          '**Example, make text bold:** select the word and click **B**. `important` becomes `**important**`. Another click takes it back. Without a selection the button adds the characters and you write in between.',
          'If you move the mouse over a button, you see its name and shortcut.',
          '**Without a button** are headings from H4 on, callouts, `[toc]` and tag regions. You write them yourself or use the [suggestions](#suggestions).',
          'If the window is narrow, the buttons that don\'t fit are in the “⋯” menu.',
          '![Toolbar](features/toolbar.webp)',
        ],
        de: [
          'Die Knöpfe über dem Editor schreiben die Markdown-Zeichen für dich. Du musst also nichts auswendig können.',
          '**Beispiel, Text fett machen:** Das Wort markieren und auf **B** klicken. Aus `wichtig` wird `**wichtig**`. Noch ein Klick nimmt es zurück. Ohne Markierung setzt der Knopf die Zeichen, und du schreibst dazwischen.',
          'Fährst du mit der Maus über einen Knopf, steht dort der Name und das Tastenkürzel.',
          '**Ohne Knopf** sind Überschriften ab H4, Hinweisboxen, `[toc]` und Tag-Bereiche. Die schreibst du selbst oder nimmst die [Vorschläge](#suggestions).',
          'Ist das Fenster schmal, stehen die Knöpfe, die nicht mehr passen, im „⋯“-Menü.',
          '![Toolbar](features/toolbar.webp)',
        ],
      },
      keywords: {
        en: 'toolbar, buttons, missing buttons, three dots',
        de: 'Werkzeugleiste, Knöpfe, Buttons fehlen, drei Punkte',
      },
    },
    {
      id: 'collapse-panels',
      title: { en: 'Collapse sidebars and console', de: 'Seitenleisten und Konsole einklappen' },
      content: {
        en: [
          'If you need more space for writing, close the sidebars and the console. A narrow bar stays, a click on it opens them again.',
          [
            '| Area | Key |',
            '|---|---|',
            '| Left sidebar (entries) | {{key:View:sidebarLeft}} |',
            '| Right sidebar (contents, links, search) | {{key:View:sidebarRight}} |',
            '| Console | {{key:View:console}} |',
          ],
          'With the mouse: drag the edge to change the width. If you drag it all the way out, the area closes.',
          'If everything is out of place, “Reset layout” ({{key:View:resetLayout}}) in the View menu brings the default sizes back.',
        ],
        de: [
          'Brauchst du mehr Platz zum Schreiben, machst du die Seitenleisten und die Konsole zu. Es bleibt ein schmaler Balken stehen, ein Klick darauf öffnet sie wieder.',
          [
            '| Bereich | Taste |',
            '|---|---|',
            '| Linke Seitenleiste (Einträge) | {{key:View:sidebarLeft}} |',
            '| Rechte Seitenleiste (Inhalt, Links, Suche) | {{key:View:sidebarRight}} |',
            '| Konsole | {{key:View:console}} |',
          ],
          'Mit der Maus: am Rand ziehen, um die Breite zu ändern. Ziehst du ganz nach außen, klappt der Bereich zu.',
          'Ist alles verstellt, bringt „Layout zurücksetzen“ ({{key:View:resetLayout}}) im Menü Ansicht die Standardgrößen zurück.',
        ],
      },
      keywords: {
        en: 'sidebar, hide, more space, resize, reset layout, sidebar gone, zen mode, focus mode',
        de: 'Sidebar, ausblenden, mehr Platz, Breite ändern, Layout zurücksetzen, Seitenleiste weg, Menü verschwunden, Fokusmodus',
      },
    },
    {
      id: 'word-count',
      title: { en: 'Words and characters of the entry', de: 'Wörter und Zeichen des Eintrags' },
      content: {
        en: [
          'The bottom of the right sidebar shows how many words and characters the open entry has. That helps if a text should have a certain length.',
          'You find the numbers for the whole project in the [statistics](#statistics).',
        ],
        de: [
          'Unten in der rechten Seitenleiste steht, wie viele Wörter und Zeichen der offene Eintrag hat. Das hilft, wenn ein Text eine bestimmte Länge haben soll.',
          'Die Zahlen für das ganze Projekt findest du in der [Statistik](#statistics).',
        ],
      },
      keywords: {
        en: 'word count, character count, count characters, text length',
        de: 'Wortzahl, Zeichenzahl, Zeichen zählen, Textlänge',
      },
    },
    {
      id: 'highlighting',
      title: { en: 'Highlighting while writing', de: 'Hervorhebung beim Schreiben' },
      content: {
        en: [
          'The editor colors your text so you see mistakes while writing. Headings, links, properties, tags and comments each have their own color.',
          '**Red means: something is wrong here.** Move the mouse over it, the tooltip tells the reason.',
          [
            '| Written | Why red |',
            '|---|---|',
            '| `[[instalation]]` | this link doesn\'t exist, a typo |',
            '| `[^source]` | the text of the footnote is missing |',
            '| \\`\\`\\`js without an end | the code block is never closed |',
          ],
          'If something has no color that should have one, a character is usually missing, e.g. the second `**`. The [console](#console) shows all mistakes at once.',
        ],
        de: [
          'Der Editor färbt deinen Text, damit du Fehler schon beim Schreiben siehst. Überschriften, Links, Eigenschaften, Tags und Kommentare haben jeweils eine eigene Farbe.',
          '**Rot heißt: Hier stimmt etwas nicht.** Fahre mit der Maus darüber, der Tooltip nennt den Grund.',
          [
            '| Geschrieben | Warum rot |',
            '|---|---|',
            '| `[[instalation]]` | diesen Link gibt es nicht, Tippfehler |',
            '| `[^quelle]` | zur Fußnote fehlt der Text |',
            '| \\`\\`\\`js ohne Ende | der Codeblock wird nie geschlossen |',
          ],
          'Bleibt etwas ungefärbt, das Farbe haben sollte, fehlt meist ein Zeichen, z. B. das zweite `**`. Alle Fehler auf einmal zeigt die [Konsole](#console).',
        ],
      },
      keywords: {
        en: 'editor colors, red underline, error in text, syntax',
        de: 'Farben im Editor, rot unterstrichen, Fehler im Text, Syntax',
      },
    },
    {
      id: 'suggestions',
      title: { en: 'Suggestions (autocomplete)', de: 'Vorschläge (Autovervollständigung)' },
      content: {
        en: [
          'While typing, the editor suggests what is possible at this place. So you don\'t have to know names and spellings.',
          [
            '| You type | It suggests |',
            '|---|---|',
            '| `[[` | all links of the project |',
            '| \\`\\`\\` | programming languages and diagrams |',
            '| `{` above a table | its properties, e.g. `striped` |',
            '| `{width=` | fitting values |',
            '| `![` | images and files of the project |',
            '| `> [!` | the kinds of callouts |',
          ],
          'Choose with the arrow keys, accept with Enter or the Tab key. `Esc` closes the list. {{key:Edit:suggest}} opens it yourself.',
          '**Enter makes a new line instead of accepting?** That is on purpose if the list opened by itself and you haven\'t typed anything yet. The Tab key always accepts.',
          '![Suggestion for a table property](features/suggestions.webp)',
        ],
        de: [
          'Beim Tippen schlägt der Editor vor, was an dieser Stelle möglich ist. So musst du Namen und Schreibweisen nicht kennen.',
          [
            '| Du tippst | Vorgeschlagen werden |',
            '|---|---|',
            '| `[[` | alle Links des Projekts |',
            '| \\`\\`\\` | Programmiersprachen und Diagramme |',
            '| `{` über einer Tabelle | ihre Eigenschaften, z. B. `striped` |',
            '| `{width=` | passende Werte |',
            '| `![` | Bilder und Dateien des Projekts |',
            '| `> [!` | die Arten der Hinweisboxen |',
          ],
          'Mit den Pfeiltasten wählst du aus, mit Enter oder der Tab-Taste übernimmst du. `Esc` schließt die Liste. Mit {{key:Edit:suggest}} öffnest du sie selbst.',
          '**Enter macht eine neue Zeile statt zu übernehmen?** Das ist Absicht, wenn die Liste von selbst aufging und du noch nichts getippt hast. Die Tab-Taste übernimmt immer.',
          '![Vorschlag für eine Tabellen-Eigenschaft](features/suggestions.webp)',
        ],
      },
      keywords: {
        en: 'autocomplete, completion, ctrl+space, intellisense',
        de: 'Autocomplete, Autovervollständigung, Strg+Leertaste, IntelliSense, Ergänzen',
      },
    },
    {
      id: 'snippets',
      title: { en: 'Snippets', de: 'Fertige Bausteine' },
      content: {
        en: [
          'The suggestions also contain ready building blocks. You type a character, choose, and the whole frame is there.',
          [
            '| Character | Block | Result |',
            '|---|---|---|',
            '| `<` | comment | `<!--  -->` |',
            '| `<` | tag region | `<!-- tag: … -->` and `<!-- /tag -->` |',
            '| `[` | link | `[text](url)` |',
            '| `[` at the start of a list item | check mark | `[ ]` or `[x]` |',
            '| `:::` | collapsible section | start, title and end |',
            '| `{#` | anchor | the name is made from the heading |',
            '| `>` | callout | `> [!NOTE]` |',
          ],
          '**Example:** at the end of `## Forgot password` you type `{#`. It suggests `forgot-password`, with Enter the [anchor](#anchors) is done.',
        ],
        de: [
          'Die Vorschläge enthalten auch fertige Bausteine. Du tippst ein Zeichen, wählst aus, und das ganze Gerüst steht da.',
          [
            '| Zeichen | Baustein | Ergebnis |',
            '|---|---|---|',
            '| `<` | Kommentar | `<!--  -->` |',
            '| `<` | Tag-Bereich | `<!-- tag: … -->` und `<!-- /tag -->` |',
            '| `[` | Link | `[Text](url)` |',
            '| `[` am Anfang eines Listenpunkts | Häkchen | `[ ]` oder `[x]` |',
            '| `:::` | einklappbarer Abschnitt | Anfang, Titel und Ende |',
            '| `{#` | Anker | der Name wird aus der Überschrift gemacht |',
            '| `>` | Hinweisbox | `> [!NOTE]` |',
          ],
          '**Beispiel:** Am Ende von `## Passwort vergessen` tippst du `{#`. Vorgeschlagen wird `passwort-vergessen`, mit Enter steht der [Anker](#anchors) fertig da.',
        ],
      },
      keywords: {
        en: 'snippet, write faster, boilerplate, slash command, shortcode',
        de: 'Snippet, Baustein, schneller schreiben, Kürzel, Slash-Befehl',
      },
    },
    {
      id: 'edit-window',
      title: { en: 'Edit window for blocks', de: 'Bearbeiten-Fenster für Blöcke' },
      content: {
        en: [
          'You can set up many elements in a window with fields and a preview instead of typing the properties. The [`{…}` notation](#properties-basics) is created by itself.',
          [
            '1. Put the cursor into the element, e.g. into a table.',
            'n. Click the edit button that appears there or press {{key:Edit:structure}}.',
            'n. Set it up and click “Apply”.',
          ],
          '**Example:** check “Striped” for a table. Then `{striped}` is above it. So you learn the notation along the way.',
          'It works for tables, code blocks, folder trees, bullet lists, sections, `[toc]`, images and files, links and diagrams. Numbered lists have no properties and therefore no window.',
        ],
        de: [
          'Viele Elemente kannst du in einem Fenster mit Feldern und Vorschau einstellen, statt die Eigenschaften zu tippen. Die [`{…}`-Schreibweise](#properties-basics) entsteht dabei von selbst.',
          [
            '1. Den Cursor in das Element setzen, z. B. in eine Tabelle.',
            'n. Auf den Bearbeiten-Knopf klicken, der dort erscheint, oder {{key:Edit:structure}} drücken.',
            'n. Einstellen und „Übernehmen“ klicken.',
          ],
          '**Beispiel:** In einer Tabelle „Gestreift“ anhaken. Danach steht `{striped}` darüber. So lernst du die Schreibweise nebenbei.',
          'Das geht bei Tabellen, Codeblöcken, Ordnerbäumen, Aufzählungen, Abschnitten, `[toc]`, Bildern und Dateien, Links und Diagrammen. Nummerierte Listen haben keine Eigenschaften und deshalb kein Fenster.',
        ],
      },
      keywords: {
        en: 'pencil, edit properties, ctrl+period, dialog, without markdown',
        de: 'Stift, Eigenschaften bearbeiten, Strg+Punkt, Dialog, ohne Markdown',
      },
    },
    {
      id: 'table-grid',
      title: { en: 'Edit tables in a grid', de: 'Tabellen im Raster bearbeiten' },
      content: {
        en: [
          'Typing large tables in Markdown is tedious because you have to add every `|` yourself. In the edit window you fill them in like in Excel.',
          'To open it: put the cursor into the table, then click the [edit button](#edit-window).',
          [
            '| I want to | How to do it |',
            '|---|---|',
            '| go to the next cell | `Alt` + arrow key |',
            '| add a column or row | the + next to it |',
            '| move it | drag its handle |',
            '| align numbers to the right | click the alignment symbol above the column |',
          ],
          '**Example:** you notice that “Price” should be before “Amount”. In the text you would have to change every line. Here you drag the column to the left once.',
        ],
        de: [
          'Große Tabellen in Markdown zu tippen ist mühsam, weil man alle `|` selbst setzen muss. Im Bearbeiten-Fenster füllst du sie aus wie in Excel.',
          'Öffnen: Cursor in die Tabelle setzen, dann auf den [Bearbeiten-Knopf](#edit-window).',
          [
            '| Ich will | So geht es |',
            '|---|---|',
            '| zur nächsten Zelle | `Alt` + Pfeiltaste |',
            '| eine Spalte oder Zeile dazu | das + daneben |',
            '| sie verschieben | am Griff ziehen |',
            '| Zahlen rechtsbündig | auf das Ausrichtungs-Symbol über der Spalte klicken |',
          ],
          '**Beispiel:** Dir fällt auf, dass „Preis“ vor „Anzahl“ stehen sollte. Im Text müsstest du jede Zeile ändern. Hier ziehst du die Spalte einmal nach links.',
        ],
      },
      keywords: {
        en: 'table editor, add row, move column, excel, grid',
        de: 'Tabelleneditor, Zeile hinzufügen, Spalte verschieben, Excel, Raster',
      },
    },
    {
      id: 'move-lines',
      title: { en: 'Move lines', de: 'Zeilen verschieben' },
      content: {
        en: [
          'Moves whole lines up or down without cut and paste. Put the cursor into the line or select several lines:',
          [
            '| Key | Direction |',
            '|---|---|',
            '| {{key:Editor:moveLineUp}} | up |',
            '| {{key:Editor:moveLineDown}} | down |',
          ],
          '**Example:** in a list of steps “Restart” is second but belongs at the end. Put the cursor into it and press the key until it fits. With [`n.`](#ordered-lists) instead of fixed numbers, the list counts correctly by itself.',
        ],
        de: [
          'Verschiebt ganze Zeilen nach oben oder unten, ohne Ausschneiden und Einfügen. Cursor in die Zeile setzen, oder mehrere Zeilen markieren:',
          [
            '| Taste | Richtung |',
            '|---|---|',
            '| {{key:Editor:moveLineUp}} | nach oben |',
            '| {{key:Editor:moveLineDown}} | nach unten |',
          ],
          '**Beispiel:** In einer Liste mit Schritten steht „Neu starten“ an zweiter Stelle, gehört aber ans Ende. Cursor hinein und die Taste drücken, bis es passt. Mit [`n.`](#ordered-lists) statt fester Nummern zählt die Liste von selbst richtig.',
        ],
      },
      keywords: {
        en: 'swap line, up, down, reorder, move paragraph, alt up',
        de: 'Zeile tauschen, hoch, runter, Reihenfolge, Absatz verschieben',
      },
    },
    {
      id: 'continue-lists',
      title: { en: 'Continue lists and quotes', de: 'Listen und Zitate fortsetzen' },
      content: {
        en: [
          'If you press Enter at the end of a list item, the character for the next one is already there. You just go on writing.',
          [
            '| You are in | Enter makes | To stop |',
            '|---|---|---|',
            '| `- Apple` | `- ` | Enter in an empty item |',
            '| `n. Start` | `n. ` | Enter in an empty item |',
            '| `> Quote` | `> ` | Enter twice in empty lines |',
          ],
          'The indentation of sub items is kept too.',
        ],
        de: [
          'Drückst du am Ende eines Listenpunkts Enter, steht das Zeichen für den nächsten schon da. Du schreibst einfach weiter.',
          [
            '| Du bist in | Enter macht | Aufhören |',
            '|---|---|---|',
            '| `- Apfel` | `- ` | Enter in einem leeren Punkt |',
            '| `n. Starten` | `n. ` | Enter in einem leeren Punkt |',
            '| `> Zitat` | `> ` | zweimal Enter in leeren Zeilen |',
          ],
          'Auch die Einrückung von Unterpunkten bleibt erhalten.',
        ],
      },
      keywords: {
        en: 'bullet, enter, next item, end list, quote',
        de: 'Aufzählung, Enter, neuer Punkt, Liste beenden, Zitat',
      },
    },
    {
      id: 'comment-lines',
      title: { en: 'Comment out lines', de: 'Zeilen auskommentieren' },
      content: {
        en: [
          'Takes lines out of the docs without deleting them. Select the lines and press {{key:Format:comment}}. Pressing it again brings them back.',
          '**Example:** a section describes a feature that won\'t be ready until next week. Comment it out:',
          [
            '```',
            '<!-- ## Cloud storage',
            'With the cloud storage you can … -->',
            '```',
          ],
          'Nothing of it is visible in the preview and the export. Next week you press the same key and the text is back. More at [Comments](#comments).',
        ],
        de: [
          'Nimmt Zeilen aus der Doku, ohne sie zu löschen. Zeilen markieren und {{key:Format:comment}} drücken. Noch einmal drücken holt sie zurück.',
          '**Beispiel:** Ein Abschnitt beschreibt eine Funktion, die erst nächste Woche fertig ist. Kommentiere ihn aus:',
          [
            '```',
            '<!-- ## Cloud-Speicher',
            'Mit dem Cloud-Speicher kannst du … -->',
            '```',
          ],
          'In Vorschau und Export ist davon nichts zu sehen. Nächste Woche drückst du dieselbe Taste, und der Text ist wieder da. Mehr unter [Kommentare](#comments).',
        ],
      },
      keywords: {
        en: 'toggle comment, ctrl+#, ctrl+/',
        de: 'Kommentar umschalten, Strg+Raute',
      },
    },
    {
      id: 'line-numbers',
      title: { en: 'Line numbers and word wrap', de: 'Zeilennummern und Zeilenumbruch' },
      content: {
        en: [
          '**Line numbers** are on the left of the text. The console names lines, and with the numbers you find them. A click on a number selects the whole line.',
          '**Word wrap** wraps long lines at the edge of the editor so you don\'t have to scroll sideways. It doesn\'t change your text. Turning it off is worth it for wide tables, then every table row stays in one line.',
          'You switch both under Preferences -> Doc editor, word wrap also in the toolbar.',
        ],
        de: [
          '**Zeilennummern** stehen links neben dem Text. Die Konsole nennt Zeilen, und mit den Nummern findest du sie. Ein Klick auf eine Nummer markiert die ganze Zeile.',
          '**Zeilenumbruch** bricht lange Zeilen am Rand des Editors um, damit du nicht seitlich scrollen musst. Dein Text ändert sich dadurch nicht. Ausschalten lohnt sich bei breiten Tabellen, dann bleibt jede Tabellenzeile in einer Zeile.',
          'Beides schaltest du unter Einstellungen -> Doc-Editor um, den Zeilenumbruch auch in der Toolbar.',
        ],
      },
      keywords: {
        en: 'numbers, wrap, long lines',
        de: 'Nummern, umbrechen, lange Zeilen, Word Wrap',
      },
    },
    {
      id: 'find',
      title: { en: 'Find', de: 'Suchen' },
      content: {
        en: [
          'Searches text in the entry or in the whole project. Open it with {{key:Find}}. Enter jumps to the next match, `Shift+Enter` to the previous one.',
          '**Where it searches** is chosen at “Look in”: in the selection, in this entry, in this tab or in all tabs. The search tab in the right sidebar lists all matches, a click jumps there.',
          '**The buttons in the search field:**',
          [
            '| Option | Search | finds | doesn\'t find |',
            '|---|---|---|---|',
            '| Match case | `Day` | Day | day |',
            '| Match whole word | `Day` | Day | Monday |',
            '| Regular expression | `v\\d+` | v3, v12 | version |',
          ],
          'With the last one your input is a [regex](#regex), a search pattern. `v\\d+` means “a v and then digits”.',
        ],
        de: [
          'Sucht Text im Eintrag oder im ganzen Projekt. Öffnen mit {{key:Find}}. Enter springt zum nächsten Treffer, `Umschalt+Enter` zum vorherigen.',
          '**Wo gesucht wird,** wählst du bei „Suchen in“: in der Auswahl, in diesem Eintrag, in diesem Tab oder in allen Tabs. Der Such-Tab in der rechten Seitenleiste listet alle Treffer, ein Klick springt hin.',
          '**Die Knöpfe im Suchfeld:**',
          [
            '| Option | Suche | findet | findet nicht |',
            '|---|---|---|---|',
            '| Groß-/Kleinschreibung beachten | `Tag` | Tag | tag |',
            '| Nur ganze Wörter | `Tag` | Tag | Montag |',
            '| Regulärer Ausdruck | `v\\d+` | v3, v12 | version |',
          ],
          'Beim letzten ist deine Eingabe ein [Regex](#regex), also ein Suchmuster. `v\\d+` heißt „ein v und danach Ziffern“.',
        ],
      },
      keywords: {
        en: 'search, find, ctrl+f, matches, regex, whole word',
        de: 'Suche, finden, Strg+F, Treffer, Regex, ganzes Wort',
      },
    },
    {
      id: 'replace',
      title: { en: 'Replace with preview', de: 'Ersetzen mit Vorschau' },
      content: {
        en: [
          'Swaps one word for another, in one place or everywhere. Open it with {{key:Replace}}.',
          '**Example:** your program isn\'t called “FastEdit” anymore but “QuickEdit”.',
          [
            '1. Enter `FastEdit` at the top and `QuickEdit` below.',
            'n. Choose “All tabs” at “Look in”.',
            'n. Click “All…”. Nothing is changed yet, you first see every place with before and after.',
            'n. Uncheck places that should stay, e.g. in the list of old versions.',
            'n. Confirm with “Replace”.',
          ],
          '**“Preserve case”** adapts the new word: with house → building, `HOUSE` becomes `BUILDING` too.',
          '**Rearrange with regex:** `12.05.2026` should become `2026-05-12`. Search for `(\\d+)\\.(\\d+)\\.(\\d+)`, replace with `$3-$2-$1`. `$1` is the text of the first bracket, `$2` of the second, `$&` the whole match. You write named groups as `$<name>`.',
        ],
        de: [
          'Tauscht ein Wort gegen ein anderes, an einer Stelle oder überall. Öffnen mit {{key:Replace}}.',
          '**Beispiel:** Dein Programm heißt nicht mehr „FastEdit“, sondern „QuickEdit“.',
          [
            '1. Oben `FastEdit`, darunter `QuickEdit` eingeben.',
            'n. Bei „Suchen in“ „Allen Tabs“ wählen.',
            'n. Auf „Alle…“ klicken. Es wird noch nichts geändert, du siehst erst jede Stelle mit vorher und nachher.',
            'n. Bei Stellen, die bleiben sollen, das Häkchen entfernen, z. B. in der Liste alter Versionen.',
            'n. Mit „Ersetzen“ bestätigen.',
          ],
          '**„Groß-/Kleinschreibung beibehalten“** passt das neue Wort an: Bei Haus → Gebäude wird aus `HAUS` auch `GEBÄUDE`.',
          '**Mit Regex umbauen:** Aus `12.05.2026` soll `2026-05-12` werden. Suche `(\\d+)\\.(\\d+)\\.(\\d+)`, ersetze durch `$3-$2-$1`. `$1` ist der Text der ersten Klammer, `$2` der zweiten, `$&` der ganze Treffer. Benannte Gruppen schreibst du als `$<name>`.',
        ],
      },
      keywords: {
        en: 'substitute, rename everywhere, ctrl+h, bulk change, preserve case, groups, find and replace, replace all, $1',
        de: 'austauschen, umbenennen überall, Strg+H, Massenänderung, preserve case, Gruppen, Suchen und Ersetzen, alle ersetzen, $1',
      },
    },
    {
      id: 'console',
      title: { en: 'Problem console', de: 'Konsole mit Problemen' },
      content: {
        en: [
          'The console is a list of all problems in your docs. It opens below the editor, with {{key:View:console}} or from the View menu.',
          '**Example, check before the export:**',
          [
            '1. Open the console and choose “Project” instead of “This entry” at the top.',
            'n. First only show “Errors”.',
            'n. Click a row. The entry opens at the right place.',
            'n. Fix it, the message disappears by itself.',
          ],
          [
            '| Kind | Meaning |',
            '|---|---|',
            '| Error | readers see something broken |',
            '| Warning | something probably doesn\'t work the way you think |',
            '| Message | only a hint |',
          ],
          'What exactly is reported is listed in [What the console reports](#console-messages). With a right click you copy messages, e.g. for a to-do list.',
          '![Console](features/console.webp)',
        ],
        de: [
          'Die Konsole ist eine Liste aller Probleme in deiner Doku. Sie öffnet sich unter dem Editor, mit {{key:View:console}} oder über das Menü Ansicht.',
          '**Beispiel, vor dem Export prüfen:**',
          [
            '1. Die Konsole öffnen und oben „Projekt“ statt „Dieser Eintrag“ wählen.',
            'n. Zuerst nur „Fehler“ anzeigen lassen.',
            'n. Auf eine Zeile klicken. Der Eintrag öffnet sich an der richtigen Stelle.',
            'n. Beheben, die Meldung verschwindet von selbst.',
          ],
          [
            '| Art | Bedeutung |',
            '|---|---|',
            '| Fehler | Leser sehen etwas Kaputtes |',
            '| Warnung | etwas wirkt wahrscheinlich nicht so, wie du denkst |',
            '| Meldung | nur ein Hinweis |',
          ],
          'Was genau gemeldet wird, steht unter [Was die Konsole meldet](#console-messages). Mit Rechtsklick kopierst du Meldungen, z. B. für eine Aufgabenliste.',
          '![Konsole](features/console.webp)',
        ],
      },
      keywords: {
        en: 'error, warning, problem, broken links, check, lint, why does it not work',
        de: 'Fehler, Warnung, Problem, kaputte Links, prüfen, warum geht das nicht',
      },
    },
    {
      id: 'console-messages',
      title: { en: 'What the console reports', de: 'Was die Konsole meldet' },
      content: {
        en: [
          '**Errors**, you should always fix these:',
          [
            '| Message | What to do |',
            '|---|---|',
            '| broken or unknown link | choose a target in the [links tab](#links-tab) |',
            '| file not found | add it in the [assets window](#assets) or correct the name |',
            '| file isn\'t part of the project | drag the file into the editor, then it is copied |',
          ],
          '**Warnings:**',
          [
            '| Message | Example and solution |',
            '|---|---|',
            '| unknown property | `{stripped}`: “Did you mean striped?” |',
            '| invalid value | `{align=middle}`: right is `center` |',
            '| missing `;` | `{striped col 1: hl}`: right is `{striped; col 1: hl}` |',
            '| no end | add it at the code block \\`\\`\\`, section `:::`, comment `-->` or properties `}` |',
            '| footnote without text | add a line `[^name]: text` |',
            '| anchor twice | two places are called `{#start}`, rename one |',
            '| mistake in the diagram | check the line it names, otherwise it is left out |',
            '| mistake in the tag | see [Conditions](#tag-conditions) |',
          ],
          '**Messages** you can often ignore: the entry is empty, or no link uses an anchor.',
        ],
        de: [
          '**Fehler**, diese solltest du immer beheben:',
          [
            '| Meldung | Was tun |',
            '|---|---|',
            '| kaputter oder unbekannter Link | im [Links-Tab](#links-tab) ein Ziel wählen |',
            '| Datei nicht gefunden | im [Assets-Fenster](#assets) hinzufügen oder den Namen korrigieren |',
            '| Datei gehört nicht zum Projekt | die Datei in den Editor ziehen, dann wird sie kopiert |',
          ],
          '**Warnungen:**',
          [
            '| Meldung | Beispiel und Lösung |',
            '|---|---|',
            '| unbekannte Eigenschaft | `{stripped}`: „Meintest du striped?“ |',
            '| ungültiger Wert | `{align=middle}`: richtig ist `center` |',
            '| fehlendes `;` | `{striped col 1: hl}`: richtig ist `{striped; col 1: hl}` |',
            '| kein Ende | bei Codeblock \\`\\`\\`, Abschnitt `:::`, Kommentar `-->` oder Eigenschaften `}` ergänzen |',
            '| Fußnote ohne Text | eine Zeile `[^name]: Text` hinzufügen |',
            '| Anker doppelt | zwei Stellen heißen `{#start}`, eine umbenennen |',
            '| Fehler im Diagramm | die genannte Zeile prüfen, sie wird sonst weggelassen |',
            '| Fehler im Tag | siehe [Bedingungen](#tag-conditions) |',
          ],
          '**Meldungen**, die du oft ignorieren kannst: Der Eintrag ist leer, oder ein Anker wird von keinem Link benutzt.',
        ],
      },
      keywords: {
        en: 'explain message, broken link, missing file, empty entry, unused anchor, duplicate anchor, property has no effect, footnote without text, missing end, what does it mean',
        de: 'Meldung verstehen, kaputter Link, fehlende Datei, leerer Eintrag, unbenutzter Anker, doppelter Anker, wirkungslose Eigenschaft, Fußnote ohne Text, fehlendes Ende, was bedeutet',
      },
    },
    {
      id: 'undo',
      title: { en: 'Undo: text and project', de: 'Rückgängig: Text und Projekt' },
      content: {
        en: [
          '{{key:Edit:undo}} undoes, {{key:Edit:redo}} brings it back. What exactly depends on **where the cursor is**:',
          [
            '| Cursor | Undoes |',
            '|---|---|',
            '| in the text | what you typed last in this entry |',
            '| somewhere else, or the Edit menu | the last change of the project |',
          ],
          '**Example:** you deleted an entry by mistake, and the cursor is in the text of another one. The shortcut would only change your text now. First click into the entry tree or choose Edit -> “Undo”. The menu shows what will be undone.',
          'Project changes are deleted and moved entries, tabs, themes, languages and files. How many steps are remembered is set in the preferences at “Undo steps”.',
        ],
        de: [
          '{{key:Edit:undo}} macht rückgängig, {{key:Edit:redo}} stellt wieder her. Was genau, hängt davon ab, **wo der Cursor ist**:',
          [
            '| Cursor | Macht rückgängig |',
            '|---|---|',
            '| im Text | das zuletzt Getippte in diesem Eintrag |',
            '| woanders, oder Menü Bearbeiten | die letzte Änderung am Projekt |',
          ],
          '**Beispiel:** Du hast aus Versehen einen Eintrag gelöscht, und der Cursor steht im Text eines anderen. Die Tastenkombination würde jetzt nur deinen Text ändern. Klicke zuerst in den Eintragsbaum oder wähle Bearbeiten -> „Rückgängig“. Im Menü steht dabei, was zurückgenommen wird.',
          'Zu den Projektänderungen gehören gelöschte und verschobene Einträge, Tabs, Themes, Sprachen und Dateien. Wie viele Schritte gemerkt werden, steht unter Einstellungen bei „Rückgängig-Schritte“.',
        ],
      },
      keywords: {
        en: 'undo, redo, ctrl+z, ctrl+y, restore deleted entry, history, deleted by accident, step back',
        de: 'Undo, Redo, wiederholen, Strg+Z, Strg+Y, gelöschter Eintrag zurück, Verlauf, aus Versehen gelöscht, Schritt zurück',
      },
    },
    {
      id: 'scrolling',
      title: { en: 'Scrolling and cursor', de: 'Scrollen und Cursor' },
      content: {
        en: [
          'If you scroll in the editor, the preview scrolls along and shows the same place.',
          [
            '| I want to | How to do it |',
            '|---|---|',
            '| quickly read something further up without losing my place | {{key:Editor:scrollLineUp}} and {{key:Editor:scrollLineDown}} |',
            '| go back to where I was writing | {{key:Navigate:focusEditor}} |',
          ],
          'If you switch to another entry and back again, you are where you left off. You can turn this off in the preferences at “Remember the scroll position”.',
        ],
        de: [
          'Scrollst du im Editor, scrollt die Vorschau mit und zeigt dieselbe Stelle.',
          [
            '| Ich will | So geht es |',
            '|---|---|',
            '| kurz weiter oben nachlesen, ohne die Schreibstelle zu verlieren | {{key:Editor:scrollLineUp}} und {{key:Editor:scrollLineDown}} |',
            '| zurück zur Schreibstelle | {{key:Navigate:focusEditor}} |',
          ],
          'Wechselst du zu einem anderen Eintrag und wieder zurück, bist du an der Stelle, an der du aufgehört hast. Das lässt sich in den Einstellungen bei „Scrollposition merken“ abschalten.',
        ],
      },
      keywords: {
        en: 'scroll sync, scroll position, lost cursor, focus',
        de: 'mitscrollen, Sync, Scrollposition, Cursor weg, Fokus',
      },
    },
    {
      id: 'go-to-line',
      title: { en: 'Go to line', de: 'Zu Zeile springen' },
      content: {
        en: [
          'Jumps directly to a line, handy in long entries.',
          '**Example:** a colleague writes: “There is a typo in line 128.” Press {{key:Navigate:goToLine}}, type `128` and Enter. The line is shown while you type. With `Esc` you stay where you were.',
          '`128:5` also jumps to the fifth column. In [Quick open](#quick-open) the same works with `:128`.',
        ],
        de: [
          'Springt direkt zu einer Zeile, praktisch bei langen Einträgen.',
          '**Beispiel:** Eine Kollegin schreibt: „In Zeile 128 ist ein Tippfehler.“ Drücke {{key:Navigate:goToLine}}, tippe `128` und Enter. Schon beim Tippen wird die Zeile gezeigt. Mit `Esc` bleibst du, wo du warst.',
          '`128:5` springt zusätzlich in die fünfte Spalte. In der [Schnellsuche](#quick-open) geht dasselbe mit `:128`.',
        ],
      },
      keywords: {
        en: 'line number, jump, goto',
        de: 'Zeilennummer, springen, gehe zu',
      },
    },
  ],
};
