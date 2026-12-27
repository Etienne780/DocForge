/**
 * Texts of the project modals: create project, project settings, create template (core/modal).
 * Format: see core/i18n/I18n.js
 */
export default {

  create: {

    title: {
      en: 'Create Project',
      de: 'Projekt erstellen'
    },

    namePlaceholder: {
      en: 'Project name...',
      de: 'Projektname...'
    },

    location: {
      en: 'Save location',
      de: 'Speicherort'
    },

    saveAs: {
      en: 'Save as:',
      de: 'Speichern als:'
    },

    file: {
      en: 'File (.dfproj)',
      de: 'Datei (.dfproj)'
    },

    folder: {
      en: 'Folder',
      de: 'Ordner'
    },

    selectFolder: {
      en: 'Select a folder...',
      de: 'Einen Ordner auswählen...'
    },

    selectFile: {
      en: 'Select a location and filename...',
      de: 'Ort und Dateinamen auswählen...'
    },

    browse: {
      en: 'Browse…',
      de: 'Durchsuchen…'
    },

    selectLocation: {
      en: 'Please select a save location.',
      de: 'Bitte wähle einen Speicherort.'
    },

    orImport: {
      en: 'or import project',
      de: 'oder Projekt importieren'
    },

    import: {
      en: 'import project',
      de: 'Projekt importieren'
    },

    saveFailed: {
      vars: ['message'],
      en: 'Failed to save project: {message}',
      de: 'Das Projekt konnte nicht gespeichert werden: {message}'
    },

    desktopOnly: {
      en: 'File selection is only available in the desktop version.',
      de: 'Die Dateiauswahl gibt es nur in der Desktop-Version.'
    },

    defaultFileName: {
      en: 'project',
      de: 'projekt'
    },

    fileFilter: {
      en: 'DocForge Project',
      de: 'DocForge-Projekt'
    },

    noSaveDialog: {
      en: 'Save dialog not available.',
      de: 'Der Speicherdialog ist nicht verfügbar.'
    },

    noFolderPicker: {
      en: 'Folder picker not available.',
      de: 'Die Ordnerauswahl ist nicht verfügbar.'
    },

    fileNameNotUsed: {
      vars: ['message'],
      en: 'The file name can\'t be used as the project name: {message}',
      de: 'Der Dateiname kann nicht als Projektname verwendet werden: {message}'
    },

    selectFailed: {
      vars: ['message'],
      en: 'Failed to select location: {message}',
      de: 'Der Ort konnte nicht ausgewählt werden: {message}'
    },

    newProject: {
      en: 'New project',
      de: 'Neues Projekt'
    },
  },

  settings: {

    title: {
      en: 'Project Settings',
      de: 'Projekteinstellungen'
    },

    editor: {
      en: 'Editor',
      de: 'Editor'
    },

    tabSize: {
      en: 'Tab size (spaces)',
      de: 'Tab-Breite (Leerzeichen)'
    },

    tabSizeHint: {
      en: 'Spaces the Tab key inserts and the width of tabs in the editor, code blocks, tree blocks and indent guides. New projects start with the value from the preferences.',
      de: 'Leerzeichen, die die Tab-Taste einfügt, und die Breite von Tabs im Editor, in Codeblöcken, Baumblöcken und Einrückungslinien. Neue Projekte starten mit dem Wert aus den Einstellungen.'
    },

    formatGuide: {
      en: 'Format Guide',
      de: 'Format-Guide'
    },

    generate: {
      vars: ['file'],
      en: 'Generate {file} on save',
      de: '{file} beim Speichern erzeugen'
    },

    generateHint: {
      en: 'Folder projects only. Written next to the config, it describes the project format, entry types and languages for tools and AI assistants.',
      de: 'Nur für Ordnerprojekte. Wird neben die Konfiguration geschrieben und beschreibt das Projektformat, die Eintragstypen und Sprachen für Tools und KI-Assistenten.'
    },

    preferences: {
      en: 'Documentation preferences (optional)',
      de: 'Vorgaben für die Dokumentation (optional)'
    },

    preferencesPlaceholder: {
      en: 'Rules for new and changed content, e.g. writing style, language, structure of an entry...',
      de: 'Regeln für neue und geänderte Inhalte, z. B. Schreibstil, Sprache, Aufbau eines Eintrags...'
    },

    exportGuide: {
      en: 'Export guide...',
      de: 'Guide exportieren...'
    },

    guideExported: {
      en: 'Format guide exported.',
      de: 'Format-Guide exportiert.'
    },

    noProject: {
      en: 'No project open.',
      de: 'Kein Projekt geöffnet.'
    },

    assets: {
      en: 'Assets',
      de: 'Assets'
    },

    manageAssets: {
      en: 'Manage assets...',
      de: 'Assets verwalten...'
    },

    assetCount: {
      vars: ['count'],
      en: '{count} assets in the project',
      de: '{count} Assets im Projekt'
    },

    gitLfsLabel: {
      en: 'Git LFS for assets',
      de: 'Git LFS für Assets'
    },

    gitLfs: {
      en: 'Set up',
      de: 'Einrichten'
    },

    gitLfsHint: {
      en: 'Adds rules to .gitattributes in the project folder, so Git stores images, videos and other large files with Git LFS. Git LFS must be installed.',
      de: 'Ergänzt die .gitattributes im Projektordner, damit Git Bilder, Videos und andere große Dateien mit Git LFS speichert. Git LFS muss installiert sein.'
    },

    gitLfs_added: {
      en: 'Git LFS rules added to .gitattributes',
      de: 'Git-LFS-Regeln in .gitattributes ergänzt'
    },

    gitLfs_exists: {
      en: '.gitattributes already has all Git LFS rules',
      de: '.gitattributes enthält schon alle Git-LFS-Regeln'
    },

    gitLfs_failed: {
      en: "Couldn't write .gitattributes",
      de: '.gitattributes konnte nicht geschrieben werden'
    },
  },

  assets: {

    title: {
      en: 'Assets',
      de: 'Assets'
    },

    search: {
      en: 'Search assets...',
      de: 'Assets suchen...'
    },

    empty: {
      en: 'No assets',
      de: 'Keine Assets'
    },

    noMatch: {
      en: 'No assets found',
      de: 'Keine Assets gefunden'
    },

    unused: {
      en: 'unused',
      de: 'ungenutzt'
    },

    removeUnused: {
      vars: ['count'],
      en: 'Remove unused ({count})',
      de: 'Ungenutzte entfernen ({count})'
    },

    removeUnusedTitle: {
      en: 'Remove unused files',
      de: 'Ungenutzte Dateien entfernen'
    },

    removeUnusedMessage: {
      vars: ['count', 'names'],
      en: 'Remove {count} files that no entry uses ({names})?',
      de: '{count} Dateien entfernen, die kein Eintrag nutzt ({names})?'
    },

    name: {
      en: 'File name',
      de: 'Dateiname'
    },

    renameHint: {
      en: 'The links in all entries are changed too.',
      de: 'Die Links in allen Einträgen werden mit geändert.'
    },

    shownAs: {
      en: 'Shown as',
      de: 'Anzeigen als'
    },

    syntax: {
      en: 'Syntax definition',
      de: 'Syntaxdefinition'
    },

    noSyntax: {
      en: 'None',
      de: 'Keine'
    },

    fileMissing: {
      en: 'The content of this file is missing. "Replace file..." adds it again.',
      de: 'Der Inhalt dieser Datei fehlt. Mit „Datei ersetzen...“ fügst du ihn wieder hinzu.'
    },

    shownAsHint: {
      en: 'How the embeds of this file are shown, unless an embed sets its own "Shown as".',
      de: 'Wie die Embeds dieser Datei angezeigt werden, außer ein Embed legt sein eigenes „Anzeigen als“ fest.'
    },

    replace: {
      en: 'Replace file...',
      de: 'Datei ersetzen...'
    },

    sameFile: {
      en: 'The chosen file is the same as the current one.',
      de: 'Die gewählte Datei ist dieselbe wie die aktuelle.'
    },

    delete: {
      en: 'Delete',
      de: 'Löschen'
    },

    deleteTitle: {
      en: 'Delete file',
      de: 'Datei löschen'
    },

    deleteMessage: {
      vars: ['name'],
      en: 'Delete "{name}" from the project?',
      de: '„{name}“ aus dem Projekt löschen?'
    },

    deleteUsedMessage: {
      vars: ['name', 'count'],
      en: '"{name}" is used in {count} entries. Delete it anyway? Its embeds then show that the file is missing.',
      de: '„{name}“ wird in {count} Einträgen genutzt. Trotzdem löschen? Ihre Embeds zeigen dann, dass die Datei fehlt.'
    },

    usages: {
      vars: ['count'],
      en: 'Used in ({count})',
      de: 'Verwendet in ({count})'
    },

    notUsed: {
      en: 'No entry uses this file.',
      de: 'Kein Eintrag nutzt diese Datei.'
    },

    openEntry: {
      en: 'Open entry',
      de: 'Eintrag öffnen'
    },
  },

  template: {

    title: {
      en: 'Create Template',
      de: 'Vorlage erstellen'
    },

    namePlaceholder: {
      en: 'Template name...',
      de: 'Name der Vorlage...'
    },

    description: {
      en: 'Description (optional)',
      de: 'Beschreibung (optional)'
    },

    descriptionPlaceholder: {
      en: 'What is this template for?',
      de: 'Wofür ist diese Vorlage?'
    },

    noProject: {
      en: 'No project to create a template from.',
      de: 'Kein Projekt, aus dem eine Vorlage erstellt werden kann.'
    },

    newTemplate: {
      en: 'New Template',
      de: 'Neue Vorlage'
    },

    loadFailed: {
      en: 'Failed to load the project for the template.',
      de: 'Das Projekt für die Vorlage konnte nicht geladen werden.'
    },

    created: {
      vars: ['name'],
      en: 'Template \'{name}\' created.',
      de: 'Vorlage \'{name}\' erstellt.'
    },
  },

  statistics: {

    title: {
      en: 'Statistics',
      de: 'Statistik'
    },

    entry: {
      en: 'Entry',
      de: 'Eintrag'
    },

    words: {
      en: 'Words',
      de: 'Wörter'
    },

    lastChanged: {
      en: 'Last changed',
      de: 'Zuletzt geändert'
    },

    entries: {
      en: 'Entries',
      de: 'Einträge'
    },

    entryCount: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} entry', other: '{count} entries' },
      de: { one: '{count} Eintrag', other: '{count} Einträge' }
    },

    empty: {
      en: 'This project has no entries.',
      de: 'Dieses Projekt hat keine Einträge.'
    },
  },
};
