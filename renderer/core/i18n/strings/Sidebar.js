/**
 * Texts of the left sidebar of the doc editor (tabs, tree, entry type modal) and of the entry types (@data/NodeTypes.js).
 * Format: see core/i18n/I18n.js
 */
export default {

  tab: {
    en: 'Tab',
    de: 'Tab'
  },

  selectTab: {
    en: 'Select tab',
    de: 'Tab auswählen'
  },

  tabManagerTitle: {
    en: 'Tab manager',
    de: 'Tab-Verwaltung'
  },

  openTabManager: {
    en: 'Open tab manager',
    de: 'Tab-Verwaltung öffnen'
  },

  search: {
    en: 'Search entries…',
    de: 'Einträge suchen…'
  },

  searchLabel: {
    en: 'Search entries',
    de: 'Einträge durchsuchen'
  },

  addEntry: {
    en: 'Add entry',
    de: 'Eintrag hinzufügen'
  },

  expandAll: {
    en: 'Expand all',
    de: 'Alle ausklappen'
  },

  collapseAll: {
    en: 'Collapse all',
    de: 'Alle einklappen'
  },

  treeLabel: {
    en: 'Documentation tree',
    de: 'Dokumentationsbaum'
  },

  noTabSelected: {
    en: 'No tab selected.',
    de: 'Kein Tab ausgewählt.'
  },

  menu: {

    addChild: {
      en: 'Add child entry',
      de: 'Untereintrag hinzufügen'
    },

    settings: {
      en: 'Entry settings',
      de: 'Eintragseinstellungen'
    },

    moveToTab: {
      en: 'Move to tab',
      de: 'In anderen Tab verschieben'
    },

    pasteAsChild: {
      en: 'Paste as child entry',
      de: 'Als Untereintrag einfügen'
    },

    rename: {
      en: 'Rename',
      de: 'Umbenennen'
    },

    delete: {
      en: 'Delete',
      de: 'Löschen'
    },

    more: {
      en: 'More actions (hold Shift to show all)',
      de: 'Weitere Aktionen (Umschalt halten, um alle zu zeigen)'
    },
  },

  empty: {

    noProject: {
      en: 'No project selected.',
      de: 'Kein Projekt ausgewählt.'
    },

    noTab: {
      en: 'No tab available.',
      de: 'Kein Tab vorhanden.'
    },

    noContent: {
      en: 'content not available.',
      de: 'Inhalt nicht verfügbar.'
    },

    noTabs: {
      en: 'No tabs available.',
      de: 'Keine Tabs vorhanden.'
    },

    start: {
      en: 'Click **Add entry** to get started.',
      de: 'Klicke auf **Eintrag hinzufügen**, um loszulegen.'
    },
  },

  mergedTitle: {
    vars: ['name'],
    en: '{name} (merged into parent page)',
    de: '{name} (in die übergeordnete Seite eingefügt)'
  },

  git: {

    new: {
      en: 'New since the last commit (Git)',
      de: 'Neu seit dem letzten Commit (Git)'
    },

    changed: {
      en: 'Changed since the last commit (Git)',
      de: 'Geändert seit dem letzten Commit (Git)'
    },

    inside: {
      en: 'Contains new or changed entries (Git)',
      de: 'Enthält neue oder geänderte Einträge (Git)'
    },
  },

  newChild: {
    en: 'New child entry',
    de: 'Neuer Untereintrag'
  },

  newEntry: {
    en: 'New entry',
    de: 'Neuer Eintrag'
  },

  newEntryName: {
    en: 'New Entry',
    de: 'Neuer Eintrag'
  },

  entryCreated: {
    en: 'Entry created.',
    de: 'Eintrag erstellt.'
  },

  settingsOf: {
    vars: ['name'],
    en: 'Settings of \'{name}\'',
    de: 'Einstellungen von \'{name}\''
  },

  // tooltip of the tag icon in the tree
  tagsTitle: {
    vars: ['expression'],
    en: 'Tags: {expression}',
    de: 'Tags: {expression}'
  },

  moveFailed: {
    en: 'The entry could not be moved there.',
    de: 'Der Eintrag konnte nicht dorthin verschoben werden.'
  },

  moved: {
    vars: ['name'],
    en: 'Moved to \'{name}\'.',
    de: 'Nach \'{name}\' verschoben.'
  },

  tabFallback: {
    en: 'tab',
    de: 'Tab'
  },

  moveTitle: {
    vars: ['name'],
    en: 'Move \'{name}\'',
    de: '\'{name}\' verschieben'
  },

  deleteTitle: {
    en: 'Delete',
    de: 'Löschen'
  },

  deleteMessage: {
    en: 'Are you sure you want to delete this item?',
    de: 'Möchtest du dieses Element wirklich löschen?'
  },

  createTab: {
    en: 'Create tab',
    de: 'Tab erstellen'
  },

  tabName: {
    en: 'Tab name...',
    de: 'Tab-Name...'
  },

  tabCreated: {
    vars: ['name'],
    en: 'Tab \'{name}\' created.',
    de: 'Tab \'{name}\' erstellt.'
  },

  moveToTab: {
    en: 'Move to tab',
    de: 'In anderen Tab verschieben'
  },

  moveTo: {
    en: 'Move to',
    de: 'Verschieben nach'
  },

  moveHint: {
    en: 'Choose a tab for its top level or an entry to move it into.',
    de: 'Wähle einen Tab für seine oberste Ebene oder einen Eintrag, in den er verschoben wird.'
  },

  move: {
    en: 'Move',
    de: 'Verschieben'
  },

  drag: {
    en: 'Drag to move',
    de: 'Ziehen zum Verschieben'
  },

  createTabTitle: {
    en: 'Create Tab',
    de: 'Tab erstellen'
  },

  createTabLabel: {
    en: 'Create a tab',
    de: 'Einen Tab erstellen'
  },

  deleteTabTitle: {
    vars: ['name'],
    en: 'Delete tab \'{name}\'?',
    de: 'Tab \'{name}\' löschen?'
  },

  deleteTabMessage: {
    vars: ['name'],
    en: 'Are you sure you want to delete \'{name}\'?',
    de: 'Möchtest du \'{name}\' wirklich löschen?'
  },

  renameNodeFailed: {
    en: 'Failed to rename node.',
    de: 'Der Eintrag konnte nicht umbenannt werden.'
  },

  renameEntry: {
    en: 'Rename entry',
    de: 'Eintrag umbenennen'
  },

  renameEntryFailed: {
    en: 'Failed to rename entry.',
    de: 'Der Eintrag konnte nicht umbenannt werden.'
  },

  renameTabFailed: {
    en: 'Failed to rename tab.',
    de: 'Der Tab konnte nicht umbenannt werden.'
  },

  renameTab: {
    en: 'Rename tab',
    de: 'Tab umbenennen'
  },

  deleteEntryTitle: {
    vars: ['name'],
    en: 'Delete entry \'{name}\'?',
    de: 'Eintrag \'{name}\' löschen?'
  },

  deleteEntryMessage: {
    vars: ['name'],
    en: 'Are you sure you want to delete this entry \'{name}\' and all children?',
    de: 'Möchtest du den Eintrag \'{name}\' und alle Untereinträge wirklich löschen?'
  },

  entryDeleted: {
    en: 'Entry deleted.',
    de: 'Eintrag gelöscht.'
  },

  nodeType: {

    title: {
      en: 'Entry',
      de: 'Eintrag'
    },

    namePlaceholder: {
      en: 'Entry name...',
      de: 'Name des Eintrags...'
    },

    location: {
      en: 'Location',
      de: 'Ort'
    },

    locationHint: {
      en: 'A tab for its top level or an entry to add it as a child.',
      de: 'Ein Tab für seine oberste Ebene oder ein Eintrag, unter dem er eingefügt wird.'
    },

    type: {
      en: 'Type',
      de: 'Typ'
    },

    previewTitle: {
      en: 'Show how the export looks with this type',
      de: 'Zeigen, wie der Export mit diesem Typ aussieht'
    },

    previewLabel: {
      en: 'Show export preview',
      de: 'Export-Vorschau zeigen'
    },

    childrenOfChildren: {
      en: 'Children of children',
      de: 'Untereinträge von Untereinträgen'
    },

    sampleChildA: {
      en: 'Child A',
      de: 'Untereintrag A'
    },

    sampleGrandchild: {
      en: 'Grandchild',
      de: 'Unter-Untereintrag'
    },

    sampleChildB: {
      en: 'Child B',
      de: 'Untereintrag B'
    },

    entryFallback: {
      en: 'Entry',
      de: 'Eintrag'
    },

    noPages: {
      en: 'No pages',
      de: 'Keine Seiten'
    },

    exampleNote: {
      en: 'Shown with example children.',
      de: 'Mit Beispiel-Untereinträgen dargestellt.'
    },

    navigation: {
      en: 'Navigation',
      de: 'Navigation'
    },

    pages: {
      en: 'Pages',
      de: 'Seiten'
    },

    folderTag: {
      en: 'folder',
      de: 'Ordner'
    },

    headingOnly: {
      en: 'heading only',
      de: 'nur Überschrift'
    },

    tags: {
      en: 'Tags',
      de: 'Tags'
    },

    tagsPlaceholder: {
      en: 'e.g. web && !draft',
      de: 'z. B. web && !draft'
    },

    tagsHint: {
      en: 'Only included in filtered exports and previews whose tags match. Empty: always included.',
      de: 'Nur in gefilterten Exporten und Vorschauen enthalten, deren Tags passen. Leer: immer enthalten.'
    },

    tagsInvalid: {
      vars: ['reason'],
      en: 'Invalid expression: {reason}',
      de: 'Ungültiger Ausdruck: {reason}'
    },

    inheritTags: {
      en: 'Inherit the condition of the parent entry',
      de: 'Bedingung vom übergeordneten Eintrag erben'
    },

    propagateTags: {
      en: 'Pass the condition on to child entries',
      de: 'Bedingung an Untereinträge weitergeben'
    },

    noInherit: {
      en: 'Does not inherit the condition of the parent entry',
      de: 'Erbt die Bedingung des übergeordneten Eintrags nicht'
    },

    noPropagate: {
      en: 'Does not pass its condition on to child entries',
      de: 'Gibt seine Bedingung nicht an Untereinträge weiter'
    },
  },

  types: {

    page: {

      label: {
        en: 'Page',
        de: 'Seite'
      },

      description: {
        en: 'Own page in the export. Children are own pages.',
        de: 'Eigene Seite im Export. Untereinträge sind eigene Seiten.'
      },
    },

    folder: {

      label: {
        en: 'Folder',
        de: 'Ordner'
      },

      description: {
        en: 'Only groups its children in the navigation. Its content is not exported.',
        de: 'Gruppiert nur seine Untereinträge in der Navigation. Sein Inhalt wird nicht exportiert.'
      },
    },

    merged: {

      label: {
        en: 'Merged',
        de: 'Zusammengeführt'
      },

      description: {
        en: 'Children are shown as sections on this page instead of own pages.',
        de: 'Untereinträge erscheinen als Abschnitte auf dieser Seite statt als eigene Seiten.'
      },
    },
  },

  mergeModes: {

    embed: {

      label: {
        en: 'Include all descendants',
        de: 'Alle Nachfahren einschließen'
      },

      description: {
        en: 'Children of children are added to the page as well.',
        de: 'Auch Untereinträge von Untereinträgen werden der Seite hinzugefügt.'
      },
    },

    separate: {

      label: {
        en: 'Keep grandchildren as own entries',
        de: 'Unter-Untereinträge als eigene Einträge behalten'
      },

      description: {
        en: 'Only direct children are merged. Their children move one level up and stay own entries.',
        de: 'Nur direkte Untereinträge werden zusammengeführt. Deren Untereinträge rücken eine Ebene nach oben und bleiben eigene Einträge.'
      },
    },
  },
};
