/**
 * Texts of the title bar (common/components/titlebar) and its menus.
 * Format: see core/i18n/I18n.js
 */
export default {

  brandTitle: {
    en: 'Manage projects',
    de: 'Projekte verwalten'
  },

  exportProgress: {
    vars: ['label', 'percent'],
    en: 'Exporting {label}: {percent} %',
    de: 'Exportiere {label}: {percent} %'
  },

  exportCancel: {
    en: 'Cancel export',
    de: 'Export abbrechen'
  },

  quickOpenTitle: {
    en: 'Search and open an entry',
    de: 'Einen Eintrag suchen und öffnen'
  },

  quickOpenLabel: {
    en: 'Search entries…',
    de: 'Einträge suchen…'
  },

  saved: {
    en: '● Saved',
    de: '● Gespeichert'
  },

  devSuffix: {
    vars: ['name'],
    en: '{name} (dev)',
    de: '{name} (dev)'
  },

  menus: {

    file: {
      en: 'File',
      de: 'Datei'
    },

    edit: {
      en: 'Edit',
      de: 'Bearbeiten'
    },

    view: {
      en: 'View',
      de: 'Ansicht'
    },

    help: {
      en: 'Help',
      de: 'Hilfe'
    },
  },

  file: {

    createProject: {
      en: 'Create project',
      de: 'Projekt erstellen'
    },

    createProjectDescription: {
      en: 'Creates a new project',
      de: 'Erstellt ein neues Projekt'
    },

    saveProject: {
      en: 'Save Project',
      de: 'Projekt speichern'
    },

    saveProjectDescription: {
      en: 'Save project',
      de: 'Projekt speichern'
    },

    saveRecentProjects: {
      en: 'Save recent projects',
      de: 'Zuletzt geöffnete Projekte speichern'
    },

    saveRecentProjectsDescription: {
      en: 'Save recent projects',
      de: 'Zuletzt geöffnete Projekte speichern'
    },

    saveAll: {
      en: 'Save All',
      de: 'Alles speichern'
    },

    saveAllDescription: {
      en: 'Save everything',
      de: 'Alles speichern'
    },

    importMarkdown: {
      en: 'Import Markdown',
      de: 'Markdown importieren'
    },

    importMarkdownDescription: {
      en: 'Import Markdown files or a folder as entries',
      de: 'Markdown-Dateien oder einen Ordner als Einträge importieren'
    },

    saveAsTemplate: {
      en: 'Save as Template',
      de: 'Als Vorlage speichern'
    },

    saveAsTemplateDescription: {
      en: 'Save the project as a template',
      de: 'Das Projekt als Vorlage speichern'
    },

    export: {
      en: 'Export',
      de: 'Exportieren'
    },

    exportDescription: {
      en: 'Exports project',
      de: 'Exportiert das Projekt'
    },

    reveal: {
      en: 'Reveal in File Explorer',
      de: 'Im Datei-Explorer anzeigen'
    },

    revealDescription: {
      en: 'Reveal in File Explorer',
      de: 'Im Datei-Explorer anzeigen'
    },

    preferences: {
      en: 'Preferences',
      de: 'Einstellungen'
    },

    preferencesDescription: {
      en: 'Opens the preferences',
      de: 'Öffnet die Einstellungen'
    },

    backups: {
      en: 'Backups',
      de: 'Sicherungen'
    },

    backupsDescription: {
      en: 'Opens the backup manager',
      de: 'Öffnet die Sicherungsverwaltung'
    },
  },

  view: {

    sidebarLeft: {
      en: 'Left sidebar',
      de: 'Linke Seitenleiste'
    },

    sidebarRight: {
      en: 'Right sidebar',
      de: 'Rechte Seitenleiste'
    },

    console: {
      en: 'Console',
      de: 'Konsole'
    },

    zoom: {
      en: 'Zoom',
      de: 'Zoom'
    },

    resetLayout: {
      en: 'Reset layout',
      de: 'Layout zurücksetzen'
    },

    resetLayoutDescription: {
      en: 'Show both sidebars and restore the default sizes, in the doc editor the console is closed',
      de: 'Beide Seitenleisten anzeigen und die Standardgrößen wiederherstellen, im Doc-Editor wird die Konsole geschlossen'
    },
  },

  edit: {

    undo: {
      en: 'Undo',
      de: 'Rückgängig'
    },

    undoNamed: {
      vars: ['label'],
      en: 'Undo {label}',
      de: 'Rückgängig: {label}'
    },

    undoDescription: {
      en: 'Undo the last project change',
      de: 'Die letzte Projektänderung rückgängig machen'
    },

    redo: {
      en: 'Redo',
      de: 'Wiederholen'
    },

    redoNamed: {
      vars: ['label'],
      en: 'Redo {label}',
      de: 'Wiederholen: {label}'
    },

    redoDescription: {
      en: 'Redo the last undone change',
      de: 'Die zuletzt rückgängig gemachte Änderung wiederholen'
    },

    projectSettings: {
      en: 'Project Settings',
      de: 'Projekteinstellungen'
    },

    projectSettingsDescription: {
      en: 'Settings of the open project',
      de: 'Einstellungen des geöffneten Projekts'
    },

    assets: {
      en: 'Assets',
      de: 'Assets'
    },

    assetsDescription: {
      en: 'Images and other files of the project: rename, replace, delete',
      de: 'Bilder und andere Dateien des Projekts: umbenennen, ersetzen, löschen'
    },

    statistics: {
      en: 'Statistics',
      de: 'Statistik'
    },

    statisticsDescription: {
      en: 'Words and last change of every entry and tab',
      de: 'Wörter und letzte Änderung jedes Eintrags und Tabs'
    },
  },

  help: {

    tutorial: {
      en: 'Tutorial',
      de: 'Tutorial'
    },

    tutorialDescription: {
      en: 'Start the tutorial of this section',
      de: 'Das Tutorial dieses Bereichs starten'
    },

    tutorialNone: {
      en: 'This section has no tutorial yet',
      de: 'Dieser Bereich hat noch kein Tutorial'
    },

    features: {
      en: 'All features',
      de: 'Alle Funktionen'
    },

    featuresDescription: {
      en: 'Show and search everything DocForge can do',
      de: 'Alles anzeigen und durchsuchen, was DocForge kann'
    },

    changelog: {
      en: 'Changelog',
      de: 'Änderungsprotokoll'
    },

    changelogDescription: {
      en: 'Show the changelog of all versions',
      de: 'Das Änderungsprotokoll aller Versionen anzeigen'
    },

    info: {
      en: 'Info',
      de: 'Info'
    },

    infoDescription: {
      en: 'Show application info',
      de: 'Informationen zur Anwendung anzeigen'
    },

    devTools: {
      en: 'Toggle Developer Tools',
      de: 'Entwicklertools umschalten'
    },

    devToolsDescription: {
      en: 'Toggle developer tools',
      de: 'Entwicklertools ein- oder ausblenden'
    },

    update: {
      en: 'Update',
      de: 'Update'
    },

    updateDescription: {
      en: 'Show application update modal',
      de: 'Das Update-Fenster der Anwendung anzeigen'
    },

    openAppData: {
      en: 'Open AppData',
      de: 'AppData öffnen'
    },

    openAppDataDescription: {
      en: 'Opens the user data folder',
      de: 'Öffnet den Benutzerdatenordner'
    },

    resetFirstLaunch: {
      en: 'Reset first init',
      de: 'Ersten Start zurücksetzen'
    },

    resetFirstLaunchDescription: {
      en: 'Resets to first launch',
      de: 'Setzt auf den ersten Start zurück'
    },

    fakeNewVersion: {
      en: 'Info with newer version',
      de: 'Info mit neuerer Version'
    },

    fakeNewVersionDescription: {
      en: 'Opens the info modal as if the updater found version 9.9.9',
      de: 'Öffnet das Info-Fenster, als hätte der Updater Version 9.9.9 gefunden'
    },

    resetTutorials: {
      en: 'Reset tutorials',
      de: 'Tutorials zurücksetzen'
    },

    resetTutorialsDescription: {
      en: 'Every tutorial starts again on the next visit of its section',
      de: 'Jedes Tutorial startet beim nächsten Besuch seines Bereichs wieder'
    },
  },
};
