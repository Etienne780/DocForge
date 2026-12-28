/**
 * Texts of the diagram editor in the structure edit modal
 * (views/docEditor/components/docEditorArea/helpers/diagramEditor).
 * Format: see core/i18n/I18n.js
 */
export default {

  type: {
    en: 'Type',
    de: 'Typ'
  },

  common: {
    en: 'General',
    de: 'Allgemein'
  },

  properties: {
    en: 'Properties',
    de: 'Eigenschaften'
  },

  default: {
    en: 'Default',
    de: 'Standard'
  },

  // a row "from … to" of two properties (DiagramForms.js `range`)
  ranges: {
    axis: {
      en: 'Axis range',
      de: 'Achsenbereich'
    },
    x: {
      en: 'Range x',
      de: 'Bereich x'
    },
    y: {
      en: 'Range y',
      de: 'Bereich y'
    },
  },

  rangeTo: {
    en: 'to',
    de: 'bis'
  },

  preview: {
    en: 'Preview',
    de: 'Vorschau'
  },

  id: {
    en: 'Id',
    de: 'Id'
  },

  text: {
    en: 'Text',
    de: 'Text'
  },

  dropped: {
    vars: ['lines'],
    en: 'Lines that could not be read ({lines}) are removed when applying.',
    de: 'Zeilen, die nicht gelesen werden konnten ({lines}), fallen beim Übernehmen weg.'
  },

  types: {

    memory: {
      en: 'Memory layout',
      de: 'Speicheraufteilung'
    },

    sequence: {
      en: 'Sequence',
      de: 'Sequenz'
    },

    flow: {
      en: 'Flowchart',
      de: 'Flussdiagramm'
    },

    chart: {
      en: 'Chart',
      de: 'Zahlendiagramm'
    },

    state: {
      en: 'State diagram',
      de: 'Zustandsdiagramm'
    },

    scatter: {
      en: 'Scatter plot / matrix',
      de: 'Streudiagramm / Matrix'
    },

    timeline: {
      en: 'Timeline',
      de: 'Zeitstrahl'
    },

    gantt: {
      en: 'Gantt chart',
      de: 'Gantt-Diagramm'
    },

    tree: {
      en: 'Tree / mind map',
      de: 'Baum / Mindmap'
    },

    sankey: {
      en: 'Sankey (flows of amounts)',
      de: 'Sankey (Mengenflüsse)'
    },

    er: {
      en: 'ER diagram (database tables)',
      de: 'ER-Diagramm (Datenbanktabellen)'
    },

    class: {
      en: 'Class diagram',
      de: 'Klassendiagramm'
    },

    complexity: {
      en: 'Complexity (growth of O(n) curves)',
      de: 'Komplexität (Wachstum von O(n)-Kurven)'
    },

    plot: {
      en: 'Function plot',
      de: 'Funktionsplot'
    },
  },

  list: {

    drag: {
      en: 'Drag to move',
      de: 'Ziehen zum Verschieben'
    },

    insert: {
      en: 'Insert below',
      de: 'Darunter einfügen'
    },

    remove: {
      en: 'Remove',
      de: 'Entfernen'
    },
  },

  props: {

    caption: {
      en: 'Caption',
      de: 'Unterschrift'
    },

    width: {
      en: 'Width (px)',
      de: 'Breite (px)'
    },

    align: {
      en: 'Position',
      de: 'Position'
    },

    source: {
      en: 'Also show the text',
      de: 'Text zusätzlich zeigen'
    },

    unit: {
      en: 'Unit',
      de: 'Einheit'
    },

    offsets: {
      en: 'Offsets',
      de: 'Offsets'
    },

    scale: {
      en: 'Time axis in',
      de: 'Zeitachse in'
    },

    legend: {
      en: 'Legend',
      de: 'Legende'
    },

    wrap: {
      en: 'New row every',
      de: 'Neue Zeile alle'
    },

    numbered: {
      en: 'Number the calls',
      de: 'Aufrufe nummerieren'
    },

    mirror: {
      en: 'Participants also below',
      de: 'Teilnehmer auch unten'
    },

    spacing: {
      en: 'Spacing (px)',
      de: 'Abstand (px)'
    },

    direction: {
      en: 'Direction',
      de: 'Richtung'
    },

    edges: {
      en: 'Arrows',
      de: 'Pfeile'
    },

    type: {
      en: 'Chart type',
      de: 'Diagrammart'
    },

    orientation: {
      en: 'Bars',
      de: 'Balken'
    },

    stacked: {
      en: 'Stacked',
      de: 'Gestapelt'
    },

    curve: {
      en: 'Line',
      de: 'Linie'
    },

    points: {
      en: 'Points',
      de: 'Punkte'
    },

    donut: {
      en: 'Hole (% of the radius)',
      de: 'Loch (% des Radius)'
    },

    total: {
      en: 'Sum in the middle',
      de: 'Summe in der Mitte'
    },

    sort: {
      en: 'Order',
      de: 'Reihenfolge'
    },

    others: {
      en: 'Join pieces below (%)',
      de: 'Stücke zusammenfassen unter (%)'
    },

    values: {
      en: 'Values',
      de: 'Werte'
    },

    format: {
      en: 'Numbers',
      de: 'Zahlen'
    },

    min: {
      en: 'Axis from',
      de: 'Achse von'
    },

    max: {
      en: 'Axis to',
      de: 'Achse bis'
    },

    grid: {
      en: 'Grid lines',
      de: 'Hilfslinien'
    },

    height: {
      en: 'Height (px)',
      de: 'Höhe (px)'
    },

    x: {
      en: 'Title of the x axis',
      de: 'Titel der x-Achse'
    },

    y: {
      en: 'Title of the y axis',
      de: 'Titel der y-Achse'
    },

    quadrants: {
      en: 'Fields (top left, top right, bottom left, bottom right)',
      de: 'Felder (oben links, oben rechts, unten links, unten rechts)'
    },

    'min-x': {
      en: 'Minimum x',
      de: 'Minimum x'
    },

    'max-x': {
      en: 'Maximum x',
      de: 'Maximum x'
    },

    'min-y': {
      en: 'Minimum y',
      de: 'Minimum y'
    },

    'max-y': {
      en: 'Maximum y',
      de: 'Maximum y'
    },

    labels: {
      en: 'Names at the points',
      de: 'Namen an den Punkten'
    },

    trend: {
      en: 'Trend line',
      de: 'Trendlinie'
    },

    today: {
      en: 'Mark today (on or a date)',
      de: 'Heute markieren (on oder Datum)'
    },

    weekends: {
      en: 'Weekends',
      de: 'Wochenenden'
    },

    progress: {
      en: 'Progress',
      de: 'Fortschritt'
    },

    layout: {
      en: 'Layout',
      de: 'Anordnung'
    },

    depth: {
      en: 'Levels shown',
      de: 'Gezeigte Ebenen'
    },

    fields: {
      en: 'Fields',
      de: 'Felder'
    },

    types: {
      en: 'Types',
      de: 'Typen'
    },

    notation: {
      en: 'Line ends',
      de: 'Linienenden'
    },

    members: {
      en: 'Members',
      de: 'Mitglieder'
    },

    n: {
      en: 'Range of n',
      de: 'Bereich von n'
    },

    marker: {
      en: 'Mark at n',
      de: 'Markierung bei n'
    },

    axes: {
      en: 'Axes',
      de: 'Achsen'
    },

    aspect: {
      en: 'Aspect ratio',
      de: 'Seitenverhältnis'
    },
  },

  values: {

    axes: {

      cross: {
        en: 'Through zero',
        de: 'Durch den Nullpunkt'
      },

      box: {
        en: 'Frame around',
        de: 'Rahmen außen'
      },
    },

    aspect: {

      auto: {
        en: 'Fit the space',
        de: 'An den Platz anpassen'
      },

      equal: {
        en: 'Same scale on both axes',
        de: 'Gleicher Maßstab auf beiden Achsen'
      },
    },

    fields: {

      all: {
        en: 'All',
        de: 'Alle'
      },

      keys: {
        en: 'Only keys (PK, FK, UK)',
        de: 'Nur Schlüssel (PK, FK, UK)'
      },

      none: {
        en: 'None (only the names)',
        de: 'Keine (nur die Namen)'
      },
    },

    types: {

      on: {
        en: 'Show',
        de: 'Zeigen'
      },

      off: {
        en: 'Hide',
        de: 'Ausblenden'
      },
    },

    notation: {

      crow: {
        en: "Crow's foot",
        de: 'Krähenfuß'
      },

      uml: {
        en: 'UML (numbers)',
        de: 'UML (Zahlen)'
      },
    },

    members: {

      all: {
        en: 'All',
        de: 'Alle'
      },

      public: {
        en: 'Only public',
        de: 'Nur öffentliche'
      },

      none: {
        en: 'None (only the names)',
        de: 'Keine (nur die Namen)'
      },
    },

    layout: {

      down: {
        en: 'Downwards (org chart)',
        de: 'Nach unten (Organigramm)'
      },

      right: {
        en: 'To the right',
        de: 'Nach rechts'
      },

      radial: {
        en: 'Around the root (mind map)',
        de: 'Um die Wurzel (Mindmap)'
      },

      treemap: {
        en: 'Areas by size (treemap)',
        de: 'Flächen nach Größe (Treemap)'
      },
    },

    align: {

      left: {
        en: 'Left',
        de: 'Links'
      },

      center: {
        en: 'Centered',
        de: 'Mittig'
      },

      right: {
        en: 'Right',
        de: 'Rechts'
      },
    },

    offsets: {

      hex: {
        en: 'Hexadecimal',
        de: 'Hexadezimal'
      },

      dec: {
        en: 'Decimal',
        de: 'Dezimal'
      },

      none: {
        en: 'None',
        de: 'Keine'
      },
    },

    scale: {

      size: {
        en: 'By length',
        de: 'Nach Länge'
      },

      equal: {
        en: 'All the same',
        de: 'Alle gleich'
      },

      auto: {
        en: 'Automatic',
        de: 'Automatisch'
      },

      day: {
        en: 'Days',
        de: 'Tage'
      },

      week: {
        en: 'Weeks',
        de: 'Wochen'
      },

      month: {
        en: 'Months',
        de: 'Monate'
      },

      year: {
        en: 'Years',
        de: 'Jahre'
      },
    },

    weekends: {

      show: {
        en: 'Count as days',
        de: 'Zählen mit'
      },

      skip: {
        en: 'Skipped (work days only)',
        de: 'Übersprungen (nur Arbeitstage)'
      },
    },

    progress: {

      on: {
        en: 'Show',
        de: 'Zeigen'
      },

      off: {
        en: 'Hide',
        de: 'Ausblenden'
      },
    },

    legend: {

      on: {
        en: 'Show',
        de: 'Zeigen'
      },

      off: {
        en: 'Hide',
        de: 'Ausblenden'
      },

      bottom: {
        en: 'Below',
        de: 'Unten'
      },

      right: {
        en: 'Right',
        de: 'Rechts'
      },
    },

    direction: {

      down: {
        en: 'Downwards',
        de: 'Nach unten'
      },

      right: {
        en: 'To the right',
        de: 'Nach rechts'
      },
    },

    edges: {

      ortho: {
        en: 'Right angles',
        de: 'Rechtwinklig'
      },

      curved: {
        en: 'Curved',
        de: 'Geschwungen'
      },

      straight: {
        en: 'Straight',
        de: 'Gerade'
      },
    },

    type: {

      bar: {
        en: 'Bars',
        de: 'Balken'
      },

      line: {
        en: 'Lines',
        de: 'Linien'
      },

      area: {
        en: 'Areas',
        de: 'Flächen'
      },

      pie: {
        en: 'Pie',
        de: 'Kreis'
      },

      radar: {
        en: 'Radar',
        de: 'Netz'
      },

      heatmap: {
        en: 'Heatmap',
        de: 'Heatmap'
      },

      funnel: {
        en: 'Funnel',
        de: 'Trichter'
      },
    },

    orientation: {

      vertical: {
        en: 'Upwards',
        de: 'Nach oben'
      },

      horizontal: {
        en: 'To the right',
        de: 'Nach rechts'
      },
    },

    stacked: {

      on: {
        en: 'Stacked',
        de: 'Gestapelt'
      },

      percent: {
        en: 'Stacked to 100 %',
        de: 'Gestapelt auf 100 %'
      },
    },

    curve: {

      straight: {
        en: 'Straight',
        de: 'Gerade'
      },

      smooth: {
        en: 'Smooth',
        de: 'Geschwungen'
      },
    },

    points: {

      on: {
        en: 'Show',
        de: 'Zeigen'
      },

      off: {
        en: 'Hide',
        de: 'Ausblenden'
      },
    },

    sort: {

      none: {
        en: 'As written',
        de: 'Wie geschrieben'
      },

      desc: {
        en: 'Largest first',
        de: 'Größte zuerst'
      },
    },

    values: {

      on: {
        en: 'Show',
        de: 'Zeigen'
      },

      off: {
        en: 'Hide',
        de: 'Ausblenden'
      },

      percent: {
        en: 'In percent',
        de: 'In Prozent'
      },
    },

    format: {

      full: {
        en: 'Full (1500)',
        de: 'Ausgeschrieben (1500)'
      },

      short: {
        en: 'Short (1.5k)',
        de: 'Kurz (1.5k)'
      },
    },

    grid: {

      on: {
        en: 'Show',
        de: 'Zeigen'
      },

      off: {
        en: 'Hide',
        de: 'Ausblenden'
      },
    },

    labels: {

      on: {
        en: 'Show',
        de: 'Zeigen'
      },

      off: {
        en: 'Hide',
        de: 'Ausblenden'
      },
    },
  },

  memory: {

    // own texts of properties that mean something else in other types (diagramPropertyTextKey)
    props: {

      scale: {
        en: 'Width of the sections',
        de: 'Breite der Abschnitte'
      },
    },

    sections: {
      en: 'Sections',
      de: 'Abschnitte'
    },

    section: {
      en: 'Section',
      de: 'Abschnitt'
    },

    noSections: {
      en: 'No sections yet.',
      de: 'Noch keine Abschnitte.'
    },

    start: {
      en: 'Start',
      de: 'Start'
    },

    startAuto: {
      en: 'After the previous',
      de: 'Nach dem vorigen'
    },

    length: {
      en: 'Length',
      de: 'Länge'
    },

    group: {
      en: 'Group',
      de: 'Gruppe'
    },

    noGroup: {
      en: 'No group',
      de: 'Keine Gruppe'
    },

    text: {
      en: 'Text',
      de: 'Text'
    },

    groups: {
      en: 'Groups',
      de: 'Gruppen'
    },

    groupItem: {
      en: 'Group',
      de: 'Gruppe'
    },

    noGroups: {
      en: 'No groups yet.',
      de: 'Noch keine Gruppen.'
    },

    groupName: {
      en: 'Name',
      de: 'Name'
    },

    color: {
      en: 'Color',
      de: 'Farbe'
    },

    colorAuto: {
      en: 'Automatic',
      de: 'Automatisch'
    },

    colorN: {
      vars: ['n'],
      en: 'Color {n}',
      de: 'Farbe {n}'
    },

    legendText: {
      en: 'Text in the legend',
      de: 'Text in der Legende'
    },
  },

  sequence: {

    participants: {
      en: 'Participants',
      de: 'Teilnehmer'
    },

    participantItem: {
      en: 'Participant',
      de: 'Teilnehmer'
    },

    noParticipants: {
      en: 'No participants yet.',
      de: 'Noch keine Teilnehmer.'
    },

    name: {
      en: 'Shown name',
      de: 'Angezeigter Name'
    },

    steps: {
      en: 'Steps',
      de: 'Schritte'
    },

    noSteps: {
      en: 'No steps yet.',
      de: 'Noch keine Schritte.'
    },

    from: {
      en: 'From',
      de: 'Von'
    },

    to: {
      en: 'To',
      de: 'An'
    },

    line: {
      en: 'Line',
      de: 'Linie'
    },

    head: {
      en: 'Arrow head',
      de: 'Pfeilspitze'
    },

    position: {
      en: 'Position',
      de: 'Position'
    },

    participant: {
      en: 'Participant',
      de: 'Teilnehmer'
    },

    toParticipant: {
      en: 'Up to',
      de: 'Bis'
    },

    frameType: {
      en: 'Frame',
      de: 'Rahmen'
    },

    kinds: {

      message: {
        en: 'Call',
        de: 'Aufruf'
      },

      note: {
        en: 'Note',
        de: 'Notiz'
      },

      frame: {
        en: 'Frame',
        de: 'Rahmen'
      },

      else: {
        en: 'Else',
        de: 'Sonst'
      },

      end: {
        en: 'End of frame',
        de: 'Rahmenende'
      },
    },

    lines: {

      solid: {
        en: 'Solid',
        de: 'Durchgezogen'
      },

      dashed: {
        en: 'Dashed (reply)',
        de: 'Gestrichelt (Antwort)'
      },
    },

    heads: {

      filled: {
        en: 'Filled',
        de: 'Gefüllt'
      },

      open: {
        en: 'Open (async)',
        de: 'Offen (asynchron)'
      },

      cross: {
        en: 'Cross (lost)',
        de: 'Kreuz (verloren)'
      },
    },

    positions: {

      left: {
        en: 'Left of',
        de: 'Links von'
      },

      right: {
        en: 'Right of',
        de: 'Rechts von'
      },

      over: {
        en: 'Over',
        de: 'Über'
      },
    },

    frames: {

      loop: {
        en: 'Loop',
        de: 'Schleife'
      },

      alt: {
        en: 'Alternative',
        de: 'Alternative'
      },

      opt: {
        en: 'Optional',
        de: 'Optional'
      },
    },
  },

  flow: {

    nodes: {
      en: 'Boxes',
      de: 'Kästen'
    },

    node: {
      en: 'Box',
      de: 'Kasten'
    },

    noNodes: {
      en: 'No boxes yet.',
      de: 'Noch keine Kästen.'
    },

    shape: {
      en: 'Shape',
      de: 'Form'
    },

    group: {
      en: 'Group',
      de: 'Gruppe'
    },

    noGroup: {
      en: 'No group',
      de: 'Keine Gruppe'
    },

    edges: {
      en: 'Arrows',
      de: 'Pfeile'
    },

    edge: {
      en: 'Arrow',
      de: 'Pfeil'
    },

    noEdges: {
      en: 'No arrows yet.',
      de: 'Noch keine Pfeile.'
    },

    from: {
      en: 'From',
      de: 'Von'
    },

    to: {
      en: 'To',
      de: 'Nach'
    },

    kind: {
      en: 'Kind',
      de: 'Art'
    },

    label: {
      en: 'Label',
      de: 'Beschriftung'
    },

    groups: {
      en: 'Groups',
      de: 'Gruppen'
    },

    groupItem: {
      en: 'Group',
      de: 'Gruppe'
    },

    noGroups: {
      en: 'No groups yet.',
      de: 'Noch keine Gruppen.'
    },

    groupNameLabel: {
      en: 'Name',
      de: 'Name'
    },

    groupName: {
      vars: ['n'],
      en: 'Group {n}',
      de: 'Gruppe {n}'
    },

    parent: {
      en: 'Inside of',
      de: 'Innerhalb von'
    },

    shapes: {

      box: {
        en: 'Box',
        de: 'Kasten'
      },

      round: {
        en: 'Rounded',
        de: 'Abgerundet'
      },

      diamond: {
        en: 'Decision',
        de: 'Entscheidung'
      },

      sub: {
        en: 'Subprocess',
        de: 'Unterprozess'
      },

      db: {
        en: 'Database',
        de: 'Datenbank'
      },
    },

    kinds: {

      arrow: {
        en: 'Arrow',
        de: 'Pfeil'
      },

      dashed: {
        en: 'Dashed arrow',
        de: 'Gestrichelter Pfeil'
      },

      thick: {
        en: 'Thick arrow',
        de: 'Dicker Pfeil'
      },

      line: {
        en: 'Line',
        de: 'Linie'
      },

      both: {
        en: 'Both directions',
        de: 'Beide Richtungen'
      },
    },
  },

  chart: {

    rows: {
      en: 'Values',
      de: 'Werte'
    },

    row: {
      en: 'Category',
      de: 'Kategorie'
    },

    noRows: {
      en: 'No values yet.',
      de: 'Noch keine Werte.'
    },

    label: {
      en: 'Category',
      de: 'Kategorie'
    },

    values: {
      en: 'Values, separated by commas',
      de: 'Werte, durch Komma getrennt'
    },

    note: {
      en: 'Note (tooltip)',
      de: 'Notiz (Tooltip)'
    },

    series: {
      en: 'Series (columns of the values)',
      de: 'Reihen (Spalten der Werte)'
    },

    seriesItem: {
      en: 'Series',
      de: 'Reihe'
    },

    noSeries: {
      en: 'No series: one row of values without legend.',
      de: 'Keine Reihen: eine Wertereihe ohne Legende.'
    },

    seriesName: {
      en: 'Name in the legend',
      de: 'Name in der Legende'
    },

    layer: {
      en: 'Layer: higher lies on top where series overlap (default 0)',
      de: 'Ebene: höher liegt oben, wo sich Reihen überlappen (Standard 0)'
    },
  },

  state: {

    states: {
      en: 'States',
      de: 'Zustände'
    },

    stateItem: {
      en: 'State',
      de: 'Zustand'
    },

    noStates: {
      en: 'No states yet.',
      de: 'Noch keine Zustände.'
    },

    kind: {
      en: 'Kind',
      de: 'Art'
    },

    parent: {
      en: 'Inside of',
      de: 'Innerhalb von'
    },

    noParent: {
      en: 'Top level',
      de: 'Oberste Ebene'
    },

    transitions: {
      en: 'Transitions',
      de: 'Übergänge'
    },

    transition: {
      en: 'Transition',
      de: 'Übergang'
    },

    noTransitions: {
      en: 'No transitions yet.',
      de: 'Noch keine Übergänge.'
    },

    from: {
      en: 'From',
      de: 'Von'
    },

    to: {
      en: 'To',
      de: 'Nach'
    },

    start: {
      en: '[*] Start',
      de: '[*] Start'
    },

    end: {
      en: '[*] End',
      de: '[*] Ende'
    },

    label: {
      en: 'Event / label',
      de: 'Ereignis / Beschriftung'
    },

    notes: {
      en: 'Notes',
      de: 'Notizen'
    },

    note: {
      en: 'Note',
      de: 'Notiz'
    },

    noNotes: {
      en: 'No notes yet.',
      de: 'Noch keine Notizen.'
    },

    noteState: {
      en: 'State',
      de: 'Zustand'
    },

    kinds: {

      state: {
        en: 'State',
        de: 'Zustand'
      },

      composite: {
        en: 'Composite state',
        de: 'Zusammengesetzter Zustand'
      },

      choice: {
        en: 'Decision',
        de: 'Entscheidung'
      },

      fork: {
        en: 'Fork',
        de: 'Aufteilung'
      },

      join: {
        en: 'Join',
        de: 'Zusammenführung'
      },
    },

    transitionKinds: {

      arrow: {
        en: 'Arrow',
        de: 'Pfeil'
      },

      dashed: {
        en: 'Dashed arrow',
        de: 'Gestrichelter Pfeil'
      },
    },

    keywords: {

      choice: {
        en: 'Decision (diamond)',
        de: 'Entscheidung (Raute)'
      },

      fork: {
        en: 'Fork into parallel states (bar)',
        de: 'Aufteilung in parallele Zustände (Balken)'
      },

      join: {
        en: 'Join of parallel states (bar)',
        de: 'Zusammenführung paralleler Zustände (Balken)'
      },

      note: {
        en: 'Note next to a state',
        de: 'Notiz neben einem Zustand'
      },
    },
  },

  scatter: {

    points: {
      en: 'Points',
      de: 'Punkte'
    },

    point: {
      en: 'Point',
      de: 'Punkt'
    },

    noPoints: {
      en: 'No points yet.',
      de: 'Noch keine Punkte.'
    },

    label: {
      en: 'Name',
      de: 'Name'
    },

    x: {
      en: 'x',
      de: 'x'
    },

    y: {
      en: 'y',
      de: 'y'
    },

    size: {
      en: 'Size (bubble)',
      de: 'Größe (Blase)'
    },

    group: {
      en: 'Group',
      de: 'Gruppe'
    },

    noGroup: {
      en: 'No group',
      de: 'Keine Gruppe'
    },

    groups: {
      en: 'Groups (color and legend)',
      de: 'Gruppen (Farbe und Legende)'
    },

    groupItem: {
      en: 'Group',
      de: 'Gruppe'
    },

    noGroups: {
      en: 'No groups: all points in one color.',
      de: 'Keine Gruppen: alle Punkte in einer Farbe.'
    },

    groupText: {
      en: 'Text in the legend (default: the id)',
      de: 'Text in der Legende (Standard: die id)'
    },
  },

  timeline: {

    items: {
      en: 'Events and periods',
      de: 'Ereignisse und Zeiträume'
    },

    item: {
      en: 'Event',
      de: 'Ereignis'
    },

    noItems: {
      en: 'No events yet.',
      de: 'Noch keine Ereignisse.'
    },

    from: {
      en: 'Date (YYYY, YYYY-MM or YYYY-MM-DD)',
      de: 'Datum (JJJJ, JJJJ-MM oder JJJJ-MM-TT)'
    },

    to: {
      en: 'Until (empty: an event)',
      de: 'Bis (leer: ein Ereignis)'
    },

    title: {
      en: 'Title',
      de: 'Titel'
    },

    text: {
      en: 'Text',
      de: 'Text'
    },

    group: {
      en: 'Group',
      de: 'Gruppe'
    },

    noGroup: {
      en: 'No group',
      de: 'Keine Gruppe'
    },

    kind: {
      en: 'Kind',
      de: 'Art'
    },

    normal: {
      en: 'Normal',
      de: 'Normal'
    },

    milestone: {
      en: 'Milestone',
      de: 'Meilenstein'
    },

    groups: {
      en: 'Groups (color and legend)',
      de: 'Gruppen (Farbe und Legende)'
    },

    groupItem: {
      en: 'Group',
      de: 'Gruppe'
    },

    noGroups: {
      en: 'No groups: all events in one color.',
      de: 'Keine Gruppen: alle Ereignisse in einer Farbe.'
    },

    // own texts of properties that mean something else in other types (diagramPropertyTextKey)
    props: {

      orientation: {
        en: 'Time runs',
        de: 'Zeit läuft'
      },
    },

    values: {

      orientation: {

        horizontal: {
          en: 'To the right',
          de: 'Nach rechts'
        },

        vertical: {
          en: 'Downwards',
          de: 'Nach unten'
        },
      },
    },
  },

  gantt: {

    tasks: {
      en: 'Tasks',
      de: 'Aufgaben'
    },

    task: {
      en: 'Task',
      de: 'Aufgabe'
    },

    noTasks: {
      en: 'No tasks yet.',
      de: 'Noch keine Aufgaben.'
    },

    text: {
      en: 'Text',
      de: 'Text'
    },

    start: {
      en: 'Start: a date or after id, id',
      de: 'Start: Datum oder after id, id'
    },

    length: {
      en: 'Length: 5d, 2w, an end date or milestone',
      de: 'Dauer: 5d, 2w, Enddatum oder milestone'
    },

    progress: {
      en: 'Progress in %',
      de: 'Fortschritt in %'
    },

    section: {
      en: 'Section',
      de: 'Abschnitt'
    },

    noSection: {
      en: 'No section',
      de: 'Kein Abschnitt'
    },

    sections: {
      en: 'Sections (row groups with their own color)',
      de: 'Abschnitte (Zeilengruppen mit eigener Farbe)'
    },

    sectionItem: {
      en: 'Section',
      de: 'Abschnitt'
    },

    noSections: {
      en: 'No sections: all tasks in one color.',
      de: 'Keine Abschnitte: alle Aufgaben in einer Farbe.'
    },

    name: {
      en: 'Name',
      de: 'Name'
    },

    markers: {
      en: 'Markers (vertical lines)',
      de: 'Markierungen (senkrechte Linien)'
    },

    marker: {
      en: 'Marker',
      de: 'Markierung'
    },

    noMarkers: {
      en: 'No markers.',
      de: 'Keine Markierungen.'
    },

    date: {
      en: 'Date',
      de: 'Datum'
    },
  },

  tree: {

    items: {
      en: 'Nodes (in order, the level indents)',
      de: 'Knoten (der Reihe nach, die Ebene rückt ein)'
    },

    item: {
      en: 'Node',
      de: 'Knoten'
    },

    noItems: {
      en: 'No nodes yet.',
      de: 'Noch keine Knoten.'
    },

    level: {
      en: 'Level',
      de: 'Ebene'
    },

    levelN: {
      vars: ['n'],
      en: 'Level {n}',
      de: 'Ebene {n}'
    },

    text: {
      en: 'Text, also in a shape: [box] (round) <diamond>',
      de: 'Text, auch in einer Form: [Kasten] (rund) <Raute>'
    },

    value: {
      en: 'Size (treemap)',
      de: 'Größe (Treemap)'
    },
  },

  sankey: {

    flows: {
      en: 'Flows',
      de: 'Flüsse'
    },

    flow: {
      en: 'Flow',
      de: 'Fluss'
    },

    noFlows: {
      en: 'No flows yet.',
      de: 'Noch keine Flüsse.'
    },

    from: {
      en: 'Source',
      de: 'Quelle'
    },

    to: {
      en: 'Target',
      de: 'Ziel'
    },

    value: {
      en: 'Amount',
      de: 'Menge'
    },
  },

  er: {

    tables: {
      en: 'Tables',
      de: 'Tabellen'
    },

    tableItem: {
      en: 'Table',
      de: 'Tabelle'
    },

    noTables: {
      en: 'No tables yet.',
      de: 'Noch keine Tabellen.'
    },

    fields: {
      en: 'Fields',
      de: 'Felder'
    },

    fieldItem: {
      en: 'Field',
      de: 'Feld'
    },

    noFields: {
      en: 'No fields yet.',
      de: 'Noch keine Felder.'
    },

    relations: {
      en: 'Relations',
      de: 'Beziehungen'
    },

    relation: {
      en: 'Relation',
      de: 'Beziehung'
    },

    noRelations: {
      en: 'No relations yet.',
      de: 'Noch keine Beziehungen.'
    },

    table: {
      en: 'Table',
      de: 'Tabelle'
    },

    name: {
      en: 'Name',
      de: 'Name'
    },

    type: {
      en: 'Type',
      de: 'Typ'
    },

    keys: {
      en: 'Keys',
      de: 'Schlüssel'
    },

    note: {
      en: 'Note',
      de: 'Notiz'
    },

    from: {
      en: 'From table',
      de: 'Von Tabelle'
    },

    to: {
      en: 'To table',
      de: 'Zu Tabelle'
    },

    field: {
      en: 'Field (optional)',
      de: 'Feld (optional)'
    },

    card: {
      en: 'Cardinality',
      de: 'Kardinalität'
    },

    label: {
      en: 'Label',
      de: 'Beschriftung'
    },
  },

  class: {

    classes: {
      en: 'Classes',
      de: 'Klassen'
    },

    classItem: {
      en: 'Class',
      de: 'Klasse'
    },

    noClasses: {
      en: 'No classes yet.',
      de: 'Noch keine Klassen.'
    },

    members: {
      en: 'Members (fields and methods)',
      de: 'Mitglieder (Felder und Methoden)'
    },

    memberItem: {
      en: 'Member',
      de: 'Mitglied'
    },

    noMembers: {
      en: 'No members yet.',
      de: 'Noch keine Mitglieder.'
    },

    relations: {
      en: 'Relations',
      de: 'Beziehungen'
    },

    relation: {
      en: 'Relation',
      de: 'Beziehung'
    },

    noRelations: {
      en: 'No relations yet.',
      de: 'Noch keine Beziehungen.'
    },

    kind: {
      en: 'Kind',
      de: 'Art'
    },

    name: {
      en: 'Name',
      de: 'Name'
    },

    bases: {
      en: 'Inherits from (comma list)',
      de: 'Erbt von (Komma-Liste)'
    },

    class: {
      en: 'Class',
      de: 'Klasse'
    },

    visibilityLabel: {
      en: 'Visibility',
      de: 'Sichtbarkeit'
    },

    noVisibility: {
      en: 'No visibility',
      de: 'Keine Sichtbarkeit'
    },

    modifier: {
      en: 'Modifier',
      de: 'Modifikator'
    },

    noModifier: {
      en: 'Normal',
      de: 'Normal'
    },

    member: {
      en: 'Member, e.g. name: type or area(): number',
      de: 'Mitglied, z. B. name: Typ oder area(): number'
    },

    from: {
      en: 'From class',
      de: 'Von Klasse'
    },

    to: {
      en: 'To class',
      de: 'Zu Klasse'
    },

    operator: {
      en: 'Relation',
      de: 'Beziehung'
    },

    card: {
      en: 'Cardinality',
      de: 'Kardinalität'
    },

    label: {
      en: 'Label',
      de: 'Beschriftung'
    },

    kinds: {

      class: {
        en: 'Class',
        de: 'Klasse'
      },

      abstract: {
        en: 'Abstract class',
        de: 'Abstrakte Klasse'
      },

      interface: {
        en: 'Interface',
        de: 'Interface'
      },

      enum: {
        en: 'Enum',
        de: 'Enum'
      },
    },

    visibility: {

      public: {
        en: 'public',
        de: 'öffentlich'
      },

      private: {
        en: 'private',
        de: 'privat'
      },

      protected: {
        en: 'protected',
        de: 'geschützt'
      },

      package: {
        en: 'package',
        de: 'Paket'
      },
    },
  },

  complexity: {

    // own texts of properties that mean something else in other types (diagramPropertyTextKey)
    props: {

      y: {
        en: 'Scale of the y axis',
        de: 'Skala der y-Achse'
      },

      max: {
        en: 'Top of the y axis',
        de: 'Obergrenze der y-Achse'
      },

      labels: {
        en: 'Curve names',
        de: 'Kurvennamen'
      },
    },

    values: {

      y: {

        linear: {
          en: 'Linear',
          de: 'Linear'
        },

        log: {
          en: 'Logarithmic',
          de: 'Logarithmisch'
        },
      },

      labels: {

        end: {
          en: 'At the curve end',
          de: 'Am Kurvenende'
        },

        legend: {
          en: 'Legend',
          de: 'Legende'
        },
      },
    },

    curves: {
      en: 'Curves',
      de: 'Kurven'
    },

    curve: {
      en: 'Curve',
      de: 'Kurve'
    },

    noCurves: {
      en: 'No curves yet.',
      de: 'Noch keine Kurven.'
    },

    name: {
      en: 'Name',
      de: 'Name'
    },

    formula: {
      en: 'Formula of n',
      de: 'Formel von n'
    },
  },

  plot: {

    // own texts of properties that mean something else in other types (diagramPropertyTextKey)
    props: {

      x: {
        en: 'Range of x',
        de: 'Bereich von x'
      },

      y: {
        en: 'Range of y',
        de: 'Bereich von y'
      },
    },

    functions: {
      en: 'Functions',
      de: 'Funktionen'
    },

    function: {
      en: 'Function',
      de: 'Funktion'
    },

    noFunctions: {
      en: 'No functions yet.',
      de: 'Noch keine Funktionen.'
    },

    name: {
      en: 'Name',
      de: 'Name'
    },

    formula: {
      en: 'Formula of x',
      de: 'Formel von x'
    },

    label: {
      en: 'Label',
      de: 'Beschriftung'
    },

    points: {
      en: 'Points',
      de: 'Punkte'
    },

    point: {
      en: 'Point',
      de: 'Punkt'
    },

    noPoints: {
      en: 'No points yet.',
      de: 'Noch keine Punkte.'
    },

    x: {
      en: 'x',
      de: 'x'
    },

    y: {
      en: 'y',
      de: 'y'
    },

    text: {
      en: 'Text',
      de: 'Text'
    },
  },
};
