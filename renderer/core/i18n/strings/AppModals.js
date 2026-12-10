/**
 * Texts of the app modals: info, changelog, update, export preview (core/modal).
 * Format: see core/i18n/I18n.js
 */
export default {

  info: {

    title: {
      en: 'Info',
      de: 'Info'
    },

    version: {
      en: 'Version:',
      de: 'Version:'
    },

    newVersion: {
      en: 'New version available:',
      de: 'Neue Version verfügbar:'
    },

    sourceCode: {
      en: 'Source Code:',
      de: 'Quellcode:'
    },

    author: {
      en: 'Author:',
      de: 'Autor:'
    },

    license: {
      en: 'License',
      de: 'Lizenz'
    },

    licenseText: {
      en: 'See repository for license details.',
      de: 'Details zur Lizenz stehen im Repository.'
    },
  },

  changelog: {

    title: {
      en: 'Changelog',
      de: 'Änderungsprotokoll'
    },

    current: {
      en: 'Current',
      de: 'Aktuell'
    },

    groups: {

      'User Features': {
        en: 'User Features',
        de: 'Neue Funktionen'
      },

      Changes: {
        en: 'Changes',
        de: 'Änderungen'
      },

      Improvements: {
        en: 'Improvements',
        de: 'Verbesserungen'
      },

      Fixes: {
        en: 'Fixes',
        de: 'Fehlerbehebungen'
      },
    },
  },

  update: {

    title: {
      en: 'Update available',
      de: 'Update verfügbar'
    },

    newVersion: {
      en: 'New Version',
      de: 'Neue Version'
    },

    releaseNotes: {
      en: 'Release Notes',
      de: 'Versionshinweise'
    },

    incompatible: {
      en: 'This version is not compatible with your current version and cannot be installed automatically. Please download it manually.',
      de: 'Diese Version ist nicht mit deiner aktuellen Version kompatibel und kann nicht automatisch installiert werden. Bitte lade sie manuell herunter.'
    },

    skip: {
      en: 'Skip this version',
      de: 'Diese Version überspringen'
    },

    update: {
      en: 'Update',
      de: 'Aktualisieren'
    },

    restart: {
      en: 'Restart now',
      de: 'Jetzt neu starten'
    },

    downloading: {
      en: 'Downloading…',
      de: 'Wird heruntergeladen…'
    },

    downloadingPercent: {
      vars: ['percent'],
      en: 'Downloading… {percent}%',
      de: 'Wird heruntergeladen… {percent} %'
    },

    noDetails: {
      en: 'No details available.',
      de: 'Keine Details verfügbar.'
    },

    requiresVersion: {
      vars: ['min', 'current'],
      en: 'This version requires at least version {min}. Your current version ({current}) is too old for an automatic update. Please download the new version manually.',
      de: 'Diese Version setzt mindestens Version {min} voraus. Deine aktuelle Version ({current}) ist für ein automatisches Update zu alt. Bitte lade die neue Version manuell herunter.'
    },
  },
};
