// Feature guide: Appearance and doc themes (format: see ../FeatureTabs.js)
export default {
  id: 'appearance',
  title: { en: 'Appearance and doc themes', de: 'Darstellung und Doc-Themes' },
  entries: [
    {
      id: 'appearance',
      title: { en: 'Appearance manager', de: 'Darstellungsverwaltung' },
      content: {
        en: [
          'Here you manage everything that sets the look of your docs. There are three kinds:',
          [
            '| Kind | Sets | Example |',
            '|---|---|---|',
            '| Doc themes | colors, fonts and layout of the pages | dark page with blue links |',
            '| Languages | what is recognized in the code | “`if` is a keyword” |',
            '| Language styles | the colors in the code | “keywords are purple” |',
          ],
          'Every card shows a small preview. In the menu of the card (“⋯”) you can duplicate, rename, export and delete.',
          '**Change something built-in:** not possible directly. Duplicate it and edit the copy, so you still have the original.',
          'With the search field and the buttons next to it you filter and sort the cards: unsorted, newest first or from A to Z.',
          '![Appearance manager](features/appearance.webp)',
        ],
        de: [
          'Hier verwaltest du alles, was das Aussehen deiner Doku bestimmt. Es gibt drei Arten:',
          [
            '| Art | Bestimmt | Beispiel |',
            '|---|---|---|',
            '| Doc-Themes | Farben, Schriften und Layout der Seiten | dunkle Seite mit blauen Links |',
            '| Sprachen | was im Code erkannt wird | „`if` ist ein Schlüsselwort“ |',
            '| Sprachstile | die Farben im Code | „Schlüsselwörter sind lila“ |',
          ],
          'Jede Karte zeigt eine kleine Vorschau. Im Menü der Karte („⋯“) kannst du duplizieren, umbenennen, exportieren und löschen.',
          '**Mitgeliefertes ändern:** Das geht nicht direkt. Dupliziere es und bearbeite die Kopie, so hast du das Original immer noch.',
          'Mit dem Suchfeld und den Knöpfen daneben filterst und sortierst du die Karten: unsortiert, neueste zuerst oder von A bis Z.',
          '![Darstellungsverwaltung](features/appearance.webp)',
        ],
      },
      keywords: {
        en: 'look, design, manager, built-in, cards',
        de: 'Aussehen, Design, Verwaltung, mitgeliefert, Karten',
      },
    },
    {
      id: 'use-theme',
      title: { en: 'Use a doc theme', de: 'Doc-Theme verwenden' },
      content: {
        en: [
          'A doc theme only has an effect once you choose it for the project. After that it counts for the preview and for every export.',
          [
            '1. Open Appearance.',
            'n. Choose “Use theme” in the menu of the theme card.',
          ],
          'It is faster with the command bar: {{key:Navigate:commands}}, then “Doc theme: use for this project…” and type the name.',
          'Every project remembers its own theme. During the export you can use another one once, e.g. a light one for a PDF that will be printed.',
        ],
        de: [
          'Ein Doc-Theme wirkt erst, wenn du es für das Projekt auswählst. Danach gilt es für die Vorschau und für jeden Export.',
          [
            '1. Die Darstellung öffnen.',
            'n. Im Menü der Theme-Karte „Theme verwenden“ wählen.',
          ],
          'Schneller geht es mit der Befehlsleiste: {{key:Navigate:commands}}, dann „Doc-Theme: für dieses Projekt verwenden…“ und den Namen tippen.',
          'Jedes Projekt merkt sich sein eigenes Theme. Beim Export kannst du einmalig ein anderes nehmen, z. B. ein helles für ein PDF, das gedruckt wird.',
        ],
      },
      keywords: {
        en: 'activate theme, switch theme, choose theme, change look',
        de: 'Theme aktivieren, Theme wechseln, Theme auswählen, anderes Aussehen',
      },
    },
    {
      id: 'built-in-themes',
      title: { en: 'Built-in doc themes', de: 'Mitgelieferte Doc-Themes' },
      content: {
        en: [
          'These doc themes are there from the start:',
          '{{docThemes}}',
          'If you almost like one, duplicate it and only change what bothers you. That is much faster than starting from scratch.',
        ],
        de: [
          'Diese Doc-Themes sind von Anfang an da:',
          '{{docThemes}}',
          'Gefällt dir eines fast, dupliziere es und ändere nur, was dich stört. Das ist viel schneller, als bei null anzufangen.',
        ],
      },
      keywords: {
        en: 'design, dark, light, ready-made, use theme, switch theme',
        de: 'Design, dunkel, hell, fertige Themes, Theme verwenden, Theme wechseln',
      },
    },
    {
      id: 'theme-kinds',
      title: { en: 'Doc theme or app theme', de: 'Doc-Theme oder App-Theme' },
      content: {
        en: [
          'There are two kinds of themes that are easy to mix up:',
          [
            '| | Doc theme | App theme |',
            '|---|---|---|',
            '| Changes | your docs: preview and export | the program DocForge: menus, sidebars, editor |',
            '| Do your readers see it? | yes | no, only you |',
            '| Belongs to | a project | your computer |',
            '| Where to set it | [Appearance](#appearance) | [Preferences -> App theme](#app-themes) |',
          ],
          '**Example:** you like to work in the dark, your customers want a light manual. Then use a dark app theme and a light doc theme.',
        ],
        de: [
          'Es gibt zwei Arten von Themes, die man leicht verwechselt:',
          [
            '| | Doc-Theme | App-Theme |',
            '|---|---|---|',
            '| Ändert | deine Doku: Vorschau und Export | das Programm DocForge: Menüs, Seitenleisten, Editor |',
            '| Sehen es deine Leser? | ja | nein, nur du |',
            '| Gehört zu | einem Projekt | deinem Rechner |',
            '| Einstellen | [Darstellung](#appearance) | [Einstellungen -> App-Theme](#app-themes) |',
          ],
          '**Beispiel:** Du arbeitest gern dunkel, deine Kunden wollen eine helle Anleitung. Dann nimmst du ein dunkles App-Theme und ein helles Doc-Theme.',
        ],
      },
      keywords: {
        en: 'difference, confused, colors do not change',
        de: 'Unterschied, verwechselt, Farben ändern sich nicht',
      },
    },
    {
      id: 'theme-colors',
      title: { en: 'Theme editor: colors', de: 'Theme-Editor: Farben' },
      content: {
        en: [
          'On the page “Appearance” you set every color of your docs. On the right you see right away how it looks.',
          '**Example, use your company color:**',
          [
            '1. Duplicate a ready theme and open it.',
            'n. Enter the company color at “Accent”, e.g. `#E4572E`. It appears at everything highlighted, e.g. the active entry in the navigation.',
            'n. Set “Link” to the same color.',
            'n. Check in the preview whether everything is easy to read.',
          ],
          '**These groups exist:** base (backgrounds and borders), text, accent, links, code, tables, lists, marked text, callouts, footnotes, sections, diagrams, header, sidebar and table of contents. The corner radius (how round the corners are) and the width of the scrollbar are here too.',
          'You don\'t know what a color changes? Move the mouse over it, see [Show what a color changes](#theme-flash).',
          '![Theme editor](features/theme-editor.webp)',
        ],
        de: [
          'Auf der Seite „Aussehen“ stellst du jede Farbe deiner Doku ein. Rechts siehst du sofort, wie es wirkt.',
          '**Beispiel, Firmenfarbe einbauen:**',
          [
            '1. Ein fertiges Theme duplizieren und öffnen.',
            'n. Bei „Akzent“ die Firmenfarbe eintragen, z. B. `#E4572E`. Sie erscheint bei allem, was hervorgehoben ist, z. B. beim aktiven Eintrag in der Navigation.',
            'n. „Link“ auf dieselbe Farbe setzen.',
            'n. In der Vorschau prüfen, ob man alles gut lesen kann.',
          ],
          '**Diese Gruppen gibt es:** Basis (Hintergründe und Rahmen), Text, Akzent, Links, Code, Tabellen, Listen, markierter Text, Hinweisboxen, Fußnoten, Abschnitte, Diagramme, Header, Seitenleiste und Inhaltsverzeichnis. Hier stehen auch der Eckenradius (wie rund die Ecken sind) und die Breite der Scrollleiste.',
          'Weißt du nicht, was eine Farbe ändert? Fahre mit der Maus darüber, siehe [Zeigen, was eine Farbe ändert](#theme-flash).',
          '![Theme-Editor](features/theme-editor.webp)',
        ],
      },
      keywords: {
        en: 'change color, background, accent color, link color, rounded corners, scrollbar',
        de: 'Farbe ändern, Hintergrund, Akzentfarbe, Linkfarbe, runde Ecken, Scrollleiste',
      },
    },
    {
      id: 'theme-optional',
      title: { en: 'Optional colors', de: 'Optionale Farben' },
      content: {
        en: [
          'You don\'t have to set many of the colors at all. They automatically use another one so the theme fits together. You recognize them by the switch “Override …”.',
          [
            '| Color | Uses without its own |',
            '|---|---|',
            '| Check marks in lists | the accent |',
            '| Titles of sections | the color of the headings |',
            '| Header and sidebar | the base colors |',
          ],
          '**Example:** you change the accent from blue to orange. The check marks become orange by themselves. If you prefer them green, turn on “Override check mark color” at “List” and choose green. If you turn it off again, they follow the accent again.',
        ],
        de: [
          'Viele Farben musst du gar nicht einstellen. Sie übernehmen automatisch eine andere, damit das Theme zusammenpasst. Du erkennst sie an dem Schalter „Eigene …“.',
          [
            '| Farbe | Übernimmt ohne eigene |',
            '|---|---|',
            '| Häkchen in Listen | den Akzent |',
            '| Titel von Abschnitten | die Farbe der Überschriften |',
            '| Header und Seitenleiste | die Basisfarben |',
          ],
          '**Beispiel:** Du änderst den Akzent von Blau auf Orange. Die Häkchen werden von selbst orange. Sollen sie lieber grün sein, schalte bei „Liste“ die „Eigene Farbe für Häkchen“ ein und wähle Grün. Schaltest du sie wieder aus, folgen sie wieder dem Akzent.',
        ],
      },
      keywords: {
        en: 'checkbox, grayed out, inherited, default color, override',
        de: 'Häkchen davor, ausgegraut, geerbt, Standardfarbe, Override',
      },
    },
    {
      id: 'theme-layout',
      title: { en: 'Theme editor: layout and fonts', de: 'Theme-Editor: Layout und Schrift' },
      content: {
        en: [
          'On the page “Layout” you set what is where on the exported page and which font is used.',
          [
            '| Area | What you set |',
            '|---|---|',
            '| Header | the bar with the project name: at the top, in the sidebar or not at all |',
            '| Sidebar | the navigation: left or right, how wide |',
            '| Table of contents | the headings of the page: show it, side, width |',
            '| Content | how wide the text gets at most |',
            '| Search | whether readers can search |',
            '| Typography | font (system, serif, mono) and sizes for text, code and H1 to H6 |',
          ],
          '**Example, text is hard to read:** on large screens the lines get very long. Set the max width of the content to about 800 px.',
          '**Background of the header:** `solid` is a fixed color, `transparent` is see-through, and with `blur` the text shines through blurred while scrolling.',
          'Widths can be in pixels, in percent or “Fit content”, then they follow the longest name.',
        ],
        de: [
          'Auf der Seite „Layout“ bestimmst du, was auf der exportierten Seite wo steht, und welche Schrift benutzt wird.',
          [
            '| Bereich | Was du einstellst |',
            '|---|---|',
            '| Header | die Leiste mit dem Projektnamen: oben, in der Seitenleiste oder gar nicht |',
            '| Seitenleiste | die Navigation: links oder rechts, wie breit |',
            '| Inhaltsverzeichnis | die Überschriften der Seite: anzeigen, Seite, Breite |',
            '| Inhalt | wie breit der Text höchstens wird |',
            '| Suche | ob Leser suchen können |',
            '| Typografie | Schriftart (System, Serifen, Monospace) und Größen für Text, Code und H1 bis H6 |',
          ],
          '**Beispiel, Text liest sich schlecht:** Auf großen Bildschirmen laufen die Zeilen sehr weit. Setze die maximale Breite des Inhalts auf etwa 800 px.',
          '**Hintergrund des Headers:** `solid` ist eine feste Farbe, `transparent` durchsichtig, und bei `blur` scheint der Text beim Scrollen verschwommen durch.',
          'Die Breiten gehen in Pixeln, in Prozent oder „An Inhalt anpassen“, dann richten sie sich nach dem längsten Namen.',
        ],
      },
      keywords: {
        en: 'header, page width, navigation, hide search, toc position, font size, font, text too small, typography',
        de: 'Kopfzeile, Seitenbreite, Navigation, Suche ausblenden, Inhaltsverzeichnis links, Schriftgröße, Font, Schrift zu klein, Schriftart ändern',
      },
    },
    {
      id: 'theme-spacing',
      title: { en: 'Theme editor: spacing', de: 'Theme-Editor: Abstände' },
      content: {
        en: [
          'On the page “Spacing” you set how airy or tight your docs look.',
          [
            '| Setting | Effect |',
            '|---|---|',
            '| Line height | space between the lines of a paragraph |',
            '| Gaps | space after paragraphs, code blocks, list items and other elements |',
            '| Padding | space between the border and the text, e.g. in table cells |',
          ],
          '**Example:** API docs with large tables should fit on one page. Make the padding of the table cells smaller. A manual for reading looks better with a larger line height.',
        ],
        de: [
          'Auf der Seite „Abstände“ stellst du ein, wie luftig oder eng deine Doku aussieht.',
          [
            '| Einstellung | Wirkung |',
            '|---|---|',
            '| Zeilenhöhe | Platz zwischen den Zeilen eines Absatzes |',
            '| Abstände | Platz nach Absätzen, Codeblöcken, Listeneinträgen und anderen Elementen |',
            '| Innenabstand | Platz zwischen Rand und Text, z. B. in Tabellenzellen |',
          ],
          '**Beispiel:** Eine API-Doku mit großen Tabellen soll auf eine Seite passen. Verkleinere den Innenabstand der Tabellenzellen. Ein Handbuch zum Lesen wirkt dagegen besser mit größerer Zeilenhöhe.',
        ],
      },
      keywords: {
        en: 'line height, paragraph, too much space, padding, gap',
        de: 'Zeilenabstand, Absatz, Abstand zu groß, enger, luftiger',
      },
    },
    {
      id: 'theme-languages',
      title: { en: 'Theme editor: languages', de: 'Theme-Editor: Sprachen' },
      content: {
        en: [
          'A theme also has colors for code. On the page “Languages” you set which [style](#style) is used for which programming language.',
          '**Example:** your new theme is light, but the code is hard to read because it still uses the colors for dark themes.',
          [
            '1. Open the page “Languages” in the theme editor.',
            'n. Click JavaScript.',
            'n. Choose “Light+” or “GitHub Light”.',
            'n. Do the same for the other languages you use.',
          ],
          'Your own styles can be chosen here too. This is the step people often forget: a new style only has an effect once you choose it here.',
        ],
        de: [
          'Ein Theme hat auch Farben für Code. Auf der Seite „Sprachen“ legst du fest, welcher [Stil](#style) für welche Programmiersprache benutzt wird.',
          '**Beispiel:** Dein neues Theme ist hell, aber der Code ist kaum zu lesen, weil er noch die Farben für dunkle Themes benutzt.',
          [
            '1. Im Theme-Editor die Seite „Sprachen“ öffnen.',
            'n. JavaScript anklicken.',
            'n. „Light+“ oder „GitHub Light“ wählen.',
            'n. Für die anderen Sprachen genauso, die du benutzt.',
          ],
          'Auch eigene Stile stehen hier zur Auswahl. Das ist der Schritt, der oft vergessen wird: Ein neuer Stil wirkt erst, wenn du ihn hier auswählst.',
        ],
      },
      keywords: {
        en: 'code colors, assign style, mapping, dracula',
        de: 'Codefarben, Stil zuordnen, Mapping, Dracula',
      },
    },
    {
      id: 'theme-flash',
      title: { en: 'Show what a color changes', de: 'Zeigen, was eine Farbe ändert' },
      content: {
        en: [
          'With more than a hundred settings you often don\'t know what “Background Elevated” actually is. Move the mouse over a color in the theme editor and everything with this color pulses in the preview.',
          '**Example:** you are looking for the color of the top bar of code blocks. Go through the colors with the mouse until exactly this bar flashes.',
          'If the flashing is too strong or too slow, change it under Preferences -> Theme editor. Strength 0 turns it off.',
        ],
        de: [
          'Bei über hundert Einstellungen weiß man oft nicht, was „Hintergrund erhöht“ eigentlich ist. Fahre im Theme-Editor mit der Maus über eine Farbe, und alles, was diese Farbe hat, pulsiert in der Vorschau.',
          '**Beispiel:** Du suchst die Farbe der Kopfzeile von Codeblöcken. Gehe mit der Maus die Farben durch, bis genau diese Zeile blinkt.',
          'Ist dir das Blinken zu stark oder zu langsam, ändere es unter Einstellungen -> Theme-Editor. Stärke 0 schaltet es aus.',
        ],
      },
      keywords: {
        en: 'blink, pulse, where is the color used',
        de: 'blinkt, pulsiert, wo wird die Farbe benutzt',
      },
    },
    {
      id: 'theme-preview',
      title: { en: 'Preview with showcase or project', de: 'Vorschau mit Beispiel oder Projekt' },
      content: {
        en: [
          'Above the preview in the theme editor you choose what it shows:',
          [
            '| Choice | Shows | Good for |',
            '|---|---|---|',
            '| Showcase | a page with all elements: tables, code, lists, callouts … | not forgetting anything |',
            '| Open Project | your own docs | seeing how it really looks |',
          ],
          'Start with the showcase. Your project may have no footnotes right now, and you only notice weeks later that nobody can read them.',
        ],
        de: [
          'Über der Vorschau im Theme-Editor wählst du, was sie zeigt:',
          [
            '| Auswahl | Zeigt | Gut für |',
            '|---|---|---|',
            '| Beispiel | eine Seite mit allen Elementen: Tabellen, Code, Listen, Hinweisboxen … | nichts vergessen |',
            '| Geöffnetes Projekt | deine eigene Doku | sehen, wie es wirklich aussieht |',
          ],
          'Fang mit dem Beispiel an. Dein Projekt hat vielleicht gerade keine Fußnoten, und du merkst erst Wochen später, dass man sie nicht lesen kann.',
        ],
      },
      keywords: {
        en: 'showcase, own project, test',
        de: 'Showcase, eigenes Projekt, testen',
      },
    },
    {
      id: 'theme-values',
      title: { en: 'Copy and reset values', de: 'Werte kopieren und zurücksetzen' },
      content: {
        en: [
          'With a right click on a setting in the theme editor you can reset it or copy its value and paste it at another one.',
          '**Example:** links and accent should have exactly the same blue. Right-click “Accent”, copy, right-click “Link”, paste.',
          'The button “Reset” sets **all** values back to the start. It asks first.',
          'Your changes have an effect in the whole project right away. If you leave the editor, it asks whether you want to keep them. With “Don\'t save” everything is as before, so you can try things without risk.',
        ],
        de: [
          'Mit einem Rechtsklick auf eine Einstellung im Theme-Editor kannst du sie zurücksetzen oder ihren Wert kopieren und bei einer anderen einfügen.',
          '**Beispiel:** Links und Akzent sollen genau dasselbe Blau haben. Rechtsklick auf „Akzent“, kopieren, Rechtsklick auf „Link“, einfügen.',
          'Der Knopf „Zurücksetzen“ stellt **alle** Werte auf den Anfang zurück. Er fragt vorher nach.',
          'Deine Änderungen wirken sofort im ganzen Projekt. Verlässt du den Editor, fragt er, ob du sie behalten willst. Mit „Nicht speichern“ ist alles wieder wie vorher, du kannst also gefahrlos ausprobieren.',
        ],
      },
      keywords: {
        en: 'right click, default value, copy, copy color, reset to default',
        de: 'Rechtsklick, Standardwert, kopieren, Farbe übernehmen, Werkseinstellung',
      },
    },
    {
      id: 'color-picker',
      title: { en: 'Color picker', de: 'Farbwähler' },
      content: {
        en: [
          'The color picker opens when you click a color field. There are four views, use the one you like best:',
          [
            '| View | Good for |',
            '|---|---|',
            '| Color square | choosing a color quickly |',
            '| Color wheel | finding colors that go together |',
            '| HSL sliders | making the same color lighter or stronger |',
            '| RGB sliders | setting exact values |',
          ],
          '**Use a color from somewhere else:** with the eyedropper you click any place on the screen, also outside of the app, e.g. your company logo in the browser. If you have a code like `#3B82F6`, type it in directly.',
          'The colors your theme already uses are below. So everything stays consistent.',
          'You set which view it opens with in the preferences at “Color picker”.',
        ],
        de: [
          'Der Farbwähler öffnet sich, wenn du auf ein Farbfeld klickst. Es gibt vier Ansichten, nimm die, mit der du am besten zurechtkommst:',
          [
            '| Ansicht | Gut für |',
            '|---|---|',
            '| Farbquadrat | schnell eine Farbe aussuchen |',
            '| Farbrad | passende Farben finden |',
            '| HSL-Regler | dieselbe Farbe heller oder kräftiger machen |',
            '| RGB-Regler | genaue Werte einstellen |',
          ],
          '**Farbe von woanders übernehmen:** Mit der Pipette klickst du auf irgendeine Stelle des Bildschirms, auch außerhalb der App, z. B. auf das Logo deiner Firma im Browser. Hast du einen Code wie `#3B82F6`, tippe ihn direkt ein.',
          'Darunter stehen die Farben, die dein Theme schon benutzt. So bleibt alles einheitlich.',
          'Mit welcher Ansicht er sich öffnet, steht in den Einstellungen unter „Farbwähler“.',
        ],
      },
      keywords: {
        en: 'color picker, eyedropper, hex, rgb, hsl',
        de: 'Colorpicker, Pipette, Hex, RGB, HSL',
      },
    },
    {
      id: 'share-themes',
      title: { en: 'Share themes', de: 'Themes teilen' },
      content: {
        en: [
          'Your own doc theme belongs to the project you made it in. For other projects, save it as a `.dftheme` file.',
          [
            '1. Choose “Export” in the menu of the theme card in Appearance.',
            'n. If the theme has its own languages or styles, check “Include languages”, otherwise the colors for code are missing in the other project.',
            'n. In the other project, drag the file onto the app or choose “Import”.',
            'n. Turn it on there with [“Use theme”](#use-theme).',
          ],
          '**Example:** your team has five projects that should look the same. One person builds the theme, everyone else imports the file.',
        ],
        de: [
          'Ein eigenes Doc-Theme gehört zu dem Projekt, in dem du es gemacht hast. Für andere Projekte speicherst du es als `.dftheme`-Datei.',
          [
            '1. In der Darstellung im Menü der Theme-Karte „Exportieren“ wählen.',
            'n. Hat das Theme eigene Sprachen oder Stile, „Sprachen einschließen“ anhaken, sonst fehlen im anderen Projekt die Farben für Code.',
            'n. Im anderen Projekt die Datei auf die App ziehen oder „Importieren“ wählen.',
            'n. Dort mit [„Theme verwenden“](#use-theme) einschalten.',
          ],
          '**Beispiel:** Dein Team hat fünf Projekte, die gleich aussehen sollen. Eine Person baut das Theme, alle anderen importieren die Datei.',
        ],
      },
      keywords: {
        en: 'export, import, dftheme, share',
        de: 'exportieren, importieren, dftheme, weitergeben',
      },
    },
  ],
};
