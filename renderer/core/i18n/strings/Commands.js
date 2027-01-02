/**
 * Texts of the command bar commands (init/InitCommands.js, '>' mode of @common/QuickOpen.js).
 * Labels are "Area: action", a trailing … means the command shows a list to choose from.
 * Format: see core/i18n/I18n.js
 */
export default {

  search: {

    all: {
      en: 'Search: entries and tabs',
      de: 'Suche: Einträge und Tabs'
    },

    tabs: {
      en: 'Search: tabs',
      de: 'Suche: Tabs'
    },

    entries: {
      en: 'Search: entries',
      de: 'Suche: Einträge'
    },

    line: {
      en: 'Go to line',
      de: 'Gehe zu Zeile'
    },
  },

  view: {

    split: {
      en: 'View: split (editor and preview)',
      de: 'Ansicht: geteilt (Editor und Vorschau)'
    },

    editor: {
      en: 'View: editor only',
      de: 'Ansicht: nur Editor'
    },

    preview: {
      en: 'View: preview only',
      de: 'Ansicht: nur Vorschau'
    },

    sidebarLeft: {
      en: 'View: show or hide the left sidebar',
      de: 'Ansicht: linke Seitenleiste anzeigen oder ausblenden'
    },

    sidebarRight: {
      en: 'View: show or hide the right sidebar',
      de: 'Ansicht: rechte Seitenleiste anzeigen oder ausblenden'
    },

    previewWrap: {
      en: 'View: word wrap in the preview on / off',
      de: 'Ansicht: Zeilenumbruch in der Vorschau an / aus'
    },

    previewWhitespace: {
      en: 'View: show whitespace in the preview on / off',
      de: 'Ansicht: Leerzeichen in der Vorschau anzeigen an / aus'
    },

    console: {
      en: 'View: show or hide the console',
      de: 'Ansicht: Konsole anzeigen oder ausblenden'
    },

    resetLayout: {
      en: 'View: reset layout',
      de: 'Ansicht: Layout zurücksetzen'
    },

    current: {
      en: 'current',
      de: 'aktuell'
    },
  },

  editor: {

    tabManager: {
      en: 'Open the tab manager',
      de: 'Tab-Verwaltung öffnen'
    },

    newTab: {
      en: 'New tab',
      de: 'Neuer Tab'
    },

    newEntry: {
      en: 'New entry',
      de: 'Neuer Eintrag'
    },

    find: {
      en: 'Find',
      de: 'Suchen'
    },

    replace: {
      en: 'Replace',
      de: 'Ersetzen'
    },
  },

  navigate: {

    leaveProject: {
      en: 'Project: close and go to the project hub',
      de: 'Projekt: schließen und zum Project Hub'
    },

    docEditor: {
      en: 'Go to: doc editor',
      de: 'Wechseln zu: Doc-Editor'
    },

    appearance: {
      en: 'Go to: appearance manager',
      de: 'Wechseln zu: Darstellungsverwaltung'
    },

    appearanceThemes: {
      en: 'Go to: doc themes in the appearance manager',
      de: 'Wechseln zu: Doc-Themes in der Darstellungsverwaltung'
    },

    appearanceLanguages: {
      en: 'Go to: languages in the appearance manager',
      de: 'Wechseln zu: Sprachen in der Darstellungsverwaltung'
    },
  },

  theme: {

    create: {
      en: 'Doc theme: create new',
      de: 'Doc-Theme: neu erstellen'
    },

    edit: {
      en: 'Doc theme: edit…',
      de: 'Doc-Theme: bearbeiten…'
    },

    editPlaceholder: {
      en: 'Choose the doc theme to edit…',
      de: 'Doc-Theme zum Bearbeiten auswählen…'
    },

    activate: {
      en: 'Doc theme: use for this project…',
      de: 'Doc-Theme: für dieses Projekt verwenden…'
    },

    activatePlaceholder: {
      en: 'Choose the doc theme of the project…',
      de: 'Doc-Theme des Projekts auswählen…'
    },

    active: {
      en: 'active',
      de: 'aktiv'
    },

    builtIn: {
      en: 'built-in',
      de: 'eingebaut'
    },
  },

  language: {

    create: {
      en: 'Language: create new',
      de: 'Sprache: neu erstellen'
    },

    edit: {
      en: 'Language: edit…',
      de: 'Sprache: bearbeiten…'
    },

    editPlaceholder: {
      en: 'Choose the language to edit…',
      de: 'Sprache zum Bearbeiten auswählen…'
    },
  },

  app: {

    preferences: {
      en: 'Preferences: open',
      de: 'Einstellungen: öffnen'
    },

    preferencesSection: {
      vars: ['section'],
      en: 'Preferences: {section}',
      de: 'Einstellungen: {section}'
    },

    backups: {
      en: 'Backups: open',
      de: 'Sicherungen: öffnen'
    },

    colorMode: {
      en: 'App: color mode',
      de: 'App: Farbmodus'
    },

    colorModePlaceholder: {
      en: 'Choose the color mode…',
      de: 'Farbmodus auswählen…'
    },

    colorModeCurrent: {
      en: 'current',
      de: 'aktuell'
    },

    features: {
      en: 'Help: all features',
      de: 'Hilfe: alle Funktionen'
    },

    changelog: {
      en: 'Help: changelog',
      de: 'Hilfe: Changelog'
    },

    info: {
      en: 'Help: info',
      de: 'Hilfe: Info'
    },
  },

  project: {

    settings: {
      en: 'Project: settings',
      de: 'Projekt: Einstellungen'
    },

    assets: {
      en: 'Project: assets',
      de: 'Projekt: Assets'
    },

    statistics: {
      en: 'Project: statistics',
      de: 'Projekt: Statistik'
    },

    save: {
      en: 'Project: save',
      de: 'Projekt: speichern'
    },

    saveAll: {
      en: 'App: save all',
      de: 'App: alles speichern'
    },

    export: {
      en: 'Project: export',
      de: 'Projekt: exportieren'
    },

    saveAsTemplate: {
      en: 'Project: save as template',
      de: 'Projekt: als Vorlage speichern'
    },

    reveal: {
      en: 'Project: show in file explorer',
      de: 'Projekt: im Dateiexplorer zeigen'
    },

    undo: {
      en: 'Edit: undo',
      de: 'Bearbeiten: rückgängig'
    },

    redo: {
      en: 'Edit: redo',
      de: 'Bearbeiten: wiederholen'
    },

    create: {
      en: 'Project: create new',
      de: 'Projekt: neu erstellen'
    },

    import: {
      en: 'Project: import',
      de: 'Projekt: importieren'
    },

    importMarkdown: {
      en: 'Markdown: import files or a folder',
      de: 'Markdown: Dateien oder einen Ordner importieren'
    },

    openRecent: {
      en: 'Project: open recent…',
      de: 'Projekt: zuletzt geöffnetes öffnen…'
    },

    openRecentPlaceholder: {
      en: 'Choose a project…',
      de: 'Projekt auswählen…'
    },
  },

  // sub-commands when the open project would be left with unsaved changes
  unsaved: {

    title: {
      vars: ['name'],
      en: 'Unsaved changes in the project "{name}"',
      de: 'Ungespeicherte Änderungen im Projekt „{name}“'
    },

    placeholder: {
      en: 'Save the changes before leaving?',
      de: 'Änderungen vor dem Verlassen speichern?'
    },

    saveAndLeave: {
      en: 'Save and leave',
      de: 'Speichern und verlassen'
    },

    discardAndLeave: {
      en: 'Discard changes and leave',
      de: 'Änderungen verwerfen und verlassen'
    },

    cancel: {
      en: 'Cancel (stay in the project)',
      de: 'Abbrechen (im Projekt bleiben)'
    },
  },
};
