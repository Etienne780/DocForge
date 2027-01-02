/**
 * Texts of the structure edit modal (properties of tables, code blocks, trees, [toc], lists and sections)
 * and of the table grid editor (views/docEditor/components/docEditorArea/helpers).
 * Format: see core/i18n/I18n.js
 */
export default {

  apply: {
    en: 'Apply',
    de: 'Übernehmen'
  },

  // console warnings of PropertyCheck.js
  problems: {
    unknown: {
      vars: ['name', 'element'],
      en: '{name} is not a property of {element} and has no effect.',
      de: '{name} ist keine Eigenschaft von {element} und hat keine Wirkung.'
    },
    unknownSimilar: {
      vars: ['name', 'element', 'similar'],
      en: '{name} is not a property of {element}. Did you mean {similar}?',
      de: '{name} ist keine Eigenschaft von {element}. Meintest du {similar}?'
    },
    unused: {
      vars: ['name', 'element'],
      en: '{name} has no effect with the other properties of {element}.',
      de: '{name} hat bei den anderen Eigenschaften von {element} keine Wirkung.'
    },
    needsValue: {
      vars: ['name'],
      en: '{name} needs a value ({name}=…) and has no effect without it.',
      de: '{name} braucht einen Wert ({name}=…) und hat ohne keine Wirkung.'
    },
    noValue: {
      vars: ['name'],
      en: '{name} takes no value, write only {name}.',
      de: '{name} hat keinen Wert, schreibe nur {name}.'
    },
    invalid: {
      vars: ['name', 'value'],
      en: '{value} is not a valid value of {name}, it has no effect.',
      de: '{value} ist kein gültiger Wert für {name} und hat keine Wirkung.'
    },
    invalidValues: {
      vars: ['name', 'value', 'values'],
      en: '{value} is not a valid value of {name}. Possible: {values}',
      de: '{value} ist kein gültiger Wert für {name}. Möglich: {values}'
    },
    invalidSimilar: {
      vars: ['name', 'value', 'similar'],
      en: '{value} is not a valid value of {name}. Did you mean {similar}?',
      de: '{value} ist kein gültiger Wert für {name}. Meintest du {similar}?'
    },
    embedUnused: {
      vars: ['name', 'type'],
      en: '{name} has no effect for an embed shown as {type}.',
      de: '{name} hat bei einer Einbettung, die als {type} angezeigt wird, keine Wirkung.'
    },
    missingSeparator: {
      vars: ['entry'],
      en: 'A ; is missing before "{entry}". Without it none of these properties have an effect, they are shown as text.',
      de: 'Vor „{entry}“ fehlt ein ;. Ohne das wirkt keine dieser Eigenschaften, sie werden als Text angezeigt.'
    },
    unreadable: {
      vars: ['entry'],
      en: '"{entry}" can\'t be read as properties. None of the properties in these braces have an effect, they are shown as text.',
      de: '„{entry}“ ist nicht als Eigenschaft lesbar. Keine der Eigenschaften in diesen Klammern wirkt, sie werden als Text angezeigt.'
    },
    noElement: {
      en: 'This property block is not directly above an element with properties and has no effect.',
      de: 'Dieser Eigenschafts-Block steht nicht direkt über einem Element mit Eigenschaften und hat keine Wirkung.'
    },
    targets: {
      en: 'col / row / cell entries only work for tables.',
      de: 'col / row / cell-Einträge gibt es nur bei Tabellen.'
    },
    elements: {
      code: { en: 'code blocks', de: 'Code-Blöcken' },
      tree: { en: 'trees', de: 'Bäumen' },
      table: { en: 'tables', de: 'Tabellen' },
      col: { en: 'table columns', de: 'Tabellenspalten' },
      row: { en: 'table rows', de: 'Tabellenzeilen' },
      cell: { en: 'table cells', de: 'Tabellenzellen' },
      toc: { en: 'tables of contents', de: 'Inhaltsverzeichnissen' },
      list: { en: 'lists', de: 'Listen' },
      section: { en: 'sections', de: 'Abschnitten' },
      embed: { en: 'embeds', de: 'Einbettungen' },
      inlineCode: { en: 'inline code', de: 'Inline-Code' },
      diagram: { en: 'this diagram type', de: 'diesem Diagrammtyp' },
    },
  },

  titles: {

    table: {
      en: 'Edit table',
      de: 'Tabelle bearbeiten'
    },

    code: {
      en: 'Code block properties',
      de: 'Eigenschaften des Codeblocks'
    },

    toc: {
      en: 'Table of contents',
      de: 'Inhaltsverzeichnis'
    },

    tree: {
      en: 'Tree',
      de: 'Baum'
    },

    list: {
      en: 'List',
      de: 'Liste'
    },

    section: {
      en: 'Section',
      de: 'Abschnitt'
    },

    embed: {
      en: 'Edit embed',
      de: 'Embed bearbeiten'
    },

    link: {
      en: 'Edit link',
      de: 'Link bearbeiten'
    },

    diagram: {
      en: 'Edit diagram',
      de: 'Diagramm bearbeiten'
    },

    diagramNew: {
      en: 'New diagram',
      de: 'Neues Diagramm'
    },
  },

  title: {
    en: 'Title',
    de: 'Titel'
  },

  display: {
    en: 'Display',
    de: 'Anzeige'
  },

  behavior: {
    en: 'Behavior',
    de: 'Verhalten'
  },

  toc: {

    noTitle: {
      en: 'No title',
      de: 'Kein Titel'
    },

    look: {
      en: 'Look',
      de: 'Aussehen'
    },

    headings: {
      en: 'Headings',
      de: 'Überschriften'
    },

    numbered: {
      en: 'Numbers like 1.1 (always on in the outline look)',
      de: 'Nummern wie 1.1 (beim Gliederungs-Aussehen immer an)'
    },

    styles: {

      card: {
        en: 'Card - border around, title as header',
        de: 'Karte - Rahmen außen herum, Titel als Kopfzeile'
      },

      tree: {
        en: 'Tree - guide line per level',
        de: 'Baum - Führungslinie pro Ebene'
      },

      outline: {
        en: 'Outline - numbered 1, 1.1, 1.1.1',
        de: 'Gliederung - nummeriert 1, 1.1, 1.1.1'
      },

      leader: {
        en: 'Leader - dotted line to an arrow',
        de: 'Leitlinie - gepunktete Linie bis zu einem Pfeil'
      },
    },

    depths: {

      '1': {
        en: 'Up to # (h1)',
        de: 'Bis # (h1)'
      },

      '2': {
        en: 'Up to ## (h2)',
        de: 'Bis ## (h2)'
      },

      '3': {
        en: 'Up to ### (h3)',
        de: 'Bis ### (h3)'
      },

      '4': {
        en: 'Up to #### (h4)',
        de: 'Bis #### (h4)'
      },

      '5': {
        en: 'Up to ##### (h5)',
        de: 'Bis ##### (h5)'
      },

      '6': {
        en: 'All headings',
        de: 'Alle Überschriften'
      },
    },
  },

  tree: {

    collapsible: {
      en: 'Folders open / close on click',
      de: 'Ordner öffnen / schließen sich per Klick'
    },

    atStart: {
      en: 'At the start (makes the folders collapsible)',
      de: 'Am Anfang (macht die Ordner einklappbar)'
    },

    collapsed: {

      all: {
        en: 'All open',
        de: 'Alle offen'
      },

      '1': {
        en: 'Only the top level',
        de: 'Nur die oberste Ebene'
      },

      '2': {
        en: '2 levels visible',
        de: '2 Ebenen sichtbar'
      },

      '3': {
        en: '3 levels visible',
        de: '3 Ebenen sichtbar'
      },
    },

    hint: {
      en: 'Per folder in the text: `+ name/` starts collapsed, `- name/` starts open, `! name/` never collapses. Text after ` #` is a comment.',
      de: 'Pro Ordner im Text: `+ name/` startet eingeklappt, `- name/` startet offen, `! name/` klappt nie ein. Text nach ` #` ist ein Kommentar.'
    },
  },

  section: {

    titlePlaceholder: {
      en: 'Title of the section',
      de: 'Titel des Abschnitts'
    },

    open: {
      en: 'Start open (sections start collapsed)',
      de: 'Offen starten (Abschnitte starten eingeklappt)'
    },

    hint: {
      en: 'The section ends at the next `:::` on its own line. Everything in between can be any content, also other sections.',
      de: 'Der Abschnitt endet beim nächsten `:::` in einer eigenen Zeile. Dazwischen kann beliebiger Inhalt stehen, auch weitere Abschnitte.'
    },
  },

  list: {

    bullets: {
      en: 'Bullets',
      de: 'Aufzählungszeichen'
    },

    level: {
      vars: ['level'],
      en: 'Level {level}',
      de: 'Ebene {level}'
    },

    defaultPerLevel: {
      en: 'Default per level',
      de: 'Standard pro Ebene'
    },

    likeLevel1: {
      en: 'Like level 1',
      de: 'Wie Ebene 1'
    },

    hint: {
      en: 'Deeper levels repeat the styles from level 1.',
      de: 'Tiefere Ebenen wiederholen die Stile ab Ebene 1.'
    },

    bulletNames: {

      disc: {
        en: 'disc',
        de: 'Punkt'
      },

      circle: {
        en: 'circle',
        de: 'Kreis'
      },

      square: {
        en: 'square',
        de: 'Quadrat'
      },

      dash: {
        en: 'dash',
        de: 'Strich'
      },

      arrow: {
        en: 'arrow',
        de: 'Pfeil'
      },

      none: {
        en: 'none',
        de: 'keins'
      },
    },
  },

  code: {

    language: {
      en: 'Language',
      de: 'Sprache'
    },

    languagePlaceholder: {
      en: 'e.g. js, cpp, diff:js',
      de: 'z. B. js, cpp, diff:js'
    },

    copy: {
      en: 'Copy button',
      de: 'Kopieren-Button'
    },

    numbers: {
      en: 'Line numbers',
      de: 'Zeilennummern'
    },

    tag: {
      en: 'Language tag',
      de: 'Sprach-Kennzeichnung'
    },

    tagLanguage: {
      en: 'Language name',
      de: 'Name der Sprache'
    },

    tagCustom: {
      en: 'Custom text',
      de: 'Eigener Text'
    },

    tagHidden: {
      en: 'Hidden',
      de: 'Ausgeblendet'
    },

    tagText: {
      en: 'Tag text',
      de: 'Text der Kennzeichnung'
    },

    indent: {
      en: 'Indent guides',
      de: 'Einrückungslinien'
    },

    indentOff: {
      en: 'Off',
      de: 'Aus'
    },

    indentSpaces: {
      en: 'Spaces per level',
      de: 'Leerzeichen pro Ebene'
    },

    indentTabs: {
      en: 'Tabs',
      de: 'Tabs'
    },
  },

  embed: {

    target: {
      en: 'Target',
      de: 'Ziel'
    },

    alt: {
      en: 'Alt text',
      de: 'Alternativtext'
    },

    linkText: {
      en: 'Link text',
      de: 'Linktext'
    },

    preview: {
      en: 'Show preview',
      de: 'Vorschau anzeigen'
    },

    as: {
      en: 'Shown as',
      de: 'Anzeigen als'
    },

    asAuto: {
      vars: ['type'],
      en: 'Automatic ({type})',
      de: 'Automatisch ({type})'
    },

    asAutoMissing: {
      en: 'Automatic',
      de: 'Automatisch'
    },

    assetMissing: {
      en: 'This file is not in the project, the embed shows a card.',
      de: 'Diese Datei ist nicht im Projekt, das Embed zeigt eine Karte.'
    },

    targetUnknown: {
      en: 'Use assets/<name> for a file of the project or an https:// URL.',
      de: 'Nutze assets/<name> für eine Datei des Projekts oder eine https://-URL.'
    },

    layout: {
      en: 'Layout',
      de: 'Layout'
    },

    width: {
      en: 'Width',
      de: 'Breite'
    },

    height: {
      en: 'Height',
      de: 'Höhe'
    },

    displayMode: {
      en: 'Display',
      de: 'Darstellung'
    },

    align: {
      en: 'Align',
      de: 'Ausrichtung'
    },

    float: {
      en: 'Float',
      de: 'Umfließen'
    },

    auto: {
      en: 'Automatic',
      de: 'Automatisch'
    },

    none: {
      en: 'None',
      de: 'Keine'
    },

    caption: {
      en: 'Caption',
      de: 'Bildunterschrift'
    },

    image: {
      en: 'Image',
      de: 'Bild'
    },

    fit: {
      en: 'Fit',
      de: 'Einpassen'
    },

    fitContain: {
      en: 'Whole image (contain)',
      de: 'Ganzes Bild (contain)'
    },

    fitCover: {
      en: 'Fill the box (cover)',
      de: 'Box füllen (cover)'
    },

    fitHint: {
      en: 'Only used when width and height are both set.',
      de: 'Wird nur genutzt, wenn Breite und Höhe gesetzt sind.'
    },

    clip: {
      title: {
        en: 'Cut-out',
        de: 'Ausschnitt'
      },

      unit: {
        en: 'Unit',
        de: 'Einheit'
      },

      clear: {
        en: 'Whole image',
        de: 'Ganzes Bild'
      },

      hint: {
        en: 'Drag on the image to draw a cut-out, drag it to move it, drag its corners to resize it.',
        de: 'Ziehe auf dem Bild, um einen Ausschnitt zu zeichnen, ziehe ihn zum Verschieben und an den Ecken zum Ändern der Größe.'
      },
    },

    text: {
      en: 'Text excerpt',
      de: 'Textauszug'
    },

    lines: {
      en: 'Lines',
      de: 'Zeilen'
    },

    language: {
      en: 'Syntax definition',
      de: 'Syntaxdefinition'
    },

    noLanguage: {
      en: 'None',
      de: 'Keine'
    },

    textHint: {
      en: 'Lines "all" shows the whole file. A click on a shortened excerpt shows the whole file, also in HTML exports.',
      de: 'Zeilen „all“ zeigt die ganze Datei. Ein Klick auf einen gekürzten Auszug zeigt die ganze Datei, auch im HTML-Export.'
    },

    unused: {
      en: 'Without effect',
      de: 'Ohne Wirkung'
    },

    unusedHint: {
      en: 'These properties are not used by this type. They stay in the text unless you remove them.',
      de: 'Diese Eigenschaften nutzt dieser Typ nicht. Sie bleiben im Text, wenn du sie nicht entfernst.'
    },

    keep: {
      en: 'Keep',
      de: 'Behalten'
    },

    remove: {
      en: 'Remove',
      de: 'Entfernen'
    },

    assetInfo: {
      vars: ['name', 'type'],
      en: 'File {name}, shown as {type} by default',
      de: 'Datei {name}, standardmäßig angezeigt als {type}'
    },

    manageAsset: {
      en: 'Edit file...',
      de: 'Datei bearbeiten...'
    },

    values: {
      left: {
        en: 'Left',
        de: 'Links'
      },

      center: {
        en: 'Center',
        de: 'Mitte'
      },

      right: {
        en: 'Right',
        de: 'Rechts'
      },

      block: {
        en: 'Own line (block)',
        de: 'Eigene Zeile (Block)'
      },

      inline: {
        en: 'In the text (inline)',
        de: 'Im Text (inline)'
      },
    },
  },

  table: {

    grid: {
      en: 'Table (Alt + arrow keys: move between cells)',
      de: 'Tabelle (Alt + Pfeiltasten: zwischen Zellen wechseln)'
    },

    properties: {
      en: 'Properties',
      de: 'Eigenschaften'
    },

    striped: {
      en: 'Striped',
      de: 'Gestreift'
    },

    hover: {
      en: 'Highlight on hover',
      de: 'Hervorheben beim Darüberfahren'
    },

    targets: {
      en: 'Columns, rows and cells',
      de: 'Spalten, Zeilen und Zellen'
    },

    targetsHint: {
      en: 'Counted from 0, row 0 is the header. Lists and ranges: 0,2-4. They follow moved rows and columns.',
      de: 'Gezählt ab 0, Zeile 0 ist die Kopfzeile. Listen und Bereiche: 0,2-4. Sie wandern mit verschobenen Zeilen und Spalten mit.'
    },

    add: {
      en: '+ Add',
      de: '+ Hinzufügen'
    },

    types: {

      col: {
        en: 'Column',
        de: 'Spalte'
      },

      row: {
        en: 'Row',
        de: 'Zeile'
      },

      cell: {
        en: 'Cell',
        de: 'Zelle'
      },
    },

    stripes: {

      row: {
        en: 'Rows',
        de: 'Zeilen'
      },

      col: {
        en: 'Columns',
        de: 'Spalten'
      },
    },

    cellPlaceholder: {
      en: 'row,col e.g. 1,2',
      de: 'Zeile,Spalte z. B. 1,2'
    },

    index: {
      en: 'Index',
      de: 'Index'
    },

    highlight: {
      en: 'Highlight',
      de: 'Hervorheben'
    },

    alignment: {
      en: 'Alignment',
      de: 'Ausrichtung'
    },

    align: {
      en: 'Align',
      de: 'Ausrichten'
    },

    aligns: {

      left: {
        en: 'left',
        de: 'links'
      },

      center: {
        en: 'center',
        de: 'mittig'
      },

      right: {
        en: 'right',
        de: 'rechts'
      },
    },

    width: {
      en: 'Width',
      de: 'Breite'
    },

    widthTitle: {
      en: 'Width in px or %',
      de: 'Breite in px oder %'
    },

    line: {
      en: 'Line',
      de: 'Linie'
    },

    lineTitle: {
      en: 'Line width in px',
      de: 'Linienbreite in px'
    },

    remove: {
      en: 'Remove',
      de: 'Entfernen'
    },
  },

  grid: {

    dragCol: {
      en: 'Drag to move the column',
      de: 'Ziehen, um die Spalte zu verschieben'
    },

    alignment: {
      vars: ['align'],
      en: 'Alignment: {align} (click to change)',
      de: 'Ausrichtung: {align} (zum Ändern klicken)'
    },

    alignDefault: {
      en: 'default',
      de: 'Standard'
    },

    insertCol: {
      en: 'Insert column to the right',
      de: 'Spalte rechts einfügen'
    },

    deleteCol: {
      en: 'Delete column',
      de: 'Spalte löschen'
    },

    dragRow: {
      en: 'Drag to move the row',
      de: 'Ziehen, um die Zeile zu verschieben'
    },

    insertRow: {
      en: 'Insert row below',
      de: 'Zeile darunter einfügen'
    },

    deleteRow: {
      en: 'Delete row',
      de: 'Zeile löschen'
    },

    insertRowHeader: {
      en: 'Insert row below the header',
      de: 'Zeile unter der Kopfzeile einfügen'
    },

    size: {
      vars: ['rows', 'columns'],
      en: '{rows} × {columns}',
      de: '{rows} × {columns}'
    },

    rows: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} row', other: '{count} rows' },
      de: { one: '{count} Zeile', other: '{count} Zeilen' }
    },

    columns: {
      vars: ['count'],
      plural: 'count',
      en: { one: '{count} column', other: '{count} columns' },
      de: { one: '{count} Spalte', other: '{count} Spalten' }
    },
  },
};
