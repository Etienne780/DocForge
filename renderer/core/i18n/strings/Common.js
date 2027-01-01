/**
 * Texts used in many places (buttons, shared modals, pickers) and of the shared components
 * in common/ (navbar, search bar, sorting, file drop, theme cards, color picker).
 * Format: see core/i18n/I18n.js
 */
export default {

  // preview types of embeds (EmbedTypes.js), getEmbedTypeLabel()
  embedTypes: {
    image: {
      en: 'Image',
      de: 'Bild'
    },
    text: {
      en: 'Text excerpt',
      de: 'Textauszug'
    },
    card: {
      en: 'Card',
      de: 'Karte'
    },
  },

  cancel: {
    en: 'Cancel',
    de: 'Abbrechen'
  },

  save: {
    en: 'Save',
    de: 'Speichern'
  },

  dontSave: {
    en: 'Don\'t save',
    de: 'Nicht speichern'
  },

  delete: {
    en: 'Delete',
    de: 'Löschen'
  },

  rename: {
    en: 'Rename',
    de: 'Umbenennen'
  },

  create: {
    en: 'Create',
    de: 'Erstellen'
  },

  done: {
    en: 'Done',
    de: 'Fertig'
  },

  close: {
    en: 'Close',
    de: 'Schließen'
  },

  duplicate: {
    en: 'Duplicate',
    de: 'Duplizieren'
  },

  name: {
    en: 'Name',
    de: 'Name'
  },

  unknown: {
    en: 'unknown',
    de: 'unbekannt'
  },

  namePlaceholder: {
    en: 'name...',
    de: 'Name...'
  },

  builtIn: {
    en: 'Built In',
    de: 'Mitgeliefert'
  },

  moreActions: {
    en: 'More actions',
    de: 'Weitere Aktionen'
  },

  loading: {
    en: 'Loading…',
    de: 'Wird geladen…'
  },

  openingProject: {
    en: 'Opening project…',
    de: 'Projekt wird geöffnet…'
  },

  deleteItemTitle: {
    en: 'Delete item',
    de: 'Element löschen'
  },

  deleteItemMessage: {
    en: 'Are you sure you want to delete this item?',
    de: 'Möchtest du dieses Element wirklich löschen?'
  },

  // common/Validations.js: validateName() messages
  validation: {

    empty: {
      en: 'Enter a name.',
      de: 'Gib einen Namen ein.'
    },

    tooShort: {
      vars: ['min'],
      en: 'The name must be at least {min} characters long.',
      de: 'Der Name muss mindestens {min} Zeichen lang sein.'
    },

    invalid: {
      en: 'The name contains characters that aren\'t allowed.',
      de: 'Der Name enthält Zeichen, die nicht erlaubt sind.'
    },

    taken: {
      en: 'This name is already used.',
      de: 'Dieser Name wird schon verwendet.'
    },

    invalidFileName: {
      en: 'The name contains characters a file name can\'t have (\\ / : * ? " < > |) or ends with a dot or space.',
      de: 'Der Name enthält Zeichen, die ein Dateiname nicht haben darf (\\ / : * ? " < > |), oder endet mit einem Punkt oder Leerzeichen.'
    },

    assetTaken: {
      en: 'Another file already has this name.',
      de: 'Eine andere Datei hat diesen Namen schon.'
    },
  },

  newerFileVersion: {
    en: 'This file was created with a newer version of DocForge. Please update DocForge to open it.',
    de: 'Diese Datei wurde mit einer neueren Version von DocForge erstellt. Bitte aktualisiere DocForge, um sie zu öffnen.'
  },

  clipboard: {

    copy: {
      en: 'Copy',
      de: 'Kopieren'
    },

    cut: {
      en: 'Cut',
      de: 'Ausschneiden'
    },

    paste: {
      en: 'Paste',
      de: 'Einfügen'
    },

    copied: {
      vars: ['name'],
      en: '"{name}" copied',
      de: '„{name}“ kopiert'
    },

    cutDone: {
      vars: ['name'],
      en: '"{name}" cut, paste it to move it',
      de: '„{name}“ ausgeschnitten, zum Verschieben einfügen'
    },

    failed: {
      en: 'The clipboard could not be accessed.',
      de: 'Auf die Zwischenablage konnte nicht zugegriffen werden.'
    },

    nothingToPaste: {
      en: 'The clipboard contains nothing that can be pasted here.',
      de: 'Die Zwischenablage enthält nichts, das hier eingefügt werden kann.'
    },

    newer: {
      vars: ['version'],
      en: 'This was copied in a newer version of DocForge ({version}). Please update DocForge to paste it.',
      de: 'Das wurde in einer neueren Version von DocForge ({version}) kopiert. Bitte aktualisiere DocForge, um es einzufügen.'
    },
  },

  projectLimit: {

    title: {
      en: 'Project limit reached',
      de: 'Projektlimit erreicht'
    },

    message: {
      vars: ['max', 'name'],
      en: 'The web version keeps up to {max} projects. If you continue, "{name}" is deleted because you haven\'t opened it for the longest time. Export it first if you still need it.',
      de: 'Die Web-Version behält bis zu {max} Projekte. Wenn du fortfährst, wird „{name}“ gelöscht, weil du es am längsten nicht geöffnet hast. Exportiere es vorher, wenn du es noch brauchst.'
    },

    confirm: {
      en: 'Delete and continue',
      de: 'Löschen und fortfahren'
    },
  },

  unsaved: {

    title: {
      en: 'Unsaved changes',
      de: 'Ungespeicherte Änderungen'
    },

    message: {
      vars: ['name'],
      en: 'Do you want to save your changes to the project "{name}"?',
      de: 'Möchtest du deine Änderungen am Projekt „{name}“ speichern?'
    },

    // editors: {items} is a list of the items below, joined with "and"
    editorMessage: {
      vars: ['items'],
      en: 'Do you want to save your changes to {items}?',
      de: 'Möchtest du deine Änderungen {items} speichern?'
    },

    docTheme: {
      vars: ['name'],
      en: 'the doc theme "{name}"',
      de: 'am Doc-Theme „{name}“'
    },

    language: {
      vars: ['name'],
      en: 'the language "{name}"',
      de: 'an der Sprache „{name}“'
    },

    languageStyle: {
      vars: ['name'],
      en: 'the language style "{name}"',
      de: 'am Sprachstil „{name}“'
    },

    and: {
      en: ' and ',
      de: ' und '
    },

    // leaving the project while editors have changes: one checkbox per part
    selectMessage: {
      en: 'Which changes do you want to save?',
      de: 'Welche Änderungen möchtest du speichern?'
    },

    check: {

      project: {
        vars: ['name'],
        en: 'Project "{name}" (texts and other changes)',
        de: 'Projekt „{name}“ (Texte und andere Änderungen)'
      },

      docTheme: {
        vars: ['name'],
        en: 'Doc theme "{name}"',
        de: 'Doc-Theme „{name}“'
      },

      language: {
        vars: ['name'],
        en: 'Language "{name}"',
        de: 'Sprache „{name}“'
      },

      languageStyle: {
        vars: ['name'],
        en: 'Language style "{name}"',
        de: 'Sprachstil „{name}“'
      },
    },

    saveFailed: {
      en: 'Failed to save the project.',
      de: 'Das Projekt konnte nicht gespeichert werden.'
    },
  },

  entryPicker: {

    placeholder: {
      en: 'Choose an entry…',
      de: 'Einen Eintrag auswählen…'
    },

    search: {
      en: 'Search entries…',
      de: 'Einträge suchen…'
    },

    noMatches: {
      en: 'No matching entries.',
      de: 'Keine passenden Einträge.'
    },

    empty: {
      en: 'No entries.',
      de: 'Keine Einträge.'
    },

    deleted: {
      en: '(deleted entry)',
      de: '(gelöschter Eintrag)'
    },

    topLevel: {
      vars: ['tab'],
      en: '{tab} (top level)',
      de: '{tab} (oberste Ebene)'
    },
  },

  searchSelect: {

    placeholder: {
      en: 'Choose…',
      de: 'Auswählen…'
    },

    search: {
      en: 'Search…',
      de: 'Suchen…'
    },

    empty: {
      en: 'No matches.',
      de: 'Keine Treffer.'
    },
  },

  quickOpen: {

    placeholder: {
      en: 'Open entry or tab… (> for commands)',
      de: 'Eintrag oder Tab öffnen… (> für Befehle)'
    },

    recent: {
      en: 'recent',
      de: 'zuletzt geöffnet'
    },

    tab: {
      en: 'Tab',
      de: 'Tab'
    },

    currentTab: {
      en: 'open',
      de: 'geöffnet'
    },

    noMatches: {
      en: 'No matches.',
      de: 'Keine Treffer.'
    },

    empty: {
      en: 'Nothing to show.',
      de: 'Nichts anzuzeigen.'
    },

    placeholderCommands: {
      en: 'Search a command…',
      de: 'Befehl suchen…'
    },

    // ':' mode (go to line)
    lineInfo: {
      vars: ['line', 'column', 'count'],
      en: 'Current line: {line}, column {column}. Type a line number between 1 and {count}.',
      de: 'Aktuelle Zeile: {line}, Spalte {column}. Gib eine Zeilennummer zwischen 1 und {count} ein.'
    },

    lineInvalid: {
      vars: ['count'],
      en: 'Type a line number between 1 and {count}, e.g. 42 or 42:5 for a column.',
      de: 'Gib eine Zeilennummer zwischen 1 und {count} ein, z. B. 42 oder 42:5 für eine Spalte.'
    },

    lineNoEntry: {
      en: 'Open an entry in the doc editor to go to a line.',
      de: 'Öffne einen Eintrag im Doc Editor, um zu einer Zeile zu springen.'
    },

    goToLine: {
      vars: ['line'],
      en: 'Go to line {line}',
      de: 'Gehe zu Zeile {line}'
    },

    goToLineColumn: {
      vars: ['line', 'column'],
      en: 'Go to line {line}, column {column}',
      de: 'Gehe zu Zeile {line}, Spalte {column}'
    },

    lineRange: {
      vars: ['count'],
      en: 'Lines 1 – {count}',
      de: 'Zeilen 1 – {count}'
    },

    filter: {
      en: 'Filter…',
      de: 'Filtern…'
    },

    back: {
      en: 'Back (Backspace)',
      de: 'Zurück (Rücktaste)'
    },
  },

  export: {

    invalidProject: {
      en: 'Invalid project.',
      de: 'Ungültiges Projekt.'
    },

    chooseLocation: {
      en: 'Choose export location',
      de: 'Exportziel auswählen'
    },

    exportHere: {
      en: 'Export here',
      de: 'Hierhin exportieren'
    },

    exportedTo: {
      vars: ['path'],
      en: 'Project exported to \'{path}\'.',
      de: 'Projekt nach \'{path}\' exportiert.'
    },

    folderFailed: {
      en: 'Failed to export project folder.',
      de: 'Der Projektordner konnte nicht exportiert werden.'
    },

    noTheme: {
      en: 'No valid Doc-theme was found.',
      de: 'Es wurde kein gültiges Doc-Theme gefunden.'
    },

    failed: {
      vars: ['message'],
      en: 'Export failed: {message}',
      de: 'Export fehlgeschlagen: {message}'
    },

    htmlExported: {
      en: 'HTML exported.',
      de: 'HTML exportiert.'
    },

    cancelled: {
      en: 'Export cancelled.',
      de: 'Export abgebrochen.'
    },

    pdfExported: {
      en: 'PDF exported.',
      de: 'PDF exportiert.'
    },

    printDialogOpened: {
      en: 'Print dialog opened.',
      de: 'Druckdialog geöffnet.'
    },

    refPage: {
      vars: ['page'],
      en: 'p. {page}',
      de: 'S. {page}'
    },

    tocTitle: {
      en: 'Contents',
      de: 'Inhalt'
    },

    zipExported: {
      vars: ['count'],
      en: 'ZIP with {count} files exported.',
      de: 'ZIP mit {count} Dateien exportiert.'
    },

    assetLinkInPdf: {
      vars: ['file', 'entry'],
      en: 'Link to the file \'{file}\' in \'{entry}\' can\'t be clicked in the PDF, the file name is shown instead.',
      de: 'Link auf die Datei \'{file}\' in \'{entry}\' ist im PDF nicht klickbar, stattdessen wird der Dateiname angezeigt.'
    },

    linkNotExported: {
      vars: ['link', 'entry'],
      en: 'Link \'{link}\' in \'{entry}\' points to an entry or a part of it that isn\'t exported, it becomes plain text.',
      de: 'Link \'{link}\' in \'{entry}\' zeigt auf einen Eintrag oder einen Teil davon, der nicht exportiert wird, er wird zu normalem Text.'
    },

    tagIssueEntry: {
      vars: ['entry', 'issue'],
      en: '\'{entry}\', tags of the entry: {issue}',
      de: '\'{entry}\', Tags des Eintrags: {issue}'
    },

    tagIssueLine: {
      vars: ['entry', 'line', 'issue'],
      en: '\'{entry}\', line {line}: {issue}',
      de: '\'{entry}\', Zeile {line}: {issue}'
    },
  },

  invalidProjectStructure: {
    en: 'Invalid project structure',
    de: 'Ungültige Projektstruktur'
  },

  navbar: {

    hub: {
      en: 'Hub',
      de: 'Hub'
    },

    theme: {
      en: 'Theme',
      de: 'Theme'
    },

    language: {
      en: 'Language',
      de: 'Sprache'
    },

    styles: {
      en: 'Styles',
      de: 'Stile'
    },

    unsaved: {
      en: 'Unsaved changes',
      de: 'Ungespeicherte Änderungen'
    },

    appearance: {
      en: 'Appearance',
      de: 'Darstellung'
    },

    appearanceTitle: {
      en: 'Open the appearance manager',
      de: 'Die Darstellungsverwaltung öffnen'
    },

    editor: {
      en: 'Editor',
      de: 'Editor'
    },

    editorTitle: {
      en: 'Open the doc editor',
      de: 'Den Doc-Editor öffnen'
    },

    back: {
      en: 'Back',
      de: 'Zurück'
    },

    backTitle: {
      en: 'Go back to where you came from',
      de: 'Dorthin zurückgehen, wo du hergekommen bist'
    },
  },

  searchbar: {

    placeholder: {
      en: 'Search project…',
      de: 'Projekt durchsuchen…'
    },

    label: {
      en: 'Search entries',
      de: 'Einträge durchsuchen'
    },

    noMatches: {
      en: 'No matches.',
      de: 'Keine Treffer.'
    },
  },

  sort: {

    'none': {
      en: 'No sorting',
      de: 'Keine Sortierung'
    },

    'recent': {
      en: 'Newest first',
      de: 'Neueste zuerst'
    },

    'oldest': {
      en: 'Oldest first',
      de: 'Älteste zuerst'
    },

    'order-az': {
      en: 'A to Z',
      de: 'A bis Z'
    },

    'order-za': {
      en: 'Z to A',
      de: 'Z bis A'
    },
  },

  fileDrop: {

    title: {
      en: 'Drop files to open',
      de: 'Dateien zum Öffnen ablegen'
    },
  },

  themeCard: {

    active: {
      en: '✓ Active',
      de: '✓ Aktiv'
    },

    useTheme: {
      en: 'Use theme',
      de: 'Theme verwenden'
    },

    ruleCount: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} rule', other: '{count} rules' },
      de: { one: '{count} Regel', other: '{count} Regeln' }
    },

    overrides: {
      vars: ['name', 'matches'],
      en: 'Overrides built-in \'{name}\' for: {matches}',
      de: 'Ersetzt die mitgelieferte Sprache \'{name}\' für: {matches}'
    },

    overridesTag: {
      en: 'Overrides built-in',
      de: 'Ersetzt mitgelieferte'
    },

    manageStyles: {
      en: 'Manage styles',
      de: 'Stile verwalten'
    },

    noExample: {
      en: '// no example',
      de: '// kein Beispiel'
    },
  },

  colorPicker: {

    eyedropper: {
      en: 'Pick a color from the screen',
      de: 'Eine Farbe vom Bildschirm aufnehmen'
    },

    modes: {

      'sv-square': {
        en: 'Square',
        de: 'Quadrat'
      },

      'hsl-wheel': {
        en: 'HSL wheel',
        de: 'HSL-Rad'
      },

      'hsl-sliders': {
        en: 'HSL sliders',
        de: 'HSL-Regler'
      },

      'rgb-sliders': {
        en: 'RGB sliders',
        de: 'RGB-Regler'
      },
    },
  },
};
