// Feature guide: Text formatting (format: see ../FeatureTabs.js)
export default {
  id: 'formatting',
  title: { en: 'Text formatting', de: 'Text formatieren' },
  entries: [
    {
      id: 'headings',
      title: { en: 'Headings', de: 'Überschriften' },
      content: {
        en: [
          'Headings structure your page. The number of `#` at the start of the line says how important it is: `#` is the largest, `######` the smallest. After the `#` there is always a space.',
          '{{example}}',
          'Think of a book: `#` is the title, `##` a chapter, `###` a section in it. Don\'t skip a level, then the [table of contents](#toc) that DocForge builds from them is right too.',
          '**Doesn\'t become a heading?** Usually the space is missing: `#Title` is normal text, `# Title` a heading.',
          'Shortcuts for the first three: {{key:Format:h1}}, {{key:Format:h2}}, {{key:Format:h3}}.',
        ],
        de: [
          'Überschriften gliedern deine Seite. Die Zahl der `#` am Zeilenanfang sagt, wie wichtig sie ist: `#` ist die größte, `######` die kleinste. Nach den `#` kommt immer ein Leerzeichen.',
          '{{example}}',
          'Denk an ein Buch: `#` ist der Titel, `##` ein Kapitel, `###` ein Abschnitt darin. Überspringe keine Ebene, dann stimmt auch das [Inhaltsverzeichnis](#toc), das DocForge daraus baut.',
          '**Wird nicht zur Überschrift?** Meist fehlt das Leerzeichen: `#Titel` ist normaler Text, `# Titel` eine Überschrift.',
          'Tastenkürzel für die ersten drei: {{key:Format:h1}}, {{key:Format:h2}}, {{key:Format:h3}}.',
        ],
      },
      example: {
        en: [
          '## Installation',
          '### Windows',
          '#### Requirements',
        ],
        de: [
          '## Installation',
          '### Windows',
          '#### Voraussetzungen',
        ],
      },
      keywords: {
        en: 'title, heading, h1, h2, h3, h4, h5, h6, hash, chapter, heading not working, heading 4',
        de: 'Titel, Überschrift, h1, h2, h3, h4, h5, h6, Raute, Kapitel, wird nicht zur Überschrift, Überschrift 4',
      },
    },
    {
      id: 'paragraphs',
      title: { en: 'Paragraphs and line breaks', de: 'Absätze und Zeilenumbrüche' },
      content: {
        en: [
          'A paragraph ends with an empty line. If you only want to go to the next line, press Enter once.',
          '{{example}}',
          'In many other Markdown programs the single line break disappears and the lines stick together. DocForge shows it the way you write it. Several empty lines in a row give more space.',
        ],
        de: [
          'Ein Absatz endet mit einer Leerzeile. Willst du nur in die nächste Zeile, drücke einmal Enter.',
          '{{example}}',
          'In vielen anderen Markdown-Programmen verschwindet der einfache Zeilenumbruch, und die Zeilen hängen zusammen. DocForge zeigt ihn so, wie du ihn schreibst. Mehrere Leerzeilen hintereinander ergeben mehr Abstand.',
        ],
      },
      example: {
        en: [
          'First line',
          'directly below',
          '',
          'New paragraph',
        ],
        de: [
          'Erste Zeile',
          'direkt darunter',
          '',
          'Neuer Absatz',
        ],
      },
      keywords: {
        en: 'paragraph, empty line, new line, line break, gap, br',
        de: 'Absatz, Leerzeile, neue Zeile, Umbruch, Abstand, br',
      },
    },
    {
      id: 'bold-italic',
      title: { en: 'Bold, italic and both', de: 'Fett, kursiv und beides' },
      content: {
        en: [
          'Put asterisks around the text: one for italic, two for bold, three for both. Or select it and press {{key:Format:bold}} for bold or {{key:Format:italic}} for italic.',
          '{{example}}',
          'Use bold for what nobody may miss, italic for terms and light emphasis.',
          '**Doesn\'t work?** There must be no space at the inner edges: not `** like this **` but `**like this**`.',
        ],
        de: [
          'Setze Sternchen um den Text: eines für kursiv, zwei für fett, drei für beides. Oder markiere ihn und drücke {{key:Format:bold}} für fett oder {{key:Format:italic}} für kursiv.',
          '{{example}}',
          'Fett nimmt man für das, was niemand übersehen darf, kursiv für Begriffe und leichte Betonung.',
          '**Klappt nicht?** Innen darf am Rand kein Leerzeichen sein: `** so nicht **`, sondern `**so**`.',
        ],
      },
      example: {
        en: [
          '**bold**, *italic* or _italic_, ***both***',
        ],
        de: [
          '**fett**, *kursiv* oder _kursiv_, ***beides***',
        ],
      },
      keywords: {
        en: 'strong, emphasis, asterisk, underscore, ctrl+b, ctrl+i, bold text',
        de: 'dick, schräg, hervorheben, Sternchen, Unterstrich, Strg+B, Strg+I, Text formatieren',
      },
    },
    {
      id: 'strikethrough',
      title: { en: 'Strikethrough', de: 'Durchgestrichen' },
      content: {
        en: [
          'Shows that something no longer counts without deleting it. Put two tildes around the text or press {{key:Format:strikethrough}}.',
          '{{example}}',
          'This way readers see what has changed, e.g. for prices or finished items. As with bold, there must be no space at the inner edges.',
        ],
        de: [
          'Zeigt, dass etwas nicht mehr gilt, ohne es zu löschen. Setze zwei Tilden um den Text oder drücke {{key:Format:strikethrough}}.',
          '{{example}}',
          'So sehen Leser, was sich geändert hat, z. B. bei Preisen oder erledigten Punkten. Wie bei Fett darf innen am Rand kein Leerzeichen stehen.',
        ],
      },
      example: {
        en: [
          'Price: ~~20 €~~ 15 €',
        ],
        de: [
          'Preis: ~~20 €~~ 15 €',
        ],
      },
      keywords: {
        en: 'strike, cross out, tilde, deprecated',
        de: 'streichen, Tilde, erledigt, veraltet',
      },
    },
    {
      id: 'mark',
      title: { en: 'Mark (highlighter)', de: 'Markieren (Textmarker)' },
      content: {
        en: [
          'Puts a background behind the text like a highlighter. Put two equals signs around it or press {{key:Format:mark}}.',
          '{{example}}',
          'You set the color in the [theme editor](#theme-colors) at “Marked text”.',
          '**Marked by mistake?** This can happen with comparisons like `a==b` if there are two of them in one line. Write them as [inline code](#inline-code).',
        ],
        de: [
          'Hinterlegt Text wie mit einem Textmarker. Setze zwei Gleichheitszeichen darum oder drücke {{key:Format:mark}}.',
          '{{example}}',
          'Die Farbe stellst du im [Theme-Editor](#theme-colors) bei „Markierter Text“ ein.',
          '**Ungewollt markiert?** Das kann bei Vergleichen wie `a==b` passieren, wenn zwei davon in einer Zeile stehen. Schreibe sie als [Inline-Code](#inline-code).',
        ],
      },
      example: {
        en: [
          'Please answer ==before Friday==.',
        ],
        de: [
          'Bitte ==vor Freitag== antworten.',
        ],
      },
      keywords: {
        en: 'highlight, marker, yellow, equal signs, color text, ctrl+shift+k',
        de: 'Textmarker, Highlight, gelb, hervorheben, Gleichheitszeichen, Text einfärben, Strg+Umschalt+K',
      },
    },
    {
      id: 'inline-code',
      title: { en: 'Inline code', de: 'Inline-Code' },
      content: {
        en: [
          'For code in the middle of a sentence: commands, file names, keys, variables. Put backticks (`` ` ``) around it or press {{key:Format:inline-code}}.',
          '{{example}}',
          'Everything in it is shown exactly as you write it. So `**` doesn\'t make anything bold there.',
          '**In color:** write `{lang=cpp}` directly in front, without a space. Then the code has the same colors as in a [code block](#code-blocks). For several lines, better use a code block.',
        ],
        de: [
          'Für Code mitten im Satz: Befehle, Dateinamen, Tasten, Variablen. Setze Backticks (`` ` ``) darum oder drücke {{key:Format:inline-code}}.',
          '{{example}}',
          'Alles darin wird genau so gezeigt, wie du es schreibst. `**` macht dort also nichts fett.',
          '**In Farbe:** Schreibe `{lang=cpp}` direkt davor, ohne Leerzeichen. Dann hat der Code dieselben Farben wie in einem [Codeblock](#code-blocks). Für mehrere Zeilen nimmst du besser gleich einen Codeblock.',
        ],
      },
      example: {
        en: [
          'Run `npm install`.',
          'In C++ you write {lang=cpp}`const int x = 42;`',
        ],
        de: [
          'Führe `npm install` aus.',
          'In C++ schreibst du {lang=cpp}`const int x = 42;`',
        ],
      },
      keywords: {
        en: 'backtick, code in a sentence, monospace, inline highlighting',
        de: 'Backtick, Code im Satz, Monospace, Sprache im Text',
      },
    },
    {
      id: 'bullet-lists',
      title: { en: 'Bullet lists', de: 'Aufzählungen' },
      content: {
        en: [
          'For things whose order doesn\'t matter. Every line starts with `-` and a space. Insert it with {{key:Format:unordered-list}}.',
          '{{example}}',
          'You indent **sub items** with 2 to 4 spaces. If you press Enter at the end of an item, the next one starts [by itself](#continue-lists).',
          '`*` works instead of `-` too. Other characters before the items, e.g. arrows, are set with [`{bullet=…}`](#list-bullets).',
        ],
        de: [
          'Für Dinge, deren Reihenfolge egal ist. Jede Zeile beginnt mit `-` und einem Leerzeichen. Einfügen mit {{key:Format:unordered-list}}.',
          '{{example}}',
          '**Unterpunkte** rückst du mit 2 bis 4 Leerzeichen ein. Drückst du am Ende eines Punkts Enter, beginnt der nächste [von selbst](#continue-lists).',
          'Statt `-` geht auch `*`. Andere Zeichen vor den Punkten, z. B. Pfeile, stellst du mit [`{bullet=…}`](#list-bullets) ein.',
        ],
      },
      example: {
        en: [
          '- Fruit',
          '  - Apple',
          '  - Pear',
          '- Vegetables',
        ],
        de: [
          '- Obst',
          '  - Apfel',
          '  - Birne',
          '- Gemüse',
        ],
      },
      keywords: {
        en: 'list, bullet points, nested, sub items, dash',
        de: 'Liste, Stichpunkte, Unterpunkte, verschachtelt, Spiegelstrich',
      },
    },
    {
      id: 'list-bullets',
      title: { en: 'Lists: bullets', de: 'Listen: Aufzählungszeichen' },
      content: {
        en: [
          'Changes the character before the items. Write `{bullet=…}` into the line directly above the list.',
          '{{example}}',
          'One value counts for the whole list. Several with commas count for the levels in order: `{bullet=arrow,dash}` means arrows at the top, dashes for the sub items.',
          '{{props:list}}',
        ],
        de: [
          'Ändert das Zeichen vor den Punkten. Schreibe `{bullet=…}` in die Zeile direkt über der Liste.',
          '{{example}}',
          'Ein Wert gilt für die ganze Liste. Mehrere mit Komma gelten der Reihe nach für die Ebenen: `{bullet=arrow,dash}` heißt Pfeile oben, Striche bei den Unterpunkten.',
          '{{props:list}}',
        ],
      },
      example: {
        en: [
          '{bullet=arrow,dash}',
          '- First',
          '  - Below it',
          '- Second',
        ],
        de: [
          '{bullet=arrow,dash}',
          '- Erstens',
          '  - Darunter',
          '- Zweitens',
        ],
      },
      keywords: {
        en: 'disc, circle, square, dash, arrow, no bullet',
        de: 'Punkt, Kreis, Quadrat, Strich, Pfeil, ohne Punkt, bullet',
      },
    },
    {
      id: 'ordered-lists',
      title: { en: 'Ordered lists and `n.`', de: 'Nummerierte Listen und `n.`' },
      content: {
        en: [
          'For steps in a certain order. Insert it with {{key:Format:ordered-list}}.',
          '{{example}}',
          '**What is `n.`?** DocForge then counts on by itself. That saves work: if you add a step in the middle later, you don\'t have to change all the numbers after it. Only the first line needs a number.',
          'If you write numbers everywhere, DocForge shows exactly these. So `5.` stays 5, even if there are only two items before it. This way you can continue a list with the right number after an image or paragraph.',
        ],
        de: [
          'Für Schritte, die in einer bestimmten Reihenfolge kommen. Einfügen mit {{key:Format:ordered-list}}.',
          '{{example}}',
          '**Was ist `n.`?** DocForge zählt dann selbst weiter. Das spart Arbeit: Fügst du später einen Schritt in der Mitte ein, musst du nicht alle Nummern dahinter ändern. Nur die erste Zeile braucht eine Zahl.',
          'Schreibst du überall Zahlen, zeigt DocForge genau diese. `5.` bleibt also 5, auch wenn davor nur zwei Punkte stehen. So kannst du eine Liste nach einem Bild oder Absatz mit der richtigen Nummer fortsetzen.',
        ],
      },
      example: {
        en: [
          '1. Download',
          'n. Install',
          'n. Start',
        ],
        de: [
          '1. Herunterladen',
          'n. Installieren',
          'n. Starten',
        ],
      },
      keywords: {
        en: 'numbering, auto number, 1. 2. 3., order, steps, wrong number, renumber, restart numbering',
        de: 'Nummerierung, automatisch zählen, 1. 2. 3., Reihenfolge, Schritte, falsche Nummer, neu nummerieren, 1)',
      },
    },
    {
      id: 'check-marks',
      title: { en: 'Check marks', de: 'Häkchen' },
      content: {
        en: [
          'For tasks or lists of what exists and what doesn\'t. `[x]` is a check mark, `[ ]` an empty box. Insert it with {{key:Format:check-mark}}.',
          '{{example}}',
          'It also works in numbered lists, in tables and in the middle of a sentence. Readers can\'t click the boxes, they only show what you wrote.',
        ],
        de: [
          'Für Aufgaben oder Listen, was es gibt und was nicht. `[x]` ist ein Haken, `[ ]` ein leeres Kästchen. Einfügen mit {{key:Format:check-mark}}.',
          '{{example}}',
          'Das geht auch in nummerierten Listen, in Tabellen und mitten im Satz. Leser können die Kästchen nicht anklicken, sie zeigen nur, was du geschrieben hast.',
        ],
      },
      example: {
        en: [
          '- [x] Windows',
          '- [x] Linux',
          '- [ ] macOS (coming)',
        ],
        de: [
          '- [x] Windows',
          '- [x] Linux',
          '- [ ] macOS (kommt noch)',
        ],
      },
      keywords: {
        en: 'checkbox, task list, todo, tick, box, cannot click checkbox, checklist',
        de: 'Checkbox, Aufgabenliste, To-do, abhaken, Kästchen, abhaken geht nicht, Checkliste',
      },
    },
    {
      id: 'quotes',
      title: { en: 'Quotes', de: 'Zitate' },
      content: {
        en: [
          'Sets off text that comes from someone else or adds something. Every line starts with `>`. Insert it with {{key:Format:blockquote}}.',
          '{{example}}',
          [
            '| Character | Effect |',
            '|---|---|',
            '| `>` alone | empty line in the quote, so a new paragraph |',
            '| `> -` | a list in the quote |',
            '| `> >` | a quote in the quote, e.g. for an answer to an answer |',
          ],
          'Headings, tables and code blocks work in it too. **Not** possible are properties with `{…}`, collapsible sections, the texts of footnotes and `[toc]`.',
          'For “Careful” or “Tip” there are [callouts](#callouts), they stand out more.',
        ],
        de: [
          'Setzt Text ab, der von jemand anderem stammt oder etwas ergänzt. Jede Zeile beginnt mit `>`. Einfügen mit {{key:Format:blockquote}}.',
          '{{example}}',
          [
            '| Zeichen | Wirkung |',
            '|---|---|',
            '| `>` allein | Leerzeile im Zitat, also ein neuer Absatz |',
            '| `> -` | eine Liste im Zitat |',
            '| `> >` | ein Zitat im Zitat, z. B. bei einer Antwort auf eine Antwort |',
          ],
          'Auch Überschriften, Tabellen und Codeblöcke gehen darin. **Nicht** möglich sind Eigenschaften mit `{…}`, einklappbare Abschnitte, die Texte von Fußnoten und `[toc]`.',
          'Für „Achtung“ oder „Tipp“ gibt es [Hinweisboxen](#callouts), die fallen mehr auf.',
        ],
      },
      example: {
        en: [
          '> A quote',
          '>',
          '> - with a list',
          '> > and a quote in it',
        ],
        de: [
          '> Ein Zitat',
          '>',
          '> - mit einer Liste',
          '> > und einem Zitat darin',
        ],
      },
      keywords: {
        en: 'blockquote, cite, greater than, nested',
        de: 'Blockquote, zitieren, größer als, verschachtelt',
      },
    },
    {
      id: 'callouts',
      title: { en: 'Callout boxes', de: 'Hinweisboxen' },
      content: {
        en: [
          'Colored boxes with a symbol for everything readers shouldn\'t miss. It is a [quote](#quotes) whose first line names the kind.',
          '{{example}}',
          'Text after the kind becomes the title. If you leave it out, the kind is shown there.',
          [
            '| Kind | What for |',
            '|---|---|',
            '| `[!NOTE]` | good to know |',
            '| `[!TIP]` | this makes it easier |',
            '| `[!IMPORTANT]` | it doesn\'t work without this |',
            '| `[!WARNING]` | something can go wrong here |',
            '| `[!CAUTION]` | something gets lost or breaks here |',
          ],
          'If you type `>` at the start of a line, the editor suggests them. They work on GitHub too. You set the colors in the [theme](#theme-colors).',
        ],
        de: [
          'Farbige Kästen mit Symbol für alles, was Leser nicht übersehen sollen. Es ist ein [Zitat](#quotes), dessen erste Zeile die Art nennt.',
          '{{example}}',
          'Text hinter der Art wird zum Titel. Lässt du ihn weg, steht dort die Art auf Englisch.',
          [
            '| Art | Wofür |',
            '|---|---|',
            '| `[!NOTE]` | gut zu wissen |',
            '| `[!TIP]` | so geht es leichter |',
            '| `[!IMPORTANT]` | ohne das klappt es nicht |',
            '| `[!WARNING]` | hier kann etwas schiefgehen |',
            '| `[!CAUTION]` | hier geht etwas verloren oder kaputt |',
          ],
          'Tippst du `>` am Zeilenanfang, schlägt der Editor sie vor. Auf GitHub sehen sie genauso aus. Die Farben stellst du im [Theme](#theme-colors) ein.',
        ],
      },
      example: {
        en: [
          '> [!TIP] Save faster',
          '> Press Ctrl + S.',
          '',
          '> [!WARNING] Back up first',
          '> This step can\'t be undone.',
        ],
        de: [
          '> [!TIP] Schneller speichern',
          '> Drücke Strg + S.',
          '',
          '> [!WARNING] Erst sichern',
          '> Dieser Schritt lässt sich nicht rückgängig machen.',
        ],
      },
      keywords: {
        en: 'info box, note, tip, warning, caution, important, admonition, alert, callout, colored box, panel',
        de: 'Info-Box, Hinweis, Tipp, Warnung, Achtung, Vorsicht, Kasten, Admonition, Alert, Callout, farbiger Kasten, Notizbox',
      },
    },
    {
      id: 'footnotes',
      title: { en: 'Footnotes', de: 'Fußnoten' },
      content: {
        en: [
          'For extra info that would get in the way in the sentence, e.g. a source. The text only has a small number, its text is at the end of the page. Insert it with {{key:Format:footnote}}.',
          '{{example}}',
          '**Two parts belong together:**',
          [
            '| Part | Where |',
            '|---|---|',
            '| `[^height]` | where the number should be |',
            '| `[^height]: At sea level.` | in its own line, anywhere in the entry |',
          ],
          'Nobody sees the name `height`, it only connects the two. DocForge gives the numbers by the order in the text. Readers can move the mouse over the number and don\'t have to scroll down.',
        ],
        de: [
          'Für eine Zusatzinfo, die im Satz stören würde, z. B. eine Quelle. Im Text steht nur eine kleine Nummer, der Text dazu am Ende der Seite. Einfügen mit {{key:Format:footnote}}.',
          '{{example}}',
          '**Zwei Teile gehören zusammen:**',
          [
            '| Teil | Wo |',
            '|---|---|',
            '| `[^hoehe]` | dort, wo die Nummer stehen soll |',
            '| `[^hoehe]: Auf Meereshöhe.` | in einer eigenen Zeile, irgendwo im Eintrag |',
          ],
          'Den Namen `hoehe` sieht niemand, er verbindet nur die beiden. Die Nummern vergibt DocForge nach der Reihenfolge im Text. Leser können mit der Maus über die Nummer fahren und müssen nicht nach unten scrollen.',
        ],
      },
      example: {
        en: [
          'Water boils at 100 °C[^height].',
          '',
          '[^height]: At sea level.',
        ],
        de: [
          'Wasser kocht bei 100 °C[^hoehe].',
          '',
          '[^hoehe]: Auf Meereshöhe.',
        ],
      },
      keywords: {
        en: 'note, source, reference, superscript number, citation',
        de: 'Anmerkung, Quelle, Quellenangabe, hochgestellte Zahl, Beleg',
      },
    },
    {
      id: 'horizontal-rule',
      title: { en: 'Horizontal rule', de: 'Horizontale Linie' },
      content: {
        en: [
          'Separates two topics with a line. Write `---` alone in a line with an empty line before and after. Insert it with {{key:Format:hr}}.',
          '{{example}}',
          'A heading is often better because it also says what comes next. The line fits if there is no name for it, e.g. before a closing remark.',
        ],
        de: [
          'Trennt zwei Themen mit einer Linie. Schreibe `---` allein in eine Zeile, mit je einer Leerzeile davor und danach. Einfügen mit {{key:Format:hr}}.',
          '{{example}}',
          'Oft ist eine Überschrift besser, denn sie sagt auch, was danach kommt. Die Linie passt, wenn es keinen Namen dafür gibt, z. B. vor einer Schlussbemerkung.',
        ],
      },
      example: {
        en: [
          'Above',
          '',
          '---',
          '',
          'Below',
        ],
        de: [
          'Darüber',
          '',
          '---',
          '',
          'Darunter',
        ],
      },
      keywords: {
        en: 'line, divider, separator, hr',
        de: 'Linie, Strich, Trenner, hr, Trennlinie',
      },
    },
    {
      id: 'web-links',
      title: { en: 'Web links', de: 'Web-Links' },
      content: {
        en: [
          'Leads to a page on the internet. The square brackets have what people read, the round ones where it goes. Insert it with {{key:Format:link}}.',
          '{{example}}',
          'If you only write the address, it becomes clickable by itself. In the export web links open in a new browser tab.',
          '**The address shouldn\'t be clickable?** Add a backslash: `https\\://example.com`.',
          'To link to another page of **your** docs, use [`[[slug]]`](#links).',
        ],
        de: [
          'Führt zu einer Seite im Internet. In eckigen Klammern steht, was man liest, in runden, wohin es geht. Einfügen mit {{key:Format:link}}.',
          '{{example}}',
          'Schreibst du nur die Adresse hin, wird sie von selbst anklickbar. Im Export öffnen sich Web-Links in einem neuen Browser-Tab.',
          '**Adresse soll nicht anklickbar sein?** Setze einen Backslash davor: `https\\://example.com`.',
          'Zu einer anderen Seite **deiner** Doku verlinkst du mit [`[[slug]]`](#links).',
        ],
      },
      example: {
        en: [
          '[Website](https://example.com) or https://example.com',
        ],
        de: [
          '[Webseite](https://example.com) oder https://example.com',
        ],
      },
      keywords: {
        en: 'url, link, web address, external link, website, autolink',
        de: 'URL, Link, Internetadresse, externer Link, Webseite, automatisch verlinken',
      },
    },
    {
      id: 'comments',
      title: { en: 'Comments', de: 'Kommentare' },
      content: {
        en: [
          'Notes for you or your team. They are in the text, but readers never see them, neither in the preview nor in the export.',
          [
            '```',
            'The app needs 200 MB of memory.',
            '<!-- TODO: still true since version 3? -->',
            '```',
          ],
          'A comment can go over several lines. {{key:Format:comment}} turns the selected lines into a comment and back again, see [Comment out lines](#comment-lines).',
          'If text should only be missing in **some** exports, use [tags](#tags) instead.',
        ],
        de: [
          'Notizen für dich oder dein Team. Sie stehen im Text, aber Leser sehen sie nie, weder in der Vorschau noch im Export.',
          [
            '```',
            'Die App braucht 200 MB Speicher.',
            '<!-- TODO: stimmt das noch seit Version 3? -->',
            '```',
          ],
          'Ein Kommentar darf über mehrere Zeilen gehen. Mit {{key:Format:comment}} machst du aus den markierten Zeilen einen Kommentar und wieder zurück, siehe [Zeilen auskommentieren](#comment-lines).',
          'Soll Text nur in **manchen** Exporten fehlen, nimm stattdessen [Tags](#tags).',
        ],
      },
      keywords: {
        en: 'hide, note, invisible, comment out',
        de: 'verstecken, Notiz, unsichtbar, auskommentieren',
      },
    },
    {
      id: 'escaping',
      title: { en: 'Escape characters with `\\`', de: 'Zeichen maskieren mit `\\`' },
      content: {
        en: [
          'Some characters have a meaning in Markdown, e.g. `*` for italic. If you want to show the character itself, put a backslash `\\` in front.',
          '{{example}}',
          [
            '| I want to show | I write |',
            '|---|---|',
            '| a `*` | `\\*` |',
            '| `#1` at the start of a line | `\\#1` |',
            '| a `|` in a table | `\\|` |',
            '| `[text]` | `\\[text\\]` |',
            '| a backslash | `\\\\` |',
          ],
          'You don\'t need this in [inline code](#inline-code) and code blocks, everything stays as it is there.',
        ],
        de: [
          'Manche Zeichen haben in Markdown eine Bedeutung, z. B. `*` für kursiv. Willst du das Zeichen selbst zeigen, setze einen Backslash `\\` davor.',
          '{{example}}',
          [
            '| Ich will zeigen | Ich schreibe |',
            '|---|---|',
            '| ein `*` | `\\*` |',
            '| `#1` am Zeilenanfang | `\\#1` |',
            '| ein `|` in einer Tabelle | `\\|` |',
            '| `[Text]` | `\\[Text\\]` |',
            '| einen Backslash | `\\\\` |',
          ],
          'In [Inline-Code](#inline-code) und Codeblöcken brauchst du das nicht, dort bleibt alles, wie es ist.',
        ],
      },
      example: {
        en: [
          '5 \\* 3 \\* 2 = 30',
        ],
        de: [
          '5 \\* 3 \\* 2 = 30',
        ],
      },
      keywords: {
        en: 'backslash, escape, show asterisk, literal, special characters',
        de: 'Backslash, Escape, Sternchen anzeigen, als Text zeigen, Sonderzeichen',
      },
    },
    {
      id: 'not-supported',
      title: { en: 'What is not supported', de: 'Was nicht geht' },
      content: {
        en: [
          'So you don\'t search in vain:',
          [
            '| Doesn\'t exist | Use instead |',
            '|---|---|',
            '| HTML tags like `<br>` or `<b>`, they appear as text | [line break](#paragraphs), [bold](#bold-italic) |',
            '| a heading by `===` in the line below | `# Title` |',
            '| underlined text | bold or [mark](#mark) |',
            '| your own text colors | [mark](#mark) or a [callout](#callouts) |',
            '| formulas in LaTeX | characters like `x²`, an image or a [function diagram](#diagram-plot) |',
            '| spell check | check the text in another program |',
          ],
        ],
        de: [
          'Damit du nicht vergeblich suchst:',
          [
            '| Gibt es nicht | Nimm stattdessen |',
            '|---|---|',
            '| HTML-Tags wie `<br>` oder `<b>`, sie erscheinen als Text | [Zeilenumbruch](#paragraphs), [fett](#bold-italic) |',
            '| Überschrift durch `===` in der Zeile darunter | `# Titel` |',
            '| Text unterstreichen | fett oder [markieren](#mark) |',
            '| eigene Textfarben | [markieren](#mark) oder eine [Hinweisbox](#callouts) |',
            '| Formeln in LaTeX | Zeichen wie `x²`, ein Bild oder ein [Funktionsdiagramm](#diagram-plot) |',
            '| Rechtschreibprüfung | den Text in einem anderen Programm prüfen |',
          ],
        ],
      },
      keywords: {
        en: 'html, div, br, kbd, does not work, underline, spell check, text color, latex',
        de: 'HTML, div, br, kbd, funktioniert nicht, unterstreichen, Rechtschreibprüfung, Textfarbe, LaTeX',
      },
    },
  ],
};
