/**
 * Texts of the doc editor helpers: structure edit button, inserted snippets, highlighting tooltips
 * and the suggestions of the editor input (EditorCompletions.js).
 * Format: see core/i18n/I18n.js
 */
export default {

  editProperties: {
    en: 'Edit properties',
    de: 'Eigenschaften bearbeiten'
  },

  placeCursor: {
    en: 'Place the cursor in a table, code block, list, section or [toc]',
    de: 'Setze den Cursor in eine Tabelle, einen Codeblock, eine Liste, einen Abschnitt oder [toc]'
  },

  entryChanged: {
    en: 'The entry changed, the changes were not applied',
    de: 'Der Eintrag hat sich geändert, die Änderungen wurden nicht übernommen'
  },

  missingEnd: {
    vars: ['end'],
    en: 'Missing end "{end}"',
    de: 'Fehlendes Ende „{end}“'
  },

  snippets: {

    text: {
      en: 'text',
      de: 'Text'
    },

    code: {
      en: '// code here',
      de: '// Code hier'
    },

    column: {
      vars: ['n'],
      en: 'Column {n}',
      de: 'Spalte {n}'
    },

    value: {
      en: 'Value',
      de: 'Wert'
    },

    folder: {
      en: 'folder',
      de: 'ordner'
    },

    file: {
      en: 'file.txt',
      de: 'datei.txt'
    },

    title: {
      en: 'Title',
      de: 'Titel'
    },
  },

  completions: {

    table: {

      hover: {
        en: 'Highlight under the mouse',
        de: 'Hervorhebung unter der Maus'
      },

      striped: {
        en: 'Every second row / column brighter',
        de: 'Jede zweite Zeile / Spalte heller'
      },
    },

    row: {

      hl: {
        en: 'Highlight',
        de: 'Hervorheben'
      },

      line: {
        en: 'Line below in px',
        de: 'Linie darunter in px'
      },
    },

    col: {

      hl: {
        en: 'Highlight',
        de: 'Hervorheben'
      },

      line: {
        en: 'Line to the right in px',
        de: 'Linie rechts in px'
      },

      width: {
        en: 'Width in px or %',
        de: 'Breite in px oder %'
      },

      align: {
        en: 'Text alignment',
        de: 'Textausrichtung'
      },
    },

    cell: {

      hl: {
        en: 'Highlight',
        de: 'Hervorheben'
      },

      align: {
        en: 'Text alignment',
        de: 'Textausrichtung'
      },
    },

    code: {

      copy: {
        en: 'Copy button',
        de: 'Kopieren-Button'
      },

      numbers: {
        en: 'Line numbers',
        de: 'Zeilennummern'
      },

      label: {
        en: 'Text of the language tag',
        de: 'Text der Sprach-Kennzeichnung'
      },

      indent: {
        en: 'Indent guides, spaces per level or tab (Tab key width)',
        de: 'Einrückungslinien, Leerzeichen pro Ebene oder tab (Breite der Tab-Taste)'
      },
    },

    embed: {

      width: {
        en: 'Width in px or %',
        de: 'Breite in px oder %'
      },

      height: {
        en: 'Height in px or %',
        de: 'Höhe in px oder %'
      },

      align: {
        en: 'Position as a block',
        de: 'Position als Block'
      },

      float: {
        en: 'Text flows around it',
        de: 'Text fließt drumherum'
      },

      caption: {
        en: 'Caption below it',
        de: 'Bildunterschrift darunter'
      },

      display: {
        en: 'Own block or inside the text',
        de: 'Eigener Block oder im Text'
      },

      as: {
        en: 'Shown as (type)',
        de: 'Anzeigen als (Typ)'
      },

      fit: {
        en: 'With width and height: whole image (contain) or filled (cover)',
        de: 'Mit Breite und Höhe: ganzes Bild (contain) oder gefüllt (cover)'
      },

      clip: {
        en: 'Cut-out x,y,w,h in px or %',
        de: 'Ausschnitt x,y,w,h in px oder %'
      },

      lines: {
        en: 'Lines of the excerpt, all: the whole file',
        de: 'Zeilen des Auszugs, all: die ganze Datei'
      },

      lang: {
        en: 'Syntax definition of the excerpt',
        de: 'Syntaxdefinition des Auszugs'
      },
    },

    toc: {

      depth: {
        en: 'Lowest heading level, e.g. 2 = up to ##',
        de: 'Tiefste Überschriftenebene, z. B. 2 = bis ##'
      },

      title: {
        en: 'Title above the list, e.g. title="Contents"',
        de: 'Titel über der Liste, z. B. title="Inhalt"'
      },

      style: {
        en: 'Look: card, tree, outline (numbered) or leader',
        de: 'Aussehen: card, tree, outline (nummeriert) oder leader'
      },

      numbered: {
        en: 'Numbers like 1.1 in front of the entries',
        de: 'Nummern wie 1.1 vor den Einträgen'
      },
    },

    tree: {

      collapsible: {
        en: 'Folders open / close on click',
        de: 'Ordner öffnen / schließen sich per Klick'
      },

      collapsed: {
        en: 'Start collapsed, =N: only N levels visible',
        de: 'Eingeklappt starten, =N: nur N Ebenen sichtbar'
      },
    },

    section: {

      open: {
        en: 'Start open (sections start collapsed)',
        de: 'Offen starten (Abschnitte starten eingeklappt)'
      },
    },

    list: {

      bullet: {
        en: 'Bullet style, a comma list sets it per level',
        de: 'Aufzählungszeichen, eine Komma-Liste legt sie pro Ebene fest'
      },
    },

    targets: {

      col: {
        en: 'Properties of columns, e.g. col 0,2:',
        de: 'Eigenschaften von Spalten, z. B. col 0,2:'
      },

      row: {
        en: 'Properties of rows, e.g. row 1-3:',
        de: 'Eigenschaften von Zeilen, z. B. row 1-3:'
      },

      cell: {
        en: 'Properties of cells, e.g. cell 1,2:',
        de: 'Eigenschaften von Zellen, z. B. cell 1,2:'
      },
    },

    fences: {

      diff: {
        en: 'Added / removed lines',
        de: 'Hinzugefügte / entfernte Zeilen'
      },

      diffLang: {
        en: 'Diff highlighted as a language',
        de: 'Diff, hervorgehoben als Sprache'
      },

      tree: {
        en: 'Folder structure',
        de: 'Ordnerstruktur'
      },

      diagram: {
        en: 'Diagram drawn from the text',
        de: 'Diagramm, aus dem Text gezeichnet'
      },
    },

    // after ```diagram:
    diagramTypes: {

      memory: {
        en: 'Memory layout: bar of sections with offsets',
        de: 'Speicheraufteilung: Balken aus Abschnitten mit Offsets'
      },

      sequence: {
        en: 'Calls between participants over time',
        de: 'Aufrufe zwischen Teilnehmern im Zeitverlauf'
      },

      flow: {
        en: 'Boxes and arrows, laid out automatically',
        de: 'Kästen und Pfeile, automatisch angeordnet'
      },

      scatter: {
        en: 'Points with x / y, bubbles or a matrix with 4 fields',
        de: 'Punkte mit x / y, Blasen oder eine Matrix mit 4 Feldern'
      },

      state: {
        en: 'States and transitions, laid out automatically',
        de: 'Zustände und Übergänge, automatisch angeordnet'
      },

      chart: {
        en: 'Numbers as bars, lines, pie, radar, heatmap or funnel',
        de: 'Zahlen als Balken, Linien, Kreis, Netz, Heatmap oder Trichter'
      },

      timeline: {
        en: 'Events and periods on a time axis, e.g. a roadmap',
        de: 'Ereignisse und Zeiträume auf einer Zeitachse, z. B. eine Roadmap'
      },

      gantt: {
        en: 'Project plan: tasks with dates, lengths and dependencies',
        de: 'Projektplan: Aufgaben mit Datum, Dauer und Abhängigkeiten'
      },

      tree: {
        en: 'Hierarchy by indentation: org chart, mind map or treemap',
        de: 'Hierarchie durch Einrückung: Organigramm, Mindmap oder Treemap'
      },

      sankey: {
        en: 'Amounts flowing between nodes, bands as wide as the amount',
        de: 'Mengen, die zwischen Knoten fließen, Bänder so breit wie die Menge'
      },

      er: {
        en: 'Database tables with fields and their relations',
        de: 'Datenbanktabellen mit Feldern und ihren Beziehungen'
      },

      class: {
        en: 'Classes with fields, methods, inheritance and relations',
        de: 'Klassen mit Feldern, Methoden, Vererbung und Beziehungen'
      },

      complexity: {
        en: 'Growth of runtimes like O(n log n) as curves over n',
        de: 'Wachstum von Laufzeiten wie O(n log n) als Kurven über n'
      },

      plot: {
        en: 'Mathematical functions f(x) with axes and points',
        de: 'Mathematische Funktionen f(x) mit Achsen und Punkten'
      },
    },

    // inside a ```diagram:<type> block (more texts from diagramEditor.*)
    diagramText: {

      formulaFunction: {
        en: 'Function',
        de: 'Funktion'
      },

      formulaOwnFunction: {
        en: 'Function of this diagram',
        de: 'Funktion dieses Diagramms'
      },

      formulaVariable: {
        en: 'Variable',
        de: 'Variable'
      },

      formulaConstant: {
        en: 'Constant',
        de: 'Konstante'
      },

      plotPoint: {
        en: 'Point: point x, y "text"',
        de: 'Punkt: point x, y "Text"'
      },

      erCard: {

        one: {
          en: 'Exactly one',
          de: 'Genau eins'
        },

        zeroOne: {
          en: 'None or one',
          de: 'Keins oder eins'
        },

        many: {
          en: 'Many',
          de: 'Viele'
        },

        zeroMany: {
          en: 'None or many',
          de: 'Keins oder viele'
        },

        oneMany: {
          en: 'One or many',
          de: 'Eins oder viele'
        },
      },

      erKey: {

        PK: {
          en: 'Primary key',
          de: 'Primärschlüssel'
        },

        FK: {
          en: 'Foreign key',
          de: 'Fremdschlüssel'
        },

        UK: {
          en: 'Unique',
          de: 'Eindeutig'
        },
      },

      classKind: {

        class: {
          en: 'Class',
          de: 'Klasse'
        },

        interface: {
          en: 'Interface',
          de: 'Interface'
        },

        enum: {
          en: 'Enum: one value per line',
          de: 'Enum: ein Wert pro Zeile'
        },

        abstract: {
          en: 'Abstract class',
          de: 'Abstrakte Klasse'
        },
      },

      classOp: {

        inherit: {
          en: 'inherits (triangle at the base)',
          de: 'erbt (Dreieck an der Basis)'
        },

        implement: {
          en: 'implements (dashed, triangle)',
          de: 'implementiert (gestrichelt, Dreieck)'
        },

        compose: {
          en: 'composition (filled diamond at the whole)',
          de: 'Komposition (gefüllte Raute am Ganzen)'
        },

        aggregate: {
          en: 'aggregation (hollow diamond at the whole)',
          de: 'Aggregation (leere Raute am Ganzen)'
        },

        depend: {
          en: 'dependency (arrow)',
          de: 'Abhängigkeit (Pfeil)'
        },

        use: {
          en: 'uses (dashed arrow)',
          de: 'benutzt (gestrichelter Pfeil)'
        },

        associate: {
          en: 'association (line)',
          de: 'Assoziation (Linie)'
        },

        link: {
          en: 'dashed line',
          de: 'gestrichelte Linie'
        },
      },

      // placeholders in inserted snippets
      text: {
        en: 'Text',
        de: 'Text'
      },

      name: {
        en: 'Name',
        de: 'Name'
      },

      memoryGroup: {
        en: 'Name and color of a group in the legend',
        de: 'Name und Farbe einer Gruppe in der Legende'
      },

      flowGroup: {
        en: 'Group around boxes',
        de: 'Gruppe um Kästen'
      },

      chartSeries: {
        en: 'Names of the value columns, e.g. series Release, Debug',
        de: 'Namen der Wertespalten, z. B. series Release, Debug'
      },

      scatterGroup: {
        en: 'Color and legend text of a group of points',
        de: 'Farbe und Legendentext einer Gruppe von Punkten'
      },

      timelineGroup: {
        en: 'Color and legend text of a group of events',
        de: 'Farbe und Legendentext einer Gruppe von Ereignissen'
      },

      timelineMilestone: {
        en: 'Highlights the event',
        de: 'Hebt das Ereignis hervor'
      },

      ganttSection: {
        en: 'Name of the tasks below, in their own color',
        de: 'Name der Aufgaben darunter, in eigener Farbe'
      },

      ganttMarker: {
        en: 'Vertical line at a date: marker 2027-02-01 "Text"',
        de: 'Senkrechte Linie bei einem Datum: marker 2027-02-01 "Text"'
      },

      ganttAfter: {
        en: 'Starts when these tasks end: after id, id',
        de: 'Beginnt, wenn diese Aufgaben enden: after id, id'
      },

      ganttMilestone: {
        en: 'A point in time without length (diamond)',
        de: 'Ein Zeitpunkt ohne Dauer (Raute)'
      },

      stateStart: {
        en: 'Start (before an arrow) or end (after it)',
        de: 'Start (vor einem Pfeil) oder Ende (danach)'
      },

      stateComposite: {
        en: 'State, with { } a composite state around other states',
        de: 'Zustand, mit { } ein zusammengesetzter Zustand um andere Zustände'
      },

      arrows: {

        call: {
          en: 'Call',
          de: 'Aufruf'
        },

        reply: {
          en: 'Reply (dashed)',
          de: 'Antwort (gestrichelt)'
        },

        async: {
          en: 'Async call',
          de: 'Asynchroner Aufruf'
        },

        asyncReply: {
          en: 'Async reply (dashed)',
          de: 'Asynchrone Antwort (gestrichelt)'
        },

        lost: {
          en: 'Lost call',
          de: 'Verlorener Aufruf'
        },

        lostReply: {
          en: 'Lost reply (dashed)',
          de: 'Verlorene Antwort (gestrichelt)'
        },
      },
    },

    // { ... } above a ```diagram:<type> block
    diagram: {

      caption: {
        en: 'Caption below the diagram',
        de: 'Unterschrift unter dem Diagramm'
      },

      width: {
        en: 'Width in px (default: content width)',
        de: 'Breite in px (Standard: Inhaltsbreite)'
      },

      align: {
        en: 'Position when narrower than the content',
        de: 'Position, wenn schmaler als der Inhalt'
      },

      source: {
        en: 'Also show the text, folded below',
        de: 'Text zusätzlich zeigen, eingeklappt darunter'
      },

      unit: {
        en: 'Unit of the values, e.g. B, ms or %',
        de: 'Einheit der Werte, z. B. B, ms oder %'
      },

      offsets: {
        en: 'Labels of the section borders',
        de: 'Beschriftung der Abschnittsgrenzen'
      },

      scale: {
        en: 'Steps of the time axis: day, week, month, year or auto',
        de: 'Schritte der Zeitachse: day, week, month, year oder auto'
      },

      legend: {
        en: 'Legend of the groups or series',
        de: 'Legende der Gruppen oder Reihen'
      },

      wrap: {
        en: 'New row every N units, e.g. 32',
        de: 'Neue Zeile alle N Einheiten, z. B. 32'
      },

      numbered: {
        en: 'Numbers the calls',
        de: 'Nummeriert die Aufrufe'
      },

      mirror: {
        en: 'Participants also below',
        de: 'Teilnehmer auch unten'
      },

      spacing: {
        en: 'Space between the lines or boxes in px',
        de: 'Abstand zwischen den Zeilen oder Kästen in px'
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
        en: '4 fields: "top left, top right, bottom left, bottom right"',
        de: '4 Felder: "oben links, oben rechts, unten links, unten rechts"'
      },

      'min-x': {
        en: 'Start of the x axis (default: from the values)',
        de: 'Anfang der x-Achse (Standard: aus den Werten)'
      },

      'max-x': {
        en: 'End of the x axis (default: from the values)',
        de: 'Ende der x-Achse (Standard: aus den Werten)'
      },

      'min-y': {
        en: 'Start of the y axis (default: from the values)',
        de: 'Anfang der y-Achse (Standard: aus den Werten)'
      },

      'max-y': {
        en: 'End of the y axis (default: from the values)',
        de: 'Ende der y-Achse (Standard: aus den Werten)'
      },

      labels: {
        en: 'Names next to the points',
        de: 'Namen neben den Punkten'
      },

      trend: {
        en: 'Trend line, per group',
        de: 'Trendlinie, pro Gruppe'
      },

      direction: {
        en: 'Direction of the flow',
        de: 'Richtung des Ablaufs'
      },

      edges: {
        en: 'Shape of the arrows: right angles, curves or straight',
        de: 'Form der Pfeile: rechtwinklig, geschwungen oder gerade'
      },

      type: {
        en: 'Chart type: bar, line, area, pie, radar, heatmap or funnel',
        de: 'Diagrammart: bar, line, area, pie, radar, heatmap oder funnel'
      },

      orientation: {
        en: 'Bars upwards or to the right',
        de: 'Balken nach oben oder nach rechts'
      },

      stacked: {
        en: 'Stacks the series, percent: up to 100 %',
        de: 'Stapelt die Reihen, percent: auf 100 %'
      },

      values: {
        en: 'Values at the bars, points or pieces',
        de: 'Werte an Balken, Punkten oder Stücken'
      },

      min: {
        en: 'Start of the value axis',
        de: 'Anfang der Werteachse'
      },

      max: {
        en: 'End of the value axis',
        de: 'Ende der Werteachse'
      },

      format: {
        en: 'short: 1.5k instead of 1500',
        de: 'short: 1.5k statt 1500'
      },

      grid: {
        en: 'Grid lines',
        de: 'Hilfslinien'
      },

      height: {
        en: 'Height in px',
        de: 'Höhe in px'
      },

      points: {
        en: 'Points at the values of a line',
        de: 'Punkte an den Werten einer Linie'
      },

      curve: {
        en: 'Straight or smooth lines',
        de: 'Gerade oder geschwungene Linien'
      },

      donut: {
        en: 'Ring instead of a pie, with the hole in % of the radius',
        de: 'Ring statt Kreis, Loch in % des Radius'
      },

      total: {
        en: 'Sum in the middle of the ring',
        de: 'Summe in der Mitte des Rings'
      },

      sort: {
        en: 'desc: largest piece first',
        de: 'desc: größtes Stück zuerst'
      },

      others: {
        en: 'Joins pieces below N % into one',
        de: 'Fasst Stücke unter N % zusammen'
      },

      today: {
        en: 'Line at today (alone or on) or at a date (YYYY-MM-DD)',
        de: 'Linie bei heute (allein oder on) oder bei einem Datum (JJJJ-MM-TT)'
      },

      weekends: {
        en: 'skip: lengths count only Monday to Friday, weekends shaded',
        de: 'skip: Dauern zählen nur Montag bis Freitag, Wochenenden schattiert'
      },

      progress: {
        en: 'off: hides the progress of the tasks',
        de: 'off: blendet den Fortschritt der Aufgaben aus'
      },

      layout: {
        en: 'down / right: org chart, radial: mind map, treemap: areas by size',
        de: 'down / right: Organigramm, radial: Mindmap, treemap: Flächen nach Größe'
      },

      depth: {
        en: 'Shows only the first N levels',
        de: 'Zeigt nur die ersten N Ebenen'
      },

      fields: {
        en: 'Fields of the tables: all, only keys or none',
        de: 'Felder der Tabellen: alle, nur Schlüssel oder keine'
      },

      types: {
        en: 'off: hides the types of the fields',
        de: 'off: blendet die Typen der Felder aus'
      },

      notation: {
        en: "Line ends: crow's foot or UML numbers",
        de: 'Linienenden: Krähenfuß oder UML-Zahlen'
      },

      members: {
        en: 'Members of the classes: all, only public or none',
        de: 'Mitglieder der Klassen: alle, nur öffentliche oder keine'
      },

      n: {
        en: 'Range of n, e.g. 1..64',
        de: 'Bereich von n, z. B. 1..64'
      },

      marker: {
        en: 'Vertical line with the values at this n',
        de: 'Senkrechte Linie mit den Werten bei diesem n'
      },

      axes: {
        en: 'cross: axes through zero, box: frame with the scale outside',
        de: 'cross: Achsen durch den Nullpunkt, box: Rahmen mit Skala außen'
      },

      aspect: {
        en: 'equal: one unit is as long on both axes',
        de: 'equal: eine Einheit ist auf beiden Achsen gleich lang'
      },

      // own texts of a type for a property that means something else there (diagramPropertyTextKey)
      memory: {

        scale: {
          en: 'size: width by length, equal: all the same width',
          de: 'size: Breite nach Länge, equal: alle gleich breit'
        },
      },

      timeline: {

        orientation: {
          en: 'Time to the right or downwards',
          de: 'Zeit nach rechts oder nach unten'
        },

        legend: {
          en: 'Legend of the groups',
          de: 'Legende der Gruppen'
        },
      },

      tree: {

        values: {
          en: 'Sizes in the areas of the treemap',
          de: 'Größen in den Flächen der Treemap'
        },
      },

      sankey: {

        values: {
          en: 'Amounts at the nodes, percent: share of the total',
          de: 'Mengen an den Knoten, percent: Anteil an der Summe'
        },
      },

      complexity: {

        y: {
          en: 'log: powers of ten, for very different curves',
          de: 'log: Zehnerpotenzen, für sehr verschiedene Kurven'
        },

        max: {
          en: 'Top of the y axis, default: 4 times the second steepest curve',
          de: 'Obergrenze der y-Achse, Standard: 4-mal die zweitsteilste Kurve'
        },

        labels: {
          en: 'Names at the curve ends or in a legend',
          de: 'Namen an den Kurvenenden oder in einer Legende'
        },

        unit: {
          en: 'Unit of the y axis, e.g. ops or ms',
          de: 'Einheit der y-Achse, z. B. ops oder ms'
        },
      },

      plot: {

        x: {
          en: 'Range of x, e.g. -pi..pi',
          de: 'Bereich von x, z. B. -pi..pi'
        },

        y: {
          en: 'Range of y, auto: from the curves',
          de: 'Bereich von y, auto: aus den Kurven'
        },

        legend: {
          en: 'Legend of the functions',
          de: 'Legende der Funktionen'
        },
      },
    },

    toc_block: {
      en: 'Table of contents of the headings below',
      de: 'Inhaltsverzeichnis der Überschriften darunter'
    },

    noDefinition: {
      en: 'No definition yet',
      de: 'Noch keine Definition'
    },

    callouts: {

      note: {
        en: 'Note box',
        de: 'Hinweisbox'
      },

      tip: {
        en: 'Tip box',
        de: 'Tipp-Box'
      },

      important: {
        en: 'Important box',
        de: 'Wichtig-Box'
      },

      warning: {
        en: 'Warning box',
        de: 'Warnbox'
      },

      caution: {
        en: 'Caution box',
        de: 'Vorsicht-Box'
      }
    },

    snippets: {

      link: {
        en: 'External link',
        de: 'Externer Link'
      },

      linkText: {
        en: 'text',
        de: 'Text'
      },

      refLink: {
        en: 'Reference link',
        de: 'Referenz-Link'
      },

      footnote: {
        en: 'Footnote',
        de: 'Fußnote'
      },

      comment: {
        en: 'Comment, not shown in the preview and export',
        de: 'Kommentar, wird in Vorschau und Export nicht angezeigt'
      },

      commentBlock: {
        en: 'Comment over several lines',
        de: 'Kommentar über mehrere Zeilen'
      },

      section: {
        en: 'Collapsible section, starts collapsed',
        de: 'Aufklappbarer Abschnitt, startet zugeklappt'
      },

      sectionOpen: {
        en: 'Collapsible section, starts open',
        de: 'Aufklappbarer Abschnitt, startet aufgeklappt'
      },

      sectionTitle: {
        en: 'Title',
        de: 'Titel'
      },

      checkOpen: {
        en: 'Open check mark',
        de: 'Offenes Häkchen'
      },

      checkDone: {
        en: 'Checked check mark',
        de: 'Gesetztes Häkchen'
      },

      anchor: {
        en: 'Anchor a link can point to',
        de: 'Anker, auf den ein Link zeigen kann'
      },

      anchorHeading: {
        en: 'From the heading',
        de: 'Aus der Überschrift'
      },

      anchorLink: {
        vars: ['name'],
        en: 'Link \'{name}\' points here, anchor missing',
        de: 'Link \'{name}\' zeigt hierher, Anker fehlt'
      },
    },
  },
};
