/**
 * Texts of the keyboard shortcuts: descriptions of the shortcuts (init/InitHotkeys.js, key = shortcut name),
 * key names (ShortcutManager) and the hotkeys modal (@common/HotkeysModal.js).
 * Format: see core/i18n/I18n.js
 */
export default {

  title: {
    en: 'Hotkeys',
    de: 'Tastenkürzel'
  },

  searchPlaceholder: {
    en: 'Search hotkeys…',
    de: 'Tastenkürzel suchen…'
  },

  searchLabel: {
    en: 'Search hotkeys',
    de: 'Tastenkürzel suchen'
  },

  resetAll: {
    en: 'Reset all',
    de: 'Alle zurücksetzen'
  },

  hint: {
    en: 'Click a key and press the new combination (Esc cancels). Shortcuts of a view only work there, the ones under "Everywhere" in every view.',
    de: 'Klicke auf eine Taste und drücke die neue Kombination (Esc bricht ab). Tastenkürzel einer Ansicht funktionieren nur dort, die unter „Überall“ in jeder Ansicht.'
  },

  resetAllTitle: {
    en: 'Reset all hotkeys?',
    de: 'Alle Tastenkürzel zurücksetzen?'
  },

  resetAllMessage: {
    en: 'Every shortcut gets its original key again.',
    de: 'Jedes Tastenkürzel bekommt wieder seine ursprüngliche Taste.'
  },

  reset: {
    en: 'Reset',
    de: 'Zurücksetzen'
  },

  default: {
    vars: ['combo'],
    en: 'Default: {combo}',
    de: 'Standard: {combo}'
  },

  noKeyLower: {
    en: 'no key',
    de: 'keine Taste'
  },

  sameKey: {
    vars: ['list'],
    en: 'Same key as: {list}',
    de: 'Gleiche Taste wie: {list}'
  },

  keyTitle: {
    en: 'Click and press the new keys',
    de: 'Klicken und die neuen Tasten drücken'
  },

  noKey: {
    en: 'No key',
    de: 'Keine Taste'
  },

  removeKey: {
    en: 'Remove the key',
    de: 'Die Taste entfernen'
  },

  resetToDefault: {
    en: 'Reset to default',
    de: 'Auf Standard zurücksetzen'
  },

  recording: {
    en: 'Press keys… (Esc cancels)',
    de: 'Tasten drücken… (Esc bricht ab)'
  },

  usedTitle: {
    en: 'Key already used',
    de: 'Taste bereits belegt'
  },

  usedMessageBoth: {
    vars: ['combo', 'list'],
    en: '{combo} is already used by {list}.\n\nUse it here and remove it there, or keep both (in the view of the specific shortcut only that one reacts)?',
    de: '{combo} wird bereits von {list} verwendet.\n\nHier verwenden und dort entfernen, oder beide behalten (in der Ansicht des spezifischen Tastenkürzels reagiert nur dieses)?'
  },

  usedMessage: {
    vars: ['combo', 'list'],
    en: '{combo} is already used by {list}.\n\nUse it here and remove it there?',
    de: '{combo} wird bereits von {list} verwendet.\n\nHier verwenden und dort entfernen?'
  },

  keepBoth: {
    en: 'Keep both',
    de: 'Beide behalten'
  },

  useHere: {
    en: 'Use it here',
    de: 'Hier verwenden'
  },

  useHereChangeOther: {
    en: 'Use it here, new key there',
    de: 'Hier verwenden, dort neu belegen'
  },

  contexts: {

    global: {
      en: 'Everywhere',
      de: 'Überall'
    },

    projectHub: {
      en: 'Project hub',
      de: 'Project Hub'
    },

    docEditor: {
      en: 'Doc editor',
      de: 'Doc-Editor'
    },

    tabManager: {
      en: 'Tab manager',
      de: 'Tab-Manager'
    },

    appearanceManager: {
      en: 'Appearance manager',
      de: 'Darstellungsverwaltung'
    },

    themeEditor: {
      en: 'Theme editor',
      de: 'Theme-Editor'
    },

    languageEditor: {
      en: 'Language editor',
      de: 'Spracheditor'
    },

    languageStyleEditor: {
      en: 'Language style editor',
      de: 'Sprachstil-Editor'
    },

    preferences: {
      en: 'Preferences',
      de: 'Einstellungen'
    },
  },

  // areas inside a context (sub titles of the hotkeys list, HotkeysModal.js FAMILY_ORDER)
  families: {

    general: {
      en: 'General',
      de: 'Allgemein'
    },

    Edit: {
      en: 'Edit',
      de: 'Bearbeiten'
    },

    Format: {
      en: 'Editor toolbar',
      de: 'Editor-Toolbar'
    },

    Find: {
      en: 'Find & replace',
      de: 'Suchen & Ersetzen'
    },

    View: {
      en: 'View',
      de: 'Ansicht'
    },

    Navigate: {
      en: 'Navigation',
      de: 'Navigation'
    },

    Entry: {
      en: 'Entries',
      de: 'Einträge'
    },

    Tab: {
      en: 'Tabs',
      de: 'Tabs'
    },

    ThemeEditor: {
      en: 'Tabs & preview',
      de: 'Tabs & Vorschau'
    },

    LanguageEditor: {
      en: 'Debugger',
      de: 'Debugger'
    },
  },

  keys: {

    ctrl: {
      en: 'Ctrl',
      de: 'Strg'
    },

    shift: {
      en: 'Shift',
      de: 'Umschalt'
    },

    alt: {
      en: 'Alt',
      de: 'Alt'
    },

    meta: {
      en: 'Win',
      de: 'Win'
    },

    arrowup: {
      en: 'Up',
      de: 'Oben'
    },

    arrowdown: {
      en: 'Down',
      de: 'Unten'
    },

    arrowleft: {
      en: 'Left',
      de: 'Links'
    },

    arrowright: {
      en: 'Right',
      de: 'Rechts'
    },

    escape: {
      en: 'Esc',
      de: 'Esc'
    },

    enter: {
      en: 'Enter',
      de: 'Eingabe'
    },

    backspace: {
      en: 'Backspace',
      de: 'Rücktaste'
    },

    delete: {
      en: 'Del',
      de: 'Entf'
    },

    tab: {
      en: 'Tab',
      de: 'Tab'
    },

    space: {
      en: 'Space',
      de: 'Leertaste'
    },

    plus: {
      en: '+',
      de: '+'
    },
  },

  shortcuts: {

    Save: {
      en: 'Save everything',
      de: 'Alles speichern'
    },

    closemodal: {
      en: 'Close any open modal',
      de: 'Offenes Fenster schließen'
    },

    toggleDeveloperTools: {
      en: 'Toggle developer tools',
      de: 'Entwicklertools umschalten'
    },

    Reload: {
      en: 'Reload the app',
      de: 'Die App neu laden'
    },

    ReloadAlt: {
      en: 'Reload the app, second key',
      de: 'Die App neu laden, zweite Taste'
    },

    zoomIn: {
      en: 'Zoom in',
      de: 'Vergrößern'
    },

    zoomInAlt: {
      en: 'Zoom in, second key',
      de: 'Vergrößern, zweite Taste'
    },

    zoomOut: {
      en: 'Zoom out',
      de: 'Verkleinern'
    },

    zoomReset: {
      en: 'Reset the zoom',
      de: 'Zoom zurücksetzen'
    },

    OpenPreferences: {
      en: 'Open the preferences',
      de: 'Die Einstellungen öffnen'
    },

    'Edit:undo': {
      en: 'Undo the last project change',
      de: 'Die letzte Projektänderung rückgängig machen'
    },

    'Edit:redo': {
      en: 'Redo the last undone change',
      de: 'Die zuletzt rückgängig gemachte Änderung wiederholen'
    },

    'Edit:redoAlt': {
      en: 'Redo the last undone change',
      de: 'Die zuletzt rückgängig gemachte Änderung wiederholen'
    },

    'Edit:rename': {
      en: 'Rename the selected item (entry, tab in the tab manager, state or rule in the language editor)',
      de: 'Das Ausgewählte umbenennen (Eintrag, Tab im Tab-Manager, Zustand oder Regel im Spracheditor)'
    },

    'Edit:copy': {
      en: 'Copy the selected item (entry, state or rule in the language editor, field in the theme editor)',
      de: 'Das Ausgewählte kopieren (Eintrag, Zustand oder Regel im Spracheditor, Feld im Theme-Editor)'
    },

    'Edit:cut': {
      en: 'Cut the selected entry or rule, it is moved when pasted',
      de: 'Den ausgewählten Eintrag oder die Regel ausschneiden, beim Einfügen wird verschoben'
    },

    'Edit:paste': {
      en: 'Paste after the selected entry, state or rule, or into the focused field in the theme editor',
      de: 'Hinter dem ausgewählten Eintrag, Zustand oder der Regel einfügen, im Theme-Editor in das fokussierte Feld'
    },

    SaveRecentProjects: {
      en: 'Save recent projects',
      de: 'Zuletzt geöffnete Projekte speichern'
    },

    CreateNewProject: {
      en: 'Creates a new project',
      de: 'Erstellt ein neues Projekt'
    },

    SaveOpenProject: {
      en: 'Save open project',
      de: 'Geöffnetes Projekt speichern'
    },

    ExportProject: {
      en: 'Export project',
      de: 'Projekt exportieren'
    },

    'Format:bold': {
      en: 'Bold',
      de: 'Fett'
    },

    'Format:italic': {
      en: 'Italic',
      de: 'Kursiv'
    },

    'Format:strikethrough': {
      en: 'Strikethrough',
      de: 'Durchgestrichen'
    },

    'Format:mark': {
      en: 'Mark text',
      de: 'Text markieren'
    },

    'Format:inline-code': {
      en: 'Inline code',
      de: 'Inline-Code'
    },

    'Format:code-block': {
      en: 'Code block',
      de: 'Codeblock'
    },

    'Format:link': {
      en: 'Insert link',
      de: 'Link einfügen'
    },

    'Format:h1': {
      en: 'Heading 1',
      de: 'Überschrift 1'
    },

    'Format:h2': {
      en: 'Heading 2',
      de: 'Überschrift 2'
    },

    'Format:h3': {
      en: 'Heading 3',
      de: 'Überschrift 3'
    },

    'Format:unordered-list': {
      en: 'Unordered list',
      de: 'Ungeordnete Liste'
    },

    'Format:ordered-list': {
      en: 'Ordered list',
      de: 'Nummerierte Liste'
    },

    'Format:check-mark': {
      en: 'Check mark (add / toggle)',
      de: 'Häkchen (hinzufügen / umschalten)'
    },

    'Format:blockquote': {
      en: 'Blockquote',
      de: 'Zitat'
    },

    'Format:comment': {
      en: 'Toggle comment',
      de: 'Kommentar umschalten'
    },

    'Format:ref-anchor': {
      en: 'Add a link anchor',
      de: 'Link-Anker hinzufügen'
    },

    'Format:hr': {
      en: 'Horizontal rule',
      de: 'Trennlinie'
    },

    'Format:table': {
      en: 'Insert table',
      de: 'Tabelle einfügen'
    },

    'Format:tree': {
      en: 'Insert tree',
      de: 'Baum einfügen'
    },

    'Format:diagram': {
      en: 'Insert diagram',
      de: 'Diagramm einfügen'
    },

    'Format:section': {
      en: 'Insert collapsible section',
      de: 'Einklappbaren Abschnitt einfügen'
    },

    'Format:footnote': {
      en: 'Insert footnote',
      de: 'Fußnote einfügen'
    },

    'Tab:manager': {
      en: 'Open the tab manager',
      de: 'Tab-Verwaltung öffnen'
    },

    'Tab:next': {
      en: 'Next tab',
      de: 'Nächster Tab'
    },

    'Tab:previous': {
      en: 'Previous tab',
      de: 'Vorheriger Tab'
    },

    'LanguageEditor:debugStep': {
      en: 'Debugger: next step',
      de: 'Debugger: nächster Schritt'
    },

    'LanguageEditor:debugBack': {
      en: 'Debugger: step back',
      de: 'Debugger: Schritt zurück'
    },

    'LanguageEditor:debugRunToRule': {
      en: 'Debugger: run to the next match of the selected rule',
      de: 'Debugger: bis zum nächsten Treffer der gewählten Regel'
    },

    'LanguageEditor:debugRestart': {
      en: 'Debugger: restart',
      de: 'Debugger: neu starten'
    },

    'LanguageEditor:regexNextMatch': {
      en: 'Regex editor: next match',
      de: 'Regex-Editor: nächster Treffer'
    },

    'LanguageEditor:regexPrevMatch': {
      en: 'Regex editor: previous match',
      de: 'Regex-Editor: vorheriger Treffer'
    },

    'ThemeEditor:tabNext': {
      en: 'Next settings tab',
      de: 'Nächster Einstellungs-Tab'
    },

    'ThemeEditor:tabPrevious': {
      en: 'Previous settings tab',
      de: 'Vorheriger Einstellungs-Tab'
    },

    'ThemeEditor:tabAppearance': {
      en: 'Appearance tab',
      de: 'Tab Aussehen'
    },

    'ThemeEditor:tabLayout': {
      en: 'Layout tab',
      de: 'Tab Layout'
    },

    'ThemeEditor:tabSpacing': {
      en: 'Spacing tab',
      de: 'Tab Abstände'
    },

    'ThemeEditor:tabMapping': {
      en: 'Languages tab',
      de: 'Tab Sprachen'
    },

    'ThemeEditor:previewToggle': {
      en: 'Preview: switch between showcase and open project',
      de: 'Vorschau: zwischen Beispiel und geöffnetem Projekt wechseln'
    },

    'ThemeEditor:previewShowcase': {
      en: 'Preview: showcase',
      de: 'Vorschau: Beispiel'
    },

    'ThemeEditor:previewProject': {
      en: 'Preview: open project',
      de: 'Vorschau: geöffnetes Projekt'
    },

    'Editor:wordWrapOn': {
      en: 'Word wrap on',
      de: 'Zeilenumbruch an'
    },

    'Editor:wordWrapOff': {
      en: 'Word wrap off',
      de: 'Zeilenumbruch aus'
    },

    'Editor:wordWrapToggle': {
      en: 'Word wrap on / off',
      de: 'Zeilenumbruch an / aus'
    },

    'Editor:lineNumbersOn': {
      en: 'Line numbers on',
      de: 'Zeilennummern an'
    },

    'Editor:lineNumbersOff': {
      en: 'Line numbers off',
      de: 'Zeilennummern aus'
    },

    'Editor:lineNumbersToggle': {
      en: 'Line numbers on / off',
      de: 'Zeilennummern an / aus'
    },

    'Editor:tagOverlayToggle': {
      en: 'Highlight tag sections on / off',
      de: 'Tag-Bereiche hervorheben an / aus'
    },

    'Editor:scrollLineUp': {
      en: 'Scroll the editor up by one line',
      de: 'Editor eine Zeile nach oben scrollen'
    },

    'Editor:scrollLineDown': {
      en: 'Scroll the editor down by one line',
      de: 'Editor eine Zeile nach unten scrollen'
    },

    'Editor:moveLineUp': {
      en: 'Move the line up',
      de: 'Zeile nach oben verschieben'
    },

    'Editor:moveLineDown': {
      en: 'Move the line down',
      de: 'Zeile nach unten verschieben'
    },

    'View:cycle': {
      en: 'Next view: split, editor only, preview only',
      de: 'Nächste Ansicht: geteilt, nur Editor, nur Vorschau'
    },

    'View:split': {
      en: 'Split view (editor and preview)',
      de: 'Geteilte Ansicht (Editor und Vorschau)'
    },

    'View:editor': {
      en: 'Editor only',
      de: 'Nur Editor'
    },

    'View:preview': {
      en: 'Preview only',
      de: 'Nur Vorschau'
    },

    'View:sidebarLeft': {
      en: 'Show or hide the left sidebar',
      de: 'Linke Seitenleiste anzeigen oder ausblenden'
    },

    'View:sidebarRight': {
      en: 'Show or hide the right sidebar',
      de: 'Rechte Seitenleiste anzeigen oder ausblenden'
    },

    'View:console': {
      en: 'Show or hide the console',
      de: 'Konsole anzeigen oder ausblenden'
    },

    'View:resetLayout': {
      en: 'Reset the layout (show the sidebars, default sizes)',
      de: 'Layout zurücksetzen (Seitenleisten anzeigen, Standardgrößen)'
    },

    'View:previewWrap': {
      en: 'Word wrap in the preview on / off',
      de: 'Zeilenumbruch in der Vorschau an / aus'
    },

    'View:previewWhitespace': {
      en: 'Show whitespace in the preview on / off',
      de: 'Leerzeichen in der Vorschau anzeigen an / aus'
    },

    'Navigate:back': {
      en: 'Back to the previously opened entry',
      de: 'Zurück zum zuvor geöffneten Eintrag'
    },

    'Navigate:forward': {
      en: 'Forward to the next opened entry',
      de: 'Vor zum nächsten geöffneten Eintrag'
    },

    'TabManager:previous': {
      en: 'Open the tab above',
      de: 'Den Tab darüber öffnen'
    },

    'TabManager:next': {
      en: 'Open the tab below',
      de: 'Den Tab darunter öffnen'
    },

    'TabManager:moveUp': {
      en: 'Move the open tab up',
      de: 'Den offenen Tab nach oben verschieben'
    },

    'TabManager:moveDown': {
      en: 'Move the open tab down',
      de: 'Den offenen Tab nach unten verschieben'
    },

    'TabManager:delete': {
      en: 'Delete the open tab',
      de: 'Den offenen Tab löschen'
    },

    'TabManager:deleteAlt': {
      en: 'Delete the open tab, second key',
      de: 'Den offenen Tab löschen, zweite Taste'
    },

    'TabManager:create': {
      en: 'Create a new tab',
      de: 'Einen neuen Tab erstellen'
    },

    'TabManager:done': {
      en: 'Close the tab manager (Done)',
      de: 'Den Tab-Manager schließen (Fertig)'
    },

    'Tab:new': {
      en: 'Create a new tab and open it',
      de: 'Neuen Tab erstellen und öffnen'
    },

    'Navigate:goToLine': {
      en: 'Go to a line of the open entry',
      de: 'Zu einer Zeile des offenen Eintrags springen'
    },

    'Navigate:focusEditor': {
      en: 'Focus the editor to write',
      de: 'Editor fokussieren, um zu schreiben'
    },

    'Navigate:treeUp': {
      en: 'Entry above in the tree',
      de: 'Eintrag darüber im Baum'
    },

    'Navigate:treeDown': {
      en: 'Entry below in the tree',
      de: 'Eintrag darunter im Baum'
    },

    'Navigate:treeUpAll': {
      en: 'Entry above in the tree, also in collapsed entries',
      de: 'Eintrag darüber im Baum, auch in eingeklappten Einträgen'
    },

    'Navigate:treeDownAll': {
      en: 'Entry below in the tree, also in collapsed entries',
      de: 'Eintrag darunter im Baum, auch in eingeklappten Einträgen'
    },

    'Navigate:quickOpen': {
      en: 'Quick open: search and open an entry or tab',
      de: 'Schnell öffnen: einen Eintrag oder Tab suchen und öffnen'
    },

    'Navigate:quickOpenTabs': {
      en: 'Quick open: tabs only',
      de: 'Schnell öffnen: nur Tabs'
    },

    'Navigate:quickOpenEntries': {
      en: 'Quick open: entries only',
      de: 'Schnell öffnen: nur Einträge'
    },

    'Navigate:commands': {
      en: 'Quick open: commands',
      de: 'Schnell öffnen: Befehle'
    },

    'Entry:new': {
      en: 'New entry (child of the open entry)',
      de: 'Neuer Eintrag (unter dem geöffneten Eintrag)'
    },

    'Edit:structure': {
      en: 'Edit the properties of the table or code block at the cursor',
      de: 'Eigenschaften der Tabelle oder des Codeblocks am Cursor bearbeiten'
    },

    'Edit:suggest': {
      en: 'Show the suggestions at the cursor',
      de: 'Die Vorschläge am Cursor anzeigen'
    },

    Find: {
      en: 'Find (last used scope)',
      de: 'Suchen (zuletzt gewählter Bereich)'
    },

    Replace: {
      en: 'Replace (last used scope)',
      de: 'Ersetzen (zuletzt gewählter Bereich)'
    },

    'Find:entry': {
      en: 'Find in this entry',
      de: 'In diesem Eintrag suchen'
    },

    'Find:selection': {
      en: 'Find in the selection',
      de: 'In der Auswahl suchen'
    },

    'Find:tab': {
      en: 'Find in this tab',
      de: 'In diesem Tab suchen'
    },

    'Find:all': {
      en: 'Find in all tabs',
      de: 'In allen Tabs suchen'
    },

    'Replace:entry': {
      en: 'Replace in this entry',
      de: 'In diesem Eintrag ersetzen'
    },

    'Replace:selection': {
      en: 'Replace in the selection',
      de: 'In der Auswahl ersetzen'
    },

    'Replace:tab': {
      en: 'Replace in this tab',
      de: 'In diesem Tab ersetzen'
    },

    'Replace:all': {
      en: 'Replace in all tabs',
      de: 'In allen Tabs ersetzen'
    },

    FindNext: {
      en: 'Next search match',
      de: 'Nächster Suchtreffer'
    },

    FindPrevious: {
      en: 'Previous search match',
      de: 'Vorheriger Suchtreffer'
    },

    'Find:matchCase': {
      en: 'Search: match case',
      de: 'Suche: Groß-/Kleinschreibung beachten'
    },

    'Find:wholeWord': {
      en: 'Search: match whole word',
      de: 'Suche: nur ganze Wörter'
    },

    'Find:regex': {
      en: 'Search: use regular expression',
      de: 'Suche: regulären Ausdruck verwenden'
    },

    'Find:preserveCase': {
      en: 'Replace: preserve case',
      de: 'Ersetzen: Groß-/Kleinschreibung beibehalten'
    },

    'Find:replaceAll': {
      en: 'Replace all search matches (with preview)',
      de: 'Alle Suchtreffer ersetzen (mit Vorschau)'
    },

    'Navigate:editorAppearanceToggle': {
      en: 'Switch between doc editor and appearance manager',
      de: 'Zwischen Doc-Editor und Darstellungsverwaltung wechseln'
    },

    'Navigate:docEditor': {
      en: 'Go to the doc editor',
      de: 'Zum Doc-Editor wechseln'
    },

    'Navigate:appearance': {
      en: 'Go to the appearance manager',
      de: 'Zur Darstellungsverwaltung wechseln'
    },

    'Navigate:appearanceThemes': {
      en: 'Go to the doc themes in the appearance manager',
      de: 'Zu den Doc-Themes in der Darstellungsverwaltung wechseln'
    },

    'Navigate:appearanceLanguages': {
      en: 'Go to the languages in the appearance manager',
      de: 'Zu den Sprachen in der Darstellungsverwaltung wechseln'
    },
  },
};
