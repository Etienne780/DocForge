// Feature guide: Export (format: see ../FeatureTabs.js)
export default {
  id: 'export',
  title: { en: 'Export', de: 'Export' },
  entries: [
    {
      id: 'export',
      title: { en: 'Export window', de: 'Export-Fenster' },
      content: {
        en: [
          'The export turns your project into something others can read without DocForge. To open it: {{key:ExportProject}} or File -> Export.',
          [
            '| Format | Result | Good for |',
            '|---|---|---|',
            '| [HTML](#export-html) | a website with navigation and search | putting it online, sharing in the team |',
            '| [PDF](#export-pdf) | a document with pages | printing, sending by mail |',
            '| [Project or folder](#export-project) | a copy of the project | passing it on, switching the kind |',
          ],
          '**How to do it:**',
          [
            '1. Choose the format and doc theme.',
            'n. Set the [scope](#export-scope): everything or only a part.',
            'n. Check in the preview on the right how it looks.',
            'n. Click “Export” and choose where to save it.',
          ],
          'Large exports run in the background. You can go on writing, the title bar shows the progress and lets you cancel.',
          '![Export window](features/export.webp)',
        ],
        de: [
          'Beim Export wird aus deinem Projekt etwas, das andere ohne DocForge lesen können. Öffnen: {{key:ExportProject}} oder Datei -> Exportieren.',
          [
            '| Format | Ergebnis | Gut für |',
            '|---|---|---|',
            '| [HTML](#export-html) | eine Webseite mit Navigation und Suche | online stellen, im Team teilen |',
            '| [PDF](#export-pdf) | ein Dokument mit Seiten | drucken, per Mail schicken |',
            '| [Projekt oder Ordner](#export-project) | eine Kopie des Projekts | weitergeben, Art wechseln |',
          ],
          '**So geht es:**',
          [
            '1. Format und Doc-Theme wählen.',
            'n. Den [Umfang](#export-scope) festlegen: alles oder nur ein Teil.',
            'n. In der Vorschau rechts prüfen, wie es aussieht.',
            'n. „Exportieren“ klicken und den Speicherort wählen.',
          ],
          'Große Exporte laufen im Hintergrund. Du kannst weiterschreiben, in der Titelleiste siehst du den Fortschritt und kannst abbrechen.',
          '![Export-Fenster](features/export.webp)',
        ],
      },
      keywords: {
        en: 'publish, generate file, output, cancel',
        de: 'ausgeben, veröffentlichen, Datei erzeugen, abbrechen',
      },
    },
    {
      id: 'export-html',
      title: { en: 'HTML export', de: 'HTML-Export' },
      content: {
        en: [
          'Gives you a finished website: the navigation on the left, the search at the top, the table of contents on the right. It adapts to phones.',
          '**What do I do with the file?**',
          [
            '| Goal | How to do it |',
            '|---|---|',
            '| look at it yourself | double-click it, it opens in the browser |',
            '| send it to someone | as an attachment, it is only one file |',
            '| put it online | upload it to a web server or e.g. GitHub Pages |',
          ],
          'Everything is inside this one file, also the images. It works without internet. Only images you inserted with an `https://` address need a connection.',
          'If you split the export into [several files](#export-split), you get a ZIP with the images in the folder `assets`.',
        ],
        de: [
          'Ergibt eine fertige Webseite: links die Navigation, oben die Suche, rechts das Inhaltsverzeichnis. Auf dem Handy passt sie sich an.',
          '**Was mache ich mit der Datei?**',
          [
            '| Ziel | So geht es |',
            '|---|---|',
            '| selbst ansehen | doppelklicken, sie öffnet sich im Browser |',
            '| jemandem schicken | als Anhang, es ist nur eine Datei |',
            '| online stellen | auf einen Webserver oder z. B. GitHub Pages hochladen |',
          ],
          'Alles steckt in dieser einen Datei, auch die Bilder. Sie läuft ohne Internet. Nur Bilder, die du mit einer `https://`-Adresse eingefügt hast, brauchen eine Verbindung.',
          'Teilst du den Export in [mehrere Dateien](#export-split) auf, bekommst du ein ZIP, in dem die Bilder im Ordner `assets` liegen.',
        ],
      },
      keywords: {
        en: 'website, browser, host, offline, mobile, github pages, static site, publish docs, documentation site',
        de: 'Webseite, Browser, online stellen, offline, Handy, GitHub Pages, Website erstellen, im Browser öffnen, Suche im Export',
      },
    },
    {
      id: 'export-pdf',
      title: { en: 'PDF export', de: 'PDF-Export' },
      content: {
        en: [
          'Use a PDF if someone should print the docs or read them like a book.',
          [
            '| Setting | What it does |',
            '|---|---|',
            '| Paper size, orientation | e.g. A4, portrait or landscape. Landscape helps with wide tables. |',
            '| Margins | narrow, normal, wide or your own values in mm |',
            '| Header, page numbers | are on every page |',
            '| Print backgrounds | off saves ink, on shows the colors of the theme |',
            '| Bookmarks | the outline on the left of the PDF program |',
            '| Table of contents | a page at the start with all entries |',
            '| Page number after links | “see Installation” becomes “see Installation (p. 12)”, important on paper |',
            '| New page | for every entry, for every chapter or never |',
          ],
          '**Example, manual to print:** light doc theme, A4 portrait, table of contents on, page number after links on, new page for every chapter.',
          '**In the browser** the print dialog opens. Choose “Save as PDF” there. You also set margins and backgrounds there, and several files at once aren\'t possible.',
          'There is no export to Word.',
        ],
        de: [
          'Ein PDF nimmst du, wenn jemand die Doku drucken oder wie ein Buch lesen soll.',
          [
            '| Einstellung | Was sie tut |',
            '|---|---|',
            '| Papierformat, Ausrichtung | z. B. A4, hoch oder quer. Quer hilft bei breiten Tabellen. |',
            '| Ränder | schmal, normal, breit oder eigene Werte in mm |',
            '| Kopfzeile, Seitenzahlen | stehen auf jeder Seite |',
            '| Hintergründe drucken | aus spart Tinte, an zeigt die Farben des Themes |',
            '| Lesezeichen | die Gliederung links im PDF-Programm |',
            '| Inhaltsverzeichnis | eine Seite am Anfang mit allen Einträgen |',
            '| Seitenzahl hinter Verweisen | aus „siehe Installation“ wird „siehe Installation (S. 12)“, wichtig auf Papier |',
            '| Neue Seite | bei jedem Eintrag, bei jedem Kapitel oder nie |',
          ],
          '**Beispiel, Handbuch zum Ausdrucken:** helles Doc-Theme, A4 hoch, Inhaltsverzeichnis an, Seitenzahl hinter Verweisen an, neue Seite bei jedem Kapitel.',
          '**Im Browser** öffnet sich der Druckdialog. Wähle dort „Als PDF speichern“. Ränder und Hintergründe stellst du auch dort ein, und mehrere Dateien auf einmal gehen nicht.',
          'Einen Export nach Word gibt es nicht.',
        ],
      },
      keywords: {
        en: 'print, a4, page number, margins, bookmarks, page break, landscape, word',
        de: 'drucken, A4, Seitenzahl, Druck, Ränder, Lesezeichen, Seitenumbruch, Querformat, Word',
      },
    },
    {
      id: 'export-project',
      title: { en: 'Export as a project file or folder', de: 'Als Projektdatei oder Ordner exportieren' },
      content: {
        en: [
          'Creates a copy of your project that can be opened with DocForge again. Your original stays where it is.',
          '**What it is good for:**',
          [
            '- Someone should work on the docs too: export it as a `.dfproj` file and send it.',
            '- You want to switch from a file to a folder because the docs should be in Git now: export it as “Folder”, open the folder and work with it from then on.',
            '- You only want to pass on a part: choose a tab at the [scope](#export-scope).',
          ],
          'The export as a folder only exists in the desktop app. What makes the two kinds different is explained in [Project as a file or folder](#project-kinds).',
        ],
        de: [
          'Erzeugt eine Kopie deines Projekts, die man wieder mit DocForge öffnen kann. Dein Original bleibt, wo es ist.',
          '**Wofür das gut ist:**',
          [
            '- Jemand soll an der Doku mitarbeiten: als `.dfproj`-Datei exportieren und schicken.',
            '- Du willst von einer Datei zu einem Ordner wechseln, weil die Doku jetzt in Git soll: als „Ordner“ exportieren, den Ordner öffnen und ab dann mit ihm arbeiten.',
            '- Du willst nur einen Teil weitergeben: beim [Umfang](#export-scope) einen Tab wählen.',
          ],
          'Den Export als Ordner gibt es nur in der Desktop-App. Was die beiden Arten unterscheidet, steht unter [Projekt als Datei oder Ordner](#project-kinds).',
        ],
      },
      keywords: {
        en: 'copy, convert, share, dfproj',
        de: 'Kopie, umwandeln, weitergeben, dfproj',
      },
    },
    {
      id: 'export-scope',
      title: { en: 'Scope', de: 'Umfang' },
      content: {
        en: [
          'You don\'t always have to export everything. At “Scope” you choose:',
          [
            '| Scope | Contains | Example |',
            '|---|---|---|',
            '| Project | all tabs, you can uncheck single ones | everything except the tab “Internal” |',
            '| One tab | only this area | only the API docs |',
            '| One entry | only this one page, without navigation | a guide you send to someone |',
          ],
          'If you only want to leave out single paragraphs, use [tags](#tag-export).',
        ],
        de: [
          'Du musst nicht immer alles exportieren. Bei „Umfang“ wählst du:',
          [
            '| Umfang | Enthält | Beispiel |',
            '|---|---|---|',
            '| Projekt | alle Tabs, einzelne kannst du abwählen | alles außer dem Tab „Intern“ |',
            '| Ein Tab | nur diesen Bereich | nur die API-Doku |',
            '| Ein Eintrag | nur diese eine Seite, ohne Navigation | eine Anleitung, die du jemandem schickst |',
          ],
          'Willst du nur einzelne Absätze weglassen, nimm [Tags](#tag-export).',
        ],
      },
      keywords: {
        en: 'single tab, single page, export part',
        de: 'nur ein Tab, nur eine Seite, Teil exportieren',
      },
    },
    {
      id: 'export-split',
      title: { en: 'Split files', de: 'Dateien aufteilen' },
      content: {
        en: [
          'Normally there is one single file. At “Files” you can split it:',
          [
            '| Choice | Result | Good for |',
            '|---|---|---|',
            '| One file | everything together | almost always |',
            '| Per tab | one file for each tab | very large projects that load slowly as one file |',
            '| Per entry | one file for each page, without navigation | using single pages somewhere else |',
          ],
          'You get several files as one ZIP. Turn on “Add an index.html”, then there is a start page with links to all of them.',
          '**Example:** three tabs “Guide”, “API”, “Changes” with a start page give:',
          [
            '```tree',
            'my-docs.zip/',
            '  index.html  # start page',
            '  Guide.html',
            '  API.html',
            '  Changes.html',
            '  assets/',
            '```',
          ],
        ],
        de: [
          'Normalerweise entsteht eine einzige Datei. Bei „Dateien“ kannst du sie aufteilen:',
          [
            '| Auswahl | Ergebnis | Gut für |',
            '|---|---|---|',
            '| Eine Datei | alles zusammen | fast immer |',
            '| Pro Tab | eine Datei für jeden Tab | sehr große Projekte, die als eine Datei langsam laden |',
            '| Pro Eintrag | eine Datei für jede Seite, ohne Navigation | einzelne Seiten irgendwo einbauen |',
          ],
          'Mehrere Dateien bekommst du als ein ZIP. Schalte „index.html hinzufügen“ ein, dann gibt es eine Startseite mit Links zu allen.',
          '**Beispiel:** Drei Tabs „Anleitung“, „API“, „Änderungen“ mit Startseite ergeben:',
          [
            '```tree',
            'meine-doku.zip/',
            '  index.html  # Startseite',
            '  Anleitung.html',
            '  API.html',
            '  Änderungen.html',
            '  assets/',
            '```',
          ],
        ],
      },
      keywords: {
        en: 'zip, several files, split, index.html',
        de: 'ZIP, mehrere Dateien, aufteilen, index.html',
      },
    },
    {
      id: 'export-profiles',
      title: { en: 'Export profiles', de: 'Export-Profile' },
      content: {
        en: [
          'If you often export with the same settings, save them as a profile. Then you only have to choose the name next time.',
          '**Example:** you need two files after every new version.',
          [
            '| Profile | Settings |',
            '|---|---|',
            '| Customers | HTML, light theme, tag `internal` not chosen |',
            '| Team | PDF, A4, tag `internal` chosen |',
          ],
          [
            '1. Set everything the way you need it for customers.',
            'n. At the top, “Profile” -> “New profile from the current settings”.',
            'n. Type “Customers”.',
            'n. Do the same for the second profile.',
          ],
          'The file name belongs to it too. If you change something, a `*` appears after the name, and you can save the change in the profile or only use it this once. Profiles are in the project, so your team has them too.',
        ],
        de: [
          'Exportierst du öfter mit denselben Einstellungen, speichere sie als Profil. Dann musst du beim nächsten Mal nur noch den Namen wählen.',
          '**Beispiel:** Nach jeder neuen Version brauchst du zwei Dateien.',
          [
            '| Profil | Einstellungen |',
            '|---|---|',
            '| Kunden | HTML, helles Theme, Tag `intern` nicht gewählt |',
            '| Team | PDF, A4, Tag `intern` gewählt |',
          ],
          [
            '1. Alles so einstellen, wie du es für Kunden brauchst.',
            'n. Oben bei „Profil“ -> „Neues Profil aus den aktuellen Einstellungen“.',
            'n. „Kunden“ eintippen.',
            'n. Für das zweite Profil genauso.',
          ],
          'Auch der Dateiname gehört dazu. Änderst du etwas, steht ein `*` hinter dem Namen, und du kannst die Änderung im Profil speichern oder nur dieses eine Mal benutzen. Profile liegen im Projekt, dein Team hat sie also auch.',
        ],
      },
      keywords: {
        en: 'preset, save settings, reuse',
        de: 'Voreinstellung, speichern, wiederverwenden',
      },
    },
    {
      id: 'export-warnings',
      title: { en: 'Warnings before the export', de: 'Warnungen vor dem Export' },
      content: {
        en: [
          'Before the file is created, DocForge checks everything that is exported and lists problems. The export still works, but your readers would notice them.',
          [
            '| Warning | What readers see | What to do |',
            '|---|---|---|',
            '| broken link | a reference that leads nowhere | choose a new target in the [links tab](#links-tab) |',
            '| missing file | only a note instead of the image | replace it in the [assets window](#assets) |',
            '| mistake in a tag | a paragraph is missing | correct the [condition](#tag-conditions) |',
          ],
          'A link can also be broken only in this export: if you unchecked a tab that another page points to.',
        ],
        de: [
          'Bevor die Datei entsteht, prüft DocForge alles, was exportiert wird, und listet Probleme auf. Der Export geht trotzdem, aber deine Leser würden sie bemerken.',
          [
            '| Warnung | Was Leser sehen | Was tun |',
            '|---|---|---|',
            '| kaputter Link | einen Verweis, der nirgends hinführt | im [Links-Tab](#links-tab) ein neues Ziel wählen |',
            '| fehlende Datei | statt des Bildes nur einen Hinweis | im [Assets-Fenster](#assets) ersetzen |',
            '| Fehler in einem Tag | ein Absatz fehlt | die [Bedingung](#tag-conditions) korrigieren |',
          ],
          'Ein Link kann auch nur in diesem Export kaputt sein: wenn du einen Tab abgewählt hast, auf den woanders verwiesen wird.',
        ],
      },
      keywords: {
        en: 'check, broken links, errors',
        de: 'prüfen, kaputte Links, Fehler',
      },
    },
  ],
};
