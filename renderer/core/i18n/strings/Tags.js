/**
 * Texts of the tags: expression errors, editor tooltips and suggestions, the tag list of the
 * project settings. Format: see core/i18n/I18n.js
 */
export default {

  // TAG_EXPRESSION_ERROR in @core/tags/TagExpression.js
  expressionErrors: {
    empty: {
      en: 'The expression is empty',
      de: 'Der Ausdruck ist leer'
    },
    invalidCharacter: {
      en: 'Character not allowed, use tag names, !, &&, || and parentheses',
      de: 'Zeichen nicht erlaubt, erlaubt sind Tag-Namen, !, &&, || und Klammern'
    },
    missingOperand: {
      en: 'A tag name or "(" is missing',
      de: 'Ein Tag-Name oder „(“ fehlt'
    },
    missingOperator: {
      en: 'An operator (&&, ||) is missing',
      de: 'Ein Operator (&&, ||) fehlt'
    },
    missingClose: {
      en: 'Missing ")"',
      de: 'Fehlende „)“'
    },
    unexpectedClose: {
      en: '")" without "("',
      de: '„)“ ohne „(“'
    },
  },

  invalidExpression: {
    vars: ['reason'],
    en: 'Invalid tag expression: {reason}. The section is left out in filtered exports.',
    de: 'Ungültiger Tag-Ausdruck: {reason}. Der Bereich fehlt in gefilterten Exporten.'
  },

  invalidEntryExpression: {
    vars: ['reason'],
    en: 'Invalid tag expression: {reason}. The entry is left out in filtered exports.',
    de: 'Ungültiger Tag-Ausdruck: {reason}. Der Eintrag fehlt in gefilterten Exporten.'
  },

  missingEnd: {
    en: 'Missing end "<!-- /tag -->", the section runs to the end of the entry',
    de: 'Fehlendes Ende „<!-- /tag -->“, der Bereich geht bis zum Ende des Eintrags'
  },

  orphanEnd: {
    en: '"<!-- /tag -->" without a tag section',
    de: '„<!-- /tag -->“ ohne Tag-Bereich'
  },

  crossesSection: {
    en: 'The tag section holds only the start or only the end of a ::: section, filtering it out breaks that section',
    de: 'Der Tag-Bereich enthält nur den Anfang oder nur das Ende eines :::-Abschnitts, beim Herausfiltern geht dieser kaputt'
  },

  unknownTag: {
    vars: ['name'],
    en: 'Unknown tag "{name}", it is not in the tag list of the project settings',
    de: 'Unbekanntes Tag „{name}“, es fehlt in der Tag-Liste der Projekt-Einstellungen'
  },

  // suggestions of the editor input
  completions: {
    region: {
      en: 'Tag section',
      de: 'Tag-Bereich'
    },
    regionBlock: {
      en: 'Tag section over several lines',
      de: 'Tag-Bereich über mehrere Zeilen'
    },
    end: {
      en: 'End of a tag section',
      de: 'Ende eines Tag-Bereichs'
    },
    used: {
      en: 'Used in the project',
      de: 'Im Projekt verwendet'
    },
  },

  // tag list in the project settings
  settings: {
    title: {
      en: 'Tags',
      de: 'Tags'
    },
    hint: {
      en: 'Mark parts of the text with <!-- tag: name --> … <!-- /tag --> to leave them out of filtered exports. The list is optional: with tags in it, other tag names are marked as unknown.',
      de: 'Markiere Teile des Textes mit <!-- tag: name --> … <!-- /tag -->, um sie in gefilterten Exporten wegzulassen. Die Liste ist optional: Stehen Tags darin, werden andere Tag-Namen als unbekannt markiert.'
    },
    empty: {
      en: 'No tags yet',
      de: 'Noch keine Tags'
    },
    namePlaceholder: {
      en: 'New tag name',
      de: 'Name des neuen Tags'
    },
    add: {
      en: 'Add',
      de: 'Hinzufügen'
    },
    descriptionPlaceholder: {
      en: 'Description (optional)',
      de: 'Beschreibung (optional)'
    },
    color: {
      en: 'Color',
      de: 'Farbe'
    },
    defaultColor: {
      en: 'Use the default color',
      de: 'Standardfarbe verwenden'
    },
    rename: {
      en: 'Rename',
      de: 'Umbenennen'
    },
    delete: {
      en: 'Delete',
      de: 'Löschen'
    },
    moreShift: {
      en: 'More actions (hold Shift for quick actions)',
      de: 'Weitere Aktionen (Umschalt halten für Schnellaktionen)'
    },
    invalidName: {
      en: 'Letters, digits, _ and -, starting with a letter',
      de: 'Buchstaben, Ziffern, _ und -, am Anfang ein Buchstabe'
    },
    duplicateName: {
      en: 'A tag with this name already exists',
      de: 'Ein Tag mit diesem Namen gibt es schon'
    },
    renameTitle: {
      en: 'Rename tag',
      de: 'Tag umbenennen'
    },
    renameLabel: {
      en: 'New name',
      de: 'Neuer Name'
    },
    renameInProject: {
      en: 'Also rename the tag in the whole project',
      de: 'Tag im ganzen Projekt mit umbenennen'
    },
    deleteTitle: {
      en: 'Delete tag',
      de: 'Tag löschen'
    },
    deleteMessage: {
      vars: ['name'],
      en: 'Delete the tag "{name}" from the list?',
      de: 'Das Tag „{name}“ aus der Liste löschen?'
    },
    deleteInProject: {
      en: 'Also remove the tag from the project (sections without any tag left become normal text)',
      de: 'Tag auch im Projekt entfernen (Bereiche ohne verbleibendes Tag werden normaler Text)'
    },
    pending: {
      en: 'Changes to the tags are applied when you save',
      de: 'Änderungen an den Tags werden beim Speichern übernommen'
    },
  },

  // tag selection list (common/TagSelection.js)
  select: {
    everything: {
      en: 'Everything (unfiltered)',
      de: 'Alles (ungefiltert)'
    },
    selected: {
      en: 'Selected tags',
      de: 'Ausgewählte Tags'
    },
    search: {
      en: 'Search tags...',
      de: 'Tags suchen...'
    },
    selectAll: {
      en: 'All',
      de: 'Alle'
    },
    selectNone: {
      en: 'None',
      de: 'Keine'
    },
    noTags: {
      en: 'The project has no tags yet.',
      de: 'Das Projekt hat noch keine Tags.'
    },
  },

  // tag filter of the doc editor preview
  // toolbar button
  overlay: {
    en: 'Highlight tag sections',
    de: 'Tag-Bereiche hervorheben'
  },

  preview: {
    button: {
      en: 'Preview filter: everything',
      de: 'Vorschau-Filter: alles'
    },
    buttonActive: {
      vars: ['tags'],
      en: 'Preview filter: {tags}',
      de: 'Vorschau-Filter: {tags}'
    },
    none: {
      en: 'no tags',
      de: 'keine Tags'
    },
    title: {
      en: 'Preview filter',
      de: 'Vorschau-Filter'
    },
    everythingDescription: {
      en: 'Shows all content, only the tag markers are hidden.',
      de: 'Zeigt den ganzen Inhalt, nur die Tag-Markierungen sind ausgeblendet.'
    },
    selectedDescription: {
      en: 'Shows what an export with these tags contains. Content without tags is always shown.',
      de: 'Zeigt, was ein Export mit diesen Tags enthält. Inhalt ohne Tags wird immer gezeigt.'
    },
    profile: {
      en: 'Tags of an export profile:',
      de: 'Tags eines Export-Profils:'
    },
    profileNone: {
      en: 'None',
      de: 'Keins'
    },
    excluded: {
      en: 'This entry is not included with the current preview filter.',
      de: 'Dieser Eintrag ist mit dem aktuellen Vorschau-Filter nicht enthalten.'
    },
  },
};
