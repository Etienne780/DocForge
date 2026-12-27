/**
 * Texts of the diagrams (```diagram:<type> code blocks, core/markdownParser/diagrams/):
 * their problems (console, diagram editor) and the mark in the editor preview.
 * Format: see core/i18n/I18n.js
 */
export default {

  // mark at a diagram in the preview
  problems: {
    vars: ['count'],
    plural: 'count',
    en: { one: '{count} problem in this diagram, show it in the console', other: '{count} problems in this diagram, show them in the console' },
    de: { one: '{count} Problem in diesem Diagramm, in der Konsole anzeigen', other: '{count} Probleme in diesem Diagramm, in der Konsole anzeigen' }
  },

  // download button at a diagram in the preview
  download: {
    en: 'Download diagram',
    de: 'Diagramm herunterladen'
  },

  downloadSvg: {
    en: 'SVG (scalable)',
    de: 'SVG (skalierbar)'
  },

  downloadPng: {
    en: 'PNG (image)',
    de: 'PNG (Bild)'
  },

  // pie: the pieces below others= together
  chartOthers: {
    en: 'Others',
    de: 'Sonstige'
  },

  // funnel: share of the step before
  chartOfPrevious: {
    vars: ['percent'],
    en: '{percent} % of the step before',
    de: '{percent} % vom Schritt davor'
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

    flowEmpty: {
      en: 'No boxes yet. One arrow per line, e.g. start (Start) -> check <OK?>',
      de: 'Noch keine Kästen. Ein Pfeil pro Zeile, z. B. start (Start) -> check <OK?>'
    },

    flowLine: {
      en: 'Not readable. Expected: a -> b: text, id [text], group Name { or }',
      de: 'Nicht lesbar. Erwartet: a -> b: Text, id [Text], group Name { oder }'
    },

    flowNodeTwice: {
      vars: ['id'],
      en: 'The box {id} already has a text and shape.',
      de: 'Der Kasten {id} hat schon einen Text und eine Form.'
    },

    flowGroupEnd: {
      en: '} without an open group.',
      de: '} ohne offene Gruppe.'
    },

    flowGroupOpen: {
      vars: ['name'],
      en: 'The group {name} has no }, it ends after the last line.',
      de: 'Die Gruppe {name} hat keine }, sie endet nach der letzten Zeile.'
    },

    flowNodeGroup: {
      vars: ['id'],
      en: '{id} is already in another group.',
      de: '{id} ist schon in einer anderen Gruppe.'
    },

    stateEmpty: {
      en: 'No states yet. One transition per line, e.g. [*] -> Idle -> Running: start',
      de: 'Noch keine Zustände. Ein Übergang pro Zeile, z. B. [*] -> Idle -> Running: start'
    },

    stateLine: {
      en: 'Not readable. Expected: a -> b: text, state id "text" {, choice / fork / join id, note id: text or }',
      de: 'Nicht lesbar. Erwartet: a -> b: Text, state id "Text" {, choice / fork / join id, note id: Text oder }'
    },

    stateTwice: {
      vars: ['id'],
      en: '{id} is already declared.',
      de: '{id} ist schon festgelegt.'
    },

    stateBlockEnd: {
      en: '} without an open state.',
      de: '} ohne offenen Zustand.'
    },

    stateBlockOpen: {
      vars: ['name'],
      en: 'The state {name} has no }, it ends after the last line.',
      de: 'Der Zustand {name} hat keine }, er endet nach der letzten Zeile.'
    },

    stateInside: {
      en: 'A transition between a composite state and a state inside it is not drawn.',
      de: 'Ein Übergang zwischen einem zusammengesetzten Zustand und einem Zustand darin wird nicht gezeichnet.'
    },

    scatterEmpty: {
      en: 'No points yet. One point per line, e.g. Dark Mode: 0.2, 0.8',
      de: 'Noch keine Punkte. Ein Punkt pro Zeile, z. B. Dark Mode: 0.2, 0.8'
    },

    scatterLine: {
      en: 'Not readable. Expected: name: x, y[, size] [group] or group id [color=N] [text]',
      de: 'Nicht lesbar. Erwartet: Name: x, y[, Größe] [Gruppe] oder group id [color=N] [Text]'
    },

    scatterSize: {
      vars: ['value'],
      en: 'The size {value} must be greater than 0, the point is drawn without it.',
      de: 'Die Größe {value} muss größer als 0 sein, der Punkt wird ohne sie gezeichnet.'
    },

    groupTwice: {
      vars: ['id'],
      en: 'The group {id} is already declared, only the first line counts.',
      de: 'Die Gruppe {id} ist schon festgelegt, nur die erste Zeile zählt.'
    },

    timelineEmpty: {
      en: 'No events yet. One per line: date, title and text, e.g. 2026-06  v2.5  Export profiles',
      de: 'Noch keine Ereignisse. Eins pro Zeile: Datum, Titel und Text, z. B. 2026-06  v2.5  Export-Profile'
    },

    timelineLine: {
      en: 'Not readable. Expected: date[..date] title [text] [group] [milestone] or group id [color=N] [text]',
      de: 'Nicht lesbar. Erwartet: Datum[..Datum] Titel [Text] [Gruppe] [milestone] oder group id [color=N] [Text]'
    },

    dateInvalid: {
      vars: ['value'],
      en: '{value} is not a date. Expected: YYYY, YYYY-MM or YYYY-MM-DD',
      de: '{value} ist kein Datum. Erwartet: JJJJ, JJJJ-MM oder JJJJ-MM-TT'
    },

    timelineOrder: {
      vars: ['from', 'to'],
      en: 'The period ends ({to}) before it starts ({from}), it is drawn the other way round.',
      de: 'Der Zeitraum endet ({to}), bevor er beginnt ({from}), er wird umgekehrt gezeichnet.'
    },

    ganttEmpty: {
      en: 'No tasks yet. One per line: id, text, start, length, e.g. concept Concept 2027-01-04 5d',
      de: 'Noch keine Aufgaben. Eine pro Zeile: id, Text, Start, Dauer, z. B. konzept Konzept 2027-01-04 5d'
    },

    ganttLine: {
      en: 'Not readable. Expected: id text start length [N%] (start: a date or after id, length: 5d, 2w, a date or milestone), section name or marker date text',
      de: 'Nicht lesbar. Erwartet: id Text Start Dauer [N%] (Start: Datum oder after id, Dauer: 5d, 2w, Datum oder milestone), section Name oder marker Datum Text'
    },

    ganttTwice: {
      vars: ['id'],
      en: 'The id {id} is already used by a task above, the line is left out.',
      de: 'Die id {id} hat schon eine Aufgabe weiter oben, die Zeile wird weggelassen.'
    },

    ganttUnknown: {
      vars: ['id'],
      en: 'after {id}: there is no task {id}.',
      de: 'after {id}: Es gibt keine Aufgabe {id}.'
    },

    ganttCycle: {
      vars: ['id'],
      en: 'The task {id} depends on itself (after in a circle), it is left out.',
      de: 'Die Aufgabe {id} hängt von sich selbst ab (after im Kreis), sie wird weggelassen.'
    },

    ganttProgress: {
      vars: ['value'],
      en: 'Progress {value} % is more than 100 %, 100 % is shown.',
      de: 'Fortschritt {value} % ist mehr als 100 %, gezeigt werden 100 %.'
    },

    ganttLength: {
      vars: ['id'],
      en: 'The task {id} is too long, it would end after the year 9999.',
      de: 'Die Aufgabe {id} ist zu lang, sie würde nach dem Jahr 9999 enden.'
    },

    ganttEnd: {
      vars: ['id'],
      en: 'The task {id} ends before it starts, it is drawn one day long.',
      de: 'Die Aufgabe {id} endet, bevor sie beginnt, sie wird einen Tag lang gezeichnet.'
    },

    treeEmpty: {
      en: 'No nodes yet. One per line, the children indented below their parent.',
      de: 'Noch keine Knoten. Einer pro Zeile, die Kinder eingerückt unter ihrem Elternknoten.'
    },

    treeIndent: {
      en: 'The line is indented differently than the lines on its level above, it is read as one of them.',
      de: 'Die Zeile ist anders eingerückt als die Zeilen ihrer Ebene darüber, sie wird als eine davon gelesen.'
    },

    treeValue: {
      vars: ['value'],
      en: 'Size {value} is negative, it is left out.',
      de: 'Größe {value} ist negativ, sie wird weggelassen.'
    },

    treeValueUnused: {
      en: 'Sizes (: N) are only used with layout=treemap.',
      de: 'Größen (: N) zählen nur bei layout=treemap.'
    },

    treeParentValue: {
      en: 'The size of a node with children is the sum of its children, its own is left out.',
      de: 'Die Größe eines Knotens mit Kindern ist die Summe seiner Kinder, die eigene wird weggelassen.'
    },

    treeNoValue: {
      en: 'The node has no size (: N), it is not shown in the treemap.',
      de: 'Der Knoten hat keine Größe (: N), er fehlt in der Treemap.'
    },

    sankeyEmpty: {
      en: 'No flows yet. One per line: source -> target: amount, e.g. Budget -> Development: 60',
      de: 'Noch keine Flüsse. Einer pro Zeile: Quelle -> Ziel: Menge, z. B. Budget -> Entwicklung: 60'
    },

    sankeyLine: {
      en: 'Not readable. Expected: source -> target: amount',
      de: 'Nicht lesbar. Erwartet: Quelle -> Ziel: Menge'
    },

    sankeyValue: {
      vars: ['value'],
      en: 'Amount {value} is not more than 0, the flow is left out.',
      de: 'Menge {value} ist nicht größer als 0, der Fluss wird weggelassen.'
    },

    sankeySelf: {
      vars: ['name'],
      en: '{name} flows into itself, the flow is left out.',
      de: '{name} fließt in sich selbst, der Fluss wird weggelassen.'
    },

    sankeyCycle: {
      vars: ['from', 'to'],
      en: '{from} -> {to} closes a circle, the flow is left out.',
      de: '{from} -> {to} schließt einen Kreis, der Fluss wird weggelassen.'
    },

    erEmpty: {
      en: 'No tables yet. A table: name {, one field per line (name type PK), }',
      de: 'Noch keine Tabellen. Eine Tabelle: Name {, ein Feld pro Zeile (Name Typ PK), }'
    },

    erLine: {
      en: 'Not readable. Expected: Table {, } or a relation like User 1--* Post: label',
      de: 'Nicht lesbar. Erwartet: Tabelle {, } oder eine Beziehung wie User 1--* Post: Text'
    },

    erField: {
      en: 'Not a field. Expected: name [type] [PK] [FK] [UK] ["note"]',
      de: 'Kein Feld. Erwartet: Name [Typ] [PK] [FK] [UK] ["Notiz"]'
    },

    erFieldTwice: {
      vars: ['name', 'table'],
      en: 'The table {table} already has a field {name}.',
      de: 'Die Tabelle {table} hat schon ein Feld {name}.'
    },

    erTwice: {
      vars: ['name'],
      en: 'The table {name} is declared twice, the fields are joined.',
      de: 'Die Tabelle {name} ist zweimal angelegt, die Felder werden zusammengefasst.'
    },

    erOpen: {
      vars: ['name'],
      en: 'The table {name} has no }, it ends after the last line.',
      de: 'Die Tabelle {name} hat kein }, sie endet nach der letzten Zeile.'
    },

    erUnknown: {
      vars: ['name'],
      en: 'There is no table {name}, it is drawn empty.',
      de: 'Es gibt keine Tabelle {name}, sie wird leer gezeichnet.'
    },

    erUnknownField: {
      vars: ['name'],
      en: 'There is no field {name}, the line docks at the table.',
      de: 'Es gibt kein Feld {name}, die Linie dockt an der Tabelle an.'
    },

    classEmpty: {
      en: 'No classes yet. A class: class Name {, one member per line (+ name: type), }',
      de: 'Noch keine Klassen. Eine Klasse: class Name {, ein Mitglied pro Zeile (+ name: Typ), }'
    },

    classLine: {
      en: 'Not readable. Expected: class / interface / enum Name [: Base] [{], } or a relation like A <|-- B: label',
      de: 'Nicht lesbar. Erwartet: class / interface / enum Name [: Basis] [{], } oder eine Beziehung wie A <|-- B: Text'
    },

    classTwice: {
      vars: ['name'],
      en: 'The class {name} is declared twice, the members are joined.',
      de: 'Die Klasse {name} ist zweimal angelegt, die Mitglieder werden zusammengefasst.'
    },

    classOpen: {
      vars: ['name'],
      en: 'The class {name} has no }, it ends after the last line.',
      de: 'Die Klasse {name} hat kein }, sie endet nach der letzten Zeile.'
    },

    classSelf: {
      vars: ['name'],
      en: '{name} relates to itself.',
      de: '{name} bezieht sich auf sich selbst.'
    },

    formulaEmpty: {
      vars: ['col'],
      en: 'Column {col}: the formula is missing.',
      de: 'Spalte {col}: Die Formel fehlt.'
    },

    formulaSyntax: {
      vars: ['col', 'token'],
      en: 'Column {col}: {token} is not expected here.',
      de: 'Spalte {col}: {token} wird hier nicht erwartet.'
    },

    formulaParen: {
      vars: ['col'],
      en: 'Column {col}: this ( is never closed.',
      de: 'Spalte {col}: Diese ( wird nie geschlossen.'
    },

    formulaClose: {
      vars: ['col'],
      en: 'Column {col}: ) without an opening (.',
      de: 'Spalte {col}: ) ohne öffnende (.'
    },

    formulaUnknown: {
      vars: ['col', 'name', 'variable'],
      en: 'Column {col}: unknown name {name}. Allowed are {variable}, pi, e and functions like log or sqrt.',
      de: 'Spalte {col}: Unbekannter Name {name}. Erlaubt sind {variable}, pi, e und Funktionen wie log oder sqrt.'
    },

    formulaArgs: {
      vars: ['col', 'name', 'count'],
      en: 'Column {col}: {name} takes {count} value(s), several in brackets: {name}(a, b).',
      de: 'Spalte {col}: {name} nimmt {count} Wert(e), mehrere in Klammern: {name}(a, b).'
    },

    formulaEnd: {
      vars: ['col'],
      en: 'Column {col}: the formula ends too early, a value is missing.',
      de: 'Spalte {col}: Die Formel endet zu früh, ein Wert fehlt.'
    },

    complexityEmpty: {
      en: 'No curves yet. One curve per line, e.g. Mergesort: n log n',
      de: 'Noch keine Kurven. Eine Kurve pro Zeile, z. B. Mergesort: n log n'
    },

    complexityLine: {
      en: 'Not readable. Expected: name: formula, e.g. Quicksort: O(n log n)',
      de: 'Nicht lesbar. Erwartet: Name: Formel, z. B. Quicksort: O(n log n)'
    },

    plotEmpty: {
      en: 'No functions yet. One function per line, e.g. f(x) = sin x',
      de: 'Noch keine Funktionen. Eine Funktion pro Zeile, z. B. f(x) = sin x'
    },

    plotLine: {
      en: 'Not readable. Expected: f(x) = formula ["label"] or point x, y ["text"]',
      de: 'Nicht lesbar. Erwartet: f(x) = Formel ["Text"] oder point x, y ["Text"]'
    },

    plotPoint: {
      vars: ['value'],
      en: '{value} is not a number, the point is left out.',
      de: '{value} ist keine Zahl, der Punkt wird weggelassen.'
    },

    plotCycle: {
      vars: ['name'],
      en: '{name} calls itself in a circle of functions, it is left out.',
      de: '{name} ruft sich über einen Kreis von Funktionen selbst auf, sie wird weggelassen.'
    },

    plotCalls: {
      vars: ['name'],
      en: 'Uses {name}, which can not be computed, it is left out.',
      de: 'Verwendet {name}, die nicht berechnet werden kann, sie wird weggelassen.'
    },

    plotReserved: {
      vars: ['name'],
      en: '{name} is a built-in name, other formulas can not call this function.',
      de: '{name} ist ein eingebauter Name, andere Formeln können diese Funktion nicht aufrufen.'
    },

    plotTwice: {
      vars: ['name'],
      en: 'The function {name} is defined twice, both are drawn.',
      de: 'Die Funktion {name} ist zweimal definiert, beide werden gezeichnet.'
    },

    chartEmpty: {
      en: 'No values yet. One category per line, e.g. Startup: 120, 340',
      de: 'Noch keine Werte. Eine Kategorie pro Zeile, z. B. Startup: 120, 340'
    },

    chartLine: {
      en: 'Not readable. Expected: category: value, value, … or series name, name, …',
      de: 'Nicht lesbar. Erwartet: Kategorie: Wert, Wert, … oder series Name, Name, …'
    },

    chartValue: {
      vars: ['value'],
      en: '{value} is not a number, the value is left out.',
      de: '{value} ist keine Zahl, der Wert fehlt.'
    },

    chartTooMany: {
      vars: ['count'],
      en: 'More values than series ({count}), the rest is left out.',
      de: 'Mehr Werte als Reihen ({count}), der Rest fällt weg.'
    },

    chartLayer: {
      vars: ['value'],
      en: 'layer={value} is not a whole number, the series stays on layer 0.',
      de: 'layer={value} ist keine ganze Zahl, die Reihe bleibt auf Ebene 0.'
    },

    chartSeriesTwice: {
      en: 'Only the first series line counts.',
      de: 'Nur die erste series-Zeile zählt.'
    },

    chartNegative: {
      en: 'Negative values are left out in this chart type.',
      de: 'Negative Werte fallen in diesem Diagrammtyp weg.'
    },

    chartRadarAxes: {
      en: 'A radar chart needs at least 3 categories.',
      de: 'Ein Netzdiagramm braucht mindestens 3 Kategorien.'
    },

    valueTooLarge: {
      vars: ['value'],
      en: '{value} is too large (at most 10^15), the value is left out.',
      de: '{value} ist zu groß (höchstens 10^15), der Wert wird weggelassen.'
    },

    paletteColor: {
      vars: ['max'],
      en: 'color= must be a palette color from 1 to {max}.',
      de: 'color= muss eine Palettenfarbe von 1 bis {max} sein.'
    },
  },
};
