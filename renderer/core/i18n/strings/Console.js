/**
 * Texts of the console below the doc editor (views/docEditor/components/docConsole).
 * Format: see core/i18n/I18n.js
 */
export default {

  errors: {
    en: 'Errors',
    de: 'Fehler'
  },

  warnings: {
    en: 'Warnings',
    de: 'Warnungen'
  },

  infos: {
    en: 'Messages',
    de: 'Meldungen'
  },

  scopeEntry: {
    en: 'This entry',
    de: 'Dieser Eintrag'
  },

  scopeProject: {
    en: 'Project',
    de: 'Projekt'
  },

  clear: {
    en: 'Clear messages',
    de: 'Meldungen leeren'
  },

  show: {
    en: 'Show console',
    de: 'Konsole anzeigen'
  },

  hide: {
    en: 'Hide console',
    de: 'Konsole ausblenden'
  },

  empty: {
    en: 'No problems found',
    de: 'Keine Probleme gefunden'
  },

  // project check (@data/ProjectCheck.js)
  checks: {

    emptyEntry: {
      en: 'The entry is empty',
      de: 'Der Eintrag ist leer'
    },

    missingFile: {
      vars: ['name'],
      en: 'The file "{name}" was not found in the project',
      de: 'Die Datei „{name}“ wurde im Projekt nicht gefunden'
    },

    fileOutside: {
      vars: ['name'],
      en: '"{name}" is not a file of the project, add it to the assets to show it',
      de: '„{name}“ ist keine Datei des Projekts, füge sie zu den Assets hinzu, um sie anzuzeigen'
    },

    unusedAnchor: {
      vars: ['name'],
      en: 'No link points to the anchor "#{name}"',
      de: 'Kein Link zeigt auf den Anker „#{name}“'
    },
  },

  // copied text of a row
  severity: {

    error: {
      en: 'Error',
      de: 'Fehler'
    },

    warning: {
      en: 'Warning',
      de: 'Warnung'
    },

    info: {
      en: 'Message',
      de: 'Meldung'
    },
  },

  line: {
    vars: ['line'],
    en: 'line {line}',
    de: 'Zeile {line}'
  },

  menu: {

    copy: {
      en: 'Copy',
      de: 'Kopieren'
    },

    goTo: {
      en: 'Go to the place',
      de: 'Zur Stelle springen'
    },

    copyAll: {
      en: 'Copy all shown',
      de: 'Alle angezeigten kopieren'
    },
  },

  copied: {
    en: 'Copied',
    de: 'Kopiert'
  },

  copiedAll: {
    vars: ['count'],
    plural: 'count',
    en: { one: '{count} row copied', other: '{count} rows copied' },
    de: { one: '{count} Zeile kopiert', other: '{count} Zeilen kopiert' }
  },
};
