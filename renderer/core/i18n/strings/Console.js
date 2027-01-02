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

    // @core/markdownParser/BlockCheck.js
    footnoteWithoutText: {
      vars: ['label'],
      en: 'The footnote [^{label}] has no text, add a line "[^{label}]: text"',
      de: 'Die Fußnote [^{label}] hat keinen Text, füge eine Zeile „[^{label}]: Text“ hinzu'
    },

    unclosedCode: {
      vars: ['end'],
      en: 'The code block has no end "{end}", it is shown as text',
      de: 'Der Codeblock hat kein Ende „{end}“, er wird als Text angezeigt'
    },

    unclosedSection: {
      en: 'The section has no end ":::", it runs to the end of the entry',
      de: 'Der Abschnitt hat kein Ende „:::“, er geht bis zum Ende des Eintrags'
    },

    unclosedComment: {
      en: 'The comment has no end "-->", it is shown as text',
      de: 'Der Kommentar hat kein Ende „-->“, er wird als Text angezeigt'
    },

    unclosedProperties: {
      en: 'The property block has no end "}", it is shown as text',
      de: 'Der Eigenschaften-Block hat kein Ende „}“, er wird als Text angezeigt'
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
