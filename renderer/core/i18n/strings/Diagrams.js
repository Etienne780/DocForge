/**
 * Texts of the diagrams (```diagram:<type> code blocks, core/markdownParser/diagrams/):
 * the list of lines that couldn't be read in the editor preview.
 * Format: see core/i18n/I18n.js
 */
export default {

  errorLine: {
    vars: ['line'],
    en: 'Line {line}:',
    de: 'Zeile {line}:'
  },

  errors: {

    failed: {
      en: 'The diagram could not be drawn.',
      de: 'Das Diagramm konnte nicht gezeichnet werden.'
    },

    memoryEmpty: {
      en: 'No sections yet. One per line: start +length group text, e.g. 0x00 +16 header Header',
      de: 'Noch keine Abschnitte. Einer pro Zeile: Start +Länge Gruppe Text, z. B. 0x00 +16 header Kopf'
    },

    memoryLine: {
      en: 'Not a section. Expected: [start] +length or ..end, then group and text',
      de: 'Kein Abschnitt. Erwartet: [Start] +Länge oder ..Ende, dann Gruppe und Text'
    },

    memoryLength: {
      en: 'The section has no length (the end must be after the start).',
      de: 'Der Abschnitt hat keine Länge (das Ende muss nach dem Start liegen).'
    },

    memoryOverlap: {
      en: 'The section starts inside the one before it.',
      de: 'Der Abschnitt beginnt innerhalb des vorherigen.'
    },

    seqEmpty: {
      en: 'No participants yet. One call per line, e.g. client -> server: GET /items',
      de: 'Noch keine Teilnehmer. Ein Aufruf pro Zeile, z. B. client -> server: GET /items'
    },

    seqLine: {
      en: 'Not readable. Expected: a -> b: text, participant, note, loop / alt / opt, else or end',
      de: 'Nicht lesbar. Erwartet: a -> b: Text, participant, note, loop / alt / opt, else oder end'
    },

    seqParticipant: {
      vars: ['name'],
      en: 'The participant {name} is declared twice.',
      de: 'Der Teilnehmer {name} ist doppelt angegeben.'
    },

    seqElse: {
      en: 'else only works inside alt.',
      de: 'else geht nur innerhalb von alt.'
    },

    seqEnd: {
      en: 'end without an open loop, alt or opt.',
      de: 'end ohne offenes loop, alt oder opt.'
    },

    seqUnclosed: {
      vars: ['type'],
      en: '{type} has no end, it ends after the last line.',
      de: '{type} hat kein end, es endet nach der letzten Zeile.'
    },

    memoryColor: {
      vars: ['max'],
      en: 'color= must be a palette color from 1 to {max}.',
      de: 'color= muss eine Palettenfarbe von 1 bis {max} sein.'
    },
  },
};
