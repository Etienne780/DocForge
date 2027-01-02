// Feature guide: App and controls (format: see ../FeatureTabs.js)
export default {
  id: 'app',
  title: { en: 'App and controls', de: 'App und Bedienung' },
  entries: [
    {
      id: 'quick-open',
      title: { en: 'Quick open', de: 'Schnell öffnen' },
      content: {
        en: [
          'Instead of clicking through tabs and the tree, type a few letters and press Enter. To open it: {{key:Navigate:quickOpen}} or click the search field at the top in the title bar.',
          '**Example:** you want to go to the entry “Installation on Windows”. Open it, type `wind`, Enter.',
          'A character at the start changes what is searched:',
          [
            '| Input | Finds |',
            '|---|---|',
            '| `wind` | entries and tabs |',
            '| `@wind` | only entries |',
            '| `#api` | only tabs |',
            '| `>export` | [commands](#commands) |',
            '| `:42` | line 42 in the open entry |',
          ],
          'Without any input the recently opened entries are at the top. So you quickly switch between two pages.',
        ],
        de: [
          'Statt dich durch Tabs und Baum zu klicken, tippst du ein paar Buchstaben und drückst Enter. Öffnen: {{key:Navigate:quickOpen}} oder auf das Suchfeld oben in der Titelleiste klicken.',
          '**Beispiel:** Du willst zum Eintrag „Installation unter Windows“. Öffnen, `wind` tippen, Enter.',
          'Ein Zeichen am Anfang ändert, was gesucht wird:',
          [
            '| Eingabe | Findet |',
            '|---|---|',
            '| `wind` | Einträge und Tabs |',
            '| `@wind` | nur Einträge |',
            '| `#api` | nur Tabs |',
            '| `>export` | [Befehle](#commands) |',
            '| `:42` | Zeile 42 im offenen Eintrag |',
          ],
          'Ohne Eingabe stehen die zuletzt geöffneten Einträge oben. So wechselst du schnell zwischen zwei Seiten hin und her.',
        ],
      },
      keywords: {
        en: 'search, ctrl+p, jump, command palette, vs code',
        de: 'Suche, Strg+P, springen, Befehlspalette, VS Code',
      },
    },
    {
      id: 'commands',
      title: { en: 'Commands', de: 'Befehle' },
      content: {
        en: [
          'Almost everything the app can do can be run by its name. So you don\'t have to know which menu something is in. To open it: {{key:Navigate:commands}}.',
          '**Examples:**',
          [
            '| Type | And choose |',
            '|---|---|',
            '| `theme` | “Doc theme: use for this project…” |',
            '| `color` | “App: color mode”, then light or dark |',
            '| `recent` | “Project: open recent…”, then the project |',
          ],
          'Commands with `›` open another list. Backspace in the empty field goes back. If a command has a shortcut, it is shown next to it, so you learn it along the way.',
          '{width=70%}![Commands](features/commands.webp)',
        ],
        de: [
          'Fast alles, was die App kann, lässt sich über seinen Namen ausführen. Du musst also nicht wissen, in welchem Menü etwas steht. Öffnen: {{key:Navigate:commands}}.',
          '**Beispiele:**',
          [
            '| Tippe | Und wähle |',
            '|---|---|',
            '| `theme` | „Doc-Theme: für dieses Projekt verwenden…“ |',
            '| `farb` | „App: Farbmodus“, dann hell oder dunkel |',
            '| `zuletzt` | „Projekt: zuletzt geöffnetes öffnen…“, dann das Projekt |',
          ],
          'Befehle mit `›` öffnen eine weitere Liste. Mit der Rücktaste im leeren Feld gehst du zurück. Hat ein Befehl ein Tastenkürzel, steht es daneben, so lernst du es nebenbei.',
          '{width=70%}![Befehle](features/commands.webp)',
        ],
      },
      keywords: {
        en: 'command list, actions, keyboard, command palette',
        de: 'Befehlsliste, Aktionen, Tastatur, Command Palette',
      },
    },
    {
      id: 'history',
      title: { en: 'Back and forward', de: 'Vor und zurück' },
      content: {
        en: [
          'Like in the browser, you can go back to the entries you had open before.',
          [
            '| Key | Goes to |',
            '|---|---|',
            '| {{key:Navigate:back}} | the entry that was open before |',
            '| {{key:Navigate:forward}} | forward again |',
            '| {{key:Navigate:treeUp}} | the entry above in the tree |',
            '| {{key:Navigate:treeDown}} | the entry below in the tree |',
            '| {{key:Navigate:treeUpAll}}, {{key:Navigate:treeDownAll}} | the same, also into collapsed ones |',
          ],
          '**Example:** while writing you follow a link to look something up. “Back” once and you are at your page again.',
          'The keys for the tree are good for reading a chapter from top to bottom.',
        ],
        de: [
          'Wie im Browser kannst du zu den Einträgen zurückgehen, die du vorher offen hattest.',
          [
            '| Taste | Geht zu |',
            '|---|---|',
            '| {{key:Navigate:back}} | dem Eintrag, der davor offen war |',
            '| {{key:Navigate:forward}} | wieder vorwärts |',
            '| {{key:Navigate:treeUp}} | dem Eintrag darüber im Baum |',
            '| {{key:Navigate:treeDown}} | dem Eintrag darunter im Baum |',
            '| {{key:Navigate:treeUpAll}}, {{key:Navigate:treeDownAll}} | genauso, auch in zugeklappte hinein |',
          ],
          '**Beispiel:** Beim Schreiben folgst du einem Link, um etwas nachzusehen. Einmal „zurück“, und du bist wieder an deiner Seite.',
          'Die Tasten für den Baum sind gut, um ein Kapitel von oben bis unten durchzulesen.',
        ],
      },
      keywords: {
        en: 'history, previous page, navigate',
        de: 'Verlauf, vorherige Seite, navigieren',
      },
    },
    {
      id: 'change-shortcuts',
      title: { en: 'Change shortcuts', de: 'Tastenkürzel ändern' },
      content: {
        en: [
          'You can change every shortcut. Many functions have no key at the start so nothing gets in your way. Give one to those you need often.',
          '**Example:** you constantly switch between “Split” and “Editor only”.',
          [
            '1. Open Preferences -> Hotkeys and click “Edit hotkeys…”.',
            'n. Search for “view”.',
            'n. Click “No key” and press the combination you want. `Esc` cancels.',
          ],
          'If it is already used, the app says what for. Then you can take it away there, keep both if that is possible, or press another one.',
          'The search also understands keys: `ctrl+f` shows what is on it. On a Mac, `Cmd` counts instead of `Ctrl`.',
        ],
        de: [
          'Jedes Tastenkürzel kannst du ändern. Viele Funktionen haben am Anfang gar keine Taste, damit nichts stört. Gib denen eine, die du oft brauchst.',
          '**Beispiel:** Du wechselst ständig zwischen „Geteilt“ und „Nur Editor“.',
          [
            '1. Einstellungen -> Tastenkürzel öffnen und „Tastenkürzel bearbeiten…“ klicken.',
            'n. Nach „Ansicht“ suchen.',
            'n. Auf „Keine Taste“ klicken und die Kombination drücken, die du möchtest. `Esc` bricht ab.',
          ],
          'Ist sie schon vergeben, sagt die App, wofür. Dann kannst du sie dort wegnehmen, beide behalten, wenn das möglich ist, oder eine andere drücken.',
          'Die Suche versteht auch Tasten: `strg+f` zeigt, was darauf liegt. Auf dem Mac gilt `Cmd` statt `Strg`.',
        ],
      },
      keywords: {
        en: 'shortcuts, key bindings, hotkey, assign, key not working, keybind, rebind, key conflict, mac, cmd',
        de: 'Hotkey, Shortcut, Tastenkombination, belegen, Taste geht nicht, Keybinding, Taste schon belegt, Mac, Cmd',
      },
    },
    {
      id: 'preferences',
      title: { en: 'Preferences', de: 'Einstellungen' },
      content: {
        en: [
          'Here you set how DocForge works for **you**, in every project. To open it: {{key:OpenPreferences}} or File -> Preferences. What only counts for one project is in the [project settings](#project-settings).',
          'With the search field you find a setting without knowing its section. A right click sets it back to the start value.',
          '{{settings}}',
          'There is also the [app theme](#app-themes). The warning about the project limit only exists in the browser.',
        ],
        de: [
          'Hier stellst du ein, wie DocForge für **dich** arbeitet, egal in welchem Projekt. Öffnen: {{key:OpenPreferences}} oder Datei -> Einstellungen. Was nur für ein Projekt gilt, steht in den [Projekteinstellungen](#project-settings).',
          'Mit dem Suchfeld findest du eine Einstellung, ohne den Bereich zu kennen. Ein Rechtsklick setzt sie auf den Anfangswert zurück.',
          '{{settings}}',
          'Dazu kommt das [App-Theme](#app-themes). Die Warnung zum Projektlimit gibt es nur im Browser.',
        ],
      },
      keywords: {
        en: 'settings, options, configuration, ctrl+comma',
        de: 'Optionen, Konfiguration, anpassen, Strg+Komma',
      },
    },
    {
      id: 'color-mode',
      title: { en: 'Color mode', de: 'Farbmodus' },
      content: {
        en: [
          'Sets whether the app is dark or light. You find it in the View menu or under Preferences -> General.',
          [
            '| Choice | Effect |',
            '|---|---|',
            '| Dark | always dark |',
            '| Light | always light |',
            '| System | like Windows, macOS or Linux. If the system switches to dark in the evening, DocForge does too. |',
          ],
          'It does **not** change your docs. Their colors come from the [doc theme](#theme-kinds).',
        ],
        de: [
          'Legt fest, ob die App dunkel oder hell ist. Zu finden im Menü Ansicht oder unter Einstellungen -> Allgemein.',
          [
            '| Auswahl | Wirkung |',
            '|---|---|',
            '| Dunkel | immer dunkel |',
            '| Hell | immer hell |',
            '| System | so wie Windows, macOS oder Linux. Wechselt das System abends auf dunkel, wechselt DocForge mit. |',
          ],
          'Deine Doku ändert sich dadurch **nicht**. Ihre Farben kommen aus dem [Doc-Theme](#theme-kinds).',
        ],
      },
      keywords: {
        en: 'dark mode, light mode, night mode, too bright, too dark',
        de: 'Dark Mode, dunkel, hell, Nachtmodus, zu hell, zu dunkel, Augen',
      },
    },
    {
      id: 'app-themes',
      title: { en: 'App themes', de: 'App-Themes' },
      content: {
        en: [
          'An app theme changes the colors of the program: menus, sidebars and the text in the editor. Choose it under Preferences -> App theme.',
          'Built in are DocForge, High contrast, Soft, Solarized, Nord, Gruvbox and Catppuccin, each dark and light. If you find something hard to read, try High contrast.',
          '**Make your own, example:** headings in the editor should be orange.',
          [
            '1. Choose a theme and click “Duplicate”.',
            'n. Open “Edit colors…” and search for “Heading”.',
            'n. Choose orange. The app changes right away.',
          ],
          'With “Copy colors from…” you take single colors from another theme, e.g. only the ones of the editor from Nord. You can pass on your theme as an `.dfapptheme` file.',
        ],
        de: [
          'Ein App-Theme ändert die Farben des Programms: Menüs, Seitenleisten und den Text im Editor. Wählen unter Einstellungen -> App-Theme.',
          'Mitgeliefert sind DocForge, High contrast, Soft, Solarized, Nord, Gruvbox und Catppuccin, jedes dunkel und hell. Kannst du etwas schlecht lesen, probiere High contrast.',
          '**Eigenes machen, Beispiel:** Überschriften im Editor sollen orange sein.',
          [
            '1. Ein Theme auswählen und „Duplizieren“ klicken.',
            'n. „Farben bearbeiten…“ öffnen und nach „Überschrift“ suchen.',
            'n. Orange wählen. Die App ändert sich sofort mit.',
          ],
          'Mit „Farben übernehmen von…“ holst du dir einzelne Farben aus einem anderen Theme, z. B. nur die des Editors aus Nord. Als `.dfapptheme`-Datei kannst du dein Theme weitergeben.',
        ],
      },
      keywords: {
        en: 'app look, nord, gruvbox, interface colors',
        de: 'Aussehen der App, Nord, Gruvbox, Farben der Oberfläche',
      },
    },
    {
      id: 'app-language',
      title: { en: 'App language', de: 'Sprache der App' },
      content: {
        en: [
          'DocForge exists in German and English. Change it under Preferences -> General -> Language. With “System language” it follows your operating system.',
          'This only changes the menus and texts of the app. Your projects stay in the language you wrote them in.',
        ],
        de: [
          'DocForge gibt es auf Deutsch und Englisch. Umstellen unter Einstellungen -> Allgemein -> Sprache. Mit „Systemsprache“ richtet es sich nach deinem Betriebssystem.',
          'Das ändert nur die Menüs und Texte der App. Deine Projekte bleiben in der Sprache, in der du sie geschrieben hast.',
        ],
      },
      keywords: {
        en: 'german, english, switch, translation',
        de: 'Deutsch, Englisch, umstellen, Übersetzung',
      },
    },
    {
      id: 'view-menu',
      title: { en: 'Zoom and View menu', de: 'Zoom und Ansicht-Menü' },
      content: {
        en: [
          'The View menu has everything about the look of the app in one place:',
          [
            '| Item | What for |',
            '|---|---|',
            '| Split, Editor only, Preview only | [view of the doc editor](#view-modes) |',
            '| Sidebars, console | [show and hide](#collapse-panels) |',
            '| Zoom | everything larger or smaller |',
            '| Color mode | [dark or light](#color-mode) |',
            '| Reset layout | all areas back to their default size |',
          ],
          '**Example:** you show something on a projector and nobody in the back can read it. Zoom to 150 %, left sidebar off, preview only. Afterwards “Reset layout” and the zoom back to 100 %.',
          'The zoom in the menu only exists in the desktop app. In the browser use its own zoom.',
        ],
        de: [
          'Im Menü Ansicht steht alles zum Aussehen der App an einer Stelle:',
          [
            '| Punkt | Wofür |',
            '|---|---|',
            '| Geteilt, Nur Editor, Nur Vorschau | [Ansicht des Doc-Editors](#view-modes) |',
            '| Seitenleisten, Konsole | [ein- und ausblenden](#collapse-panels) |',
            '| Zoom | alles größer oder kleiner |',
            '| Farbmodus | [dunkel oder hell](#color-mode) |',
            '| Layout zurücksetzen | alle Bereiche wieder in Standardgröße |',
          ],
          '**Beispiel:** Du zeigst etwas am Beamer, und hinten kann es niemand lesen. Zoom auf 150 %, linke Seitenleiste aus, nur Vorschau. Danach „Layout zurücksetzen“ und den Zoom auf 100 %.',
          'Den Zoom im Menü gibt es nur in der Desktop-App. Im Browser nimmst du dessen eigenen Zoom.',
        ],
      },
      keywords: {
        en: 'bigger, smaller, app font size, view',
        de: 'größer, kleiner, Schriftgröße der App, Ansicht',
      },
    },
    {
      id: 'backups',
      title: { en: 'Backups', de: 'Sicherungen (Backups)' },
      content: {
        en: [
          'As long as you have unsaved changes, DocForge quietly makes a copy of the project every 5 minutes. The last 10 per project are kept.',
          '**Example:** half an hour ago you deleted a whole chapter and saved, and now you need it after all.',
          [
            '1. Open File -> Backups.',
            'n. Choose the project and a time before that. On the right you see what is in it.',
            'n. Choose “Restore as copy”, copy the chapter there and paste it into your project.',
          ],
          [
            '| Button | Effect |',
            '|---|---|',
            '| Restore | replaces the open project with the backup |',
            '| Restore as copy | creates a second project, your current one stays |',
          ],
          'These don\'t replace a real backup: they are on the same computer. If you remove a project from the list of recent ones, they are deleted. If it drops out of there by itself, they stay for another 30 days.',
        ],
        de: [
          'Solange du ungespeicherte Änderungen hast, legt DocForge alle 5 Minuten heimlich eine Kopie des Projekts an. Die letzten 10 pro Projekt bleiben.',
          '**Beispiel:** Du hast vor einer halben Stunde ein ganzes Kapitel gelöscht und gespeichert, und jetzt brauchst du es doch.',
          [
            '1. Datei -> Sicherungen öffnen.',
            'n. Das Projekt und einen Zeitpunkt davor auswählen. Rechts siehst du, was darin steht.',
            'n. „Als Kopie wiederherstellen“ wählen, das Kapitel dort kopieren und in dein Projekt einfügen.',
          ],
          [
            '| Knopf | Wirkung |',
            '|---|---|',
            '| Wiederherstellen | ersetzt das offene Projekt durch die Sicherung |',
            '| Als Kopie wiederherstellen | legt ein zweites Projekt an, dein aktuelles bleibt |',
          ],
          'Sicherungen ersetzen kein richtiges Backup: Sie liegen auf demselben Rechner. Nimmst du ein Projekt aus der Liste der zuletzt geöffneten, werden sie gelöscht. Fällt es dort von selbst heraus, bleiben sie noch 30 Tage.',
        ],
      },
      keywords: {
        en: 'backup, restore, old version, lost, previous version, corrupted, version history',
        de: 'Sicherung, wiederherstellen, alte Version, verloren, alter Stand, Projekt kaputt, Versionsverlauf',
      },
    },
    {
      id: 'recovery',
      title: { en: 'Recovery after a crash', de: 'Wiederherstellen nach Absturz' },
      content: {
        en: [
          'If the app crashes or the power goes out, it asks the next time you open the project: “Restore unsaved changes?”',
          [
            '| Answer | What happens |',
            '|---|---|',
            '| Restore | the changes from the last [backup](#backups) are back, then you still have to save |',
            '| Ignore | you go on with the version saved last |',
          ],
          'The backup is at most 5 minutes old. So what you wrote in the last minutes before the crash can be missing. If “Ignore” was a mistake, you find the backup under File -> Backups.',
        ],
        de: [
          'Stürzt die App ab oder fällt der Strom aus, fragt sie beim nächsten Öffnen des Projekts: „Ungespeicherte Änderungen wiederherstellen?“',
          [
            '| Antwort | Was passiert |',
            '|---|---|',
            '| Wiederherstellen | die Änderungen aus der letzten [Sicherung](#backups) sind wieder da, danach noch speichern |',
            '| Ignorieren | du arbeitest mit der zuletzt gespeicherten Fassung weiter |',
          ],
          'Die Sicherung ist höchstens 5 Minuten alt. Was du in den letzten Minuten vor dem Absturz geschrieben hast, kann also fehlen. Hast du dich bei „Ignorieren“ vertan, findest du die Sicherung unter Datei -> Sicherungen.',
        ],
      },
      keywords: {
        en: 'crash, power loss, not saved',
        de: 'Absturz, Stromausfall, nicht gespeichert',
      },
    },
    {
      id: 'transfer-settings',
      title: { en: 'Take settings along', de: 'Einstellungen mitnehmen' },
      content: {
        en: [
          'If you have set up the app and get a new computer, you don\'t have to start over.',
          [
            '1. Open the preferences and click “Export…” at “Settings file”.',
            'n. Check “Include keyboard shortcuts”.',
            'n. Open the same page on the new computer and choose “Import…”.',
          ],
          'Your own app themes are **not included**. You export them one by one under [App theme](#app-themes). You also copy your projects yourself.',
          'To only pass on the shortcuts, e.g. to a colleague, use the “Shortcut file”.',
        ],
        de: [
          'Hast du die App eingerichtet und bekommst einen neuen Rechner, musst du nicht von vorn anfangen.',
          [
            '1. Einstellungen öffnen und bei „Einstellungs-Datei“ auf „Exportieren…“ klicken.',
            'n. „Tastenkürzel mitexportieren“ anhaken.',
            'n. Auf dem neuen Rechner dieselbe Seite öffnen und „Importieren…“ wählen.',
          ],
          '**Nicht dabei** sind eigene App-Themes. Die exportierst du einzeln unter [App-Theme](#app-themes). Auch deine Projekte kopierst du selbst.',
          'Nur die Tastenkürzel weitergeben, z. B. an eine Kollegin, geht mit der „Tastenkürzel-Datei“.',
        ],
      },
      keywords: {
        en: 'other computer, transfer, new computer, sync settings',
        de: 'anderer PC, übertragen, neuer Computer, synchronisieren',
      },
    },
    {
      id: 'shift-actions',
      title: { en: 'Actions with Shift and right click', de: 'Aktionen mit Umschalt und Rechtsklick' },
      content: {
        en: [
          'Rows in lists, e.g. entries, rules or tags, have a button “⋯” on the right with all actions. A right click on the row opens the same menu.',
          '**Faster with Shift:** hold `Shift` while the mouse is on the row. Instead of “⋯” the actions appear directly as buttons.',
          '**Example:** you want to delete five old entries. Instead of opening the menu five times, hold `Shift` and click the trash can at each one.',
        ],
        de: [
          'Zeilen in Listen, z. B. Einträge, Regeln oder Tags, haben rechts einen Knopf „⋯“ mit allen Aktionen. Ein Rechtsklick auf die Zeile öffnet dasselbe Menü.',
          '**Schneller mit Umschalt:** Halte `Umschalt` gedrückt, während die Maus auf der Zeile ist. Statt „⋯“ erscheinen die Aktionen direkt als Knöpfe.',
          '**Beispiel:** Du willst fünf alte Einträge löschen. Statt fünfmal das Menü zu öffnen, hältst du `Umschalt` und klickst bei jedem auf den Papierkorb.',
        ],
      },
      keywords: {
        en: 'context menu, shift, hidden actions',
        de: 'Kontextmenü, Shift, versteckte Aktionen',
      },
    },
    {
      id: 'cancel-drag',
      title: { en: 'Cancel dragging with Esc', de: 'Ziehen mit Esc abbrechen' },
      content: {
        en: [
          'If you started dragging something and notice that it is wrong, press `Esc` while still holding the mouse button. Everything is back where it was.',
          'This works everywhere: entries in the tree, tabs, rules, table rows and also the edges of the sidebars.',
        ],
        de: [
          'Hast du etwas angefangen zu ziehen und merkst, dass es falsch ist, drücke `Esc`, solange du die Maustaste noch hältst. Alles ist wieder da, wo es war.',
          'Das gilt überall: Einträge im Baum, Tabs, Regeln, Tabellenzeilen und auch die Ränder der Seitenleisten.',
        ],
      },
      keywords: {
        en: 'cancel drag, undo move',
        de: 'Drag abbrechen, verschieben rückgängig',
      },
    },
    {
      id: 'all-features',
      title: { en: 'All features', de: 'Alle Funktionen' },
      content: {
        en: [
          'This window explains everything DocForge can do. To open it: {{key:OpenFeatures}} or Help -> All features.',
          'You don\'t have to know the right name. The search also finds other words, in German and English:',
          [
            '| You type | You find |',
            '|---|---|',
            '| `highlighter` | Mark |',
            '| `mind map` | the hierarchy diagram |',
            '| `checkbox` | Check marks |',
            '| `ctrl+b` | Bold, italic and both |',
          ],
        ],
        de: [
          'Dieses Fenster erklärt alles, was DocForge kann. Öffnen: {{key:OpenFeatures}} oder Hilfe -> Alle Funktionen.',
          'Du musst den richtigen Namen nicht kennen. Die Suche findet auch andere Wörter, auf Deutsch und Englisch:',
          [
            '| Du tippst | Du findest |',
            '|---|---|',
            '| `textmarker` | Markieren |',
            '| `mindmap` | Hierarchie-Diagramm |',
            '| `checkbox` | Häkchen |',
            '| `strg+b` | Fett, kursiv und beides |',
          ],
        ],
      },
      keywords: {
        en: 'help, guide, manual, documentation, overview',
        de: 'Hilfe, Anleitung, Handbuch, Dokumentation, Übersicht',
      },
    },
    {
      id: 'tutorials',
      title: { en: 'Tutorials', de: 'Tutorials' },
      content: {
        en: [
          'A tutorial leads you through an area step by step and points to the buttons it is about. It starts by itself when you open an area for the first time.',
          'If you clicked it away, start it again with Help -> Tutorial. It always shows the one for the area you are in right now. There is one for: project hub, doc editor, appearance, theme editor, language editor and style editor.',
          'The tutorial is the quick overview, this window is for looking things up.',
        ],
        de: [
          'Ein Tutorial führt dich Schritt für Schritt durch einen Bereich und zeigt auf die Knöpfe, um die es geht. Es startet von selbst, wenn du einen Bereich zum ersten Mal öffnest.',
          'Hast du es weggeklickt, startest du es wieder mit Hilfe -> Tutorial. Gezeigt wird immer das zu dem Bereich, in dem du gerade bist. Es gibt eines für: Project Hub, Doc-Editor, Darstellung, Theme-Editor, Spracheditor und Stil-Editor.',
          'Das Tutorial ist der schnelle Überblick, dieses Fenster hier zum Nachschlagen.',
        ],
      },
      keywords: {
        en: 'introduction, guide, learn, help',
        de: 'Einführung, Anleitung, lernen, Hilfe',
      },
    },
    {
      id: 'updates',
      title: { en: 'Updates and changelog', de: 'Updates und Änderungsprotokoll' },
      content: {
        en: [
          'On Windows and Linux the app checks at the start whether there is a new version and shows what has changed.',
          [
            '| Button | What happens |',
            '|---|---|',
            '| Update | the new version is downloaded, then you restart |',
            '| Skip this version | this one isn\'t shown anymore, the next one is |',
          ],
          '**On macOS** you download new versions yourself. Help -> [Info](#info) shows whether there is one.',
          'What was added in which version is under Help -> Changelog.',
        ],
        de: [
          'Unter Windows und Linux prüft die App beim Start, ob es eine neue Version gibt, und zeigt, was sich geändert hat.',
          [
            '| Knopf | Was passiert |',
            '|---|---|',
            '| Aktualisieren | die neue Version wird geladen, danach startest du neu |',
            '| Diese Version überspringen | diese eine wird nicht mehr gemeldet, die nächste schon |',
          ],
          '**Auf macOS** lädst du neue Versionen selbst herunter. Ob es eine gibt, siehst du unter Hilfe -> [Info](#info).',
          'Was in welcher Version dazukam, steht unter Hilfe -> Änderungsprotokoll.',
        ],
      },
      keywords: {
        en: 'new version, update, what\'s new',
        de: 'neue Version, aktualisieren, Neuigkeiten',
      },
    },
    {
      id: 'info',
      title: { en: 'Info window', de: 'Info-Fenster' },
      content: {
        en: [
          'Help -> Info shows which version you have and whether there is a newer one, plus the license, the author and the link to the source code.',
          'You need the version number when you report a bug. Always add it.',
        ],
        de: [
          'Hilfe -> Info zeigt, welche Version du hast und ob es eine neuere gibt, dazu Lizenz, Autor und den Link zum Quellcode.',
          'Die Versionsnummer brauchst du, wenn du einen Fehler meldest. Schreib sie immer dazu.',
        ],
      },
      keywords: {
        en: 'version, license, about, which version, github',
        de: 'Version, Lizenz, Über DocForge, welche Version habe ich, GitHub',
      },
    },
    {
      id: 'web-version',
      title: { en: 'Desktop or browser', de: 'Desktop oder Browser' },
      content: {
        en: [
          'DocForge runs as a program on the computer and also directly in the browser. Writing, preview, themes and export exist in both. This is different:',
          [
            '| | Desktop | Browser |',
            '|---|---|---|',
            '| Projects are stored | on your disk | in the storage of the browser |',
            '| [Folder projects](#project-kinds), Git | yes | no |',
            '| Notices [changes from outside](#external-changes) | yes | no |',
            '| Number of projects | unlimited | at most [10](#web-limit) |',
            '| Your own app themes | stay | gone when you close the page |',
            '| Updates | are offered | always up to date |',
          ],
          '**Important in the browser:** if you delete the browser data, your projects are gone too. Export them regularly as a `.dfproj` file. The browser is good for trying things out, for real work use the desktop app.',
        ],
        de: [
          'DocForge läuft als Programm auf dem Rechner und auch direkt im Browser. Schreiben, Vorschau, Themes und Export gibt es in beiden. Das ist anders:',
          [
            '| | Desktop | Browser |',
            '|---|---|---|',
            '| Projekte liegen | auf deiner Festplatte | im Speicher des Browsers |',
            '| [Ordnerprojekte](#project-kinds), Git | ja | nein |',
            '| Merkt [Änderungen von außen](#external-changes) | ja | nein |',
            '| Zahl der Projekte | unbegrenzt | höchstens [10](#web-limit) |',
            '| Eigene App-Themes | bleiben | weg, wenn du die Seite schließt |',
            '| Updates | werden angeboten | immer aktuell |',
          ],
          '**Wichtig im Browser:** Löschst du die Browserdaten, sind auch deine Projekte weg. Exportiere sie regelmäßig als `.dfproj`-Datei. Zum Ausprobieren ist der Browser gut, zum richtigen Arbeiten nimm die Desktop-App.',
        ],
      },
      keywords: {
        en: 'web version, online, difference, browser data',
        de: 'Web-Version, online, Unterschied, Browserdaten',
      },
    },
    {
      id: 'web-limit',
      title: { en: 'Project limit in the browser', de: 'Projektlimit im Browser' },
      content: {
        en: [
          'Space in the browser is limited, so the web version keeps at most 10 projects. If you create the eleventh, the one you haven\'t opened for the longest time is **deleted**. The app warns you first and shows its name.',
          '**Example:** the warning shows “Old notes”. Cancel, open the project, [export](#export-project) it as a file and only then create the new one.',
          'The warning can be hidden in the preferences. The project is still deleted then, just without asking. So better leave it on.',
        ],
        de: [
          'Der Platz im Browser ist begrenzt, deshalb behält die Web-Version höchstens 10 Projekte. Legst du das elfte an, wird das **gelöscht**, das du am längsten nicht geöffnet hast. Die App warnt vorher und nennt den Namen.',
          '**Beispiel:** Die Warnung zeigt „Alte Notizen“. Brich ab, öffne das Projekt, [exportiere](#export-project) es als Datei und lege erst dann das neue an.',
          'Die Warnung lässt sich in den Einstellungen ausblenden. Gelöscht wird dann trotzdem, nur ohne zu fragen. Lass sie also lieber an.',
        ],
      },
      keywords: {
        en: '10 projects, project deleted, project gone, limit, browser data',
        de: '10 Projekte, Projekt gelöscht, Projekt weg, Limit, Browserdaten',
      },
    },
  ],
};
