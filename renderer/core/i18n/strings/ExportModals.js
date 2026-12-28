/**
 * Texts of the export modals (core/modal/export).
 * Format: see core/i18n/I18n.js
 */
export default {

  fileName: {
    en: 'File Name:',
    de: 'Dateiname:'
  },

  namePlaceholder: {
    en: 'Name...',
    de: 'Name...'
  },

  invalidName: {
    en: 'Invalid file name',
    de: 'Ungültiger Dateiname'
  },

  export: {
    en: 'Export',
    de: 'Exportieren'
  },

  project: {

    title: {
      en: 'Export Project',
      de: 'Projekt exportieren'
    },

    typeProject: {
      en: 'Project (*.dfproj)',
      de: 'Projekt (*.dfproj)'
    },

    typeHtml: {
      en: 'HTML (*.html)',
      de: 'HTML (*.html)'
    },

    typeFolder: {
      en: 'Folder',
      de: 'Ordner'
    },

    typePdf: {
      en: 'PDF (*.pdf)',
      de: 'PDF (*.pdf)'
    },

    theme: {
      en: 'Doc theme',
      de: 'Doc-Theme'
    },

    themeOfProject: {
      vars: ['name'],
      en: 'Theme of the project ({name})',
      de: 'Theme des Projekts ({name})'
    },

    themesProject: {
      en: 'Project themes',
      de: 'Themes des Projekts'
    },

    themesBuiltIn: {
      en: 'Built-in themes',
      de: 'Mitgelieferte Themes'
    },

    pdfLinksHint: {
      en: 'Links between the PDF files are not clickable, they name the file. For clickable links export one file.',
      de: 'Links zwischen den PDF-Dateien sind nicht klickbar, sie nennen die Datei. Für klickbare Links eine Datei exportieren.'
    },

    pdfPage: {
      en: 'Page',
      de: 'Seite'
    },

    pageSize: {
      en: 'Paper size',
      de: 'Papierformat'
    },

    orientation: {
      en: 'Orientation',
      de: 'Ausrichtung'
    },

    portrait: {
      en: 'Portrait',
      de: 'Hochformat'
    },

    landscape: {
      en: 'Landscape',
      de: 'Querformat'
    },

    margins: {
      en: 'Margins',
      de: 'Ränder'
    },

    marginsNarrow: {
      en: 'Narrow',
      de: 'Schmal'
    },

    marginsNormal: {
      en: 'Normal',
      de: 'Normal'
    },

    marginsWide: {
      en: 'Wide',
      de: 'Breit'
    },

    marginsCustom: {
      en: 'Custom',
      de: 'Eigene'
    },

    marginTop: {
      en: 'Top (mm)',
      de: 'Oben (mm)'
    },

    marginRight: {
      en: 'Right (mm)',
      de: 'Rechts (mm)'
    },

    marginBottom: {
      en: 'Bottom (mm)',
      de: 'Unten (mm)'
    },

    marginLeft: {
      en: 'Left (mm)',
      de: 'Links (mm)'
    },

    pdfHeader: {
      en: 'Header with the project name',
      de: 'Kopfzeile mit dem Projektnamen'
    },

    pdfFooter: {
      en: 'Page numbers in the footer',
      de: 'Seitenzahlen in der Fußzeile'
    },

    pdfBackground: {
      en: 'Print backgrounds',
      de: 'Hintergründe drucken'
    },

    pdfBookmarks: {
      en: 'Bookmarks (larger file)',
      de: 'Lesezeichen (größere Datei)'
    },

    pdfRefPages: {
      en: 'Page number after links',
      de: 'Seitenzahl hinter Verweisen'
    },

    pdfToc: {
      en: 'Table of contents',
      de: 'Inhaltsverzeichnis'
    },

    pdfPageBreak: {
      en: 'New page',
      de: 'Neue Seite'
    },

    pdfPageBreakEntry: {
      en: 'For every entry',
      de: 'Bei jedem Eintrag'
    },

    pdfPageBreakChapter: {
      en: 'For every chapter (top level)',
      de: 'Bei jedem Kapitel (oberste Ebene)'
    },

    pdfPageBreakNone: {
      en: 'Never',
      de: 'Nie'
    },

    exportRunning: {
      en: 'An export is still running. Wait for it or cancel it in the title bar.',
      de: 'Es läuft noch ein Export. Warte darauf oder brich ihn in der Titelleiste ab.'
    },

    pdfWebHint: {
      en: 'Opens the print dialog of the browser: choose "Save as PDF" there, margins and background are set there too.',
      de: 'Öffnet den Druckdialog des Browsers: dort „Als PDF speichern“ wählen, Ränder und Hintergrund werden auch dort eingestellt.'
    },

    profile: {
      en: 'Profile',
      de: 'Profil'
    },

    profiles: {
      en: 'Export profiles · saved with the project',
      de: 'Export-Profile · werden mit dem Projekt gespeichert'
    },

    profileNone: {
      en: 'No profile',
      de: 'Kein Profil'
    },

    profileSave: {
      en: 'Save changes to the profile',
      de: 'Änderungen im Profil speichern'
    },

    profileNew: {
      en: 'New profile from the current settings',
      de: 'Neues Profil aus den aktuellen Einstellungen'
    },

    profileNewName: {
      en: 'Profile',
      de: 'Profil'
    },

    profileCopyName: {
      vars: ['name'],
      en: '{name} (copy)',
      de: '{name} (Kopie)'
    },

    profileDelete: {
      en: 'Delete profile',
      de: 'Profil löschen'
    },

    profileDeleteMessage: {
      vars: ['name'],
      en: 'Delete the export profile \'{name}\'?',
      de: 'Das Export-Profil \'{name}\' löschen?'
    },

    profileChanged: {
      en: 'Changed, not saved in the profile yet.',
      de: 'Geändert, noch nicht im Profil gespeichert.'
    },

    profileUnsavedTitle: {
      en: 'Unsaved profile changes',
      de: 'Ungespeicherte Profil-Änderungen'
    },

    profileUnsavedMessage: {
      vars: ['name'],
      en: 'The settings differ from the export profile \'{name}\'. Save the changes in the profile?',
      de: 'Die Einstellungen weichen vom Export-Profil \'{name}\' ab. Änderungen im Profil speichern?'
    },

    profileDiscard: {
      en: 'Don\'t save',
      de: 'Nicht speichern'
    },

    format: {
      en: 'Format',
      de: 'Format'
    },

    scope: {
      en: 'Scope',
      de: 'Umfang'
    },

    scopeProject: {
      en: 'Project',
      de: 'Projekt'
    },

    scopeTab: {
      en: 'One tab',
      de: 'Ein Tab'
    },

    scopeEntry: {
      en: 'One entry',
      de: 'Ein Eintrag'
    },

    scopeTabsHint: {
      en: 'Exported tabs:',
      de: 'Exportierte Tabs:'
    },

    chooseTab: {
      en: 'Choose a tab',
      de: 'Tab auswählen'
    },

    chooseEntry: {
      en: 'Choose an entry',
      de: 'Eintrag auswählen'
    },

    scopeEntryHint: {
      en: 'Only the page of the entry, without header, navigation and table of contents.',
      de: 'Nur die Seite des Eintrags, ohne Kopfzeile, Navigation und Inhaltsverzeichnis.'
    },

    split: {
      en: 'Files',
      de: 'Dateien'
    },

    splitSingle: {
      en: 'One file',
      de: 'Eine Datei'
    },

    splitPerTab: {
      en: 'Per tab',
      de: 'Pro Tab'
    },

    splitPerEntry: {
      en: 'Per entry',
      de: 'Pro Eintrag'
    },

    splitZipHint: {
      en: 'Several files are saved as one ZIP file. A file per entry is only its page, without navigation.',
      de: 'Mehrere Dateien werden als eine ZIP-Datei gespeichert. Eine Datei pro Eintrag ist nur seine Seite, ohne Navigation.'
    },

    includeIndex: {
      en: 'Add an index.html with links to all files',
      de: 'index.html mit Links auf alle Dateien hinzufügen'
    },

    fileCount: {
      vars: ['count'],
      en: '{count} files, preview of:',
      de: '{count} Dateien, Vorschau von:'
    },

    folderNoPage: {
      en: 'A folder has no page of its own.',
      de: 'Ein Ordner hat keine eigene Seite.'
    },

    tags: {
      en: 'Tags',
      de: 'Tags'
    },

    tagsEverythingHint: {
      en: 'Exports all content, only the tag markers are removed.',
      de: 'Exportiert den ganzen Inhalt, nur die Tag-Markierungen werden entfernt.'
    },

    tagsSelectedHint: {
      en: 'Exports only what matches these tags. Content without tags is always exported.',
      de: 'Exportiert nur, was zu diesen Tags passt. Inhalt ohne Tags wird immer exportiert.'
    },

    warnings: {
      en: 'Warnings',
      de: 'Warnungen'
    },

    warningCount: {
      vars: ['count'],
      en: 'Warnings: {count}',
      de: 'Warnungen: {count}'
    },

    nothing: {
      en: 'Nothing to export with these settings.',
      de: 'Mit diesen Einstellungen gibt es nichts zu exportieren.'
    },

    overviewCount: {
      vars: ['count'],
      en: '{count} entries are exported:',
      de: '{count} Einträge werden exportiert:'
    },

    building: {
      en: 'Building preview…',
      de: 'Vorschau wird erstellt…'
    },

    buildingPercent: {
      vars: ['percent'],
      en: 'Building preview… {percent} %',
      de: 'Vorschau wird erstellt… {percent} %'
    },

    pdfPageNumbers: {
      vars: ['percent'],
      en: 'Filling in page numbers… {percent} %',
      de: 'Seitenzahlen werden eingetragen… {percent} %'
    },

    previewFailed: {
      vars: ['message'],
      en: 'Failed to build the preview: {message}',
      de: 'Die Vorschau konnte nicht erstellt werden: {message}'
    },

    untitled: {
      en: 'untitled project',
      de: 'unbenanntes Projekt'
    },

    exportSuffix: {
      vars: ['name'],
      en: '{name}_export',
      de: '{name}_export'
    },

    notFound: {
      en: 'Failed to open export modal, project was null!',
      de: 'Das Export-Fenster konnte nicht geöffnet werden, es gibt kein Projekt!'
    },

    exported: {
      vars: ['name'],
      en: 'Exported project \'{name}\'',
      de: 'Projekt \'{name}\' exportiert'
    },

    failedError: {
      vars: ['name', 'error'],
      en: 'Failed to export project \'{name}\': {error}',
      de: 'Das Projekt \'{name}\' konnte nicht exportiert werden: {error}'
    },

    invalidType: {
      vars: ['name', 'type'],
      en: 'Failed to export project \'{name}\', invalid type \'{type}\'',
      de: 'Das Projekt \'{name}\' konnte nicht exportiert werden, ungültiger Typ \'{type}\''
    },
  },

  theme: {

    title: {
      en: 'Export Theme',
      de: 'Theme exportieren'
    },

    includeLanguages: {
      en: 'Include languages',
      de: 'Sprachen einschließen'
    },

    notFound: {
      en: 'Failed to open export modal, theme was not found!',
      de: 'Das Export-Fenster konnte nicht geöffnet werden, das Theme wurde nicht gefunden!'
    },

    untitled: {
      en: 'untitled theme',
      de: 'unbenanntes Theme'
    },

    failed: {
      en: 'Failed to export theme',
      de: 'Das Theme konnte nicht exportiert werden'
    },

    exported: {
      vars: ['name'],
      en: 'Exported theme \'{name}\'',
      de: 'Theme \'{name}\' exportiert'
    },

    failedError: {
      vars: ['name', 'error'],
      en: 'Failed to export theme \'{name}\': {error}',
      de: 'Das Theme \'{name}\' konnte nicht exportiert werden: {error}'
    },
  },

  language: {

    title: {
      en: 'Export Language',
      de: 'Sprache exportieren'
    },

    includeStyles: {
      en: 'Include styles',
      de: 'Stile einschließen'
    },

    searchStyles: {
      en: 'Search styles…',
      de: 'Stile suchen…'
    },

    notFound: {
      en: 'Failed to open export modal, language was not found!',
      de: 'Das Export-Fenster konnte nicht geöffnet werden, die Sprache wurde nicht gefunden!'
    },

    untitled: {
      en: 'untitled language',
      de: 'unbenannte Sprache'
    },

    noStyles: {
      en: 'No styles for this language',
      de: 'Keine Stile für diese Sprache'
    },

    projectStyles: {
      en: 'Project styles',
      de: 'Projektstile'
    },

    builtInStyles: {
      en: 'Built-in styles',
      de: 'Mitgelieferte Stile'
    },

    noMatch: {
      en: 'No styles match your search',
      de: 'Keine Stile passen zu deiner Suche'
    },

    failed: {
      en: 'Failed to export language',
      de: 'Die Sprache konnte nicht exportiert werden'
    },

    exported: {
      vars: ['name'],
      en: 'Exported language \'{name}\'',
      de: 'Sprache \'{name}\' exportiert'
    },

    failedError: {
      vars: ['name', 'error'],
      en: 'Failed to export language \'{name}\': {error}',
      de: 'Die Sprache \'{name}\' konnte nicht exportiert werden: {error}'
    },
  },

  style: {

    title: {
      en: 'Export Language Style',
      de: 'Sprachstil exportieren'
    },

    language: {
      en: 'Language:',
      de: 'Sprache:'
    },

    notFound: {
      en: 'Failed to open export modal, style was not found!',
      de: 'Das Export-Fenster konnte nicht geöffnet werden, der Stil wurde nicht gefunden!'
    },

    untitled: {
      en: 'untitled style',
      de: 'unbenannter Stil'
    },

    unknownLanguage: {
      en: 'Unknown language',
      de: 'Unbekannte Sprache'
    },

    langMissing: {
      en: 'The language was not found and will not be included.',
      de: 'Die Sprache wurde nicht gefunden und wird nicht eingeschlossen.'
    },

    langBuiltIn: {
      en: 'Built-in language, it is not included in the file.',
      de: 'Mitgelieferte Sprache, sie wird nicht in die Datei aufgenommen.'
    },

    langCustom: {
      en: 'Custom language, it is included in the file.',
      de: 'Eigene Sprache, sie wird in die Datei aufgenommen.'
    },

    failed: {
      en: 'Failed to export language style',
      de: 'Der Sprachstil konnte nicht exportiert werden'
    },

    exported: {
      vars: ['name'],
      en: 'Exported style \'{name}\'',
      de: 'Stil \'{name}\' exportiert'
    },

    failedError: {
      vars: ['name', 'error'],
      en: 'Failed to export style \'{name}\': {error}',
      de: 'Der Stil \'{name}\' konnte nicht exportiert werden: {error}'
    },
  },
};
