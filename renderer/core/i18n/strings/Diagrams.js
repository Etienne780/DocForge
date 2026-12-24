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

    memoryColor: {
      vars: ['max'],
      en: 'color= must be a palette color from 1 to {max}.',
      de: 'color= muss eine Palettenfarbe von 1 bis {max} sein.'
    },
  },
};
