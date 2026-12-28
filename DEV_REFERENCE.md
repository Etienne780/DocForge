# DocForge - Developer Reference

Quick lookup for state keys, events, data shapes, and all exported APIs.
Written for day-to-day use during development - structural overview, not a tutorial.

---

## Table of Contents

1. [Path Aliases](#1-path-aliases)
2. [State](#2-state)
3. [Session State](#3-session-state)
4. [Events](#4-events)
5. [Data - ProjectManager](#5-data--projectmanager)
6. [Core Modules](#6-core-modules)
7. [View System](#7-view-system)
7.1 [Navbar Component & navContext](#71-navbar-component--navcontext)
8. [Component API](#8-component-api)
9. [Modal Builder](#9-modal-builder)
10. [DocTheme System](#10-doctheme-system)
11. [Syntax Definitions & Highlight Styles](#11-syntax-definitions--highlight-styles)
12. [Editor Helpers](#12-editor-helpers)
13. [Tree, Tabs & DragDrop](#13-tree-tabs--dragdrop)
14. [Markdown, HTML & Export](#14-markdown-html--export)
15. [Data Shapes](#15-data-shapes)
16. [Persistence, Envelopes & Migration](#16-persistence-envelopes--migration)
17. [Electron / IPC](#17-electron--ipc)
18. [UI Utilities](#18-ui-utilities)
19. [Validation](#19-validation)
20. [Publishing a Release](#20-publishing-a-release)

---

## 1. Path Aliases

Configured in `vite.config.js`. Use these everywhere inside `renderer/`.

| Alias | Resolves to |
|---|---|
| `@core` | `renderer/core/` |
| `@common` | `renderer/common/` |
| `@data` | `renderer/data/` |
| `@migration` | `renderer/migration/` |
| `@views` | `renderer/views/` |
| `@ui` | `renderer/ui/` |

```js
import { state }                from '@core/State.js';
import { session }              from '@core/SessionState.js';
import { eventBus }             from '@core/EventBus.js';
import { componentLoader }      from '@core/ComponentLoader.js';
import { parseMarkdownAsync }   from '@core/markdownParser/MarkdownParser.js';
import { getOpenProject }       from '@data/ProjectManager.js';
```

---

## 2. State

Persisted, app-level state.

**Import:** `import { state } from '@core/State.js'`

```js
state.get(key)        // read a value (falls back to DEFAULT_STATE[key])
state.set(key, value) // write + fires state:change and state:change:<key>
state.notify(key, {   // fire change events without writing to state
  value,              // use when you mutate a nested object directly
  previousValue
}, extension?)
state.snapshot()      // shallow copy of the entire state object
state.reset()         // resets the state to DEFAULT_STATE

// Used by the StorageManager subscriptions in init/InitStorage.js:
state.uiStateSnapshot()       / state.load(raw)                / state.uiStateReset()
state.recentProjectsSnapshot() / state.loadRecentProjects(raw) / state.resetRecentProjects()
state.projectPresetsSnapshot() / state.loadProjectPresets(raw) / state.resetProjectPresets()
state.themePresetsSnapshot()   / state.loadThemePresets(raw)   / state.resetThemePresets()
```

### State Keys

| Key | Type | Default | Persisted in | Notes |
|---|---|---|---|---|
| `isFirstLaunch` | `bool` | `true` | `state` | First launch after installation |
| `isDarkMode` | `bool` | `true` | — (runtime) | Resolved `settings.colorMode`, set only by `initColorMode()` (`@data/AppThemeManager.js`), read it for the active variant |
| `appereanceSortAction` | `string` | `'none'` | `state` | Sort mode in the Appearance Manager (`SortingActions` component) |
| `skippedUpdateVersion` | `string\|null` | `null` | `state` | Version the user chose to skip in the update modal |
| `latestKnownVersion` | `string\|null` | `null` | `state` | Newest version the auto-updater reported (also when skipped), the info modal shows it next to `APP_VERSION` if it is newer |
| `editorColors` | `Object` | `{ dark: {}, light: {} }` | `state` | Legacy: doc editor colors from before app themes. If set, `initAppThemes()` turns them into the custom theme "My editor colors", selects it and empties the key |
| `languageEditorPreviewWrap` / `languageEditorPreviewWhitespace` | `boolean` | `false` | `state` | Word wrap / whitespace markers of the language editor preview |
| `languageEditorPreviewStyles` | `object` | `{}` | `state` | Style of the language editor preview per project and language: `{ "<projectId>:<langId>": styleId }` (`getPreviewStyleId()` / `setPreviewStyleId()` in `views/languageEditor/components/helpers/LangEditorHelper.js`) |
| `assetImportInsert` | `boolean` | `false` | `state` | Last choice of "Insert at the cursor" in `ImportAssetsModal` |
| `docConsoleOpen` | `boolean` | `false` | `state` | The console of the doc editor (`DocConsole`) is open, otherwise only its bar shows |
| `docConsoleHeight` | `number` | `200` | `state` | Height (px) of the open console, kept while it is closed (`ResizeController` `stateName`) |
| `tutorialsSeen` | `object` | `{}` | `state` | `{ [viewId]: true }`: tutorials that were started once, they don't start on their own again (`@common/tutorial/TutorialManager.js`, §18) |
| `recentProjects` | `Array` | `[]` | `recentProjects` | See [RecentProject](#recentproject) |
| `projectPresets` | `Array` | `[]` | `projectPresets` | See [Project Preset](#project-preset-in-stateprojectpresets) |
| `themePresets` | `Array` | `[]` | `themePresets` | User-saved theme templates |

Keys marked `state` are in `PERSISTED_KEYS` and saved together via
`state.uiStateSnapshot()`. The others have their own `StorageManager` slot.

### Settings (`@core/Settings.js`)

The preferences and the user keys of the shortcuts, apart from the UI state: own `StorageManager` slot
`settings` (desktop `<userData>/data/settings.json`), exported as `docforge.settings.json` (FILE_FORMATS.md 3.6).

**Import:** `import { settings, getSettingDefault, getSettingNumber, NUMBER_RANGES } from '@core/Settings.js'`

```js
settings.get(key) / settings.set(key, value)   // set fires settings:change and settings:change:<key>
settings.snapshot({ withShortcuts? })          // settings envelope (slot, export), shortcuts as nested `shortcuts` envelope
getSettingDefault(key)                         // e.g. "reset to default" in the preferences
getSettingNumber(key)                          // clamped into NUMBER_RANGES (also a value set at runtime)
readSettingsData(raw) -> { values, shortcuts | null } | null   // valid values of a settings envelope
readShortcutsData(raw) / wrapShortcuts(overrides)              // shortcuts envelope (or the plain object before 3.0.0)
```

| Key | Type | Default | Notes |
|---|---|---|---|
| `colorMode` | `string` | `'system'` | `'system'` \| `'dark'` \| `'light'`, app color mode (preferences, command "App: color mode"); `'system'` follows `prefers-color-scheme` |
| `projectEditorMode` | `string` | `'split'` | `'split'` \| `'editor'` \| `'preview'` |
| `hideWebProjectLimitWarn` | `bool` | `false` | Web only: hides the warning (`confirmProjectLimit()`) when a new project would exceed `MAX_NUMBER_OF_RECENT_PROJECTS` |
| `docEditorWordWrapEnabled` | `bool` | `false` | Word wrap in the doc editor textarea |
| `docEditorLineNumbersEnabled` | `bool` | `true` | Line numbers left of the doc editor textarea (`EditorLineNumbers`), also `Editor:lineNumbersOn` / `Off` / `Toggle` (no key) |
| `docEditorTagOverlayEnabled` | `bool` | `false` | Tag overlay of the doc editor (§5 Tags), also `Editor:tagOverlayToggle` (no key) |
| `appThemeId` | `string` | `'docforge'` | Selected app theme (`@data/AppThemeManager.js`), the variant follows `isDarkMode`; an unknown id falls back to `docforge` on start |
| `colorPickerMode` | `string` | `'sv-square'` | View of every color picker: `'sv-square'` \| `'hsl-wheel'` \| `'hsl-sliders'` \| `'rgb-sliders'` (`@common/ColorPicker.js`) |
| `themePreviewHighlightAmount` | `number` | `10` | % white mixed into the hovered color in the theme editor preview (0 - 100, 0 = off) |
| `themePreviewHighlightDuration` | `number` | `1200` | ms of one pulse step of that color (200 - 2000) |
| `rememberEntryScroll` | `bool` | `true` | Doc editor: reopening an entry restores the editor / preview scroll position of its last visit (session only, `project.session.entryScroll`) |
| `historySize` | `number` | `100` | Max undo steps of the open project (10-500, `NUMBER_RANGES`), see Undo / Redo in §5 |
| `defaultTabSize` | `number` | `2` | `settings.tabSize` of new projects (1-16, `TAB_SIZE_RANGE`), Preferences -> Editor |
| `uiLanguage` | `string` | `'auto'` | UI language: `'auto'` (system language, English if not supported) or an id of `UI_LANGUAGES` (`core/i18n/Languages.js`), see I18n in §6 |
| `shortcutOverrides` | `object` | `{}` | User keys of the shortcuts: `{ "<context>:<name>": combo \| '' }` (`''` = no key), only the ones that differ from the registered combo. Applied by `shortcutManager.setOverrides()` in `InitHotkeys.js`, saved on every change |

Before 3.0.0 these keys were part of the `state` slot: `State._migrateUIState()` hands them to
`settings.adoptLegacy()` (any UI state version), `settings.finishLoad()` (`InitStorage.js`, after every slot is
loaded) uses them only if there was no `settings` slot; `removeUnknownProperties` drops them from the state.
Old `shortcutOverrides` run the `shortcuts` migration (`migrateShortcuts()` in `@migration/SettingsMigration.js`).

Files (`@data/SettingsTransfer.js`, dialogs in `@common/SettingsTransferModal.js`, buttons in Preferences ->
General / Hotkeys): `exportSettingsFile({ withShortcuts })`, `exportShortcutsFile()`, `pickSettingsFile()`,
`pickShortcutsFile()` (also takes the shortcuts of a settings file), `applySettingsData(data, { withShortcuts })`
(an unknown `appThemeId` is skipped), `applyShortcuts(overrides)` (replaces all user keys). The import asks
whether to take the shortcuts; the checkbox is greyed out if the file has none (`askChoiceWithChecks` check `disabled`).

To add a setting: key in `DEFAULT_SETTINGS` (+ `ALLOWED_VALUES` / `NUMBER_RANGES`), FILE_FORMATS.md 3.6,
an entry in `SETTINGS` of the preferences view and its texts in `core/i18n/strings/Preferences.js`.

---

## 3. Session State

Runtime-only state, never persisted.

**Import:** `import { session } from '@core/SessionState.js'`

```js
session.get(key)              // read a value
session.set(key, value)       // write + fires session:change and session:change:<key>
session.notify(key, {         // fire change events without writing
  value, previousValue
}, extension?)
session.snapshot()            // shallow copy of the entire session object
session.openProjectSnapshot() // shallow copy of just the open project
session.reset()               // resets to default
```

### Session State Keys

| Key | Type | Default | Notes |
|---|---|---|---|
| `isDev` | `bool` | `null` | Set once in `Bootstrap.js` |
| `openProject` | `Object\|null` | `null` | The single currently open [Project](#project) |
| `activeTabId` | `string\|null` | `null` | Selected tab within `openProject` |
| `activeNodeId` | `string\|null` | `null` | Selected node within the active tab |
| `collapsedNodes` | `Object` | `{}` | `{ [nodeId]: true }` - collapsed nodes in the tree |
| `appearanceManagerDisplay` | `string` | `'all'` | Filter of the Appearance Manager gallery (`APPEARANCE_DISPLAYS`: `'all'` \| `'doc'` \| `'lan'` \| `'sty'`) |
| `docThemePresets` | `Array` | `[]` | Built-in [DocThemes](#doctheme) (registered in `init/InitPresets.js`) |
| `languagePresets` | `Array` | `[]` | Built-in [SyntaxDefinitions](#syntaxdefinition) |
| `languageStylePresets` | `Array` | `[]` | Built-in [HighlightStyles](#highlightstyle) |
| `projectHubSearchQuery` | `string` | `''` | Search string on the Project Hub |
| `editorSearch` | `Object` | `{ query: '', replace: '', matchCase, wholeWord, useRegex, preserveCase: false, scope: 'entry', savedScope: 'entry' }` | Find / replace options of the doc editor (`DocFindWidget`), always set as a new object. `scope`: `'selection'` \| `'entry'` \| `'tab'` \| `'all'` of the open search, `savedScope`: last scope chosen in the dropdown (used by `Find` / `Replace`) |
| `isEditorSearchOpen` | `bool` | `false` | The find box of the doc editor is open (the option shortcuts only act then) |
| `linksSearchQuery` | `string` | `''` | Search string of the Links tab in the doc editor right sidebar (free text over name + slug, optional `name:` / `slug:` prefixes) |
| `activeView` | `string\|null` | `null` | `viewId` of the active view (set by `ViewManager`) |
| `navContext` | `Object\|null` | `null` | Breadcrumb override for sub-views, see [§7.1](#71-navbar-component--navcontext) |
| `isRightProjectEditorSidebarCollapsed` | `bool` | `false` | Doc editor right sidebar (TOC) collapsed |
| `previewTagFilter` | `{ tags: string[] }\|null` | `null` | Tag filter of the doc editor preview (`null` = everything, tags lower-cased); reset on project open / close, not saved |

### Common Patterns

```js
// Switch tab - always reset node
session.set('activeTabId', tab.id);
session.set('activeNodeId', null);

// Collapse a node in the tree
session.set('collapsedNodes', { ...session.get('collapsedNodes'), [nodeId]: true });

// Mutate the open project in place and notify listeners
notifyOpenProjectChange(project => {
  project.name = 'New Name';
}, 'name');
// Emits: session:change:openProject:name
```

---

## 4. Events

**Import:** `import { eventBus } from '@core/EventBus.js'`

```js
eventBus.emit(event, payload)  // fire an event (handler errors are caught and logged)
eventBus.on(event, handler)    // returns an unsubscribe function
eventBus.off(event, handler)   // remove specific handler
eventBus.clearEvent(event)     // remove all handlers for one event
this.subscribe(event, handler) // inside Component/BaseView - auto-cleaned on destroy
```

### State / Session Events
Emitted automatically by `state.set()` / `session.set()` / `.notify()` - never emit manually.

| Event | Payload |
|---|---|
| `state:change` | `{ key, value, previousValue }` |
| `state:change:<key>` | `{ value, previousValue }` |
| `settings:change` | `{ key, value, previousValue }` (`settings.set()`) |
| `settings:change:<key>` | `{ value, previousValue }` |
| `session:change` | `{ key, value, previousValue }` |
| `session:change:<key>` | `{ value, previousValue }` |
| `session:change:openProject:<extension>` | Fired by `notifyOpenProjectChange` / `notifyProjectChange`, e.g. `:tabs`, `:tabs:nodes`, `:tabs:nodes:name`, `:tabs:nodes:type`, `:name`, `:themes`, `:settings`, `:languages`, `:languagesStyles`, `:exportProfiles` |

`state:change` and `settings:change` also schedule a debounced autosave (800 ms) in `StorageManager`.

### Storage Events

Storage keys: `state`, `recentProjects`, `projectPresets`, `themePresets` (see `init/InitStorage.js`).
The open project is **not** a storage key and is never auto-saved: `save:request:openProject`
(Ctrl+S, Save All) calls `saveOpenProject()` (`@common/ProjectPersistence.js`, not ProjectManager: the
syntax highlight worker imports ProjectManager and must not pull in StorageManager). `save:request` saves the app state only.

| Event | Payload | Notes |
|---|---|---|
| `save:request` | - | Save every slot now (app state, not the open project) |
| `save:request:<key>` | - | Save one slot now. `save:request:openProject` saves the open project |
| `save:complete` / `save:complete:<key>` | - | Emitted by `StorageManager` |
| `reset:complete` / `reset:complete:<key>` | - | Emitted by `StorageManager` |

### Application Events

| Event | Payload | Emitted by | Received by |
|---|---|---|---|
| `editor:content-changed` | `{ markdown }` | `DocEditorArea` | `DocSidebarRight` |
| `editor:stats-updated` | `{ wordCount, charCount }` | `DocEditorArea` | `DocSidebarRight` || `editor:format` | `{ action }` (toolbar action, e.g. `'bold'`) | formatting shortcuts (`Format:<action>`, `InitHotkeys.js`, one per toolbar button; the button shows it via `data-shortcut-label`) | `DocEditorArea` (only while the input has focus) |
| `editor:insert` | `{ text }` | links tab, link modal | `DocEditorArea` (inserts at the cursor) |
| `editor:open-node` | `{ nodeId, anchor?, line? }` (anchor = element id, line = 1-based) | links tab, `DocConsole` (`line`) | `DocEditorArea` (selects the entry in any tab; `line`: cursor in that line, preview only mode switches to split) |
| `console:problems` | `{ source, nodeId, items: [{ severity, message, line? }] }` (`severity`: `'error'` \| `'warning'` \| `'info'`, line 1-based) | `@data/ProblemCheck.js`, see Console in §12 | `ConsoleManager` (replaces the problems of this source and entry, `[]` = none) |
| `console:message` | `{ severity, message, link?: { nodeId, line? } }` | anywhere | `ConsoleManager` (stays until cleared) |
| `console:change` | `{}` | `ConsoleManager` | `DocConsole`, `DocEditorArea` (marks the lines) |
| `git:statusChange` | - | `GitStatus` | `DocSidebarLeft` (marks the entries) |
| `console:open` | `{ scope?: 'entry' \| 'project' }` | `DocEditorArea` (mark of a diagram in the preview) | `DocConsole` |
| `editor:tab-step` | `{ direction: -1 \| 1 }` | `Tab:next` / `Tab:previous` (no key by default) | doc editor `DocSidebarLeft` (`_stepTab()`, wraps, like the tab selector) |
| `editor:tab-manager:open` | — | `Tab:manager` (no key by default) | doc editor `DocSidebarLeft` |
| `tabManager:step` / `tabManager:move` | `{ direction: -1 \| 1 }` | `TabManager:previous` / `next` (Up / Down), `moveUp` / `moveDown` (Alt+Up / Down); context `tabManager` | doc editor `DocSidebarLeft` (step: the tab above / below becomes the active one; move: moves the active tab; both stop at the ends) |
| `tabManager:delete` / `tabManager:done` | — | `TabManager:delete` (Delete), `deleteAlt` (Backspace), `done` (Enter); context `tabManager` | doc editor `DocSidebarLeft` (delete confirmation of the active tab, clicks Done) |
| `rename:request` | `{ context }` (shortcut context) | `Edit:rename` (F2, global; not while an `<input>` text field has the focus or a modal is open, the tab manager excepted) | doc editor `DocSidebarLeft` (`docEditor`: inline rename of the open entry, `tabManager`: `TabManager.startRename()` of the open tab), `LangSidebarLeft` (`languageEditor`: the selected state / rule) |
| `clipboard:request` | `{ action: 'copy'\|'cut'\|'paste', context }` (shortcut context) | `Edit:copy` / `Edit:cut` / `Edit:paste` (Ctrl+C / X / V, global; not while a text field has the focus, text is selected or a modal is open) | `DocSidebarLeft` (`docEditor`: the open entry), `LangSidebarLeft` (`languageEditor`: the selected state / rule, cut only rules), `ThemeSidebarLeft` (`themeEditor`: the focused field, no cut) |
| `clipboard:cut:change` | `{ cut }` (cut mark or null) | `@core/Clipboard.js` | `DocSidebarLeft`, `LangSidebarLeft` (dim the cut item) |
| `tabManager:create` | — | `TabManager:create` (Ctrl+Shift+N); context `tabManager` | doc editor `DocSidebarLeft` (`_openTabCreation()`, like the + button) |
| `editor:new-tab` | — | `Tab:new` (Ctrl+Shift+N, not while a modal is open), `tab-new` command | doc editor `DocSidebarLeft` (`_openTabCreation()`: create tab dialog, then the new tab opens) |
| `editor:tree-step` | `{ direction: -1 \| 1, all }` | `Navigate:treeUp` / `treeDown` (Alt+Up / Down, visible entries) and `Navigate:treeUpAll` / `treeDownAll` (Ctrl+Alt+Up / Down, also collapsed ones, expands them) | doc editor `DocSidebarLeft` (`findAdjacentTreeNode()` in `TreeHelper.js`) |
| `editor:focus` | — | `Navigate:focusEditor` (Ctrl+0, not while a modal is open) | doc editor `DocEditorArea` (focuses the input with its last cursor / selection, scrolled into view; preview only mode switches to split first; nothing without an open entry) |
| `editor:scroll-line` | `{ direction: -1 \| 1 }` | `Editor:scrollLineUp` / `scrollLineDown` (Ctrl+Up / Down, while the editor input has the focus or in preview only mode when no other text field / modal has it; otherwise the key stays free) | doc editor `DocEditorArea` (scrolls the input by one line, the cursor stays, the preview follows through the scroll sync; preview only mode: `docPreview.scrollByLines(direction)`, one line of the doc theme's body text) |
| `quickOpen:open` | `{ query? }` (start text, e.g. a mode prefix `#` / `@` / `>` / `:`) | `Navigate:quickOpen` (Ctrl+P), `Navigate:goToLine` (Ctrl+G, `:`), `quickOpenTabs`, `quickOpenEntries`, `Navigate:commands` (Ctrl+Shift+P), title bar search field; not while a modal is open | `initCommands()` (the app-wide `QuickOpen`, opens entries via `editor:open-node` or `navigate:docEditor` `{ open }`) |
| `editor:new-entry` | - | `Entry:new` shortcut (Ctrl+N, not while a modal is open) | doc editor `DocSidebarLeft` (create dialog with the open entry as parent, top level of the tab without one) |
| `editor:history` | `{ direction: -1 \| 1 }` | `Navigate:back` / `Navigate:forward` shortcuts (Alt+Left / Alt+Right, not while a modal is open) | `DocEditorView` -> `navigateEntryHistory()` |
| `editor:select-range` | `{ nodeId, start, end, focus? }` | `DocFindWidget`, search tab | `DocEditorArea` (opens the entry, selects the range, scrolls to it) |
| `editor:replace-content` | `{ nodeId, content }` | `DocFindWidget` (replace all) | `DocEditorArea` (replaces the open entry like typing: undo history) |
| `editor:edit-structure` | - | `Edit:structure` shortcut | `DocEditorArea` (property modal of the table / code block at the cursor) |
| `editor:find:open` | `{ scope?, replace?, keepReplace? }` | `Find` / `Replace` (no scope: `savedScope`), `Find:<scope>` / `Replace:<scope>` shortcuts | `DocFindWidget` |
| `editor:find:next` | `{ direction: 1 \| -1 }` | `FindNext` / `FindPrevious` | `DocFindWidget` (opens it when closed) |
| `editor:find:toggle` | `{ option }` (`matchCase`, `wholeWord`, `useRegex`, `preserveCase`) | `Find:<option>` shortcuts (only while open) | `DocFindWidget` |
| `editor:find:replace-all` | - | `Find:replaceAll` (only while open) | `DocFindWidget` (opens the replace preview) |
| `editor:search:results` | `{ error, groups, total, options } \| null` (null = closed) | `DocFindWidget` (after every search) | `DocSidebarRight` (search tab) |
| `editor:search:show` | - | `DocFindWidget` (tab / all tabs scope) | `DocSidebarRight` (switches to the search tab) |
| `languageEditor:select` | `{ stateId, ruleId }` (`ruleId` null = the state) | language editor parts (tree, properties) | `LanguageEditorView` (keeps the selection) |
| `languageEditor:selected` | `{ stateId, ruleId }` | `LanguageEditorView` (after a select, an undo or a delete) | `LangSidebarLeft`, `LangSidebarRight` |
| `languageEditor:focusName` | - | not emitted at the moment (the tree renames inline) | `LangSidebarRight` (focuses the name input) |
| `languageEditor:previewStyle` | `{ styleId }` | `LangHeader` (preview style changed), `LangPreviewArea` (copy of a built-in style) | `LangPreviewArea` (highlights again), `LangHeader` |
| `languageEditor:previewStats` | `{ ruleHits }` (rule id -> matches) | `LangPreviewArea` after every highlight | `LangSidebarLeft` (match count per rule), `LangSidebarRight` (debugger strip) |
| `languageEditor:debug` | `{ active, ruleId }` (rule of the current step, null for content) | `LangPreviewArea` (mode change, every step) | `LangSidebarLeft` (row `is-debug-now`), `LangSidebarRight` ("N matches" strip) |
| `languageEditor:debugRunToRule` | `{}` | `LangSidebarRight` ("Next" of the strip) | `LangPreviewArea` (debugger runs to the next match of the selected rule) |
| `languageStyleEditor:select` | Selection (`{ kind: 'type', tokenType }` \| `{ kind: 'state', stateId, tokenType }` \| `{ kind: 'rule', stateId, ruleId }` \| `{ kind: 'custom', customId }`) | style editor list | `LanguageStyleEditorView` (keeps the selection) |
| `languageStyleEditor:selected` | Selection | `LanguageStyleEditorView` (after a select, a token click, an undo or a removed entry) | `LangStyleSidebarLeft`, `LangStylePreviewArea` (marks the tokens) |
| `languageStyleEditor:tokenPicked` | `{ tokenType, stateId, ruleId, customId, text }` | `LangStylePreviewArea` (click on a token) | `LanguageStyleEditorView` (selects what colors it) |
| `languageStyleEditor:stats` | `{ typeCounts }` | `LangStylePreviewArea` (counts changed) | `LangStyleSidebarLeft` (types of the example first) |
| `languageStyleEditor:background` | `{}` | `LangStyleHeader` (theme / own color) | `LangStylePreviewArea` |
| `languageEditor:debug-step` | `{ action: 'next' | 'back' | 'run' | 'first' }` | `InitHotkeys` (F10 / Shift+F10 / F5 / Shift+F5, only while debugging) | `LangPreviewArea` |
| `regexEditor:step` | `{ direction: 1 | -1 }` | `InitHotkeys` (F3 / Shift+F3 in context `languageEditor`, only while the regex editor is open) | `RegexEditorModal` (next / previous match) |
| `regexEditor:debug-step` | `{ action: 'next' | 'back' | 'last' | 'first' }` | `InitHotkeys` (F10 / Shift+F10 / F5 / Shift+F5, the language debugger keys, while the regex editor is open) | `RegexEditorModal` -> `RegexDebugBar.action()` |
| `links:open-editor` | `{ linkId?, anchorAt?, slug? }` | editor toolbar (`{#}`) | `DocSidebarRight` (link modal) |
| `zoom:changed` | `factor` | `ElectronBridge` | `InitEvents` |
| `window:fullscreen-changed` | `isFullScreen` | `ElectronBridge` | `Titlebar` (hides the window controls) |
| `toast:show` | `{ message, type = 'success', durationMS? }` | anywhere | `Toast` |
| `export:progress` | `{ label, percent } \| null` (null: no export running) | `exportProgress` (`@core/ExportProgress.js`) | `Titlebar` (progress ring) |
| `modal:open` | `{ overlay }` | `openModal()` (`@core/ModalBuilder.js`) | `EditorAutocomplete` (closes its popover, it is in the top layer above modals) |
| `syntaxDefinitionManager:removedStyle` | `{ langId, styleIds }` | `SyntaxDefinitionManager` | `SyntaxHighlighter` |
| `themeEditor:update:display` | - | Theme editor sidebar (also the right click reset of one field: `findThemeField` / `resetThemeField` in `ThemeContentHelper.js`) | `ThemeDocPreview` (builds the preview in a hidden second iframe and swaps when it is ready, the old one stays with `createLoadingStatus`; nothing shown yet / other source or language: `createLoadingOverlay`) |
| `themeEditor:preview:language` | `{ langId \| null }` | `ThemeContentMapping` | `ThemeDocPreview` (shows the language's example code in the showcase tab, `null` restores the showcase) |
| `themeEditor:settings-tab` | `{ tab? , direction? }` (`tab`: `'appearance'` \| `'layout'` \| `'spacing'` \| `'mapping'`, else `direction` -1 / 1, wraps) | `ThemeEditor:tab*` shortcuts (`Ctrl+1`-`4`, `Ctrl+(Shift+)Tab`) | theme editor `ThemeSidebarLeft` (clicks the tab button) |
| `themeEditor:preview-source` | `{ source? }` (`'showcase'` \| `'openProject'`, without it toggles) | `ThemeEditor:preview*` shortcuts (`Ctrl+Alt+P` toggle, `Ctrl+Alt+S` / `D`) | `ThemeDocPreview` (clicks the source tab) |
| `themeEditor:preview:flash` | `{ key \| null }` | `ThemeContentAppearance` (hover over a color) | `ThemeDocPreview` (the color's CSS variable slowly pulses a bit brighter via the animated `--df-flash-amount`, mixed with white, with black for light colors (`getFlashMixColor()` in `@common/ColorFlash.js`), strength / speed from `themePreviewHighlightAmount` / `themePreviewHighlightDuration`, `getThemeColorVar()`; `null` restores it) |
| `appearanceManager:openModal:<section>` | `{ id }` (`styleList`) | Language cards | `AppearanceManagerView` |
| `appTheme:applied` | - | `applyAppTheme()` (`@data/AppThemeManager.js`), once the colors of the active app theme are in effect | `PreferencesView` (flash preview reads the app colors) |
| `appearanceManager:create` | `{ type }` (`'theme'` \| `'language'` \| `'style'`) | `openAppearanceManager({ create })` (`@common/AppearanceNav.js`), directly or via `AppearanceManagerView` after mount | `AppearanceDocThemeCards` / `AppearanceLanguageThemeCards` / `AppearanceLanguageStyleCards` (open their creation dialog; the style one asks for name and language) |
| `backupManager:change` | - | `BackupManager` | `BackupManagerModal` |
| `project:unsavedChange` | `{ project, unsaved }` (only when the flag flips) | `notifyProjectChange`, `markProjectSaved`, `setProjectVersion` | `Navbar`, `BackupManager` |
| `asset:loaded` | `{ project, assetId }` | `AssetCache` (bytes found, object URL ready) | - (builder: set the `src` of placeholders) |
| `appThemes:change` | - | `@data/AppThemeManager.js` (theme added, renamed, deleted, colors changed) | `PreferencesView` |
| `i18n:change` | `{ language }` | `initI18n()` (`settings.uiLanguage` changed and the resolved language is a different one) | `InitEvents` (loads `Titlebar` / `Navbar` again and shows the current route with `force`) |
| `preferences:show-section` | `{ section \| null }` | `openPreferences()` while the preferences are open | `PreferencesView` (scrolls to the section) |
| `history:change` | `{ project }` | `@data/ProjectHistory.js` (step recorded / merged, undo, redo, cleared) | - (for undo / redo buttons) |
| `updater:status` | `status` | `UpdateManager` | `UpdateModal` |
| `updater:progress` | `percent` (int) | `UpdateManager` | |
| `updater:ready` | `info` | `UpdateManager` | |

### Navigation Events
Handled by `ViewManager`. Routes are lazy imports in the `VIEW_ROUTES` object in
`@core/Navigation.js` - register new views there.

| Event | View | Props |
|---|---|---|
| `navigate:appLoader` | `AppLoaderView` | - |
| `navigate:projectHub` | `ProjectHubView` | - |
| `navigate:docEditor` | `DocEditorView` | `{ open? }` (`{ tabId, nodeId? }` opened instead of the first tab; one-shot, removed from the props in `mount()`) |
| `navigate:appearanceManager` | `AppearanceManagerView` | `{ create? }` (`'theme'` \| `'language'`, one-shot: removed from the props in `mount()` so undo / back do not reopen the dialog). Use `openAppearanceManager({ display?, create? })` from `@common/AppearanceNav.js`, `display` sets `session.appearanceManagerDisplay` |
| `navigate:themeEditor` | `ThemeEditorView` | `{ themeId }` |
| `navigate:languageEditor` | `LanguageEditorView` | `{ langId }` |
| `navigate:languageStyleEditor` | `LanguageStyleEditorView` | `{ project, styleId, ... }` |
| `navigate:preferences` | `PreferencesView` | `{ section? }` (use `openPreferences(section)` from `@common/PreferencesNav.js`). The view writes `scrollTop` into its props while scrolling, so a rebuild with the same route (language change) keeps the position instead of jumping to `section` |

### Modal Events

Modals are built once in `initSharedModals()` (`@core/SharedModal.js`). On `i18n:change` they are built again:
`_buildTracked()` records every `eventBus.on()` and every element appended to `<body>` during a build, the
rebuild removes them first. A builder must therefore register its events with `eventBus.on()` while it runs.

| Modal | Event | Payload | Overlay ID |
|---|---|---|---|
| `InfoModal` | `show:modal:info` | - | `application-info-modal` |
| `UpdateModal` | `show:modal:update` | `info?` | `application-update_modal` |
| `CreateProjectModal` | `show:modal:createProject` | `{ preset? }` | `application-create_project-modal` |
| `CreateTemplateModal` | `show:modal:createTemplate` | `{ project? , recentProjectId? }` | `application-create_template-modal` |
| `ChangelogModal` | `show:modal:changelog` | - | `application-changelog-modal` |
| `BackupManagerModal` | `show:modal:backupManager` | - | `application-backup_manager-modal` |
| `ProjectSettingsModal` | `show:modal:projectSettings` | `{ project }` | `application-project_settings-modal` |
| `ExportProjectModal` | `show:modal:exportProject` | `{ project }` | `application-export_project-modal` |
| `ImportProjectModal` | `show:modal:importProject` | `{ data?, filePath? }` | `application-import_project-modal` |
| `ExportDocThemeModal` | `show:modal:exportDocTheme` | `{ project, themeId }` | `application-export_doc_theme-modal` |
| `ExportLanguageModal` | `show:modal:exportLanguage` | `{ project, langId }` | `application-export_language-modal` |
| `ExportLanguageStyleModal` | `show:modal:exportLanguageStyle` | `{ project, styleId }` | `application-export_language_style-modal` |
| `ImportDocThemeModal` | `show:modal:importDocTheme` | `{ projectId?, data?, filePath? }` | `application-import_doc_theme-modal` |
| `ImportLanguageModal` | `show:modal:importLanguage` | `{ projectId?, data?, filePath? }` | `application-import_language-modal` |
| `ImportLanguageStyleModal` | `show:modal:importLanguageStyle` | `{ projectId?, langId?, data?, filePath? }` | `application-import_language_style-modal` |
| `AssetManagerModal` | `show:modal:assetManager` | `{ assetId?, onClose?({ leave }) }` (leave: an entry was opened) | `application-asset_manager-modal` |
| `ProjectStatisticsModal` | `show:modal:projectStatistics` | `{}` | `application-project_statistics-modal` |
| `ImportAssetsModal` | `show:modal:importAssets` | `{ items: AssetImportItem[], resolve({ insert } \| null) }` (items changed in place: `previewType`, `lang`) | `application-import_assets-modal` |

The theme/language/style import modals let the user pick the target project (open project + recents,
see `ProjectPersistence.js`). `projectId`/`langId` only preselect. Passing `data` (file content as string
or parsed object) skips the file picker and goes straight to the preview, e.g. for files opened via the OS.
All three are built by `buildImportEntityModal(config)` in `core/modal/import/ImportModalHelper.js` (select ->
preview -> import, toasts, show event); a modal only gives its rows, `parse`, `getName`, `renderPreview` and
`importInto(modal, state)` (returns `{ name, project }`, throws on failure, `assertImportSaved()`).
The theme/language/style export modals are built by `buildExportEntityModal(config)` in
`core/modal/export/ExportModalHelper.js` (file name + extension, show event, save dialog, toasts from
`exportModals.<entity>.*`; an empty name keeps the modal open); a modal gives `find`, `onOpen` and `buildFile`.
`buildExportCheckRowsHTML()` / `getCheckedExportItems()` for the checkbox lists. The export modals use `zIndex: 1002` so
they open above the appearance manager modals.
The create / rename / delete modals of the three appearance card lists come from
`buildAppearanceCardModals(component, config)` (`views/appearanceManager/components/helpers/AppearanceCardModals.js`):
`config` gives `validationType`, `noWhitespace`, `find`, i18n `keys`, `create(name, modal)` (false keeps it open),
`rename`, `remove`, optional `createExtraHTML` / `onCreateOpen`; returns `{ createModal, openCreate, openRename,
openDelete, destroy }`. An unchanged rename writes nothing.

The style import lists the language included in the file, all built-in languages and the target
project's languages. Each option is checked with `matchHighlightStyleToLang()`; languages that don't
match every style element are marked with a warning but can still be selected.

---

## 5. Data - ProjectManager

**Import:** `import { ... } from '@data/ProjectManager.js'`

```js
export const MAX_NUMBER_OF_RECENT_PROJECTS = 10;
```

### Creating Data

```js
generateProjectId() / generateTabId() / generateNodeId()  // -> 'project_…' / 'tab_…' / 'node_…'

createProject(name)            // -> Project (see §15)
createDefaultTab()             // -> { id, name: 'Dokumentation', nodes: [createNode('New Entry', '# New Entry\n\n')] }
createTab(tabname, project?)   // creates a tab, pushes it onto project.tabs if given
createNode(name, content = '', children = [], { type?, mergeDescendants?, tagExpression?, inheritTags?, propagateTags? } = {})  // -> Node (see §15)
createProjectSettings()        // -> { isThemePreset: true, currentThemeId: <first doc theme preset id>, formatGuide, tabSize: DEFAULT_TAB_SIZE, tags: [] }
                               //    (also the fallback when loading; only createProject() sets tabSize = state defaultTabSize)
createFormatGuideSettings()    // -> { enabled: false, preferences: '' } (project.settings.formatGuide)
createProjectSession()         // -> project.session (see §15)
createRecentProject(project)   // -> RecentProject (platform-dependent shape, see §15)
```

### Opening / Closing / Recents

```js
openProject(project, { addToRecents = true })   // sets session.openProject, emits navigate:docEditor
openProjectInEditor(project, { addToRecents })
openRecentProject(projectId)                    // async - reloads from sourcePath (desktop) or snapshot (web); a failed open keeps the entry
closeProject()                                  // emits navigate:projectHub (does not save the project)
// web: openProject() opens cloneProject(project); the recents entry keeps the saved state until saveOpenProject()
revealOpenProject() / revealRecentProject(id)   // show in OS file explorer
hasTrashableProjectSource(recentProject)        // desktop file/folder project with a sourcePath
trashRecentProjectSource(id)                    // async - moves the .dfproj file / project folder (only if it holds the config) to the OS trash
addRecentProject(project) / removeRecentProject(id) / findRecentProject(id)
getRecentProjectToDrop()                        // entry the next new project replaces, null while there is room
updateProjectLastOpenedAt(projectId, lastOpenedAt?)
getAllProjectPresets()
// -> [...built-in (builtIn: true), ...state.projectPresets (builtIn: false)]
//    each: { id, name, description, builtIn, factory: () => Project }
//    user presets: factory() unwraps preset.project (project envelope) with migrateProject
//    built-ins: PROJECT_PRESETS (core/presets/ProjectPresets.js): 'blank', 'example' (createExampleProject)
//    dev presets (core/presets/DevProjectPresets.js) are added by registerPresets() only in dev
//    (dynamic import behind import.meta.env.DEV, so not in the release build):
//    'dev-test' (DevTestProjectPreset.js): uses every feature, incl. error cases
//    'stress-test' (StressTestProjectPreset.js): seeded, generated, sizes as STRESS_* constants
await createProjectPreset(project, { name, description? })  // saves a copy (wrapStoredProject(cleanExportProject)) as user template,
                                                       // asset bytes as blobs getPresetAssetPrefix(id); factory() reads them from there
renameProjectPreset(id, name) / removeProjectPreset(id)  // remove also deletes the asset blobs
```

### Cleaning for Save / Export

```js
cleanSaveProject(project)    // strips `session` only
cleanExportProject(project)  // strips id, session, createdAt, sourcePath, sourceKind; deep-copies tabs/nodes
wrapProjectEntries(project)  // themes / languages / languagesStyles / exportProfiles each in their own envelope (stored form)
wrapStoredProject(project)   // wrapEntity('project', PROJECT_SCHEMA_VERSION, wrapProjectEntries(project))
```

Every persisted project (.dfproj, export, backups, recents, presets) is
`wrapStoredProject(cleanSaveProject(p))` / `wrapStoredProject(cleanExportProject(p))`, see §16.

### Reading Active Data

```js
getOpenProject()       // session.openProject or null
getOpenProjectTheme()  // current theme of the open project or null
getActiveTab()         // Tab or null (via session.activeTabId)
```

### Mutating Projects

```js
notifyOpenProjectChange(mutateFn, extension = null)
// mutateFn(project) mutates the open project in place, then fires
// session:change:openProject(:extension). Returns false if no project is open.
// PREFER THIS over session.set('openProject', ...) for in-place edits.

notifyProjectChange(project, mutateFn, extension = null, { trackChange = true, history = null } = {})
// Same, for a given project object. notifyOpenProjectChange takes the same options.
// Every tracked change gives project.session.version a new unique number and is an undo
// step of the open project (see Undo / Redo). Pass trackChange: false for changes the user
// didn't make (rebuildLinkUsages, lastOpenedAt), they never count as unsaved and can't be undone.
// Tracked changes set node.updatedAt of new entries and of entries whose content changed
// (not if the change set updatedAt itself, e.g. restoring a backup).
// history: { key } - changes with the same key in quick succession are one undo step
// (DocEditorArea: 'content:<nodeId>' for typing).
setProjectVersion(project, version)          // used by undo / redo, emits project:unsavedChange

// Unsaved changes: version !== savedVersion
hasUnsavedChanges(project)                   // -> boolean
markProjectSaved(project, version?)          // savedVersion = version (default: current)
cloneProject(project)                        // deep copy (cleanSaveProject) with a fresh session

setFormatGuideSettings(project, { enabled?, preferences? })  // merges into settings.formatGuide, emits :settings
setProjectTabSize(project, size)                              // settings.tabSize (normalized), emits :settings

// @common/Common.js: DEFAULT_TAB_SIZE (2), TAB_SIZE_RANGE ({ min: 1, max: 16 }), normalizeTabSize(value),
// getProjectTabSize(project) -> settings.tabSize normalized, DEFAULT_TAB_SIZE without a project.
// The tab size is used by: the Tab key in the doc editor (addTabIndenting(input, getTabSize), inserts spaces),
// --editor-tab-size on the editor container (tab width of the textarea + highlight layer, DocEditorArea
// re-renders the preview on :settings), ctx.tabSize in MarkdownParser (indent=tab, tabs in tree blocks,
// code-tab-N class on .code-block-wrapper -> --code-tab-size from buildBaseCSS(), also read by the worker css).
```

### Tabs

```js
findTab(tabID, tabs?)                       // tabs defaults to the open project's tabs
renameTabById(tabID, project, newName)      // records the old folderName in session.renamedTabIds
removeTabById(tabID, project)               // records folderName in session.deletedTabIds, fixes activeTabId
```

### Node Tree

```js
findNodeContext(nodeId, nodes, parentNode?)  // -> { node, parentNode, siblings } | null
findNode(nodeId, nodes?)                     // nodes defaults to the active tab's nodes
getNodePath(nodeId, nodes?)                  // -> [root, ..., target] | null
nodeMatchesSearch(node, query)               // name of node or any descendant
renameNodeById(nodeId, nodes, project, tabFolderName, newName)  // records session.renamedNodeIds
removeNodeById(nodeId, nodes, project?, tabFolderName?)         // records session.deletedNodeIds
moveNodeToTab(project, nodeId, targetTabId, targetParentId?, { afterNodeId? })  // with children, appended (or after afterNodeId); old files -> session.deletedNodeIds; false if into itself
cleanCopyNode(node)                          // node + children as stored, without fileName (clipboard)
flattenNodes(nodes)                          // depth-first flat array
```

### Entry History (`@data/EntryHistory.js`)

Back / forward between the entries opened in the doc editor, kept in `project.session.entryHistory`
(`{ entries: nodeId[], index, navigating }`, max 100, runtime only). `DocEditorView` records every
`activeNodeId` change and handles `editor:history`.

```js
recordEntryVisit(project, nodeId)          // drops the forward part, ignored while navigating
navigateEntryHistory(project, -1 | 1)      // opens the entry (switches the tab), skips deleted ones; -> boolean
getEntryHistoryState(project)              // -> { back, forward }
getRecentEntryIds(project)                 // -> node ids, most recent first, each once (Quick open)
```

### Node Types (`@data/NodeTypes.js`)

A node's `type` only changes how it ends up in the exported document, never the editor tree.

| `type` | Export |
|---|---|
| `page` (default) | own page, children are own pages |
| `folder` | no page, content is never exported; groups its children in the nav (click toggles) |
| `merged` | own page, children are appended as sections |

`mergeDescendants` (only used by `merged`): `embed` (default) puts every descendant on the page,
`separate` only the direct children - their children move one level up and stay own entries in the nav.
Inside a merged page a section's own type is ignored, except that a folder's content stays hidden
(only its name is shown as a heading). Section headings are shifted down by their depth
(`# ` -> `## ` ...), capped at h4 (`MAX_SECTION_HEADING_LEVEL`).

```js
NODE_TYPE / NODE_MERGE_MODE / NODE_TYPE_INFO / NODE_MERGE_MODE_INFO   // enums + UI labels
getNodeType(node) / getNodeMergeMode(node)          // normalized, defaults for missing values
resolveExportTree(nodes)   // -> { nav, pages, aliases } - what the export shows for a tab
//   nav:     [{ node, kind: 'page'|'folder', children }]
//   pages:   [{ node, sections: [{ node, depth, showContent }] }]  (first section = the page node)
//   aliases: { [nodeId]: { pageId, anchor } }  nodes without an own page -> page (+ section to scroll to)
getChildExportContext(node, context)   // context of the children ({ embedded, embedAll }), root: ROOT_EXPORT_CONTEXT
stripUnusedNodeTypeFields(node)         // drops mergeDescendants unless merged - used by cleanSaveProject/cleanExportProject and the folder config
normalizeNodeUpdatedAt(value)           // ms or ISO string -> ms | null
stripUnknownNodeUpdatedAt(node)         // drops updatedAt while it is null, for saving
getNodeExportRole(path)                // -> { type, embedded, mergedInto } for the last node of getNodePath()
```

Changes from the entry settings (type, merge mode, tag fields) are emitted as `session:change:openProject:tabs:nodes:type`.

### Tags (`@core/tags/`, `@data/TagManager.js`)

Content is marked with tag regions in the Markdown, entries with their own condition. A filter
with a set of **active tags** leaves out what doesn't match (export / preview); without active
tags (`null`) everything is shown and only the markers are removed.

```md
<!-- tag: intern -->            block region (marker alone on its line)
...
<!-- /tag -->
Text <!-- tag: beta && !intern -->inline<!-- /tag --> text
```

- Markers are HTML comments, found with the parser's comment rules: not in code, not after `\`.
- Expression: names `[A-Za-z][A-Za-z0-9_-]*` (compared lower-cased), `!`, `&&`, `||`, `( )` (precedence in that order).
- Regions nest (inner = AND of all around it) and may cross `:::` sections; a region renders no HTML.
- Invalid expression -> left out when filtering. Missing end -> runs to the end of the entry. End without region -> removed.
- A property block belongs to the element below the markers: removed together with that element.

```js
// @core/tags/TagExpression.js
parseTagExpression(text)          // -> { ast, names, error } - names lower-cased, also when invalid; error: { code, start, end }
evaluateTagExpression(ast, activeTags)  // -> boolean, false for a null ast
isValidTagName(name) / normalizeTagName(name) / toActiveTagSet(iterable)
TAG_NAME_AT_END_REGEX             // name being typed at the end of an expression (suggestions)
TAG_EXPRESSION_ERROR              // empty | invalidCharacter | missingOperand | missingOperator | missingClose | unexpectedClose
stringifyTagExpression(ast)       // text with parentheses only where needed
renameTagInExpression(text, oldName, newName)  // whole names, ignoring case, also in invalid expressions
removeTagFromExpression(text, name)  // -> { text, changed }: `a && del` -> `a`, `!del` -> ''; invalid ones stay

// @core/tags/TagFilter.js
findTagRanges(markdown)           // -> { ranges, markers, issues, propertyComments } - offsets + 0-based lines (editor, overlay, tag view)
//   range: { index, open, close, start, end, contentStart, contentEnd, expression, parsed, depth, parent }
//   marker: { type: 'open'|'close', start, end, line, block, expression?, expressionStart? }
getIncludedTagRanges(ranges, activeTags)  // -> boolean[] by range index (null = all)
getExcludedTagSpans(ranges, activeTags)   // -> [{ start, end }] outermost excluded regions, markers included (dimming, search)
applyTagFilter(markdown, activeTags = null)  // -> { text, issues, lineMap } - runs before the parser
TAG_ISSUE                         // invalidExpression | missingEnd | orphanEnd | crossesSection; issue: { code, start, end, line, error? }
                                  // crossesSection: on both markers of a region holding only one end of a ::: section (not in code / comments)
rewriteTagMarkers(markdown, rewrite)  // rewrite(expression, range) -> new text | null (removes marker + end, content stays) | undefined

// @data/TagManager.js
createTag(name, { color, description }) / generateTagId()   // 'tag_…'
normalizeTagList(tags) / normalizeTagColor(color)           // used by the migration
getProjectTags(project) / findProjectTagByName(project, name)
DEFAULT_NODE_TAG_FIELDS           // { tagExpression: '', inheritTags: true, propagateTags: true }
normalizeNodeTagFields(node)      // read the fields through this: snapshots (undo, clone) drop default values
stripDefaultNodeTagFields(node)   // used by cleanSaveProject/cleanExportProject and the folder config
hasNodeTagExpression(node)
isNodeIncluded(node, ancestors, activeTags)  // own condition && (parent's, if node.inheritTags && parent.propagateTags)
filterProjectByTags(project, activeTags)     // copy: excluded entries / text parts, markers and entry conditions removed;
                                  // a child that doesn't inherit takes its removed parent's place; null -> the project itself
renameTagInProject(project, oldName, newName) / removeTagFromProject(project, name)  // all markers + entry conditions, mutate, -> changed entries
collectUsedTagNames(project)      // lower-cased names used in markers and entry conditions (suggestions without tag list)
findNodeTagIssues(project, node)  // the same for one entry
collectTagIssues(project)         // -> [{ node, line (1-based, null: entry condition), message }]: invalid / unknown
                                  // expressions, missing / extra ends, broken ::: sections (export warnings)

// @data/ProjectManager.js
setProjectTags(project, tags, operations = [])  // one undo step: operations ({ type: 'rename', oldName, newName } |
                                  // { type: 'remove', name }) first, then settings.tags; emits :settings (+ :tabs:nodes if content changed)

// @common/TagColors.js
applyTagColors(project)           // blob stylesheet: [data-tag="<name>"] { --tag-color } for tags with own color

// @common/TagSelection.js
new TagSelection(container, { getProject, everythingHint, selectedHint, onChange })  // "Everything" / tag list switch;
                                  // getValue() / setValue(tags|null) (sorted names, null = everything), destroy()

// @common/TagExpressionInput.js
new TagExpressionInput(input, { getProject })  // tag name suggestions for a text input (SuggestPanel); destroy()
// @common/SuggestPanel.js - the suggestion list of both (popover .popup-panel.editor-suggest with .popup-rows);
// clicks keep the focus, keys stay with the caller
const panel = new SuggestPanel({ onAccept: index => … })
panel.show(items /* { label, detail? } */, anchorRect) / place(anchorRect) / move(±1) / activeIndex / hide() / destroy()
getTagCompletionItems(project)    // tag list, else used names (also the editor's suggestions)
checkTagExpression(text, project) // -> { error: string|null, unknown: string[] } - empty is valid; unknown only with a tag list
```

Entry settings (`docSidebarLeft/helpers/NodeSettingsModalHelper.js`, "⋯" menu and create dialog): type, merge mode,
tag expression with suggestions and the switches `inheritTags` / `propagateTags`. An invalid expression blocks saving,
unknown tags only warn.

Preview filter (`docEditorArea/helpers/PreviewFilterModal.js`, eye button in the editor toolbar, a `TagSelection`): sets
`session.previewTagFilter` live ("Everything" or selected tags, the tag choice stays while "Everything" is on).
`getPreviewActiveTags()` -> tags or null. DocEditorArea renders the preview with it (an excluded entry shows
only a hint), the tree dims excluded entries (`renderTree` option `activeTags`). The tree shows a tag icon (tooltip: expression, switches off) for entries with a condition, red with an
invalid expression or unknown tags (`renderTree` option `project`, refreshed on `:settings`).

Tag overlay (tag button in the editor toolbar, setting `docEditorTagOverlayEnabled`): highlights every tag region in the
color of its first tag. Text input: `EditorHighlighter` (`isTagOverlayOn`, `updateTagLayers()`). Preview:
`buildNodePreview(…, { tagOverlay: { defaultColor } })` marks the ends of the regions with private use characters
(`markTagRegions()` in `@core/tags/TagOverlay.js`), `parseMarkdownAsync` (`tagMarks`) turns them into
`[data-tag-open]` / `[data-tag-close]` spans, and `initTagOverlay()` (`PreviewRuntime.js`) draws the regions of
`data-tag-regions`. Where a mark would change the Markdown (fences, embed lines, …) the end is found by `data-line`.
Sidebar: `renderTree` option `tagOverlay` marks entries with an own or inherited condition (`getShownTagExpression(node, ancestors)`).

Tag list (project settings, `core/modal/ProjectSettingsTags.js`): works on a copy, applied on Save via
`setProjectTags`. Renaming (inline) or deleting a tag that is used in the project asks whether markers and
entry conditions change too (checkbox, default on). Default tag color: editor token `tag` (`--editor-color-tag`),
own colors via `applyTagColors()` (DocEditorArea on project / settings change). Texts: `strings/Tags.js`.

### Reference Links (`@data/LinkManager.js`)

A link is defined once in `project.links` and used in content by its slug. If the target breaks,
it is fixed once in the link instead of in every text.

| Syntax | Meaning |
|---|---|
| `[[slug]]` | link, text = the link's `name` |
| `[[slug\|Text]]` | link with custom text |
| `{#name}` | anchor: a place in an entry a link can point to (`[a-z0-9-]`, same rules as slugs) |

Code (fenced and inline) is never scanned. The parser renders working links as
`<a class="doc-ref" data-ref-node data-ref-anchor>`, broken/unknown ones as
`<span class="doc-ref doc-ref--broken" title="<reason>">`, anchors as `<span class="doc-anchor" id="a-<nodeId>-<name>">`
(`options.nodeId` of `parseMarkdownAsync`).

```js
LINK_USAGE_REGEX / LINK_ANCHOR_REGEX
slugifyLinkName(name) / isLinkSlugValid(slug) / isLinkAnchorValid(anchor)
getProjectLinks(project) / findLink(project, id) / findLinkBySlug(project, slug)
findNodeInProject(project, nodeId)        // -> { node, tab, path } | null (any tab)
findLinkUsagesInContent(content)          // -> [{ slug, text }]
findAnchorsInContent(content)             // -> ['name', ...] (duplicates included)
stripLinkSyntax(text, project?)           // plain text for search index / TOC
getLinkAnchorElementId(nodeId, anchor)    // 'a-<nodeId>-<anchor>'
getLinkStatus(project, link)              // -> { ok, reason, warning } - computed, never stored
getUnknownLinkUsages(project)             // -> [{ slug, nodes }] used slugs without a link
createLink(project, { name, slug, target }) / removeLink(project, id)
updateLink(project, id, { name?, slug?, target? }, { updateUsages })  // slug change can rewrite usages
rebuildLinkUsages(project)                // all refs (DocEditorView mount + external changes)
updateLinkUsagesForNode(project, nodeId)  // after an edit (DocEditorArea)
getBacklinks(project, nodeId)             // -> [{ nodeId, name, tabName, links }] entries using a link to nodeId ("Linked from" in the contents tab)
removeNodeIdsFromLinkRefs(project, ids)   // inside node/tab deletion (removeNodeById / removeTabById)
getLinksLostByFilter(copy, source)        // links that work in source but not in its filtered export copy
removeLinksLostByFilter(copy, source)     // copy: their uses become plain text, definitions removed, refs cleaned (JSON / folder export)
```

Changes are emitted as `session:change:openProject:links` (a slug rename with `updateUsages` as `:tabs:nodes`).
The editor preview posts `{ source: 'doc-preview', type: 'ref', nodeId, anchor }` on link clicks and accepts
`{ type: 'scroll:anchor', anchor }`; the export script opens the page via `openNode()` and scrolls to the anchor.

The `deleted*` / `renamed*` bookkeeping in `project.session` tells the folder
save which files on disk it must delete or rename. See §15.

### Export Profiles (`@data/ExportProfileManager.js`)

Saved settings of the export dialog in `project.exportProfiles` (shape: FILE_FORMATS.md §3.1). Stored as
`exportProfile` envelopes in a `.dfproj`, in folder projects as `docforge.exports.json` (`exportProfiles`
envelope, profiles inside without own envelope). Migration: `migration/ExportProfileMigration.js`
(`EXPORT_PROFILE_SCHEMA_VERSION`).

```js
createExportProfile(name, settings?)          // -> normalized profile with a new id
normalizeExportProfile(raw)                   // defaults for unknown values, tags / excludedTabIds sorted
normalizeExportOptions(raw)                   // options of all formats (includeIndex, PDF: pageSize, landscape, margins, ...)
getPdfMarginPreset(margins)                   // 'narrow' | 'normal' | 'wide' | 'custom' (PDF_MARGIN_PRESETS, mm)
resolveExportProfileTheme(project, theme)     // the profile's theme if it still exists, else null (project theme)
getExportProfiles(project) / findExportProfile(project, id)
addExportProfile(project, profile) / updateExportProfile(project, id, changes) / removeExportProfile(project, id)
                                              // tracked changes (undo), event session:change:openProject:exportProfiles
resolveExportProfileScope(project, scope)     // deleted tab / entry -> whole project, deleted tabs leave excludedTabIds
```

Export dialog: profile row at the top, an `ItemMenu` (pick, rename, duplicate, delete, "New profile" from the
current settings, renamed right away) and a save button for changes; a profile also sets the file name; "changed" hint (and `*` after the name) when the settings differ from the selected profile.
Closing the dialog (or exporting) with such changes asks to save them in the profile (`setModalCloseGuard`).
The save shortcut saves the profile there (without one: new profile), not the project (`setModalSaveHandler`). The preview filter lists the
profiles too (`ItemMenu` without actions) and takes their tags.

### Assets (`@data/AssetManager.js`)

Images and other files of a project. Entries in `project.assets` (shape: §15 Asset), Markdown links to
`assets/<name>` (`getAssetPath()`). The bytes are not in the project object:

| Where | Bytes |
|---|---|
| `session.assetData` | `Map<assetId, Blob>`, loaded or added; a `.dfproj` loads all of them on open |
| own source | file: the `.dfproj` (only in memory after open); folder: `<folder>/assets/<name>`; web: blob `assets:<projectId>:<assetId>` |
| `session.assetSources` | `AssetSource[]` read after the own source: `{ type: 'storage', prefix, keys? }` (blobs `<prefix>:<assetId>`, with `keys` (`{ assetId: key }`) `<prefix>:<key>`), `{ type: 'folder', path }`, `{ type: 'file', path }` (a .dfproj, read once) |
| `session.unsavedAssetIds` | bytes not at the own source yet: written by the next save |

```js
createAsset({ name, mime?, size?, hash?, previewType?, meta? })  // mime from the extension if empty
normalizeAsset(raw) / normalizeAssetList(list)   // migration: fills fields, drops entries without name / duplicate names
getAssetPath(asset)  // `assets/<name>` URL-encoded (encodeAssetName(): also `(` `)`), decodeAssetName(text)
buildAssetEmbed(asset, alt?)  // `![alt](assets/<name>)`, alt default: name without extension
findAsset(project, id) / findAssetByName(project, name)  // names ignore case
findAssetLinks(content)  // names linked as `](assets/<name>` or `[ref]: assets/<name>`, `<...>` / URL-decoded
rewriteAssetLinks(content, name => newName | null)  // changes those links (written URL-encoded)
toFolderAssetLinks(content) / fromFolderAssetLinks(content)  // assets/ <-> ../../assets/ in folder .md files
setAssetBlob(project, id, blob, { unsaved = true })
markAssetsUnsaved(project, ids = all) / markAssetsSaved(project, ids) / getUnsavedAssets(project)
markAssetsRemoved(project, ids)  // deleted / replaced: the next web save deletes their blobs (if still no asset)
addAssetSource(project, source) / getProjectAssetSources(project)  // sources of a project at its own location
await getAssetBlob(project, asset)     // memory -> own source -> other sources, null if missing; stays in memory
await loadAssetBlobs(project, assets?) // [{ asset, blob }], missing ones skipped with a warning
await copyAssetsToStorage(project, prefix, assets?)  // -> { written: ids, ok }
await saveWebProjectAssets(project) / deleteWebProjectAssets(projectId)
```

Saving: file -> the whole ZIP with every asset (`buildProjectFile()`), folder -> only the unsaved assets
are written, files in `assets/` that are no asset anymore are removed, web -> the unsaved assets to storage
(`saveOpenProject()` / `saveProject()`). Removing a web project from the recents deletes its blobs. A project
created from a template, imported or restored from a backup as a copy gets the place of its bytes as
`AssetSource` and all assets unsaved. Backups store the bytes of all assets (§16 Backups).

**Import** (`@data/AssetImport.js`): files dropped onto the app (`setAssetFileHandler()` of `FileImportManager`,
set by `DocEditorArea`: every file that is no DocForge file, while an entry can be edited) or pasted into the
editor (`paste` with files; screenshots `image.png` get `getPastedFileName()`: `pasted-<date>-<time>.png`)
become assets of the open project. One image is added right away and its embed goes to the cursor; several files,
one that is no image or a large one (`LARGE_ASSET_SIZE`, 50 MB: listed as a warning) open `ImportAssetsModal`, whose checkbox "Insert at the cursor" (last choice in state
`assetImportInsert`) decides whether the embeds go to the cursor, one per line (`execCommand`, text undo).
Dropped folders are refused with a message (`isFolder` of the incoming file, `webkitGetAsEntry()` in `FileDrop`).
`prepareAssetImport()`: SHA-256 (`hashBlob()`); same bytes as an asset (or an earlier file of the import) ->
that asset (`existing`), else a unique name (`getUniqueAssetName()`: `logo (2).png`), the detected type
(`detectAssetPreviewType()`, same rules as the embeds) and language (`detectAssetLanguage()`, from the extension).
The dialog shows type + syntax definition to change. `addImportedAssets()` (one
`notifyOpenProjectChange(..., 'assets')`): `previewType` only if it differs from the detected one, meta of the
type (image: `readImageSize()`, text: `{ lang }`), bytes unsaved.

```js
await importAssetFiles([{ name, blob }])   // -> { assets (new or existing), insert } | null (canceled / no project)
await prepareAssetImport(project, files) / await addImportedAssets(project, items)
findNodeAssets(project, nodes) / await rememberCopiedAssets(project, assets)
await addPastedNodeAssets(project, clipAssets, nodes)   // adds / matches by id or hash, fixes the links of the nodes
await updateAssetPreview(project, assetId, { previewType, lang })  // type override ('' = detected) + text language, rebuilds meta
```

Copied entries take their assets along: the clip holds the asset entries (`buildNodeClip(node, project)`),
the bytes stay in memory (`rememberCopiedAssets()`, last copy only, lost when the app closes). A paste in another
project adds them (same bytes: existing asset), renamed ones get their links rewritten; without bytes the link stays.
`cloneProject()` shares the asset session fields (not the cache).

**Editing** (`@data/AssetEdit.js`, used by `AssetManagerModal`: menu Edit > Assets, command `project-assets`, project
settings, embed form). Each change is one undo step; the bytes of a changed asset are loaded into memory and marked
unsaved first, so a save after undo writes them again (folder files are read by name).

```js
getAssetUsages(project)                       // Map<lower case name, [{ nodeId, name, tabName }]>
checkAssetName(project, assetId, name)        // validateName(ASSET) -> null | { code, message }
await renameAsset(project, assetId, name)     // + links in every entry ('tabs:nodes', else 'assets')
await replaceAssetFile(project, assetId, { name, blob })  // 'replaced' | 'same' | null; new id, same name and type
await deleteAssets(project, assetIds)         // links stay (card "not found")
```

Project settings of a desktop folder project: "Set up Git LFS for assets" adds the missing
`assets/*.<ext> filter=lfs diff=lfs merge=lfs -text` lines (`GIT_LFS_EXTENSIONS`: images, video, audio, pdf, zip)
to `.gitattributes` in the project folder, existing content and line endings are kept.

**AssetCache** (`@data/AssetCache.js`): loaded assets of a project as object URLs, `getAssetCache(project)`
(in `session.assetCache`, created on first use). Each asset loads once (shared promise); loads wait in a
priority queue (`ASSET_PRIORITY`: `background` < `entry` < `needed`), at most 4 run at a time, running ones
are not changed. `initAssetCache()` (bootstrap): the open project preloads all assets in the background,
the assets linked by the open entry move up (`activeNodeId`); the cache is disposed (URLs revoked) when the
open project is closed or replaced. Caches of other projects: `disposeAssetCache(project)`.
`setAssetBlob()` invalidates the asset in the cache, `forgetAssetBlob()` drops saved bytes from memory and cache
(the next read takes them from the source; false for unsaved bytes).

**Asset info** (`@data/AssetEdit.js`): `initAssetInfoSync()` (bootstrap) builds size, MIME, hash and image size of each
asset the open project loads (`asset:loaded`, `buildAssetInfoChanges()`), but only if the size differs, the hash or the image
size is missing, or the file changed (`reloadAssetFile(project, name)`: forgets the bytes, loads them again, forced). The changes
of several assets go into one `notifyOpenProjectChange(..., 'assets', { trackChange: false })` (no undo step, not unsaved; the
next save writes them). Assets `_absorbNewDiskContent()` adds before a save load in the background, too.

```js
const cache = getAssetCache(project);
cache.getUrl(id) / cache.getBlob(id)        // sync, null if not loaded
cache.isMissing(id)                         // loaded already and not found
await cache.load(id, priority = needed)     // -> { url, blob } | null; raises the priority of a queued load
cache.prioritize(ids, priority = entry) / cache.preloadAll() / cache.invalidate(id) / cache.dispose()
answerAssetRequest(event, project)          // 'assets:pending' of a preview iframe -> true if it was one (§14 Embeds)
```

### Statistics (`@data/ProjectStatistics.js`)

```js
getProjectStatistics(project)
// -> { words, entryCount, updatedAt, tabs: [{ id, name, words, updatedAt, entries: [{ id, name, depth, words, updatedAt }] }] }
// entries in tree order, words without child entries; updatedAt: newest known one, null = unknown
```

### Git status (`@data/GitStatus.js`)

Desktop, folder projects in a git repository: the tree marks entries whose saved `.md` file differs from the last
commit (`updateGitMarks()` in `TreeHelper.js`: N new, M changed, dot = changes below a collapsed entry). Read when the
project is opened, reloaded or saved and when the window gets the focus.

```js
initGitStatus()                 // bootstrap
refreshGitStatus()              // emits 'git:statusChange' if something changed
getEntryGitStatus(tab, node)    // -> 'new' | 'changed' | null
```

### Undo / Redo (`@data/ProjectHistory.js`)

Every tracked `notifyProjectChange()` of the open project is recorded: `prepareHistoryStep()` runs
before `mutateFn`, `commitHistoryStep()` after it. Nothing has to be done at the call sites.

- A step stores the project **before** the change as JSON (`cleanSaveProject`), its version and
  where the user was (`viewManager.getCurrentRoute()`, `activeTabId`, `activeNodeId`).
- Steps without a change (same JSON before / after) are dropped.
- `options.history.label` gives a step a fixed description instead of the computed one (never merged),
  e.g. `'Restore backup'`.
- Changes with the same key are merged into the last step: key from `options.history.key` within
  1500 ms of the last change (typing: `content:<nodeId>`), otherwise `auto:<extension>` within 300 ms
  (slider / color picker drags). Only the step that was just recorded can grow.
- Stored in `project.session.history` (`{ undo, redo, open, chars }`, runtime only): saving keeps it,
  opening the project again starts empty, `clearProjectHistory()` empties it.
  Max `historySize` steps (state) and about 150 M characters of JSON, the oldest are dropped.
- `version` numbers are unique (`_nextProjectVersion()`), so undoing back to the saved state shows
  "saved" again and a later change never gets a version that was saved before.

Undo: the current state goes on the redo stack, the step's state is written back with
`_reconcileObject()`: the live project object stays, nested objects with the same `id` (tabs, nodes,
themes, languages, ...) or, without an id, at the same position stay the same objects; only their
fields change. `id`, `sourcePath`, `sourceKind` and `session` are never restored. Then
`rebuildLinkUsages()` and `session:change:openProject` plus every extension the views listen to
(`tabs`, `tabs:name`, `tabs:nodes`, `tabs:nodes:name`, `tabs:nodes:type`, `links`, `themes`,
`themes:entries`, `languages`, `settings`). Redo is the same with the stored state after the step.

Folder projects: the restore adds every tab / entry it removes or moves to another file to
`deletedTabIds` / `deletedNodeIds` (key `<id>@<location>`), and removed themes / languages to
`deletedThemeIds` / `deletedLanguageIds`. Entries are only added: the explicit deletes run before
the files are written (`ElectronDocumentIOAdapter._writeFolder`), so a file the restored state
needs again is simply written new, and without the entry `_absorbNewDiskContent()` would bring a
removed file back on the next save.

Jumping to the change (`_reveal`): `describeChange(before, after)` returns a label
("Delete entry 'Setup'", "Edit text in 'Intro'", "Change theme 'Dark'", ...) and a target. Entry / tab
targets select the entry (or its parent / the tab if it no longer exists) and open the doc editor.
Changes made in the theme / language / language style editor open that editor again with
`viewManager.show(event, props, { force: true })` so its controls show the restored values (the
appearance manager if the item no longer exists); building the same view again keeps its scroll positions
(`ViewManager` captures them before and puts them back after `onLoad`, waiting up to 1.5 s for late content).
While a modal is open, `_reveal` switches no view. Each undo / redo shows a toast with the label.

```js
undoProjectChange(project?) / redoProjectChange(project?)   // -> false if nothing to do
canUndo(project?) / canRedo(project?)
getUndoLabel(project?) / getRedoLabel(project?)             // e.g. "Delete entry 'Setup'" | null
describeChange(stateBefore, stateAfter) -> { label, target }
clearProjectHistory(project?)
setHistoryRouteProvider(fn)                                 // set by ViewManager.init
replaceProjectContent(project, data)  // inside a notifyProjectChange mutateFn: whole content in place (keeps id,
                                      // location, session, objects with the same id) + folder bookkeeping
notifyProjectReplaced(project)        // after it: rebuildLinkUsages + every openProject change event
```

Zoom shortcuts (`InitHotkeys.js`, global): `zoomIn` (`Ctrl++`, combo `ctrl+plus`: the `+` key is called
`plus` in combos because `+` separates the parts), `zoomInAlt` (`Ctrl+=`), `zoomOut` (`Ctrl+-`), `zoomReset`
(no key). They call `zoomWindow(step)` (`@core/Platform.js` -> `electronAPI.zoom`); in the web version they
return false and the browser zooms. The main process handles no keys itself: `main/window/SetupAppMenu.js`
sets Electron's default menu without the zoom items, whose accelerators would react to unhandled keys,
and without the reload items, which would not ask about unsaved changes (`Ctrl+R` / `Ctrl+Shift+R`: `InitStorage.js`).

Shortcuts (`InitHotkeys.js`, global): `Edit:undo` (`Ctrl+Z`), `Edit:redo` (`Ctrl+Y`), `Edit:redoAlt`
(`Ctrl+Shift+Z`). They do nothing (browser undo) while a text field has the focus (`input` text types,
`textarea`, contenteditable) or a modal without `data-history-aware` is open. A modal with that attribute
updates itself on project changes and keeps its scroll (e.g. the language style list: the appearance manager calls
`refreshStyleListModal()`). The doc editor input stops these keys itself and uses
its text history (§12). The title bar's Edit menu (`EDIT_DROP_DOWN_ITEMS`) always undoes project
changes; its names and disabled states are functions evaluated when the menu opens.

### Search

```js
recentProjectMatchesSearch(recentProject, query)
projectPresetMatchesSearch(projectPreset, query)
```

---

## 6. Core Modules

### StorageManager

**Import:** `import { storageManager } from '@core/storage/StorageManager.js'`

```js
storageManager.init()
storageManager.subscribe(key, { save, load, reset, merge? }, {
  autoSaveOnChange = true,   // state:change triggers a debounced save of this key
  selfPersisted = false,     // save() writes itself and returns a success bool
  storageClass = 'default',  // STORAGE_CLASS (StorageAdapter.js): 'default' | 'large'
})
storageManager.unsubscribe(key)
await storageManager.saveNow(key = null)
await storageManager.loadNow(key = null)
await storageManager.reset(key = null)
await storageManager.saveOnce(key, data, options?) / loadOnce(key, options?) / clearOnce(key, options?)
// binary data, colon-separated keys like slots (e.g. 'assets:<projectId>:<hash>')
await storageManager.saveBlob(key, blob) / loadBlob(key) / deleteBlob(key)
await storageManager.deleteBlobs(prefix)   // every blob below a key segment
```

Adapters: `ElectronAdapter` (userData folder via IPC: slots `data/<key>.json`, blobs `data/<key>.bin`)
and `WebStorageAdapter` (web). `storageClass` says what a slot holds, each adapter decides what to do
with it: the web adapter puts `large` slots (as JSON strings) and all blobs into IndexedDB
(`core/storage/IndexedDb.js`, database `docforge`, stores `data` / `blobs`), everything else into
localStorage; Electron ignores it. Load / clear must get the same options as the save. A `large` slot
still in localStorage is moved to IndexedDB on its first load; without IndexedDB it stays in localStorage
and blobs are not supported. `large`: `recentProjects`, `projectPresets`, backup files (`backups:<fileId>`).
A loaded blob's `type` may be empty (Electron), callers keep the MIME type themselves.

### DocumentManager / DocumentIO

**Import:** `import { ... } from '@core/DocumentManager.js'`

```js
await openDocument(kind, directPath = null, options = {})  // kind: 'file' | 'folder' | 'both'
await saveDocument(project)
await exportProjectAsFolder(project, targetFolderPath)
await readFolderProjectData(folderPath)  // migrated project; throws NewerFileVersionError (see §16)
getSaveCapabilities(project)   // -> { canSave, canSaveAs, canSaveAsFolder }
serializeProject(project, kind)
slugify(name) / uniqueSlug(name, usedNames)  // filesystem-safe names (collision -> "Name (2)", Windows device names: CON -> "CON_")
// .dfproj (ZIP, see @core/ProjectArchive.js) and assets
await buildProjectFile(project, storedProject)   // -> Uint8Array with every asset
await readProjectFile(bytes)                     // -> { parsed: project envelope, assetFiles: Map<name, bytes> }; throws if invalid
attachProjectFileAssets(project, assetFiles, { unsaved = false })  // bytes into session.assetData, unknown files become assets
await readProjectFileAssets(filePath)            // asset files of a .dfproj on disk
await readProjectAsset(folderPath, name)         // Blob of <folder>/assets/<name>, null if missing
```

`DocumentIOAdapter` (`core/documentIO/`) is the interface that each platform implements:
`supportsLiveSave()`, `supportsFolders()`, `open(kind)`, `read(ref, kind)` (file: `Uint8Array`, folder: JSON string),
`write(ref, kind, data, { assetFiles })` (file: `Uint8Array`; folder: JSON string + asset files to write),
`readAsset(folderPath, name)`, `pickSaveTarget(kind, suggestedName)`.
There are two implementations: `ElectronDocumentIOAdapter` and `WebDocumentIOAdapter`.

### Platform

Import direction: `Platform.js` (no imports) <- `Path.js` <- `MimeTypes.js` / `PlatformFiles.js`. Keep `Platform.js`
free of imports, so every module can use it without cycles.

**`@core/Platform.js`**: detection, window and app

```js
getPlatform()          // 'win' | 'linux' | 'macOS' | 'web'
isPlatformWeb() / isPlatformMacOS() / isPlatformMatch(spec) / isDevelopment()
onAppClose(cb) / confirmAppSaveComplete() / cancelAppClose()
zoomWindow(step) / toggleDeveloperTools()
warnNotSupportedInWeb(funcName)   // console note of desktop-only calls
```

**`@core/PlatformFiles.js`**: files and dialogs

```js
watcherAPI.watchProject(project) / unwatchProject(id) / ignoreNextChange(project)
watcherAPI.ignorePathTree(project) / releasePathTree(project) / isPathIgnored(project)
watcherAPI.isWatching(id) / onFileChanged(cb) / onError(cb)   // no-ops on web
trashPath(path) / pathExists(path)   // -> Promise<boolean>, false on web
readTextFile(path)     // -> Promise<string|null>, null on web
readBinaryFile(path)   // -> Promise<Uint8Array|null>, null on web
pickImportFile(extensions, { binary = false })  // file picker + read; binary: data is a Uint8Array
getPathForFile(file)   // path of a dropped File, null on web
getPendingFiles()      // -> Promise<string[]>, files the app was started with (call once), [] on web
exportWithSaveDialog(content, fileName, extension, mimeType)   // save dialog + write -> Promise<boolean>
pickSaveTarget(fileName, extension, mimeType)   // save dialog first -> { write(content) -> Promise<boolean> } | null (cancelled);
                                                // without the File System Access API write() downloads the file
```

### FileImportManager

**Import:** `import { ... } from '@core/FileImportManager.js'`

Single entry point for files coming from outside: dropped onto the window (`FileDrop` component)
or opened via the OS (`file:open` / `getPendingFiles`, wired in `ElectronBridge` and `AppLoaderView`).
Files are queued until `startFileImports()` (after the loader) and handled one after another; the next
file waits until no modal is open.

```js
startFileImports()                 // marks the app ready, pulls the pending files, handles the queue
importFiles([{ name, path, read, readBytes }])   // path null on web, read() -> Promise<string|null>, readBytes() -> Promise<Uint8Array|null>
// .dfproj is read as bytes (show:modal:importProject gets { data: Uint8Array })
importFilePaths(paths)             // desktop: same, built from absolute paths
isImportableFile(fileName)
setAssetFileHandler(fn | null)     // fn([{ name, blob }]) -> boolean: receives the other files (assets, see §5)
```

By extension: `.dfproj` opens the project on desktop (added to recents, asks about unsaved changes first)
and shows `show:modal:importProject` with `{ data }` on web. `.dftheme` / `.dflang` / `.dflangstyle` show
their import modal with `{ projectId: open project, data, filePath }`. `.dfapptheme` is imported directly
as a new custom app theme (`importAppThemeFromText()`) and selected, with a success or error toast (no modal).
Other files go to the asset handler (not queued); without one, or if it refuses, they are unsupported.
Folders are not supported.

### AsyncRenderer

**Import:** `import { AsyncRenderer } from '@core/AsyncRenderer.js'`

Renders a list one item per animation frame (used for the language cards).

```js
const renderer = new AsyncRenderer({
  parent,                  // container element
  itemCB,                  // () => items, already filtered and sorted
  renderItemCB,            // async item => html (one root element)
  keyCB?,                  // item => stable key, enables keyed mode
  hashCB?,                 // item => value that changes when the item has to be rebuilt
  mountItemCB?,            // (element, item) => void, once per newly built element (e.g. bind listeners)
});
await renderer.render();   // reads itemCB() and renders
renderer.cancelRender() / clear() / isRendering()
```

Without `keyCB` every render rebuilds the whole list. With `keyCB` elements are cached by key and only
rebuilt when new or when `hashCB` changed; on every render they are moved into the order of `itemCB()`
and items no longer in the list are detached (they stay cached, e.g. for a cleared search).

### ResizeController

**Import:** `import { ResizeController } from '@core/ResizeController.js'`

```js
const resize = new ResizeController(containerEl, {
  direction,            // 'left' | 'right' | 'top' | 'bottom'
  initialSize,          // px number or '50%' string
  minSize, maxSize,     // px, maxSize also as () => px
  collapsedSize,        // px: dragged below the middle between collapsedSize and minSize it snaps to this size, above it to minSize
  stateName,            // state key of the size (px, while collapsed the size it opens with)
  enabled = true, visible = true, keepRatio = true, resetOnDblClick = true,
  onResizeStart, onResize, onResizeEnd,
  onCollapse,           // (collapsed)
});
resize.setCollapsed(bool) / isCollapsed()   // needs collapsedSize; opens with the last size
resize.enable() / disable() / getSize() / setSize(px) / destroy()
```

### InputManager

**Import:** `import { inputManager } from '@core/InputManager.js'`

```js
inputManager.isKeyPressed('ctrl')                              // bool
inputManager.isKeyPressed(['ctrl', 'shift'], { mode: 'any' })  // mode: 'every' (default) | 'any'
const unsub = inputManager.onKey(['ctrl', 'k'], cb)            // order-independent combo
```

Key names are lowercased, and `Control` becomes `ctrl`.

### ShortcutManager

**Import:** `import { shortcutManager } from '@core/ShortcutManager.js'`

```js
shortcutManager.register('ctrl+s', action, { context: 'global' | [...], name, description })   // action returns false -> no preventDefault()
// 'ctrl' maps to ⌘ on macOS. App shortcuts are registered in init/InitHotkeys.js.
// `name` is the stable id of a shortcut (labels, dispatch, user keys), `description` is shown in the preferences.

// user keys (preferences -> Hotkeys), stored in settings.shortcutOverrides by InitHotkeys.js
shortcutManager.setOverrides({ 'docEditor:Format:bold': 'ctrl+alt+b', 'global:Save': '' })  // also applied on register()
shortcutManager.getOverrides()                        // only the keys that differ from the registered combo
shortcutManager.setShortcutCombo(context, name, combo) // '' = no key; setKeyComb(oldCombo, newCombo, ctx) does the same by combo
shortcutManager.resetShortcut(context, name) / resetAllShortcuts()
shortcutManager.onChange(overrides => ...)            // after setShortcutCombo / resets -> returns unsubscribe
shortcutManager.findConflicts(context, combo, exceptName?)  // same context or global ones (a context shortcut hides a global one)
shortcutManager.comboFromEvent(keyboardEvent)         // 'ctrl+shift+k', '' for a modifier only
shortcutManager.formatCombo(combo)                    // 'Ctrl + Shift + K'
```

`register('', action, opts)` registers a shortcut without a default key (it does nothing until the user
sets one), e.g. `Editor:wordWrapOn` / `Off` / `Toggle` and `View:cycle` / `split` / `editor` / `preview`
of the doc editor, and `Navigate:editorAppearanceToggle` / `docEditor` / `appearance` / `appearanceThemes` / `appearanceLanguages` (doc editor, appearance manager and the
theme / language editors, only with an open project; the navbar buttons show their key in the tooltip). Entries keep `defaultCombo` (registered) next to `keyCombo` (current). Shortcuts without a key are kept
in a separate map: they never react, `getAll()` / `getAllByContext()` include them, labels show only
the base title. In one context a key can only have one shortcut (the map key is `context:combo`).

The context is usually the view (`setContext()` in `mount()`). Exception: the doc editor's tab manager modal
sets the context `tabManager` while it is open (`DocSidebarLeft._openTabManagerModal()`, restored by
`onModalClose()`), so its keys (Up / Down, Alt+Up / Down, Delete / Backspace, F2, Enter, Ctrl+Shift+N) don't collide with the
doc editor ones. They only react while it is the only open modal. Its list (`.tab-manager-list`, `tabindex=-1`)
takes the focus on open and after the rename / delete / create dialogs close (`_focusTabManager()`), so the editor
input behind it (focused again by the command bar) or a hidden dialog input never gets the keys.

Never write a combo into the UI by hand - shortcuts are meant to become customizable. Mark the
element instead; `ShortcutManager` binds it via the DOM observer and updates it when the combo changes:

```html
<span data-shortcut-label="SaveOpenProject" data-shortcut-context="docEditor"></span>  <!-- textContent = combo -->
<button data-shortcut-label="Format:bold" data-shortcut-context="docEditor"
  data-shortcut-target="title" data-shortcut-title="Bold">B</button>                     <!-- title = "Bold (Ctrl + B)" -->
```

### Clipboard (`@core/Clipboard.js`, `@data/ClipboardData.js`)

Copy / cut / paste of entries (doc editor sidebar), language states / rules (language editor) and theme
values (theme editor), with the right click menus and `Edit:copy` / `Edit:cut` / `Edit:paste`
(`clipboard:request`). Uses the system clipboard, two formats at once:

- `text/plain`: Markdown of the entry with its children (headings like a merged page), the rule / state as
  JSON, the theme value. Plain text pasted into the tree becomes a new entry (named after its first heading),
  into a theme field if it fits (any CSS color is stored as hex).
- `web application/x-docforge+json`: `{ kind: 'clipboard', storageVersion: CLIPBOARD_SCHEMA_VERSION, data: { type, token, payload }, appVersion }`.
  The payload keeps the item in the envelope of its own type, migrated on paste like a file:
  `nodes` -> `{ project }` (a `project` envelope with `tabs[0].nodes` and the `assets` they link to), `syntaxRule` / `syntaxState` ->
  `{ language, stateId, ruleId }` (a `language` envelope, the other states only as stubs for the
  reference matching), `themeValue` -> `{ theme, key, type }`. A newer envelope (also nested) is not pasted,
  the toast names `appVersion`. Where the custom format can't be read (some browsers), the last written
  item is used again if the plain text still matches.

Cut only marks the item (dimmed, `clipboard:cut:change`). A paste in the same scope moves it and ends the
cut (entries: same project, `moveNodeToTab`, links stay; rules: same language, `moveSyntaxStateRule`);
anywhere else, or after the item was removed, it is pasted as a copy. Copies get new ids.

```js
writeClipboard(type, payload, text, { cut: { ids, scope } | null }) // -> Promise<boolean>
readClipboard()   // -> { type, payload, cut } | { newer, appVersion } | { text } | null
peekClipboard()   // for menus: readClipboard(), undefined in the web version (reading may ask for permission)
getCutMark(type) / clearCutMark()
CLIPBOARD_TYPE    // NODES, SYNTAX_RULE, SYNTAX_STATE, THEME_VALUE

// @data/ClipboardData.js
buildNodeClip(node, project?) / readNodeClip(payload) / readNodeClipAssets(payload) / nodeFromText(text)
buildSyntaxClip(def, stateId, ruleId?) / readSyntaxClip(payload)   // -> { sourceDef, state, rule }
buildThemeValueClip(theme, key) / readThemeValueClip(payload) / themeValueFromText(key, text)
```

### Preferences (`views/preferences/PreferencesView.js`)

Own view (`navigate:preferences`, `Ctrl+,` = `OpenPreferences`, File -> Preferences submenu with one
entry per section, a click on "Preferences" itself opens all: `MENU_GROUPS` in `Titlebar.js`, groups with an `action` in `MenuManager`). `@common/PreferencesNav.js`: `PREFERENCE_SECTIONS` (`general`, `editor`,
`app-theme`, `theme-editor`, `hotkeys`) and `openPreferences(section?)` (only scrolls if already open,
`'hotkeys'` opens the hotkeys modal).
Layout: section list on the left (follows the scroll position), back button (`getPreviousRoute()`,
hub if none) and a search field (filters rows and hides empty sections) above the scrolling list.
Shortcut context `preferences`.

- Simple settings are entries of `SETTINGS` in the view: `{ section, key, type: toggle | select | number | range,
  options?, unit? | unitKey?, step?, web?, apply? }`, one key of `@core/Settings.js` each. Texts come from
  `preferences.settings.<key>.label` / `.description` / `.options.<value>` (I18n in §6); `options` is a list of values or a
  function returning `[value, label]` pairs (language select), `unitKey` reads `preferences.units.<unitKey>`. Every change is
  saved right away; the right click menu ("Reset to default", disabled when unchanged) sets `getSettingDefault(key)`
  (`Settings.js`). Numbers use `NUMBER_RANGES`. Changes made elsewhere update the rows (`settings:change`).
  General ends with the settings file row (Import / Export, see Settings in §2).
- Theme editor: below the settings a small sample (`_renderFlashPreview()`): the clicked color (background first)
  keeps pulsing with the current strength / speed while the values change (like `ThemeDocPreview`, animated
  `--pref-flash-amount`), hovering another color pulses that one for a moment. It is rebuilt when the app theme or mode changes.
- App theme: theme select (built-in / custom), Edit (built-in: "Show") colors, Duplicate, Rename,
  Delete, Import, Export; see App themes below.
- Hotkeys: a row with the number of changed shortcuts and "Edit hotkeys…" (plus the shortcut file row: Import /
  Export `docforge.shortcuts.json`), which opens
  `openHotkeysModal()` from `@common/HotkeysModal.js` (also File -> Preferences -> Hotkeys, as
  `openPreferences('hotkeys')` opens the modal over the current view). The modal lists the shortcuts
  grouped by context (`CONTEXT_ORDER`), inside by area with a sub title: the name family before ':'
  (`FAMILY_ORDER`, `FAMILY_ALIASES` joins e.g. `Replace` / `FindNext` into `Find`, names without ':' are
  `general`; labels `hotkeys.families.<family>`), then registration order (`entry.order`). Search: split at
  spaces and '+', every word must match in any order (single characters only as a whole word, e.g. the key
  T); it searches descriptions, area and context in all UI languages, the name and the keys (name, labels in
  all languages like Ctrl / Strg, `KEY_SEARCH_ALIASES`). Click records the next key combination (window
  keydown in capture, nothing else reacts, also not Esc closing the modal; Esc or a click elsewhere
  cancels). A key that is already used asks: take it from the other shortcut(s), keep both (only for
  other contexts) or cancel. Rows show the default if changed and other shortcuts with the same key.
  Styles `.hotkeys__*` in main.global.css.

To add a setting: see Settings in §2.

### App themes (`@data/AppThemeManager.js`)

Colors of the app UI (not the doc themes of a project). A theme:
`{ id, name, builtIn?, baseId?, colors: { dark: { '<css var without -->': value }, light: { ... } } }`.

- Built-in themes: `@core/presets/AppThemePresets.js` (`DocForge`, `High contrast`, `Soft`, `Solarized`, `Nord`, `Gruvbox`, `Catppuccin`).
  DocForge has no colors of its own: its values are the `[data-theme]` blocks of `main.global.css`. Any color a
  theme doesn't have falls back to its `baseId` theme, then to DocForge (read from the hidden
  `.app-theme-probe` element with `data-theme="<mode>"`).
- `applyAppTheme()` sets the colors of the active theme (`settings.appThemeId`) and variant (`state.isDarkMode`)
  as CSS variables in a blob stylesheet (`:root:root { --name: value }`, above the main.global.css blocks
  whatever the order; `setStyleSheet('app-theme-colors', css)` from `@core/ScopedCss.js`, no inline styles on
  `<html>`); for DocForge the sheet is removed. Values that could end the rule (`; { } < > \` and comments) are
  skipped. The sheet loads async: `applyAppTheme()` returns a promise and emits `appTheme:applied` when the
  colors are in effect, read app colors with `getComputedStyle` only after that (e.g. the flash preview in
  the preferences). Runs on start (`initAppThemes()` in `Bootstrap.js`), on `settings:change:appThemeId`
  / `isDarkMode` and after a color of the active theme changed.
- Color mode: `initColorMode()` (Bootstrap, before `initAppThemes()`) resolves `settings.colorMode` (`COLOR_MODES`:
  `'system'` \| `'dark'` \| `'light'`) into `state.isDarkMode` and `<html data-theme>`, again on
  `settings:change:colorMode` and, for `'system'`, when the OS setting changes. Change it with `setColorMode(mode)`,
  never set `isDarkMode` directly.
- `APP_THEME_GROUPS`: the editable colors, grouped (backgrounds, text, accent, borders, danger, links and
  code, scrollbars, color picker, doc editor highlighting = `--editor-color-<token>`). A new app color
  must be added to the main.global.css blocks **and** to a group, otherwise themes can't change it.
- Built-in themes are read-only. `duplicateAppTheme(id, name)` copies every color of both variants
  (`baseId` = the built-in theme, used by "reset"). Custom themes: `setAppThemeColor(id, mode, var, value | null)`
  (null = base value), `copyAppThemeColors(targetId, targetMode, sourceId, sourceMode, vars)`,
  `renameAppTheme()`, `deleteAppTheme()` (the active one falls back to its base theme).
- Storage: desktop = one file per custom theme `<userData>/app-themes/<id>.dfapptheme`
  (`wrapEntity('appTheme', APP_THEME_SCHEMA_VERSION, theme)`, written 400 ms after the last change,
  loaded by `initAppThemes()`); web = only in memory for the session.
- Files: `exportAppTheme(id)` writes all colors of both variants (also of a built-in theme),
  `importAppTheme()` / `importAppThemeFromText(text)` add it as a new custom theme (new id, unique name,
  `migrateAppTheme()` in `@migration/AppThemeMigration.js`). Dropped / OS-opened `.dfapptheme` files are
  imported and selected (`FileImportManager`).

```js
getAppThemes() / getAppTheme(id) / getActiveAppTheme() / setActiveAppTheme(id) / isAppThemeBuiltIn(id)
getAppThemeColor(themeOrId, mode, var)      // with fallbacks
getAppThemeBaseColor(themeOrId, mode, var)  // value "reset" sets
getDefaultAppThemeColor(mode, var)          // DocForge value from main.global.css
getCurrentMode()                            // 'dark' | 'light'
```

`@common/AppThemeModal.js`: `openAppThemeColorsModal(themeId)` (all colors of a theme for the dark or
light variant, search, swatches with the color picker; a built-in theme shows a notice and every change
offers a copy first), `openCopyColorsModal(targetId, mode)` (pick a source theme + variant, check whole
groups and uncheck single colors, current -> new preview) and `askAppThemeName()`. The CSS variable
names of the colors are shown and searchable only in development (`isDevelopment()`). Both modals use
`.modal--fixed` (fixed height, the list scrolls).

### I18n (`core/i18n/`)

Texts of the app UI in English and German. **Import:** `import { t } from '@core/i18n/I18n.js'`

```js
t(key, vars?)              // text in the current language, e.g. t('preferences.hotkeys.changed', { count: 3 })
                           // missing text -> English, missing entry -> the key (dev: console warning)
translateTemplate(html)    // replaces {{t:key}} (escaped), used by BaseView and ComponentLoader
getUiLanguage()            // 'en' | 'de'
resolveUiLanguage(setting) // 'auto' -> first supported navigator.languages entry, else 'en'
getStringEntry(key) / hasString(key)
initI18n(settings)         // Bootstrap, after the storage is loaded; follows settings.uiLanguage, sets <html lang>
```

`I18n.js` only imports `EventBus`, the strings and `Languages.js` (no `State`, `Platform`, `Common`): almost every
module uses `t()`, also the ones the syntax highlight worker loads, so `initI18n()` gets `state` passed in.

- `Languages.js`: `UI_LANGUAGES` (`{ id, name }`, name in its own language), `UI_LANGUAGE_IDS`,
  `FALLBACK_UI_LANGUAGE` (`'en'`), `UI_LANGUAGE_AUTO`. No imports, `State.js` uses it for the allowed values.
- `strings/<Area>.js` (default export) holds the texts of one area, `strings/index.js` puts them together;
  the file name is the first part of the key, capitalized (`preferences.title` -> `Preferences.js`). A new area file must be added to `index.js`.
- An entry is an object with a text per language; one key per line, a blank line between entries:

```js
deleteMessage: {
  vars: ['name'],          // every {placeholder} of the texts; can be left out if there are none
  en: '"{name}" will be deleted.',
  de: '„{name}“ wird gelöscht.'
},

changed: {
  vars: ['count'],
  plural: 'count',         // var that picks the form via Intl.PluralRules
  en: { one: '{count} shortcut changed.', other: '{count} shortcuts changed.' },
  de: { one: '{count} Tastenkürzel geändert.', other: '{count} Tastenkürzel geändert.' }
},
```

- Braces as text: a backslash right before `{` escapes it. Of n backslashes before `{` half are kept, an odd n makes
  `{name}` plain text: `'\\p\\{L}'` (the string `\p\{L}`) shows `\p{L}`, `'\\\\{name}'` shows a backslash and the value of
  `name`. Backslashes anywhere else stay as they are. `PLACEHOLDER_REGEX` (backslashes in group 1, name in group 2),
  `getPlaceholderNames(text)` (only the real ones; the validator uses it).

- Dev builds run `validateStrings()` (`I18nValidator.js`) from `AppLoaderView.mount()` (`import.meta.env.DEV`,
  so it is not in release builds) and log every problem with the full key and language. Errors: a text uses a var
  that is not in `vars`, a language is missing or empty, a key exists twice in one object (checked in the
  source via `import.meta.glob('?raw')` and `findDuplicateKeys()`, JS keeps only the last one), `plural` is not one
  of the `vars`, a plural text is not `{ one, other }`, a text is not a string. Warnings: a var is not used in the
  text of a language, unknown entry properties.
- Changing `uiLanguage` emits `i18n:change`; `InitEvents` rebuilds the title bar, the navbar and the shown view
  (re-showing the same route keeps `getPreviousRoute()`), `SharedModal` builds the shared modals again (see §9).
- Texts must be read when they are shown, not when a module loads: use getters / functions for texts in
  module-level constants (e.g. `PREFERENCE_SECTIONS[].label`, `NODE_TYPE_INFO[type].label`, `APP_THEME_GROUPS`,
  `EDITOR_COLOR_TOKENS`, `PROJECT_PRESETS[].name`, menu item `name` / `description` functions in `Titlebar.js`,
  completion `detail` getters). Don't spread such an object at load time, a spread reads the getter once.
  Default parameters (`title = t('common.rename')`) are fine, they run on every call.
- Shortcut descriptions are functions (`desc(name)` in `InitHotkeys.js` -> `hotkeys.shortcuts.<name>`);
  `ShortcutManager` reads `description` and `displayCombo` (key names `hotkeys.keys.*`) when they are used.
- Area files: `common` (buttons, shared modals and components), `titlebar`, `preferences`, `hotkeys`, `appTheme`,
  `hub`, `projectModals`, `appModals`, `exportModals`, `importModals`, `backup`, `editor`, `editorTools`, `find`,
  `structure`, `sidebar` (left sidebar + `NodeTypes`), `links` (right sidebar + link modal), `appearance`,
  `themeEditor` (`labels.*` = setting names of the theme editor templates), `data` (undo labels, link states,
  file / project messages), `commands` (labels of the command bar commands), `tutorial` (texts of the tutorials,
  with the small markup of `formatTutorialText()`, see §18).
- Not translated on purpose: project content (templates, the dev test project, the HTML export, the format guide),
  the changelog entries (only the group headings), names of built-in themes / languages / styles, console output
  and developer errors. Undo labels are made when the change is recorded, so older steps keep their language.
- To translate a new text: add it to an area file, use `t()` in JS and `{{t:key}}` in HTML. Views look up their
  own elements with `this.element()` (see §7), otherwise a rebuild after a language change breaks them.

### MIME types (`@core/MimeTypes.js`)

Never write a MIME type as a string: `MIME_TYPE.json`, `MIME_TYPE.css`, `MIME_TYPE.png`, ... (app files, images,
text / code, `docforge` = own clipboard format). `IMAGE_MIME_TYPES` / `TEXT_MIME_TYPES` list the asset types with
an image / text preview; code files without a registered MIME type are detected by extension.
`getFileExtension(name)` (`@core/Path.js`; lower case, no dot, '' for none / `.gitignore`; names, paths, URL paths)
is the one extension helper, `getMimeTypeByFileName(name)` / `getExtensionByMimeType(mime)` map between both.

Small helpers in `@common/Common.js`: `clamp(value, min, max)` (min wins if min > max),
`toHexColor(r, g, b, a?)` ('#rrggbb', alpha only below 1). `escapeHTML` / `escapeRegex` / `countWords` live in the
dependency-free `@common/StringUtils.js` (re-exported by Common.js; import from there in I18n, workers).

### Other singletons

| Module | Export | Purpose |
|---|---|---|
| `@core/BackupManager.js` | `backupManager`, `initBackup()`, `BACKUP_VERSION`, `getBackupProjectKey()`, `getSlotProject()`, `restoreBackupIntoOpenProject()`, `addBackupAssetSources()` | Crash backups, see §16 Backups |
| `@core/ProjectArchive.js` | `isZipData()`, `writeProjectArchive(storedProject, assetFiles)`, `readProjectArchive(bytes)` | `.dfproj` ZIP (`project.json` + `assets/`), also reads the plain JSON before 3.0.0 |
| `@core/BlobManager.js` | `blobManager` | Cached blob URLs (theme CSS etc.), sections e.g. `DOC_THEME_BLOB_SECTION` |
| `@core/UpdateManager.js` | `updateManager` | Wraps `electronAPI.updater`, drives `UpdateModal` |
| `@core/DOMObserver.js` | `domObserver` | Global DOM mutation observer |
| `@core/syntaxHighlighter/SyntaxHighlighter.js` | `syntaxHighlighter` | Worker-pool highlighter: `warmpUp()`, `highlightTextAsHTML({ langId, styleId, text })`, `highlightDefAsHTML({ project, syntaxDefinition, styleId, text, annotate })` (a given / edited definition; `annotate`: spans with `data-t` type, `data-r` rule, `data-s` state, `data-k` state stack ids `>`-separated, result `{ html, stats: { ruleHits, typeCounts, symbols, tokenCount } }`; `debug`: the worker also records the run step by step, result `debug: { steps: DebugStep[], truncated, symbols }`, max 20000 steps, see the typedef in `SyntaxHighlightWorker.js`: per step `kind` (match / begin / end / content), `ruleId`, `line`, `start` / `end` offsets, `stackBefore` / `stackAfter`, `attempts` (every rule tried in order with `result` match / noMatch / guard / lookahead / include / missing / notTried and the include path `via`), `tokens` (with CSS class), `captures`, `registered`, `lookups`, `scopes` (symbol tables after the step, one per `stackAfter` entry, index 0 = global; unchanged ones shared with the step before), `transition`; unmatched chars in a row are one content step, `blank` = whitespace only; only built when asked for), `splitHighlightedHtmlIntoLines(html)`. The worker caches regexes by source + flags (not rule id), an invalid regex never matches, empty matches in a row end after 32. The CSS of a definition + style is replaced when it changed |

---

## 7. View System

### ViewManager

**Import:** `import { viewManager } from '@core/ViewManager.js'`

```js
viewManager.init(container)
await viewManager.switchTo(ViewClass, props = {}, event = null)
viewManager.setNavigationGuard((event, props) => boolean | Promise<boolean>)  // false cancels the navigation
viewManager.getCurrentRoute()                       // { event: 'navigate:<view>', props } | null
viewManager.getPreviousRoute()                      // route of the view before (back button of the preferences)
viewManager.isTransitioning()                       // a view is built / faded in, the old one may still be in the DOM
await viewManager.show(event, props = {}, { force }) // opens a view without the guard; force: builds it again if already shown (keeps the scroll positions)
```

`@common/UnsavedChangesGuard.js` sets the guard: `navigate:projectHub` with unsaved changes asks
Save / Don't save / Cancel. Use `await confirmLeaveOpenProject()` before anything else that replaces
the open project (new project, restore as copy, reload, app close). Without the dialog:
`needsLeaveConfirm()` tells whether it would ask, `await resolveLeaveOpenProject('save' | 'discard')` does
the answer (used by the command bar, which asks with sub-commands).

Before that the guard asks for the theme / language / style editors (`@common/EditorLeaveGuard.js`).
Their edits go live into the project; each editor view calls `beginEditorSession()` in `mount()` once its
item exists, which keeps a snapshot of the item (a rebuilt editor, e.g. by undo, keeps its session).
Editors opened from another editor are stacked. Navigating away from editors whose item differs from the
snapshot (`lastOpenedAt` ignored) asks Save (keep the changes) / Don't save (restore the snapshots, one
tracked change) / Cancel. `getEditorBackRoute()` is the target of the navbar back button: the editor
below in the stack, else the appearance manager. Showing a view that is no editor ends all sessions;
`viewManager.show()` (undo reveal) skips the question. A successful project save takes new snapshots.

Leaving the project while editors have changes (`hasEditorChanges()`) asks once, in the project dialog
(`confirmLeaveProjectWithEditors()`, `askChoiceWithChecks()` in BaseModals): a checkbox for the other
project changes (only if there are any: project unsaved when the first editor opened, or the project
data besides the edited items differs) and one per changed item. Unchecked items are restored before the
save; with the project unchecked, `saveProjectItemsOnly()` (`@common/ProjectPersistence.js`) writes the
checked items on top of the saved state (read from disk / the web recents entry) and the rest is discarded.
The command bar still only offers save all / discard all.

Navigation is event-driven. Emit an event instead of calling `switchTo()` directly.
The views crossfade over 220 ms. If a new navigation arrives mid-transition, only the most recent one is queued.

### BaseView

```js
class MyView extends BaseView {
  static viewId = 'myView';               // becomes session.activeView
  static appLoadingLabel = () => t('…');  // optional: app loading overlay while the view is built (ViewManager, until onLoad is done)

  _viewPath() { return 'views/myView/MyView'; }  // loads MyView.html + MyView.css

  async mount(componentLoader) {
    await componentLoader.load('...', this.slot('my-slot'));
    this.subscribe('session:change:activeTabId', ({ value }) => this._refresh(value));
  }

  onDestroy() {}
}
```

**BaseView API:** `this.container`, `this.props`, `this.slot(name)`, `this.element(id)`, `this.subscribe(event, handler)`.
`element(id)` searches the own container first, then the document: views use plain ids, and while a view is built again
(`show()` with `force`, e.g. on `i18n:change`) the outgoing copy with the same ids is still in the DOM. So use `this.element()`
(or `this.container.querySelector()`) for the view's own elements, not `document.getElementById()`.
**Lifecycle:** `initialize()` -> `mount(componentLoader)` -> `onLoad(componentLoader)` -> … -> `destroy()` -> `onDestroy()`.

---

## 7.1 Navbar Component & navContext

`common/components/navbar/Navbar.js` is mounted once above the view container.
It renders the breadcrumb and quick actions for the active view and reacts
only to session state.

| `session.activeView` | Segments shown |
|---|---|
| `projectHub` / no project | `Hub` |
| `docEditor` | `Hub › ProjectName › TabName › Node › …` (via `getNodePath`) |
| anything else | `Hub › ProjectName › <navContext.path>` (fallback label if no `navContext`) |

The Navbar can't know a sub-view's label or where "back" should go, so **each sub-view sets `session.navContext` in `mount()`**:

```js
session.set('navContext', {
  path: [
    { label: 'Appearance', event: 'navigate:appearanceManager' },
    { label: this._theme?.name ?? 'Theme' },   // last segment = current
  ],
});
```

Clicking a non-current segment emits its `event` with its `props`. Node segments set `activeNodeId` instead.

**Quick actions:**

| View | Button | Emits |
|---|---|---|
| `docEditor` | Appearance | `navigate:appearanceManager` |
| `appearanceManager` | Editor | `navigate:docEditor` |

### Dropdowns (`@common/Dropdown.js`, `@common/SearchDropdown.js`)

All select-like controls share one base, the variants extend it:

```
Dropdown            button + floating panel
├─ SearchDropdown   + search field, keyboard list (Up / Down, Enter)
│  ├─ SearchSelect  options, groups, create a typed name
│  └─ EntryPicker   entries of the project grouped by tab
└─ ItemMenu         manage a list: rename, duplicate, delete, footer actions
```

`Dropdown`: plain class, no component, works inside modals. The panel is appended to `document.body`
(z-index above modals) on open, placed below the button (above if there is more room); closes on outside
click, scroll outside the panel, resize, Escape (stopped, so the modal stays open) and Tab. Options:
`{ id, className, panelClassName, iconHTML, popup, minWidth, fixedWidth }`. Public: `button`, `isOpen()`,
`open()`, `close({ focusButton })`, `setDisabled(bool)`, `destroy()`. Hooks for subclasses: `_renderPanel()`,
`_onOpen()`, `_onClose()`, `_onKeyDown(event)` (capture phase while open), `_setLabel(text, empty)`.

`SearchDropdown` adds the search field and the list: subclasses give `_buildItems(query)` (items
`{ label, hint?, hintError?, isGroup?, selectable, depth? }`), `_pick(item)`, `_renderButton()` and optionally
`_isSelected(item)`, `_emptyText(query)`, `_firstIndex(query)`; `refresh()` re-reads the items.

Shared CSS in `main.global.css` (base classes, the variants add their own): `.dropdown-button` (looks like a
`<select>`), `.popup-panel` (also QuickOpen and the MenuManager menus `.dropdown`), `.popup-panel--search`,
`.popup-row` (`--selectable`, `--highlighted`, `--selected`, `--disabled`, `--danger`, `__name`, `__hint`),
`.popup-group`, `.popup-header`, `.popup-separator`, `.popup-empty`. Native `<select>` stays (styled with the
same colors). Plain choices use a `<select>`, a long or searchable list `SearchSelect`.

### EntryPicker (`@common/EntryPicker.js`)

Use it wherever an entry (or a place in the tree) is chosen, instead of a `<select>` with all entries.
A `SearchDropdown` with the entries grouped by tab (tree, while searching flat with their path).

```js
const picker = new EntryPicker(container, {
  getProject: () => project,
  selectTabs: false,        // true: tab rows are pickable = top level of that tab ({ tabId, nodeId: null })
  excludeIds: null,         // Set | () => Set, hidden with their children (e.g. the entry being moved)
  placeholder: 'Choose an entry…',
  id: null,                 // button id for <label for>
  onChange: value => {},    // { tabId, nodeId } on pick
});
picker.setValue({ tabId, nodeId }) / picker.getValue() / picker.refresh() / picker.destroy()
```

Used in: link modal (target), "Move to tab" and the create entry dialog (`NodeSettingsModal` `location`).
`collectProjectEntries(project)` (same module) returns every entry in tree order with `tabId`, `tabName`,
`path` (parent names) and `depth`.

### InlineRename (`@common/InlineRename.js`)

Renaming happens in place, not in a dialog. `startInlineRename(nameEl, { row, value, ariaLabel, validate, onSave, onEnd, refocus })`
replaces `nameEl` with an `.inline-rename` input: Enter / blur saves (`onSave(name)` only for a valid, changed name;
`validate(name)` -> `validateName()` result, default not empty),
Escape cancels, `onEnd(saved)` after both, then `refocus()` if it ended by Enter / Escape (e.g. focus the list again). Meanwhile `row` has `.is-renaming` (hides `.action-menu`), is not draggable
and opens no context menu; keys and clicks in the input don't reach the row or the shortcuts. Returns `{ finish(save) }`.
Callers skip their re-render while a rename runs and render in `onEnd`. Used for every inline rename (hub, doc sidebar
tree, tab manager, language editor tree, tags, item menus, style list); a place only adds size/font rules for
`.inline-rename` inside its row.

### SearchSelect (`@common/SearchSelect.js`)

Generic select with a search field (`SearchDropdown`, like EntryPicker). Options can be grouped; with `create` a
typed name that is no option yet can be picked.

```js
const select = new SearchSelect(container, {
  getOptions: () => [{ value, label, hint?, group? }],   // value may be null (e.g. "none")
  placeholder: 'Choose…',
  create: { validate: name => errorText | null, label: name => 'Create …' },  // optional
  onChange: value => {},
});
select.setValue(value) / select.getValue() / select.refresh() / select.setDisabled(bool) / select.destroy()
select.button  // the button element
```

Used in the language editor (preview style, token types, states).

### ItemMenu (`@common/ItemMenu.js`)

`Dropdown` to manage a list of named items: pick, rename inline (`startInlineRename`), duplicate, delete (buttons
on hover), actions below a separator (e.g. "New"). Own styles `.item-menu__*`. Pass `null` for an action to hide
its button.

```js
const menu = new ItemMenu(container, {
  getItems: () => [{ id, name, meta?, badgeHTML? }],   // meta: right, hidden on hover
  getCurrentId: () => id | null,
  onSelect: id => {},                                  // null: the noneLabel row
  header: 'Examples', iconHTML, emptyLabel, noneLabel,  // optional
  getLabel: item => text,                              // optional, button text
  onRename: (id, name) => {}, onDuplicate: id => {}, onDelete: id => {},
  footer: [{ id, label, iconHTML?, isEnabled?: () => bool, onClick, keepOpen? }],
});
menu.render() / menu.open() / menu.close() / menu.isOpen() / menu.startRename(id) / menu.destroy()
```

Used for the examples of the language editor (`ExampleMenu`) and the export profiles (export dialog, preview filter).
Plain choices stay a `<select>` or `SearchSelect`.

### QuickOpen / command bar (`@common/QuickOpen.js`)

App-wide command bar near the top of the window, created once by `initCommands()` (`init/InitCommands.js`,
called in `Bootstrap` after the shortcuts) and opened by `quickOpen:open`: `Navigate:quickOpen` (Ctrl+P),
`Navigate:quickOpenTabs` / `Navigate:quickOpenEntries` (no key by default; these three only act in `PROJECT_VIEWS`),
`Navigate:commands` (Ctrl+Shift+P); all four in the context `global`, one key for the whole app (user keys of the
per-view shortcuts of 2.5.0 move to `global` on start, `_migrateOverrides()` in `InitHotkeys.js`, which also drops the keys of removed shortcuts, `REMOVED_SHORTCUTS`) and the "Search entries…" field centered in the `Titlebar`
(shown only in `docEditor`; elsewhere the bar opens centered near the top). Closes on every `activeView` change. Reuses the search list styles (`.popup-panel--search`, `.popup-row`)
(`.quick-open` on the panel).

Modes like in VS Code: the first character of the query (`QUICK_OPEN_PREFIX`) picks it, it is part of the
text and never stored. No prefix = entries and tabs, `#` = tabs, `@` = entries, `>` = commands, `:` = go to
line. Outside of `PROJECT_VIEWS` (`getProject()` returns null) every mode shows the commands.
- Go to line (`:`, `Navigate:goToLine` Ctrl+G and the `search-line` command, doc editor only): `42` or
  `42:5` / `42,5` (line, column; `parseLineQuery()`), source lines (a wrapped line counts once), clamped to the
  entry. One row "Go to line …"; empty / invalid text shows an info line (current position, line range).
  The target comes from `getLineTarget()` -> `getGoToLineTarget()` of `@common/GoToLine.js`, set by `DocEditorArea`
  while it exists: `preview(line)` highlights the line (`highlighter.setTargetLine()`) and scrolls to it
  without moving the cursor, Enter -> `commit(line, column)` focuses the input with the cursor there, every
  other way of closing (or leaving the mode) -> `cancel()` restores the scroll position.
  `@common/GoToLine.js` also has the text helpers `getActiveEnd(textarea)`, `getLineColumn(text, pos)`,
  `getLineStart(text, line)`, `getLinePosition(text, line, column)` (1-based).
- Entries: without a query the recently opened ones (`getRecentEntryIds()`) first, then the others in tree
  order; with a query: name starts with it, name contains it, tab / path contains it. The open entry is left out
  (only in the doc editor). From another view an entry / tab opens with `navigate:docEditor` `{ open }`.
- Tabs: name starts with / contains the query; without a query (only `#`) all tabs. In the "all" mode tabs
  only show up with a query, mixed with the entries by score (tabs first at the same score). Max 100 results.
- Commands (`>`): the registered commands offered in the active view (`@core/CommandRegistry.js`, below),
  filtered by label (and `hint()`). The key of `shortcut` is shown (looked up in `shortcutContext`, the current
  context, then `global`), `›` marks a command with sub-commands.
- Sub-commands: choosing a command with `items()` (or a `run` calling `quickOpen.showItems()`) shows that list.
  The labels of the levels are the breadcrumb (`.quick-open__crumbs`, a click goes back) in front of the then
  empty search field, which filters the list. Backspace in the empty field goes one level back, Escape closes.

```js
new QuickOpen({ getProject, getView, getCommands, filterCommands?, getRecentIds, getActiveId, getActiveTabId,
  onOpen: ({ tabId, nodeId }) => {}, onOpenTab: tabId => {}, getAnchor })
quickOpen.open(query = '') / setQuery(query) / showItems({ label, items, placeholder? }) / back()
quickOpen.close() / isOpen() / destroy()
```

### Commands (`@core/CommandRegistry.js`, `init/InitCommands.js`)

Each command is bound to the views it is offered in, like the titlebar menu items. `registerCommands(list)`
adds commands, `getCommandsForView(view)` returns the offered ones in registration order,
`isCommandAvailable(command, view)` checks one (also used for sub-command lists). `PROJECT_VIEWS` = the views
with an open project (`docEditor`, `appearanceManager`, `themeEditor`, `languageEditor`, `languageStyleEditor`).

```js
{ id, label: () => string, hint?: () => string,
  views?: string[],            // session.activeView ids, none = everywhere
  platform?, developmentOnly?, // like the titlebar items
  when?: () => boolean,        // false hides it (e.g. undo without anything to undo)
  shortcut?, shortcutContext?, // key shown; without run the shortcut is dispatched
  items?: () => Command[], placeholder?: () => string, // sub-commands and the search placeholder of their list
  danger?: boolean,            // red label
  keepOpen?: boolean,          // the bar is not closed before run (run closes it or shows items)
  run?: ({ quickOpen, view }) => void }
```

The commands of the app are in `init/InitCommands.js` (texts: `commands.*` in `i18n/strings/Commands.js`):
search modes (incl. go to line), navigation (doc editor, appearance manager and its doc themes / languages, close the project),
doc editor (view split / editor only / preview only with the current one as hint, tab manager, new tab, new entry, find, replace;
their own `run`, the shortcut is only shown),
doc themes (create, edit…, use for this project…), languages (create, edit…), project (save, save all, undo /
redo, export, export preview, save as template, settings, reveal), projects (create, import, open recent…) and
app ("Preferences: open" and flat "Preferences: <section>" per `PREFERENCE_SECTIONS` entry, dark mode, backups,
changelog, info).

Leaving the open project from the bar (close the project, open a recent one) never shows the unsaved changes
dialog: with unsaved changes (`needsLeaveConfirm()`) it shows the sub-commands "Save and leave", "Discard
changes and leave" and "Cancel" and does the choice with `resolveLeaveOpenProject(choice)`
(`@common/UnsavedChangesGuard.js`, the same as the dialog), after which the navigation guard lets it go.

---

## 8. Component API

**Import:** `import { Component } from '@core/Component.js'` (default-export your subclass)

```js
this.element('local-name')          // element with id="{{id:local-name}}"
this.elementId('local-name')        // full prefixed ID, e.g. 'topbar-1__local-name'
this.elementById(globalId)
this.globalElement(localName, container?)
this.query(selector, container?) / this.queryAll(selector, container?)
this.subscribe(event, handler)      // auto-unsubscribed on destroy
this.instanceId / this.container / this.props
```

**Lifecycle:** `onLoad()`, `onUpdate(newProps)`, `onDestroy()`.

**ComponentLoader:** `await componentLoader.load(componentPath, container, props)`, `destroy(instanceId)`, `getInstance(instanceId)`.

**Naming of view components:** every component under `views/<view>/components/` (also nested ones) starts with the
prefix of its view, so names stay unique across views: folder `<prefix><Name>/`, files and default-exported class
`<Prefix><Name>`, root CSS class `<prefix>-<name>` (kebab case, own BEM sub classes start with it). Classes shared
by several components (e.g. `theme-cards_*`, `theme-editor_sidebarLeft-element`) keep their name.

| View | Prefix | Example |
|------|--------|---------|
| `docEditor` | `Doc` | `docSidebarLeft/DocSidebarLeft`, `.doc-sidebar-left` |
| `themeEditor` | `Theme` | `themeDocPreview/ThemeDocPreview`, `.theme-doc-preview` |
| `languageEditor` | `Lang` | `langHeader/LangHeader` |
| `languageStyleEditor` | `LangStyle` | `langStyleHeader/LangStyleHeader` |
| `projectHub` | `Hub` | `hubToolbar/HubToolbar`, `.hub-toolbar` |
| `appearanceManager` | `Appearance` | `appearanceDocThemeCards/AppearanceDocThemeCards` |

**Template syntax:** `{{id:name}}` (instance-prefixed id), `{{instanceId}}` and `{{t:key}}` (escaped UI text, also inside
attributes, see I18n in §6). View templates (`BaseView`) only get `{{t:key}}`.

### Scoped CSS (`@core/ScopedCss.js`)

The CSS of every view and component only applies inside it (native CSS `@scope`), so class names only have
to be unique within one file. Applies to views (`BaseView`) and components (`ComponentLoader`, also
`common/components`):

- `X.css` (optional, a view / component without own styles has none) is loaded as text (`?raw`, `ComponentRegistry.js`), wrapped by `scopeCss(css, key)` and added as a blob
  stylesheet once per type (`addStyleSheet()`, the CSP allows `blob:`; `setStyleSheet(id, css)` in the same
  module is the replaceable variant: the new blob `<link>` replaces the old one once loaded, used for the app theme colors):
  `@scope ([data-css-scope="<key>"]) to (:scope [data-css-scope] > *) { ... }`. The key is the CSS path.
  Top-level `@keyframes`, `@font-face`, `@property`, `@import`, `@charset`, `@counter-style` are moved out of the
  block (they are global).
- Every view / component container gets `data-css-scope` (`CSS_SCOPE_ATTRIBUTE`), also without a CSS file.
  The scope stops at nested ones: the container of a nested component still belongs to the outer one (it is its
  element), everything inside it does not. To style the inside of a child, put the rule in the child's CSS.
- Selectors are relative to the container: they can't match the container itself or depend on ancestors
  outside it (`.mac .x`, `[data-theme] .x` don't work). `:scope` is the container (e.g. for local custom
  properties instead of `:root`).
- **`X.global.css`** next to `X.css` (optional) is loaded unscoped (`?url` link) with the component: rules for
  elements outside the container, in `document.body` (modals of `ModalBuilder`, popovers, menus). Keep it to
  those, everything else belongs in `X.css`.
- Global for the whole app: `main.global.css` (with `styles/*.global.css`: theme cards, shared modals, color
  picker, theme editor settings tabs, all imported by it). Styles used by several components without a common
  parent go there.
- Shared controls are styled once there and only adjusted by modifiers or a component class, e.g. the segment
  switch `.segmented` > `.segmented__button` (`.is-active`; `.segmented--fill`: full width). Don't copy them.

`npm run check:css` checks all `*.global.css` together for duplicates (see `scripts/CheckCss.js`); the scoped
`X.css` files are not checked.

---

## 9. Modal Builder

**Import:** `import { ... } from '@core/ModalBuilder.js'`

```js
buildModal(overlayId, { headerHTML, bodyHTML, footerHTML, onPrimary, extraClass, zIndex })
buildStandardModal(overlayId, { title, bodyHTML, footerHTML, primaryLabel = 'Save', secondaryLabel = 'Cancel', wide = 's', onPrimary, zIndex })
buildDoneModal(overlayId,     { title, bodyHTML, footerHTML, doneLabel = 'Done', wide = 's', doneCallback, zIndex })
buildConfirmModal(overlayId,  { title, message, footerHTML, confirmLabel = 'Delete', cancelLabel = 'Cancel', wide = 's', onConfirm, zIndex })
openModal(overlay) / closeModal(overlay) / closeModals(query?) / isModalOpen(overlay)
isAnyModalOpen()   // any .modal-overlay--open; openModal() emits modal:open
onModalClose(overlay, cb)                   // cb on every close (button, backdrop, Escape); returns stop fn. Use it to abort async work
setModalCloseGuard(overlay, guard)          // guard() -> boolean|Promise: asked before the user closes (buttons, backdrop, Escape);
                                            // closeModal() is not guarded. requestCloseModal(overlay) / requestCloseModals() (Escape)
setModalSaveHandler(overlay, handler)       // save shortcut (SaveOpenProject) while it is the top modal, instead of saving the project
```

Loading spinner for any container (`@common/UIUtils.js`), e.g. while its content is fetched or built:

```js
createLoadingOverlay(container, { label? })   // -> { show, hide, setLabel(text), isShown, destroy }; starts hidden
createLoadingStatus(container, { label? })    // small hint bottom right while the old content stays (-> { show, hide, setLabel, destroy }); starts hidden
await runWithLoading(container, signal => task(signal), { label?, signal? })  // shows it while task runs, removes it afterwards
```

Loading overlay over the whole app (`@common/AppLoading.js`), e.g. while a large project is opened. Blocks clicks, keys,
drag and drop and the context menu; only the window buttons stay usable (titlebar cover in `Titlebar.css`, body classes
`is-app-loading` / `is-app-loading-visible`). Modals stay above it and get their input. Fades in after 150 ms by a CSS transition delay (runs on the
compositor, also while the main thread is blocked); several callers are counted, the newest label is shown. Used by
`openDocument()` (reading, after the file dialog) and views with `static appLoadingLabel` (doc editor, appearance manager,
theme / language / style editor); ViewManager waits one frame (`waitForAppLoadingPaint()`) before it builds such a view.

```js
const hide = showAppLoading({ label? })        // -> hide() (calling it twice does nothing)
await runWithAppLoading(() => task(), { label? })
isAppLoading()
await waitForAppLoadingPaint()                  // next frame: overlay drawn before synchronous work
```

All builders return the overlay element, which they have already appended to `document.body`.

One-off choice dialog (`@common/BaseModals.js`), built on call and removed on close:

```js
await askChoice({ title, message, choices: [{ id, label, style? }], cancelId = 'cancel', zIndex = '1100' })
// -> id of the clicked button, cancelId when closed otherwise
```

Setting rows (`@common/SettingRows.js`, CSS `.setting-row*` / `.setting-group*` in `main.global.css`): label and description
left, control right. One look for the preferences, the project settings and the property modal (`StructureEditModal`,
embed and diagram form); build such rows with these helpers instead of own row CSS.

```js
settingRowHTML({ label, control, description?, extra?, forId?, wide?, className?, attrs? })  // label/description: escaped HTML
checkRowHTML({ label, checked, checkAttrs?, ...row })   // row with one checkbox, class setting-row--check
settingGroupHTML(title, rowsHTML, hint?, attrs?)        // title ('' = none) above, hint below
checkboxHTML(checked, label, attrs?)                    // .checkbox-element
bindCheckRows(container)                                // a click on a check row toggles its checkbox; -> remove fn
// control classes: setting-row__number (narrow number field), setting-row__unit; wide: text field / select fill the row
```

---

## 10. DocTheme System

A project owns **several** user themes (`project.themes[]`) and selects one
of them through `project.settings`:

- `isThemePreset: true`: `currentThemeId` is an ID from `session.docThemePresets`.
- `isThemePreset: false`: `currentThemeId` is an ID from `project.themes`.

The theme's values live in `theme.settings.entries`, a flat array of
`{ name, value, active }` entries. They are checked against `THEME_SCHEMA`, which `_buildThemeSchema()` builds.

**Import:** `import { ... } from '@data/DocThemeManager.js'`

### Creating & Cloning

```js
generateDocThemeId()                       // -> 'docTheme_…'
createDocTheme(name, entries = null)       // -> DocTheme (see §15)
createBuiltInTheme(name, overrides = {})   // id: 'theme_<name>', builtIn: true
createDefaultDocThemeEntries()
dublicateDocThemeById(project, id, nameFactory?)
cleanDocTheme(docTheme)                    // strips runtime fields for export
mergeDocThemeEntries(defaultEntries, oldEntries)  // schema-driven merge (drops unknown entries)
```

Every loaded theme goes through `migrateTheme()` (also the themes inside a project file via `migrateProject()`
and stored theme presets via `migratePresetTheme()`), so a new `THEME_SCHEMA` entry is added with its default
(e.g. `active: false` for overrides) without a schema version bump.

### Project Themes

```js
getDocThemes(project)                  // project.themes
getPresetDocThemes()                   // session.docThemePresets
findDocTheme(id, list?)                // searches list, then presets
findDocThemeByName(name, list?)
addDocTheme(project, theme)
removeDocThemeById(project, id)        // unsets currentThemeId if it was active
updateDocTheme(project, id, changes)   // not for built-ins
docThemeMatchesSearch(theme, query)

getCurrentTheme(project)               // resolved via project.settings, or null
setCurrentTheme(project, themeId, builtIn)
ResolveProjectTheme(project)           // current theme, or fallback (first preset), or {}
getFallbackTheme()
openDocThemeEditor(project, theme)     // emits navigate:themeEditor { themeId }
```

### Reading & Writing Values

```js
getThemeValue(theme, key)     // resolved value, or null if inactive/missing
getStoredEntry(theme, key)    // raw stored entry
getSchemaEntry(name)          // { name, type, value, active, min?/max?/options?/group? }
getEntry(theme, key)          // { ...schema, ...stored }
getThemeGroup(theme, group)
modifyThemeValue(theme, key, { value, active })   // validates against schema; wrap in notify*Change
resetThemeSettings(project, theme, resetParams?)
```

### Language Styles per Theme

The theme stores which [HighlightStyle](#highlightstyle) to use for each language. If there is no entry, or the stored style no longer exists, the first available style for that language is used.

```js
getLanguageStyle(project, theme, langDef) / getLanguageStyleId(project, theme, langDef)
getLanguageStyleByLangName(project, theme, name) / getLanguageStyleIdByLangName(project, theme, name)
setLanguageStyleId(project, theme, langId, styleId)
// writes theme.settings.langStyleIds[langId] = { id: styleId, isBuiltIn }
resetLanguageStyleIds(project, theme)
// clears theme.settings.langStyleIds, every language falls back to its first style
// UI: theme editor tab "Languages" (themeEditor/.../themeContentMapping/ThemeContentMapping)
```

### Theme Schema

Entry types: `color`, `number` (`min`/`max`), `select` (`options`), `toggle`.

| Group / Area | Entries |
|---|---|
| `background` | `background`, `background-surface`, `background-elevated` |
| `text` | `text-primary`, `text-secondary`, `text-muted` |
| `accent` | `accent`, `accent-hover`, `link`, `link-underline` |
| `border` | `border` |
| `code` | `code-background`, `code-border`, `code-text`, `code-tag-text`, `code-diff-add`, `code-diff-removed`, `code-indent-guide` |
| `table` | `table-highlight`, `table-hover`, `table-stripe` (inactive by default: fall back to `--text`) |
| `list` | `checkbox` (`--checkbox`, inactive by default: falls back to `--accent`), `bullet` (`--bullet`, `li::marker` of both list types, inactive: falls back to `--text`) |
| `footnote` | `footnote` (`--footnote`, reference numbers and list markers, inactive: falls back to `--link`) |
| `section` | `section-background` (`--section-bg`, title bar, inactive: accent tint in the CSS), `section-title` (`--section-title`, inactive: `--heading-color`), `section-border` (`--section-brd`, inactive: `--brd`), `section-icon` (`--section-icon`, chevron, inactive: `--accent`); all inactive by default |
| `diagram` | `diagram-text` (`--dg-text`, inactive: `--text`), `diagram-line` (`--dg-line`, inactive: `--text2`), `diagram-box` / `diagram-box-border` (`--dg-box` / `--dg-box-brd`, inactive: `--bg1` / `--brd`), `diagram-note` (`--dg-note`, inactive: accent tint in the CSS), `diagram-background` (`--dg-bg`, inactive: transparent); palette `diagram-color-1`…`8` (`--dg-c1`…`--dg-c8`, active) |
| `header` / `sidebar` / `toc` | `<area>-background`, `<area>-text` (`--<area>-bg`, `--<area>-text`, inactive by default). Active: `buildAreaColorCSS()` overrides `--bg`, `--bg1`, `--bg2`, `--brd` / `--text`, `--text2`, `--muted`, `--heading-color` inside `.doc-header` / `.nav-container` / `.toc` (shades mixed from the area colors) |
| `heading` | `heading` |
| *spacing* | `gap-paragraph`, `gap-heading`, `code-block-gap`, `list-item-gap`, `table-cell-padding`, `blockquote-border-width`, `blockquote-radius`, `padding-content`, `scrollbar-size`, `code-radius` |
| *typography* | `font-size`, `font-size-code`, `heading-h1`–`heading-h4`, `line-height`, `code-line-height`, `typography-heading`, `typography-body` (`system`\|`serif`\|`mono`) |
| *header* | `header-show` (`top`\|`sidebar`\|`never`), `header-style` (`solid`\|`blur`\|`transparent`), `header-height` |
| *layout* | `toc-show` (`always`\|`desktop`\|`never`), `toc-position` (`left`\|`right`), `content-max-width`, `content-show-nav` (`always`\|`never`) |
| *sidebar / toc width* | `sidebar-width-type`, `sidebar-width-px`, `sidebar-width-per`, `sidebar-min-width`, `toc-width-type`, `toc-width-px`, `toc-width-per`, `toc-min-width` (type: `pixels`\|`fit-content`\|`percent`) |
| *search* | `search-enabled` (toggle), `search-position` (`header`\|`tab-nav`), `search-show-in-tab` (toggle) |

Only the entries in the first six rows have a `group` property.

---

## 11. Syntax Definitions & Highlight Styles

**Import:** `import { ... } from '@data/SyntaxDefinitionManager.js'`

A language has two independent parts:
- **SyntaxDefinition**: the lexer (a stack of states, each with rules). Stored in `project.languages`, with built-ins in `session.languagePresets`.
- **HighlightStyle**: the colors for one language, linked to it by `langId`. Stored in `project.languagesStyles`, with built-ins in `session.languageStylePresets`.

Styles are separate from definitions, so a project can add its own styles to a built-in language.

### Enums

```js
TokenType       // keyword, identifier, type, variable, function, parameter, property, operator,
                // punctuation, number, string, comment, regexp, escape, interpolation, decorator,
                // namespace, literal, whitespace, other, linebreak
RuleType        // 'match' | 'beginEnd' | 'include'
PatternType     // 'regex' | 'keywords' (String[] -> \b(a|b)\b) | 'word'
TransitionType  // 'push' | 'pop' | 'set'
RegisterScope   // 'global' | 'state'
OnUnmatched     // 'character' (emit OTHER token) | 'skip'
```

Transitions of a begin/end rule: the begin enters `beginAction.transition` (push) or else `innerStateId`, with its own
symbol table (`pushed` on the open rule). The end: `pop` leaves `popCount` levels (the inner state counts); without
pop it leaves the inner state if the begin entered one, then `push` / `set` of the end action go on from there.
`pattern` / `action` are not used by begin/end rules. Only the end of the innermost open begin/end rule is tried.

### Factories

```js
createSyntaxDefinition(name)          // incl. a 'root' state
createSyntaxState(name)
createSyntaxStateRule(name)
createSyntaxRuleAction()
createSyntaxCaptureMap()
createSymbolRegister(tokenType, scope = 'global')
createSyntaxStateTransition(type = 'push', targetStateId = null, popCount = 1)
createBalancedLookahead(open, close, after, { skipWhitespaceBeforeOpen, skipWhitespaceAfterClose })
createDynamicEnd(captureGroup, template)
createPredefinedSymbol(name, tokenType)
createSyntaxExample(name, code = '')   // { id: 'syntaxExample_…', name, code }
createHighlightStyle(langId, name)
createTokenStyle(tokenType, color, { bold, italic, underline, underlineStyle })
createStateTokenStyle(stateId, tokenType, color, { bold, italic, underline })
createStyleOverride(stateId, ruleId, tokenStyle)
```

### Accessors / Mutators

```js
getLanguages(project) / getPresetLanguages()
findSyntaxDefinition(id, list?) / findSyntaxDefinitionByAlias(alias, list?) / findSyntaxDefinitionByName(name, list?)
toLanguageName(value) / toLanguageAliases(aliases)  // names / aliases are code block tags: whitespace -> '-'
// (aliases also without empty / duplicate ones); migrateSyntaxDefinition repairs every loaded language with them,
// the name / alias inputs use bindNoWhitespaceInput()
getBuiltInLanguageOverlaps(name, aliases)     // [{ lang, matches }] built-ins sharing a name/alias (case insensitive)
// custom languages are searched first, so an overlap replaces the built-in language for those tags;
// shown as "Overrides built-in" tag on the language card and as warning in the language modal
addSyntaxDefinition(project, def) / removeSyntaxDefinition(project, id) / updateSyntaxDefinition(project, id, changes)
dublicateSyntaxDefinitionById(project, id, nameFactory?)
syntaxDefinitionMatchesSearch(def, query)
getPreviewExample(def) / getPreviewExampleCode(def)  // example of previewExampleId, else the first one (null / '')
addSyntaxExample(project, defId, name, code?, afterId?) / updateSyntaxExample(project, defId, exampleId, { name?, code? })
updateSyntaxExampleCode(project, defId, exampleId, code)  // while typing: extension 'languages:examples', typing in a row = one undo step
removeSyntaxExample(project, defId, exampleId)    // the card example (previewExampleId) falls back to the first one
setSyntaxPreviewExample(project, defId, exampleId|null)

findSyntaxState(def, stateId) / findRootSyntaxState(def) / findSyntaxStateByName(def, name)
addSyntaxState(project, defId, name) / removeSyntaxState(project, defId, stateId)
// removeSyntaxState: not the root; references to the state (inner state, include, transition target) become null
updateSyntaxState(project, defId, stateId, changes)
getSyntaxStateReferences(def, stateId)       // [{ state, rule, field }] field: innerStateId | includeStateId | action | beginAction | endAction
isSyntaxStateNameFree(def, name, exceptStateId?) / isSyntaxRuleNameFree(state, name, exceptRuleId?)
// state names (per language) and rule names (per state) are unique: imported styles match them by name
getFreeSyntaxName(base, names)               // 'base', 'base 2', … (case insensitive)
getCustomTokenTypes(def)                     // token types of the language that are not in TokenType, sorted
findSyntaxStateRule(state, ruleId)
// in SyntaxDefinitionTypes.js (also used by the highlight worker):
getRulePatternSource(rule)   // regex source of a match rule as the highlighter compiles it (keywords / word / regex), null if empty
getRuleRegexFlags(rule)      // 'gd' + 'i' for caseInsensitive; NEVER_MATCH_SOURCE = '(?!)'
addSyntaxStateRule(project, defId, stateId, name) / removeSyntaxStateRule(...) / updateSyntaxStateRule(..., changes)
moveSyntaxStateRule(project, defId, fromStateId, ruleId, toStateId, toIndex)  // also into another state (free name there)
duplicateSyntaxStateRule(project, defId, stateId, ruleId, nameFactory?)        // copy right after it, returns the copy
insertSyntaxStateRule(project, defId, stateId, rule, afterRuleId?)   // pasted rule: new id, free name, after the rule / at the end
insertSyntaxState(project, defId, state, afterStateId?)              // pasted state: new ids, free name, references to itself follow
remapSyntaxStateReferences(ruleOrState, sourceDef, targetDef)        // state references: same id, else same name, else null
moveSyntaxState(project, defId, stateId, toIndex)          // order of the states (index without the moved one), the root stays the root

findHighlightStyle(project, styleId) / isHighlightStylesBuiltIn(styleId)
getHighlightStylesForLang(project, langId)     // [...project styles, ...presets]
addHighlightStyle(project, langId, name, { dark? }) / removeHighlightStyle(project, styleId)
createDefaultTokenStyles(dark = true)            // colors of a new style: Dark+ / Light+ for every token type (comments italic)
duplicateHighlightStyle(project, styleId, name, options?)   // project copy (also of a built-in style), returns it; options: notifyProjectChange (e.g. history label)
updateHighlightTokenStyle(project, styleId, tokenType, { color?, bold?, italic?, underline? }, fallbackColor?)
// creates the token style if missing; quick changes of one type are one undo step (color picker)
setHighlightStyleTokenStyle(project, styleId, tokenType, color, opts)
setHighlightStyleStateTokenStyle(project, styleId, stateId, tokenType, color, opts)
setStyleOverride(project, styleId, stateId, ruleId, tokenStyle)
renameHighlightStyle(project, styleId, name)
updateHighlightStateTokenStyle(project, styleId, stateId, tokenType, changes, base?)  // created from base if missing
updateStyleOverride(project, styleId, stateId, ruleId, changes, base?)               // base: createTokenStyle(…) of a new override
// both: quick changes of one entry are one undo step (like updateHighlightTokenStyle)
removeHighlightStateTokenStyle(project, styleId, stateId, tokenType) / removeStyleOverride(project, styleId, stateId, ruleId)
createStyleCustomRule({ patternType?, pattern?, caseInsensitive?, tokenType?, stateId?, color?, bold?, italic?, underline? })
addStyleCustomRule(project, styleId, rule) / updateStyleCustomRule(project, styleId, ruleId, changes)  // update: one undo step for quick changes
removeStyleCustomRule(project, styleId, ruleId) / moveStyleCustomRule(project, styleId, ruleId, -1 | 1)  // order = priority
// buildHighlightStyleRefs / matchHighlightStyleToLang also map the stateId of custom rules (by name)
highlightStyleIdToIndex(project, langId, styleId)
buildHighlightStyleRefs(style, lang)           // { langName, states: {[stateId]: name}, rules: {[ruleId]: name} }
matchHighlightStyleToLang(style, lang, refs?)  // { style (copy, ids remapped onto lang), total, missing }
openSyntaxDefinitionEditor(project, lang)     // emits navigate:languageEditor { langId }
```

### Language Editor (`views/languageEditor`)

Edits one custom language of the open project (built-in languages are copied first). `LanguageEditorView` keeps
the selection (`{ stateId, ruleId }`, ruleId null = the state) and passes `{ langId, getSelection }` to its parts;
they talk through the `languageEditor:*` events (§4) and always look the language up again
(`getEditedLanguage(langId)`), since undo reconciles the objects. Every change goes through the mutators above
(one undo step per change; text inputs commit on blur / Enter).

| Part | Contents |
|---|---|
| `LangHeader` | name (inline), settings modal (name, aliases with built-in overlap warning, symbol hoisting), preview style (`SearchSelect`, stored per project + language in `state.languageEditorPreviewStyles`; "+ New style" or a typed name creates an empty style through `createPreviewStyle()`), button to the style editor |
| `LangSidebarLeft` | tree of states (root first) and rules (a click on a state row opens / closes it, selecting a rule opens its state): filter, add / rename inline (F2, menu, Shift action, new entries; Enter / blur saves, Escape cancels) / duplicate / delete, "⋯" menu with Shift quick actions, context menus, move up / down / to state, drag & drop (`DragDropHelper` nestable), states: move up / down (menu, Shift actions instead of make root) and drag & drop of the row (the root stays first, not draggable), make root, delete a state with a confirmation that lists the rules pointing to it |
| `LangSidebarRight` | properties of the selected rule (type, pattern incl. keyword list + text modal with custom separator, actions with captures / register / transition, begin / end, include, context guard, balanced lookahead) or state (unmatched behavior, make root, entered from / leads to / rules) |
| `LangPreviewArea` | Preview tab: the example code in a transparent textarea over the highlighted lines (`helpers/PreviewCodeView.js`: line numbers, word wrap, whitespace markers, tooltip with type / rule / state stack, Ctrl+Click selects the rule, tokens of the selected rule underlined), highlighted with the edited language (`highlightDefAsHTML` with `annotate`), status bar (tokens, Ln / Col, language). Example dropdown (`helpers/ExampleMenu.js`: pick, rename inline, duplicate, delete, new, use as card preview). The typed text goes into the example right away (`updateSyntaxExampleCode`, saved with the project, Ctrl+S is the project save, leaving the editor asks like for any language change); without an example the first text creates one. Ctrl+Z / Ctrl+Y in the text use the text history of the doc editor (`EditorTextHistory`, one per example). The shown example is kept per project + language for a rebuild of the editor (undo). Colors drawer (`helpers/ColorsDrawer.js`): token styles of the preview style, used types first with their count, built-in styles read only with a copy button, without any style a button creates one. Symbols tab (`helpers/SymbolsPanel.js`): predefined symbols (editable), symbols registered by the example (read only). Live / Debug switch in the tab bar: in the debug mode (`helpers/LangDebugger.js`, `highlightDefAsHTML` with `debug`) the text can't be edited, the code shows the steps before the current one colored, the current one marked with a label (types + rule) and the rest grey; a click on a token goes to its step. Step bar: restart / back / step / run to the next match of the rule selected in the tree / to the end (F10, Shift+F10, F5, Shift+F5 in context `languageEditor`), counter, slider with the matches of the selected rule. Blank content steps are skipped by the navigation. Details below (height resizable): rules tried in the state (click selects the rule), result (tokens, position, rule, include path, captures, registered symbols, symbol lookups, transition), state stack after the step with the symbols of each state (sections open / close, search field filters name / type) and the global symbols at the bottom (predefined / hoisted ones tagged, the ones of the current step highlighted). A new run (rule edited, undo) stays at the same text position |

Helpers: `components/helpers/LangEditorHelper.js` (events, preview style, rule badges, token type options,
`checkRegex()`, `findRuleOwnerState()`, `createPreviewStyle()`, `copyStyleForEditing()` (project copy of a style, also the
"Edit a copy" of the style editor), `getShownExampleId()` / `setShownExampleId()`: example shown
in the preview per project + language), `components/langPreviewArea/helpers/PreviewShared.js` (shared with the style editor
preview: `HighlightQueue` (one highlighting run at a time plus one after it, delayed "Updating" hint; the run renders only
if `isPending()` is false), `normalizeExampleText()`, `bindTabInsert()`, `tooltipRow()`), `@common/KeywordTextModal.js` (keyword list as text with own separator, `splitKeywords()`; also used by the style editor, CSS `styles/KeywordTextModal.global.css`).

### Style Editor (`views/languageStyleEditor`)

Edits the colors of one highlight style (`navigate:languageStyleEditor` `{ project, styleId, langId }`), also of a
built-in language. Built-in styles open read only, "Edit a copy" (header) duplicates the style and opens the copy.
`LanguageStyleEditorView` keeps the selection (see `languageStyleEditor:*` events, §4); a token click selects what
colors it (custom rule > rule override > state color > type, `resolveTokenLook()`) and opens "Advanced" for all but the type.

| Part | Contents |
|---|---|
| `LangStyleHeader` | name (inline), language, read only notice, preview background: code colors (`code-background` / `code-text`) of a doc theme (project or built-in, default the active one) and an own background color (swatch, reset) |
| `LangStyleSidebarLeft` | search, one row per token type (swatch with the style colors as palette, B / I / U, count; the types of the preview text first, the rest in a closed group), "Advanced" (panel at the bottom, opens upwards, max. 60 % of the height; its height can be dragged at the top edge with a `ResizeController`, double click = back to the content height; kept in the editor memory): the clicked token (type / state / rule) with buttons for an own color only in its state / only for its rule / an own rule for its word; "Own rules" (custom rules, + new; the selected one shows a form below its row: words (edited in the shared `KeywordTextModal`) / regex with error (saved on blur / Enter), `Aa` case, only type, only state, order up / down) and the list of state colors and rule overrides (remove = the type color applies again) |
| `LangStylePreviewArea` | example select + "Original text", the example highlighted with the style (`PreviewCodeView` with `onTokenClick`, marks via `setMarkSelector()`), tooltip with type / state / rule / where the color comes from, status bar |

The preview text, chosen example, background, selection and open groups are kept per project + style while the
app runs (`getEditorMemory()` in `components/helpers/LangStyleEditorHelper.js`), so the rebuild after an undo keeps
them; nothing of it is saved. The token tooltip CSS is shared with the language editor (`styles/CodePreview.global.css`).

### Regex Editor (`common/regexEditor`)

Modal to edit and test one regex field of the language editor. `LangSidebarRight._regexInput()` puts a button next to
every regex field (`pattern` of type regex, `begin`, `end`, balanced lookahead `after`; not keyword lists or words). It
opens with the value of the input (also a typed, uncommitted one, the button keeps the focus via `mousedown`) and the
example shown in the preview; Apply goes through the same `onChange` as the input (one undo step).

```js
openRegexEditor({
  value,            // pattern
  caseInsensitive,  // flag i of the rule (shown, used for the matches)
  example,          // optional given example: tabs "Given" (read only) / "Own"; without it only the own text
  title,
  anchoredAfter,    // balanced lookahead "after": tested as ^(?:pattern) without flags on the rest of the line, no lexer mode
  allowEmpty,       // no empty match warning (end regex: an empty end leaves the state)
  onApply,          // (value) => void; also allowed for an invalid regex (warning in the footer)
})
```

- Layout (top to bottom): diagram (viewport with pan / zoom), pattern input with the flags (`gd` + `i`) and the bug button of
  the step debugger, issue list (also the compile error) (at most three rows, click selects the place in the input),
  step debugger bar (hidden until the bug button), example (transparent textarea over the marked lines, same font inheritance
  as `PreviewCodeView`) with the match list (line, column, text, groups) next to it, mode "All matches" / "Like the lexer" with
  an info icon (hint in its tooltip). The own text is kept for the session (`_lastOwnText`).
- The modal never scrolls: fixed height `min(900px, window - titlebar - 40px)`; the diagram (`flex: 0 1 220px`) and the example
  (`flex: 1`, min 190px) share the room, every list scrolls on its own. Low windows (media queries on the height): <= 760px
  tighter (no "Regex" label, smaller gaps), <= 580px no diagram, <= 440px (last resort, the app allows 400px) the body scrolls.
- `RegexDiagram.renderRegexDiagram(source, { captures })` -> `{ ok, svg }`: railroad diagram of the regexpp tree (sequence,
  alternatives, groups, quantifiers incl. lazy / `{n,m}`, classes, escapes, anchors, lookarounds, back-references, `.`).
  Characters in a row are one literal. Every node is a `<g class="rx-node" data-start data-end>` (place in the pattern), nested
  like the tree. `captures` (texts of the selected match per group, null = not set) are shown on the group frames. Text widths
  are measured with a canvas in the fonts of the CSS (`.rx-text` 11px base, `.rx-text-mono` 12px mono). No line wrapping.
- `RegexDiagramView` (`new RegexDiagramView(container)`, `setContent(svg|null)`, `reset()`, `fitAll()`, `center()`, `zoomBy(factor)`,
  `focusElement(el)` (double click on a `.rx-node`: it takes 60 % of the viewport, at most scale 2, centered),
  `destroy()`; the buttons top right call the last three, outside the canvas so they don't start a drag): pan / zoom of the
  diagram by a CSS transform (`el.style`). Start view: the whole diagram if it fits with a scale >= 0.6, else 0.6 with the
  start (left / top) in view; it follows every new diagram until the user zooms (wheel, around the mouse, 0.2–3) or drags,
  double click goes back to it. An edge of the diagram can be moved at most to the middle of the viewport. The global
  `svg { max-width: 100% }` is turned off for the diagram.
- Diagram <-> pattern: the node under the mouse, or else the innermost node at the mouse position / caret in the input
  (`_innermostNodeAt()`), gets `is-active`, and its range is marked in a layer behind the transparent input
  (`.regex-editor__mirror`, scrolled with the input). The mouse position in the input assumes a monospace font.
- `RegexMatcher.findMatches(source, text, { caseInsensitive, mode: 'all'|'lexer', limit })` -> `{ ok, error, matches: [{ line,
  start, end, groups: [[start, end]|null] }], truncated }`: the real engine, flags `gd` (+ `i`), line by line (`splitLines()`).
  `lexer`: tried at every position from the line start, behind a match or one char further, never at the line end.
- Matching runs in `RegexMatchWorker.js` (one request per frame); without an answer after 1.5 s the worker is terminated
  and a timeout is shown (catastrophic backtracking).
- `RegexSupportCheck.check(source, { caseInsensitive, allowEmpty })` -> `[{ level: 'error'|'warning', code, message, start, end }]`
  (errors first). Error: does not compile with the highlighter flags (`invalid`), inline flags like `(?i)` (`inlineFlags`).
  Warnings from the `@eslint-community/regexpp` tree (non-unicode mode): `lineBreak` (`\n`, `\r`), `anyIncludingLineBreak`
  (`[\s\S]`, `[^]`), `lookaheadTrailingSpace`, `unicodeProperty` (`\p{..}` / `\P{..}`), `unicodeCodePoint` (`\u{..}`),
  `emptyMatch`, `lookbehindLine` (lookbehind at the pattern start), `astralInClass` / `astralQuantified` (chars outside the BMP).
  Messages: `languageEditor.regexEditor.check.<code>`. `getCaptureGroupNames(source)` -> names by group (null = unnamed).
- Step debugger: `RegexEngine.runRegex(source, line, pos, { ignoreCase, maxSteps = 100000, record })` -> `RegexRun`
  `{ ok, unsupported, matched, start, end, captures, steps, limitHit, hasLookbehind, furthest }`: own backtracking interpreter
  over the regexpp tree, one attempt at `pos` (like the lexer). Semantics of JS without `u`: chars by code unit (`i` via
  Canonicalize), classes / escape sets / `.` tested with the real engine on one char, RepeatMatcher (captures cleared per
  iteration, empty iteration after the minimum fails), atomic lookaheads, back-reference to an unset group matches empty.
  Lookbehind simplified (content matched forward from p = pos..0 and has to end at pos): matches like JS, captures inside can
  differ. Not supported: modifiers `(?i:)` (`ok: false`). Steps `{ kind: match|fail|backtrack|enter-group|exit-group|success|failure,
  start, end (node), from, pos (text), captures }`; `furthest` = furthest text position a node matched to. Too many steps or a too
  deep recursion -> `limitHit`. Checked against the real engine with every regex of the presets at every position of their
  example lines (sticky `y` + `d`, ~3.5 million attempts, no difference).
- `RegexDebugBar` (`new RegexDebugBar(element, { onChange, onStop })`, `setRun(run, { source, line, lineIndex, col, startLabel })` (another start -> step 1, a new pattern keeps the step),
  `action('first'|'back'|'next'|'last'|'stop')`, `stop()`, `getStep()`, `getStart()`): the bar between the diagram and the pattern,
  hidden until the bug button of the diagram tools (or F10 / F5 …) shows it at the first step (`_setDebugVisible()`); its stop
  button hides it again. The run starts at the selected match, else at the caret in the example (`_setCaretStart()`: a caret in
  a match selects that match like a click on its row, elsewhere it lets the selected match go). The line of the selected match
  (or, with the bar open, of the caret start) gets `is-marked` (lighter background). While active the line of the run shows the range start..pos and a cursor (`_debugLineHTML()`), the diagram the
  captures of the step and its node (`is-step`, `is-step--<kind>`; `_nodeForRange()`: exact range, else the smallest around it).
- Glossary: the book button next to the pattern opens a column right of the editor (`_setGlossaryVisible()`, the modal gets
  `has-glossary` and is wider; open / closed is kept for the session). `RegexGlossary` (`new RegexGlossary(element, { onClose })`,
  `focusSearch()`) renders `REGEX_GLOSSARY` (`RegexGlossaryData.js`: categories with entries `{ id, token, hl?, examples: [{ pattern,
  text, flags? }] }`, two examples each) as `<details>`; texts in `strings/RegexGlossary.js` (`categories.<c>`, `entries.<id>.{ title,
  text, ex1, ex2, hl? }`, hl = how the highlighter handles it). Examples are matched with `findMatches()` (marks like the editor),
  the pattern can be copied. The search (words, all must occur) covers token, texts of the UI language and example patterns; with
  3 hits or fewer they are opened. A new entry needs its texts in both languages and two examples.
- CSS: `styles/RegexEditor.global.css`; colors `--regex-match-bg`, `--regex-match-bg-alt`, `--regex-match-border`,
  `--regex-group-1` … `--regex-group-6` (dark + light in `main.global.css`).

### Built-in Language Presets

Built-in languages live in `core/presets/LanguagePresets/<Name>LanguagePreset.js`. Each file exports
`create<Name>Language()` and `create<Name>LanguageStyles(langDef)`, and must be registered in the
`LANGUAGE_PRESETS` list in `LanguagePresets.js`.

Presets are rebuilt on every start. `registerLanguagePresets()` (`init/InitPresets.js`) therefore replaces
the random state/rule ids with stable ones derived from the names:
`syntaxState_<langId>_<stateName>`, `syntaxStateRule_<langId>_<stateName>_<ruleName>` and, for the preset
styles (themes store the selected style by id), `highlightStyle_<langId>_<styleName>` (characters
outside `A-Za-z0-9_-` become `_`, duplicates get `_2`, `_3`, …). All references (`rootStateId`,
transitions, `innerStateId`, `includeStateId`, preset styles) are rewritten too. Renaming a state or
rule in a preset changes its id, which breaks user styles that reference it.

`registerPresets()` (async, awaited by `bootstrap()`) registers the languages before the doc themes, because built-in themes get their
`settings.langStyleIds` from `DOC_THEME_PRESET_LANG_STYLES` (`core/presets/DocThemePresets.js`):
theme id -> list of preferred style names, each language uses the first one it has (e.g. light themes
use `Light+`). Languages without a match fall back to their first style.

---

## 12. Editor Helpers

`views/docEditor/components/docEditorArea/helpers/ToolbarHelper.js`

```js
insertLinePrefix(textarea, prefix, onChange)
wrapSelection(textarea, before, after, onChange)
insertCodeBlock(textarea, onChange)
insertTable(textarea, onChange)
insertTree(textarea, onChange)      // ```tree template on its own lines
insertFootnote(textarea, onChange)  // [^n] at the cursor (next free number), `[^n]: ` at the end of the entry (cursor there)
getFootnoteLabels(lines) -> { defined: Map<label, text>, used: Set<label> }   // outside of code
insertLink(textarea, text, url, onChange)
getSelectedText(textarea)
toggleComment(textarea, onChange)   // wraps the selected lines in <!-- --> or unwraps them (Ctrl+#)
moveLines(textarea, direction, onChange)  // moves the cursor line / selected lines up (-1) or down (1), the selection moves along
                                    // (format actions 'move-line-up' / 'move-line-down', Editor:moveLineUp / Down: Shift+Alt+Up / Down, only in the input)
toggleCheckMark(textarea, onChange) // adds `[ ] ` to the selected lines (`- [ ] ` if no list item) or toggles [ ] / [x] (Ctrl+Shift+X)
continueListOnEnter(textarea)       // Enter in a list item: next item (`3.` -> `4.`, `n.` stays, `[ ]` after a check mark), empty item ends the list; false = not handled
syncScrollPosition(editorElement, previewIframe)
```

Scroll sync (split mode only, editor -> preview): editor line tops are measured in a hidden copy of the
textarea (cached per content, width and styles), the preview's `docPreview.getLineAnchors()` returns
`[{ line, top }]` for every `[data-line]` block. A reference position of the editor is mapped to the
preview by interpolating between the anchors around it (framed by start 0 and end = content height) and
placed at the same relative viewport height in the preview. The reference is the cursor line if it is
visible, otherwise a point that moves from the viewport top (scrolled to the start) to the viewport
bottom (scrolled to the end). When the cursor scrolls out of view (Ctrl+Up / Down, mouse wheel), the
reference continues from where the cursor was last seen and moves from there to the viewport bottom /
top (`getOffscreenRatio()`, last visible state per editor in a `WeakMap`), so the preview doesn't jump;
after a content change or another cursor line it falls back to the plain sweep. While the editor scrolls
(same text, `scrollTop` changed since the last sync, `lastEditorScrolls`), the preview never moves against
the scroll direction: regions where many editor lines take little preview room could otherwise make it
briefly go back. Synced on editor scroll, on `keyup`/`mouseup` (only when the content equals
the last rendered one, otherwise the next render syncs) and after a re-render. Without anchors it falls
back to the scroll ratio.

### Text history (undo / redo while typing)

`helpers/EditorTextHistory.js`: own undo / redo for the doc editor input, one history per entry
(`Map<nodeId, { undo, redo, last, time, kind }>`, max 300 steps, lost when the view is left).
`Ctrl+Z` / `Ctrl+Y` / `Ctrl+Shift+Z` on the textarea (keydown, capture) and Undo / Redo of the context
menu (`beforeinput` `historyUndo` / `historyRedo`) are handled here and never reach the browser undo or
the project undo shortcuts.

- Typing is one step until a pause of 1 s, a switch between writing and deleting, a line break, a
  click or a cursor jump. A step stores the text and the selection before it.
- Changes from code (toolbar, structure edit, autocomplete, replace) are their own step:
  `sync()` runs at the start of `DocEditorArea._renderPreview()`, where every content change ends.
- `load(nodeId, value)` in `_loadActiveNode()`: keeps the history of the entry if its text is unchanged,
  otherwise starts a new one (content changed from outside: project undo, replace in all entries, reload).
- Undo / redo sets the text and selection, dispatches `input` (the editor saves the content, which is
  a project change with the key `content:<nodeId>`) and scrolls to the cursor (`highlighter.scrollToPosition`).

```js
const textHistory = new EditorTextHistory(textarea, () => activeNodeId, { scrollToPosition? })
textHistory.load(nodeId, value)
textHistory.sync()
textHistory.undo() / textHistory.redo()   // -> false if nothing to do
textHistory.destroy()
```

### Line numbers

`helpers/EditorLineNumbers.js`: `.editor-line-numbers` in `.editor-input-wrapper` before the input container
(same font and line height as the input). One number per source line at the top of its highlighter line
(`highlighter.getVisibleLines()`, a wrapped line gets one number), only the visible ones (reused elements, `top`
via CSSOM). Width from `--line-number-digits` (at least 2). Rendered once per frame on textarea scroll /
`selectionchange`, `highlighter.onLayout(reason)` (`lines` = text changed, `size` = client area resized; without word wrap only a new height counts) and `refresh()` (word wrap,
tab size, entry load). The cursor line gets `--active`. Click selects the line (with its line break), dragging
selects several (scrolls along above / below), the wheel over the numbers scrolls the input.

```js
const lineNumbers = new EditorLineNumbers(textarea, highlighter, inputContainer)
lineNumbers.setEnabled(bool) / lineNumbers.refresh() / lineNumbers.destroy()
```

Highlighter queries used by it: `getLineCount()`, `getLineIndexAt(position)`, `getLineRange(index)` -> `{ start, end }`,
`getLineIndexAtY(y)` (content y, scroll included), `getVisibleLines()` -> `[{ index, top }]`, `onLayout(cb(reason))` -> unsubscribe.

### Highlighting

`helpers/EditorHighlighter.js` + `helpers/EditorTokenizer.js`: the textarea stays the input (undo, selection,
IME and the helpers above keep working) but its text is transparent. `.editor-highlight` lies behind it in
`.editor-input-container` with the same font, padding and wrapping (shared rule in `DocEditorArea.css`), sized to
the textarea's client area and moved with its scroll position. One `.editor-highlight__line` per source line.

```js
const highlighter = new EditorHighlighter(textarea, { getRefError?(slug) -> string|null, getTagInfo?(name) -> { unknown, description }, getActiveTags?() -> string[]|null })  // inserts the layer before the textarea
highlighter.update()    // renders the changed lines; `input` events call it, after textarea.value = ... call it yourself
highlighter.refresh()   // renders every line again (link states changed, other project)
highlighter.setProblemLines(Map<lineIndex, { messages, severity }>) // underlines lines (console problems), messages as tooltip
highlighter.updateTagLayers() // after a preview filter / tag overlay change: dims the outermost excluded tag sections (getActiveTags), highlights all with isTagOverlayOn; markers included
highlighter.destroy()
tokenizeLine(line, state, { getRefError?, isFootnoteValid?, unclosed?, getTagInfo?, tagMarkerIssues? }) -> { html, state }   // INITIAL_LINE_STATE, lineStateKey(state)
findUnclosedLines(lines, getStartState, getEndState) -> Set<lineIndex>   // openers without an end: code fence / comment open at the end,
// multi-line { block ended by a blank line or the end, ::: Title without :::. The highlighter re-renders those lines with
// unclosed: true after every update (_markUnclosed), the opening marker then gets ehl-ref-broken (like broken links)
// and data-tooltip="Missing end "...""; tokens with data-tooltip set the textarea title while the mouse is over them.
// getRefError: DocEditorArea returns "Unknown link ..." / "Broken link: <getLinkStatus reason>", the link gets ehl-ref-broken + that tooltip
// Embeds {props}![alt](target "title"): props like property blocks (an invalid {...} stays text), alt as link, target as
// link-url; getEmbedError(target) (DocEditorArea: asset not in the project) marks the target ehl-ref-broken + tooltip.
// The highlighter is refreshed on session:change:openProject:assets.
// Tag markers (comments on one line): ehl-tag, names ehl-tag-name with data-tag (color: --tag-color, see §5 Tags) and the
// description as data-tooltip. Invalid expressions and unknown names (getTagInfo, only with a project tag list) get ehl-ref-broken.
// Missing end / end without section need the whole text: update() runs findTagRanges() and passes tagMarkerIssues
// (problem of the n-th marker of the line); lines whose problems changed are rendered again (_markTagIssues).
```

`update()` compares the lines with the last ones (unchanged start and end), tokenizes the changed lines and
continues with the following lines only while their start state differs (`{ fence, comment, props }`: open
code fence, `<!--` comment, multi-line `{ }` property block). In `DocEditorArea` every change goes through
`_renderPreview()`, which calls `update()`.
Footnotes: `update()` collects the defined labels (`getFootnoteLabels()`); when the set changes, every line is
tokenized again, so `[^label]` without a definition is `ref-broken`, otherwise `ref` (definition prefix too).

Tokens are `<span class="ehl-<token>">`, the token names are the ids of `EDITOR_COLOR_TOKENS`. The syntax
follows `MarkdownParser.js` (headings h1-h4, `**`/`*`/`_`, inline code with `{props}`, fences, `[text](url)`,
`[[slug|Text]]`, `{#anchor}`, property blocks, comments, lists, quotes, `---`, table pipes).
Code block content gets one color, it is not highlighted per language.

`@common/EditorColors.js`: the highlighting tokens. Their colors are `--editor-color-<id>` in the dark and light
blocks of `main.global.css`, the active app theme overrides them on `<html>` (group "Doc editor highlighting" of
`@data/AppThemeManager.js`, editable in Preferences -> App theme).

### Console (`DocConsole`, `@data/ConsoleManager.js`, `@data/ProblemCheck.js`)

Bar below the editor and the preview (slot `console` of `DocEditorView`) with the number of errors, warnings and
messages; pulled up or clicked it lists them, a click on a row opens the entry at the line. It never opens by itself.
Right click (`openMenu()`): copy the row, go to its place, copy all shown rows (scope and severity filter applied), as
plain text `[time] Severity: message (entry path, line N)`.
`ConsoleManager` (`initConsole()` in the bootstrap) keeps the content of the open project and is filled only by events:
`console:problems` (state: the list of a source for an entry, replaced every time, so fixed problems disappear) and
`console:message` (log entry with time). Read with `getConsoleProblems(nodeId)` / `getConsoleMessages()`, `clearConsoleMessages()`.
Texts are plain UI texts (`t()`), the console escapes them.

`startProblemChecks()` (while `DocConsole` is mounted) runs the checks of `CHECKS` (`source: content => problems`) over every
entry of the project, 800 ms after the last change and only for entries whose content changed. New kind of problem that
depends only on the text of an entry: add it to `CHECKS`. `diagram`: `findDiagramProblems()` (`diagrams/DiagramCheck.js`),
new diagram types need nothing extra. `properties`: `findPropertyProblems()` (`markdownParser/PropertyCheck.js`) warns about blocks that look like properties but can't be read (`_findUnreadableBlock()`, e.g. a missing `;`),
properties without effect in property blocks (code, tree, table with its col / row / cell entries, `[toc]`, list, section,
embed alone on its line) and in front of inline embeds / inline code: `findPropertyIssues()` against the property definitions
(§14 Property definitions: unknown names, missing / needless / invalid values), col / row / cell entries outside tables,
blocks above no element with properties (`getPropertyElement()`). Embeds are checked by their preview type
(`resolveEmbedSourceType(rawTarget, props, project)` in `Embeds.js`, `getEmbedTypeProperties()`): a property of another
type gets `embedUnused` (`getEmbedTypeLabel()` in `EmbedTypes.js`, re-exported by `@data/AssetImport.js`); without project
or with a target that isn't found all embed properties count (`getAllEmbedProperties()`).
Comments are read like the parser does (`markComments()` in `Properties.js`, also used by `removeMeta()`): `<!-- {...} -->`
on its own lines is checked as a property block, other comments are skipped; problem lines are mapped back to the entry.
The checks get `(content, project)`; `startProblemChecks()` checks again when the assets change. Diagram blocks are left to their type.
Problems that depend on other entries, links, files or tags: `findProjectProblems()` (`@data/ProjectCheck.js`, source
`project`), run for all entries at the end of every check and sent only where they changed. `scanEntry(node)` keeps what an
entry contains (links, anchors, file targets with lines) until its text changes. Errors: unknown / broken `[[slug]]`, missing
asset, embed of a path outside the project; warnings: tag problems (`findNodeTagIssues()`), an anchor that exists several
times; info: empty entries (no text, or only a title without child entries; not folders) and anchors no link points to.
Diagram properties are checked the same way by `DiagramCore._render()` (texts `structure.problems.*` with element `diagram`).

### Find & Replace

`components/docFindWidget/DocFindWidget` (component in `.editor-find-slot`, top right of the split pane, so a narrow editor
doesn't clip it; props `{ textarea, highlighter, getProject }`):
find / replace box like in VS. Options in `session.editorSearch`: match case, whole word, regex (`$1`, `$<name>`, `$&`,
`$$` in the replacement), preserve case. Scope ("Look in"): selection, this entry, this tab, all tabs.

- `entry` is the default scope. The selection scope (shortcut or dropdown) searches in the selected text; otherwise a
  selection inside one line becomes the query. The selection range moves along while typing and is shown with a
  `range` mark. Opening another entry switches back to `entry`.
- The box is at most 340px wide and only shrinks with the whole split pane (the input fields shrink first).
- Matches of the open entry are shown with `highlighter.setMarks()` (max 1000, the current one as `active`).
- Next / previous (`Enter` / `Shift+Enter`, `F3` / `Shift+F3`) continues in the next entry with matches in the tab
  and all-tabs scopes (`editor:select-range`, then the match is selected after the entry opened).
- Replace (`Enter` in the replace field): the first press selects the current match, the next one replaces it
  through `execCommand` (undo history) and selects the next match.
- Replace all (`Ctrl+Alt+Enter`): always shows `helpers/ReplacePreviewModal.js` first, also for one entry. It lists
  every match with its line before / after and the nearest non-blank line above and below, tabs, entries and single
  matches can be unchecked. Tabs and entries are collapsible, at the start only the first tab and its first entry are
  open. The footer arrows and `FindNext` / `FindPrevious` step through the matches (the entry of the new match opens,
  the previous one closes), `Space` checks / unchecks the current match. While it is open, `isReplacePreviewOpen()`
  is true and the `DocFindWidget` ignores `editor:find:next`. Applying: the open entry via `editor:replace-content`, the others in one
  `notifyOpenProjectChange(..., 'tabs:nodes')`, then `rebuildLinkUsages()`. Other entries can't be undone (no undo
  system yet), they stay unsaved changes.
- Every search publishes `editor:search:results`; the "Search" tab of the right sidebar lists them by tab and entry
  (max 500, click selects the match).

Scope: `session.editorSearch.scope` is the scope of the open search, `savedScope` the last one chosen in the
dropdown (session only, default `entry`). `Find` / `Replace` and `F3` (while closed) open with `savedScope`; the
`Find:<scope>` / `Replace:<scope>` shortcuts open with their scope for this search only, `savedScope` stays.
A saved `selection` without a valid selection searches the entry, `savedScope` stays `selection`.

Shortcuts (`InitHotkeys.js`, context `docEditor`, one per scope so they can get own combos):
`Find` `Ctrl+F`, `Find:entry` (no key), `Find:selection` `Ctrl+Alt+Shift+F`, `Find:tab` `Ctrl+Alt+F`,
`Find:all` `Ctrl+Shift+F`, `Replace` / `Replace:<scope>` the same with `H`, `FindNext` `F3`, `FindPrevious` `Shift+F3`, `Find:matchCase` `Alt+C`,
`Find:wholeWord` `Alt+W`, `Find:regex` `Alt+R`, `Find:preserveCase` `Alt+P`, `Find:replaceAll` `Ctrl+Alt+Enter`.

```js
// @common/TextSearch.js (pure)
createSearchRegex({ query, matchCase?, wholeWord?, useRegex? }) -> { regex, error }   // flags gmu(+i)
findMatches(text, regex, { from?, to?, limit? }) -> [{ start, end, text, groups, named }]  // empty matches skipped
getReplacement(match, template, { useRegex?, preserveCase? }) -> string
applyReplacements(text, [{ start, end, replacement }]) -> string
getMatchContext(text, match) -> { line: { number, text, start }, before, after }   // before/after: nearest non-blank lines

// @data/ProjectSearch.js
SEARCH_SCOPES                                                   // ['selection', 'entry', 'tab', 'all']
getScopeEntries(project, scope, { activeTabId, activeNodeId, activeTags? }) -> [{ tab, node }]   // tree order, without entries excluded by activeTags
searchProject(project, options, { scope, activeTabId, activeNodeId, selection?, withReplacement?, activeTags? })
  -> { error, groups: [{ tab, node, matches }], total }        // only entries with matches; activeTags (preview filter) also skips excluded tag regions

// EditorHighlighter
highlighter.setMarks([{ start, end, type: 'match' | 'active' | 'range' }])   // behind the text, set again after edits
highlighter.scrollToPosition(position)
```

### Structure Edit (properties of tables, code blocks, tree blocks, lists, sections and [toc])

`helpers/EditorStructureEdit.js`: while the cursor is in a table, a code block, a `[toc]` line, a bullet list, a section or the property block above it, an
edit button (`.editor-structure-edit`) sits in the left padding next to the first line (the property block or the
element). The button or `Edit:structure` (`Ctrl+.`, `editor:edit-structure`) opens `helpers/StructureEditModal.js`.
Applying replaces the property block and the opening fence line in one `execCommand` (undo history); an empty
result removes the block. Unknown properties are kept.

- Embed (type `'embed'`, `{ firstLine, line, embed, index }` from `findEmbedsInLine(line, { links: true })`): found when
  the cursor column is inside an embed or a normal link `[text](target)`, before every block structure (not in code
  blocks / comments). Form: `helpers/StructureEditEmbed.js`
  (`createEmbedForm({ embed, project, languages, overlayId })` -> `{ html, bind(modal), read() }`): "Show preview"
  (`embed.preview`; off: a normal link `[text](target)`, props and title dropped, the other fields hidden), target (asset list),
  alt, `as` (automatic = detected type), layout (common props), the props of the type (image: `fit`, `clip` with
  `helpers/ClipEditor.js`: draw / move / resize a rect on the image, px or %; text: `lines`, `lang`), props the type
  doesn't use (remove / keep) and for own assets how the file is shown by default plus a button to the asset manager
  (on top; afterwards the target follows a rename, going to an entry closes both). `read()` -> `{ text }`; applying
  replaces only the embed's range in the line (changed meanwhile: the embed with the same `index` in the line).
- `[toc]`: title, look (`style`, default `card` is left out), headings (`depth` 1-3, all = left out), `numbered`.
- Section (type `'section'`, `structure.section = { indent, title }`): found on its `::: Title` line, or as the innermost
  section around the cursor when no other structure is there (`_enclosingSectionStart()`, `elementEnd` = closing `:::`).
  Title (required, rewrites the opening line via `buildStructureHead(..., title)`) and `open`.
- Tree block (code block with the language `tree`, type `'tree'`): `collapsible`, `collapsed` (all open = left out, `1`-`3`).
- Diagram block (code block `diagram:<type>` of a registered type, type `'diagram'`): the diagram editor
  `helpers/diagramEditor/` (`createDiagramForm({ typeId, code, props, project })`, `code` null = new diagram with a type
  select; toolbar button / `Format:diagram` `Ctrl+Shift+M` -> `EditorStructureEdit.openNewDiagram()`, inserted at the
  cursor). The entries of the type as lists (`DiagramList`: fields per row, moved by its grip via `DragDropHelper` (`getScrollTop`: auto scroll below the sticky preview), insert / remove, selects of other
  entries by key, `valid()` marks fields), a field per registered property (common ones and the type's, from their
  definition: `getPropertyFieldType()`, values, `valid`, `form`) and a live preview
  (`buildNodePreview` of the block in an iframe, a new frame replaces the old one once loaded). Applying writes the whole
  block again (`_applyDiagram`: property block to the closing fence); the text comes from the type's editor model
  (`registerDiagramEdit(id, { read, write, empty })` in `diagrams/<Type>Edit.js`; ids are references by key, so a rename
  follows everywhere). Comment lines stay in front of the entry below them (`attachComments()`), lines that couldn't be
  read are dropped (the dialog names them).
- Bullet list (consecutive `-` / `*` lines, type `'list'`): bullet style for level 1-3, written as `bullet=a,b,c` up to the
  last chosen level (levels in between get the default, or level 1's style); nothing chosen = left out.
- Code block: language (with suggestions), `copy`, `numbers`, language tag (language name / custom `label` / `label=none`), indent guides (off / `indent=N` / `indent=tab`).
- Table: a grid of the content (`helpers/TableGridEditor.js`) above the properties (Alt + arrow keys move between cells): body rows and columns are dragged by the grip in their
  head (pointer events, a line marks the gap, Escape cancels), inserted and deleted, the alignment of a column (separator row)
  is cycled. Only the grid scrolls (at most 360px high), the properties below don't; after a change the scroll position stays and the
  changed row / column is scrolled into view. Properties: `striped` (row, col; only rows is written as plain `striped`), `hover` (cell, row, col) and a list of
  `col` / `row` / `cell` targets with `hl`, `align`, `width`, `line` (only the fields of the type are shown, the
  index is validated). Targets follow moved / inserted / deleted rows and columns (`onReorder` index maps, cells that
  are no longer one range are split, targets without index are removed). With a changed grid the whole table is
  written again with aligned columns; otherwise only the property block changes.

```js
// helpers/EditorStructures.js
findStructureAt(lines, lineIndex, getLineState) -> { type: 'table' | 'code' | 'toc', elementStart, elementEnd,
  props: { start, end } | null, firstLine, fence?: { indent, ticks, lang, rest } } | null
readStructureProperties(lines, structure) -> { props, targets: [{ type, index: '0,2-4', props }] }
formatStructureProperties(properties, indent?) -> string   // '' without properties, one line up to 80 chars
formatPropertyList(props) -> string                         // 'a=1 b="x y" flag' (no braces), used for embed props
findEmbedPropertyBlock(lines, lineIndex, embed, getLineState) -> { start, end } | null   // block above an embed alone on its line
findLineBelowPropertyBlock(lines, lineIndex, getLineState) -> number | null              // line below the block at the cursor
buildStructureHead(structure, lines, propertiesText, lang?) -> string   // new text for firstLine..elementStart
parseMarkdownTable(tableLines) -> { header, aligns, rows }   // split like the parser ([[a|b]], inline code), '\|' -> '|'
formatMarkdownTable(table, indent?) -> string                // aligned columns, '|' in cells escaped as '\|'

highlighter.getLineBox(lineIndex) -> { top, height }   // in the textarea's client area
```

`parsePropertyBlock()` is exported from `MarkdownParser.js` for this. Table cells may contain an escaped `\|`
(the parser doesn't split there and shows a `|`).

### Suggestions

`helpers/EditorAutocomplete.js`: list at the cursor (`SuggestPanel`, positioned at
`highlighter.getCaretRect()`). Opens on `input` when the context has suggestions and the query is long enough,
or with `Ctrl+Space`. Arrow keys select, `Enter` / `Tab` insert, `Escape`, arrow left/right, a click into the
textarea or blur close it. A list that opened by itself with an empty query (`minQuery` 0, e.g. after `{`) lets
`Enter` through as a line break until an item is chosen with the arrow keys (`Tab` still inserts). The keydown listener is a capture listener, so it runs before `addTabIndenting` /
`addLineBreakIndenting`. Inserting uses `execCommand('insertText')` (undo history, fires `input`).

```js
const autocomplete = new EditorAutocomplete(textarea, highlighter, { getProject })
autocomplete.open(manual?) / close() / isOpen() / destroy()
// Lines of a ```diagram:<type> block (state.diagram = type id) get the tokens of the type's syntax (DiagramSyntax.js, §14),
// mapped to the editor colors by DIAGRAM_TOKENS; other code blocks are one ehl-code-block.
highlighter.getLineStartState(lineIndex)   // { fence, diagram, comment, props } at the start of a line
highlighter.getCaretRect(position)         // { left, top, bottom } on screen, measured in the highlighted line
```

`helpers/EditorCompletions.js`: `getCompletions({ lines, lineIndex, column, lineState, project, nodeId })` ->
`{ from, query, minQuery, passEnter?, items: [{ label, detail?, insert, reopen?, select?, fence? }] } | null`. Items are filtered by the
query (prefix matches first, max 50). `select: [start, end]` (offsets in `insert`) selects a snippet placeholder
after inserting (equal offsets only place the cursor). `passEnter` lets Enter through for a list that opened by
itself although a query is typed (snippets of normal characters like `<` or `:::`). Snippets are not offered in
inline code or after a backslash. `EditorAutocomplete` takes `getNodeId` for the anchors.

| Context | Suggestions | Opens after |
|---|---|---|
| `[[slug` | project links (slug, name -> target), adds `]]` if missing | `[[` |
| ` ```lang `, ` ```diff:lang ` | project and preset languages (name + aliases), `diff` and `diff:` (keeps the list open for the language); a final choice with nothing behind the cursor closes a still open block (`

` + fence, cursor in the empty line) | 1 character, after `diff:` right away |
| inside a ` ```diagram:<type> ` block | names of the block, keywords, arrows and shapes of the type at the position (`complete()` of its syntax, `DiagramSyntax.js`), none in comments and texts | 1 character at the start of a line, right away after an arrow, a name + space, ... (Enter always passes, Tab inserts) |
| `[^label` | footnote labels of the entry (definition text / "No definition yet"), adds `]`; at the start of a line it writes a definition (`label]: `) and undefined labels come first | `[^` |
| `[` | `[toc]` at the start of a line (adds `]` if missing, letters filter it); right after `[` also `[text](url)` (`text` selected), `[[` and `[^` (both reopen their own list) and, after a list marker, `[ ]` / `[x]` | `[`, closes when nothing matches |
| `<`, `<!`, `<!-`, `<!--` | `<!--  -->` (cursor inside); at the start of an empty line also a multi-line comment; tag section `<!-- tag:  --><!-- /tag -->` (on own lines at the start of an empty line too, cursor at the expression, reopens the names) and `<!-- /tag -->` | `<` (Enter passes, see below) |
| `<!-- tag: ` and after `!`, `&&`, `\|\|`, `(` in it | tag names of `settings.tags` (description as detail), without a list the names used in the project | right away |
| `:::` alone at the start of a line | `::: Title` + empty line + `:::`, also with `{open}` above (`Title` selected); not when a section above is still open (then it closes it) | `:::` (Enter passes) |
| `- ` / `1. ` / `n. ` of the first item of a list | `[ ] ` / `[x] ` | right away |
| `{#anchor` | slug of the heading of the line, anchors that links of the project point to in this entry but that are missing (names already in the entry are left out), adds `}` if missing | `{#` |
| `![alt](`, `[text](assets/` (also `<assets/`) | assets of the project (type as detail), written as `assets/<name>` URL-encoded (in `<...>` as is), adds `)` / `>)` if missing | right away (links: only after `assets/`) |
| `{...}` directly in front of `![` | properties of the embed's preview type (resolved like the builder, an `as=` in the block counts; `EMBED_PROPERTIES`), values of `align`, `float`, `display`, `as`, `fit`, `lang` (languages); without `}` (only right before `![`) flags and values add it | like property blocks |
| `{lang=` | languages (inline code) | `=` |
| `{ ... }` on its own line(s) | properties of the element below (table / code block / ` ```tree ` / `[toc]` / unindented `-` `*` list / an embed alone on its line (its type's properties like `{...}![`); table + code if unknown inside a multi-line block). On the `{` line: right after `{` also `#` (anchor: writes `{#}` with the cursor before `}` and reopens the `{#` list) as the last item, and only `#` if no element is directly below; `col` / `row` / `cell` targets, values of `hover`, `striped`, `align`, `label`, `style`, ... | right away at a fresh position (after `{`, `;`, a `col 1:` target, an empty line of a multi-line block), else 1 character; values right after `=` |

The property definitions are in `EditorCompletions.js` (`TABLE_PROPERTIES`, `CODE_PROPERTIES`, `TOC_PROPERTIES`, `TREE_PROPERTIES`, `LIST_PROPERTIES`), keep them in sync
with `MarkdownParser.js` and the format guide (`FormatGuideBuilder.js`).

```js
EDITOR_COLOR_TOKENS                    // [{ id, name }]: text, markup, heading, bold, italic, code, code-block, link, link-url,
                                       // ref, ref-broken, anchor, escape, property, property-value, comment, tag, list, quote, table, selection,
                                       // search-match, search-active, search-active-border, search-range
applyEditorColors(element)             // removes old inline --editor-color-* variables (the colors come from the app theme)
getEditorColorVar(id)                  // '--editor-color-<id>'
```

---

## 13. Tree, Tabs & DragDrop

```js
// views/docEditor/components/docSidebarLeft/helpers/TreeHelper.js
renderTree(nodes, { activeNodeId, collapsedNodes, searchQuery, componentInstanceId })
setupDragAndDrop(container, onReorder)

// views/docEditor/components/docSidebarLeft/helpers/TabManagerHelper.js
const tabManager = new TabManager(containerEl, { onRenameTab, onDeleteTab });
tabManager.render() / tabManager.destroy()

// @common/DragDropHelper.js
const dnd = new DragDropHelper(containerEl, {
  itemSelector, handleSelector, idAttribute, placeHolderClass,
  nestable = false, nestZoneRatio = 0.25, getDropPositions, getScrollTop, onReorder,
});
dnd.destroy()
// while dragging, the nearest scrolling parent scrolls near its top / bottom edge (40px, dragover on the
// document); getScrollTop() -> viewport y of a lower top edge (e.g. below a sticky element).
// Only a drop on the list applies the move: Escape (the browser ends the drag) or a drop outside cancels it
// and restores the scroll position.
const stop = addDragEscape(onEscape)   // pointer drags: Escape (capture, stops other listeners) -> onEscape()
                                       // restores the state from the drag start; call stop() when the drag ends
// used by ResizeController (onResizeCancel), ColorPicker, ClipEditor, RegexDiagramView, EditorLineNumbers, tutorial bubble
```

---

## 14. Markdown, HTML & Export

### MarkdownParser (`@core/markdownParser/MarkdownParser.js`)

```js
await parseMarkdownAsync(source, theme?, project?, options?)
setCodeHighlighter(fn) / clearCodeHighlighter()             // wired to syntaxHighlighter in Bootstrap
setHtmlCodeLineSplitter(fn) / clearHtmlCodeLineSplitter()
cleanupCodeBlockCache(cache)                                 // project.session.codeBlockCache
removeMarkdownMeta(markdown)                                 // without comments and property blocks (export search index)
addTransform(name, fn, pos = {}) / removeTransform(name) / getPipelineNames()
```

`MarkdownParser.js` holds the context, the simple block transforms (headings, blockquotes, rules,
paragraphs), the pipeline and the public API; importers only use this module. The other transforms
live next to it in `core/markdownParser/`, one module per element:

| Module | Content |
|---|---|
| `CodeBlocks.js` | highlighter hooks, code block cache, `extract-fenced-code`, `extract-inline-code`, restore + rendering |
| `CodeDiff.js` / `CodeTree.js` / `CodeIndentGuides.js` | diff blocks, tree blocks, `indent` guides |
| `diagrams/` | `diagram:<type>` blocks (`Diagrams.js`, `DiagramCore.js`, one file per type) |
| `Properties.js` | property blocks and comments (`comments`, `properties`, `unused-properties`, `removeMarkdownMeta()`) |
| `Escapes.js` | backslash escapes (`escapes`, `restore-escapes`) |
| `Tables.js` / `Lists.js` / `Sections.js` / `Toc.js` / `Footnotes.js` | the transforms of that element |
| `Inline.js` | bold / italic, links, link anchors, reference links |
| `Embeds.js` / `EmbedTypes.js` | embeds `![alt](target)` (`embeds`, restored after the code blocks), generated embed CSS, the preview types |
| `ParserUtils.js` | helpers shared by several modules (`FENCED_CODE_REGEX`, `ESCAPE_REGEX`, `isBlankLine`, `addLineAttribute`, ...) |

Code fences: `lang` or `diff` / `diff:lang` (lines starting with `+`/`-` become added/removed; `parseDiffLines()`: `+x` -> `x`, `+ x` -> `  x` (the marker becomes a space, the column stays), git format (every non-empty context line starts with a space) removes the first character of every line).

Comments: `<!-- -->` (also multi-line) outside of fenced and inline code are removed by the first
transform `comments`. Lines that only hold a comment are dropped (plus one blank line if the comment
stood between two), so they never render as empty lines. `ctx.lineMap` keeps the source line of every
remaining line for `lineAnchors`. An unclosed `<!--` stays text.

Escapes: a backslash before ASCII punctuation (`ESCAPE_REGEX`, exported from `MarkdownParser.js`, like
CommonMark) shows the character as text; before anything else the backslash stays. The `escapes` transform
(right after `comments`, so before every other syntax is found) replaces each escape outside of fenced and
inline code by `\x07` + `U+E000 + char code`; no transform reacts to it and heading ids skip it.
`restore-escapes`, the last transform, turns it back into the HTML-escaped character, so it also works at the
line start (`\#`, `\-`, `1\.`, `\:::`, `\[toc]`, `\{...}`, `\[^1]:`), inside property values (`title="a \"b\""`)
and in table cells (`\|`). `comments` skips escapes too, so `\<!--` starts no comment. `addTransform()` inserts
before `restore-escapes` by default. The editor highlights escapes as token `escape` (`EditorTokenizer.js`),
the export search index removes the backslash (`DocumentScript.js`).

Property blocks: `{...}` on its own line(s) directly above an element (no blank line between), or the
same inside `<!-- {...} -->`. Entries are separated by `;` or new lines, each one is
`[target:] name name=value name="quoted value"`. Targets: `col 1,3-5:`, `row 2:`, `cell 2-3,1:`
(row,col; 0-based, row 0 is the table header). Content that isn't valid property syntax (e.g. `{#anchor}`)
stays text. A valid block without an element below is removed in the `comments` transform.

```js
/** BlockProperties */
{
  props: { hover: 'row,col', copy: true },        // no target: the whole element (switches are `true`)
  targets: [
    { type: 'col', indices: [1, 3, 4, 5], props: { hl: true, width: '120px' } },
    { type: 'cell', rows: [2, 3], cols: [1], props: { hl: true } },
  ],
}
```

The `properties` transform attaches them: a code block gets `codeBlocks[i].properties`, any other
element gets a placeholder line `\x03P<i>\x03` (data in `ctx.properties[i]`) directly above it, which
the element's transform has to consume. `unused-properties` removes the leftover placeholders.

Tables (`parseTables`) follow GFM: exactly one header row directly above the separator row, the separator
must have as many cells as the header and each one must be `---` / `:--` / `--:` / `:-:` (otherwise the lines
stay text). The header sets the columns: body rows get empty cells or lose extra ones. A table without body
rows is allowed.

Table properties (`parseTables` / `createTableLayout`):

| Property | Target | Output |
|---|---|---|
| `hover=cell,row,col` (`hover` = `cell`) | table | `data-hover="..."` on `<table>`; col hover is set by `initTableColumnHover()` (`.tbl-hover-col`) |
| `striped=row,col` (`striped` = `row`) | table | `data-striped="..."` on `<table>` (`TABLE_STRIPE_TYPES`) |
| `hl` | row / col / cell | `.tbl-hl-row` on `<tr>`, `.tbl-hl-col` / `.tbl-hl-cell` on the cell |
| `width=120` / `120px` / `20%` | col | `width` attribute on the header cell; px also as `min-width` rule (`registerEmbedRule()`), so the table can get wider than the page and scrolls (not in the PDF, `Print.css`) |
| `line=3` (px, 1 - `MAX_TABLE_LINE_WIDTH` = 10) | row / col | `.tbl-line-b-N` / `.tbl-line-r-N` (`buildTableLineCSS()`) |
| `align=left\|center\|right` | col / cell | `.tbl-align-*` (cell > col > `:---:` of the separator row) |

Code block properties (`buildCodeBlockHTML`, applied after the highlight cache, which only holds the `<pre>`):

| Property | Output |
|---|---|
| `copy` | `.code-copy` (zero height) with `.code-copy-btn` at the top right, moved along while scrolling by `initStickyCodeCopy()` (`position: sticky` doesn't work there); click handled by `initCodeCopy()` (copies without line numbers, diff blocks without removed lines) |
| `label="Text"` / `label=none` | overrides the language tag text / removes the tag (`--no-tag`) |
| `numbers` | `.code-block-wrapper--numbered` becomes a grid: the tag (in the flow) sits above the number column `.code-line-numbers` in the same grid column, so both have the same width; the `<pre>` is unchanged next to it. Diff blocks get old/new numbers like git (`getDiffLineNumbers()`) |
| `indent=N` (1-16 spaces, `indent` alone = 4) / `indent=tab` (= project tab size, `getProjectTabSize()` from `@common/Common.js`, also used by the Tab key) | `addIndentGuides()` walks the rendered `<pre>` (lines end at `
` and between diff groups) and wraps the first whitespace character of every complete level in `.code-indent-guide` (inline-block, 1px inset box-shadow on the left in `--code-indent-guide`, inactive = `--ctext` at 35%). A tab is always one level. Blank lines keep the guides of their own whitespace; missing levels (like the deeper neighbour line, at most one level deeper than the line below) are added as empty `.code-indent-guide--virtual` spans that show the whitespace of that neighbour (`data-ws`) through `::before` (not copied) |

Inline code: `{lang=cpp}\`code\`` (properties directly in front, no space) is highlighted by
`renderInlineCode()` as `<code class="syntax-definition-highlight code-inline-highlight">`. A `{...}` that
isn't valid property syntax stays text. `_getLanguageTagsByText()` in `htmlBuilder/StyleCache.js` also collects these
languages for the language CSS.

Embeds: `{props}![alt](target "title")` (props directly in front like inline code; an invalid `{...}` stays
text). An embed alone on its line also takes a property block above it (`findPropertyBlockAbove()` in
`Properties.js`, also in `findEmbedLanguages`), merged with the props in front (those win); the structure edit
modal shows both merged and then writes all of them into the block above (removed when empty), the embed keeps none in front. `embeds` runs after `extract-inline-code` (code stays code) and puts `\x00EMBED<i>\x00`
(`ctx.embeds[i]`: `{ props, alt, title, target }`); escapes and inline code in alt / props are plain text.
Target (`resolveEmbedTarget()`): `assets/<name>` (`<...>` with spaces or URL-encoded) -> `kind: 'asset'`
(`asset` null if not in the project), `http(s)://` -> `'url'`, else `'other'`. `parseParagraphs` puts a line of
only embeds into `<div class="embed-line">`: alone `\x00EMBEDB<i>\x00` (default display block), several
`\x00EMBEDL<i>\x00` (side by side); there block elements (`<figure>`, code) are allowed, in the text only
`<span>`s. A line of only floating embeds gets `embed-line--float` (no margin) and the `<p>` of the same segment
above it `md-p--joined` (no bottom margin), so the text around reads as one paragraph. `restoreEmbedsAsync()` renders them after the code blocks.

Preview types (`EmbedTypes.js`): `registerEmbedType({ id, props, matches(target, ctx), render(env) })`,
`resolveEmbedType()`: `as=<id>` -> `asset.previewType` -> first type whose `matches` is true -> `card`.
`render` returns HTML or null (shown as card); `env`: `embed`, `ctx`, `markup` (`block` / `inline`),
`display`, `classes(extra)` (`embed embed--<display> embed--align-* embed--float-*`), `rule(css)`.

| Type | Props | Output |
|---|---|---|
| common | `width` / `height` (px or %), `align=left\|center\|right` (block), `float=left\|right`, `caption`, `display=block\|inline`, `as` | |
| `image` (image MIME types, assets and `https:` URLs) | `fit=contain\|cover` (both sizes set), `clip=x,y,w,h` (px of the original or %) | `<img class="embed-img">`, with clip `.embed-clip` (aspect ratio of the clip, the image moved / scaled in it), with clip + both sizes `.embed-clip-frame` (container, the clip fit in with `cqw`/`cqh`); caption: `<figure class="embed-figure">` (`display: table`, in the text a `<span>`). `width`/`height` attributes from `asset.meta` (px clips need them). Not loaded yet: no `src`, `data-asset-id` + `data-asset-pending` + `.embed--loading` |
| `text` (own assets: text MIME types, or an extension with a syntax definition) | `lines=N` (default `EMBED_TEXT_DEFAULT_LINES` = 4) or `lines=all` (`EMBED_TEXT_ALL_LINES`, max 500), `lang` | the first lines as code block (`renderCodeExcerpt()`, tag = file name) + `.embed-text__more` ("+N lines"); a shortened excerpt is `embed--openable` and holds the whole file (max 5000 lines, `numbers copy`) in a `<dialog class="embed-text__dialog">` that a click opens (`initEmbedTextDialogs()` in SharedRuntime: preview and exports); language: `lang` -> `asset.meta.lang` -> extension (`getEmbedTextLanguage()`, also in `_getLanguageTagsByText()`). Only alone on a line with display block; in a line of text a card (`embed--openable`, `role=button`) with the dialog in a `<template class="embed-text__dialog-tpl">` (no `<dialog>` in a `<p>`) that the runtime puts after the card on the first click. Waits for the bytes |
| `card` (default) | | `.embed--card`: extension badge, alt / name, domain or name; URLs as link; `.embed-card--missing` ("Asset not found") for missing assets / bytes and `other` targets; in a line of text a one-line chip (domain / name only as tooltip) |

`ctx.assets` (option `assets`, `AssetCache` API: `getUrl`, `load`, `isMissing`): default the cache of the open project
(`session.openProject`, also for its copies: same `session`), `project.exportAssets` for an export file, none for other projects. Images not loaded yet are requested with
priority `needed`. The runtimes (`SharedRuntime.js`: `initAssetLoading()`, `requestPendingAssets(root)`; node preview
on load, export document on every page shown) send `{ source: 'doc-assets', type: 'assets:pending', ids }` to the app;
`answerAssetRequest(event, project)` (`@data/AssetCache.js`, used by `DocEditorArea` and `ThemeDocPreview`) answers
each id with `{ type: 'asset', assetId, url | null }` once loaded (sets `src`, or `.embed--missing`), only for the open project.
Markdown links to assets (`[text](assets/name)`, `resolveAssetLink()` in `Embeds.js`, used by `parseLinks`): export
the file (`getLink()`: data URL download / relative path), PDF the text + `(file name)` (`.doc-ref-file`; the export
dialog warns per entry: `getExportWarnings(..., { pdf: true })`, `findPlainAssetLinks()`), missing `.doc-ref--broken`; in the app
`a.doc-asset-link[data-asset-link]` posts `{ source: 'doc-preview', type: 'asset:link', assetId }`, `DocEditorArea`
opens a text file in `AssetTextModal`, others in the asset manager.
`helpers/AssetTextModal.js` (`openAssetTextModal({ project, assetId, lang, theme })`): the whole file as a code block
with `numbers copy label` (`buildNodePreview()` in an iframe), for `[text](assets/..)` links. Text excerpts open their own
dialog in the page (see the `text` type).

`findEmbedsInLine(line, { links })` (editor, raw line: `\]` in the alt, `\![` is no embed, inline code skipped) ->
`[{ start, end, propsText, props, alt, target, title, preview }]`; an invalid `{...}` is not part of the range;
`links`: also normal links (`preview: false`), sorted by `start`.

Generated CSS: sizes and clips are rules, `registerEmbedRule(css)` (`&` = the element) -> class `emb-<hash>`
(same CSS, same class). `buildEmbedCss(html)` returns the rules a document uses; every builder adds them as
blob stylesheet (`buildEmbedStyleLink(html)` in `StyleCache.js`, last 32 kept). Static rules: `exportCss/Embeds.css`.

No `style` attributes: the app's CSP (`style-src 'self' blob:`) also applies to the blob preview
iframe and blocks them. Use classes or plain HTML attributes for generated markup.

Every highlight kind sets its own `--tbl-*` variable that is drawn as its own background layer, so
crossings stack and get brighter (stripes: `--tbl-stripe-row` / `--tbl-stripe-col`). Colors: `--table-hl`, `--table-hover`, `--table-stripe`.

Table of contents: a `[toc]` line (case-insensitive, with an optional property block above) becomes a
`\x04TOC<i>\x04` placeholder (`extractTocs`, `ctx.tocs`). After the inline transforms `buildTocs` gives every
`h1`-`h4` an `id="h-<nodeId>-<slug>"` (unique per entry, `-2`, `-3` ... for repeats) and replaces the placeholder
with `<div class="doc-toc">` (one line): the headings after it, nested by level relative to the highest one.
Properties: `depth=1-4` (lowest level, default 4), `title="..."` (`.doc-toc__title`), `numbered` (numbers like
`1.1` as `.doc-toc__num`), `style=card|tree|outline|leader` (`TOC_STYLES`, default `card`; class `.doc-toc--<style>`,
each style is its own CSS block in `htmlBuilder/exportCss/Toc.css`; `outline` always shows numbers, `leader` adds
`.doc-toc__leader` + `.doc-toc__arrow`).
Links are `.doc-toc__link[data-toc-target]`; `initTocLinks()` (preview + export) scrolls to the heading
instead of changing the hash.

Tree blocks: a fenced code block with the language `tree` (not `diff:`) is rendered by `buildTreeHTML()` in
`renderFencedCodeBlock()` instead of the code html (no highlighting, not cached), with its property block.
`parseTreeEntries()`: one entry per non-empty line; the prefix of whitespace, box drawing characters (U+2500-257F)
and `|` / `` ` `` with following `-` counts as indentation (tab = project tab size), the level is relative to the
lines above (stack of widths). `+ ` / `- ` / `! ` after the prefix = marker (starts collapsed / open / never
collapses), text after whitespace + `#` = comment. A trailing `/` or `\` (removed) or children make a folder.
Output: `.doc-tree` > nested `ul.doc-tree__list` > `li.doc-tree__item[--folder]` with a `.doc-tree__row`
(icon svg `.doc-tree__icon--folder|file`, `.doc-tree__name`, `.doc-tree__comment`). Collapsible folders are
`<details class="doc-tree__details" [open]>` with the row as `<summary>` (toggles without script, also in the export);
then every row gets a `.doc-tree__chevron` slot (`.doc-tree--collapsible`). Collapsible: `collapsible` or `collapsed`
for all folders with children, `+` for one folder; `!` never. Closed at the start: `+`, or with `collapsed=N`
(`collapsed` alone = 1) every folder at depth >= N - 1 unless it has `-`.

Diagrams (`core/markdownParser/diagrams/`): a fenced block with the language `diagram:<type>` of a registered type
(`isDiagramBlock()`, else a normal code block) is rendered by `renderDiagramBlock()` in `renderFencedCodeBlock()`.
`Diagrams.js` imports the types (each calls `registerDiagramType({ id, properties, render })`) and re-exports
`DiagramCore.js`. `render(code, props, env)` -> `{ svg, errors }`: `env` = `{ width, fontSize, measure(text, scale) }`
(width: `width=` px or the theme `content-max-width`; font: body font of the theme at 0.85 of `font-size`, measured with
a canvas, estimated without one); `errors` = `{ line (1-based in the block, 0 = whole block), key (i18n
`diagrams.errors.<key>`), vars, severity? ('warning': nothing is missing in the drawing) }`; they are listed in the
console (§12), `checkDiagram(typeId, code, props)` returns them without drawing for a page. Output: `<figure class="diagram diagram--<type> [diagram--align-*]">` with the svg
(gets `class="diagram__svg"`, `font-family`, `font-size`), `figcaption.diagram__caption` (`caption`),
`div.diagram__tools` (only with `ctx.lineAnchors` and `ctx.nodeId`, i.e. the doc editor preview: the download button
`button.diagram__download[data-diagram-download]` and, with problems, `button.diagram__problems`, a click opens
the console). Download: `PreviewRuntime` inlines the computed styles of the svg as presentation attributes (theme colors and
fonts fixed, background as a rect, hover columns removed) and posts `{ type: 'diagram:menu', id, rect, svg, width,
height, name }` (name = caption or `diagram-<type>`, rect = button in the iframe); `openDiagramDownloadMenu()`
(`docEditorArea/helpers/DiagramDownload.js`) shows SVG / PNG in the app menu (`openMenu()` with `rect`) and saves the svg or
draws it on a canvas (2x) as PNG. Pointer down, Escape and scroll in the preview post `menu:close` (the app menu doesn't see
them). Then `details.diagram__source` (`source`);
`svg: null` shows the text as `pre.diagram__fallback`. Properties: `DiagramProperty` = `PropertyDef` (§14 Property
definitions), common ones `DIAGRAM_COMMON_PROPERTIES`, `getDiagramProperties(typeId)` (common + type). Their texts are
shared by name; a type where a name means something else (e.g. `scale`) gets its own: `diagramPropertyTextKey(typeId,
kind, name, value)` returns `diagramEditor.<type>.props|values.…` / `editorTools.completions.diagram.<type>.<name>` if it
exists, else the common key. Property warnings have
`message` instead of a text key; show any problem with `diagramErrorText(error)`. Cached in `codeBlockCache` (type, width, font, preview, props, text).
Text in the doc editor: `registerDiagramSyntax(id, { tokenize(line), complete(context) })` (`DiagramSyntax.js`, one
`<Type>Syntax.js` per type). `tokenize` -> `[[type, text], ...]` (`keyword`, `name`, `number`, `operator`, `text`, null = plain),
the texts joined must be the line (`tokenizeGroups()`: from a regex whose groups cover it); `#` lines are handled by
`tokenizeDiagramLine()`. `complete({ before, after, lines, index, indent })` -> `{ query, minQuery, items } | null`, items like
`getCompletions()`, names from the type's parser over `otherLines()` (without the current line). Texts:
`editorTools.completions.diagramText.*` (`completionText(key)`) and `diagramEditor.*`; `colorCompletion(query)` lists the
palette colors behind `color=`.
Shared in `DiagramCore.js`: `PALETTE_SIZE`, `paletteClass(index)` (`dg-c<n>`, repeating), `COLOR_TOKEN_REGEX` and
`paletteColor(value, line, errors)` (a `color=N` value or null + error `paletteColor`), `textLines()` (`\n` breaks a text),
`unquote()`, `fitText()`. `GroupCore.js`: the `group id [color=N] [text]` line of scatter and timeline: `readGroupLine()`
(error `groupTwice`), `newGroup()`, editor model `groupEditItem()` / `writeGroupLine()`, syntax `tokenizeGroupLine()` /
`completeGroupLine()`; the diagram editor's `_groupList()` is its list.
Size: the svg sits in `div.diagram__scroll > div.diagram__frame` (flex item) with a hidden `canvas.diagram__min` whose
`width` attribute (svg width * `DIAGRAM_MIN_SCALE` 0.75) is the frame's min-content: the svg shrinks to that, below it
scrolls (print hides the canvas, so it shrinks to the page).
No `style` attributes: colors via classes in `exportCss/Diagrams.css` (`.dg-c1`…`.dg-c8` set `--dg-c` from the
palette). Hover: `initDiagramHover()` (SharedRuntime, preview + export) marks, for the hovered `data-dg-key`, every
element with the same key, the elements whose `data-dg-of` lists it and the elements whose key is in the hovered
`data-dg-of` (`.is-hl`), the rest fades (`.dg-hl` on the svg). Native tooltips: `<title>` in the elements.
The export search doesn't mark hits inside an svg.

`diagram:memory` (`MemoryDiagram.js`, `parseMemory(code)` -> `{ sections, groups, errors }`): one section per line
`[start] (+length | ..end) [group] [text]`, `group <name> [color=N] [text]`, `#` comment. Gaps between sections become
`.dg-mem-gap`. Rows: one, or `wrap=N` units per row (`scale=equal`: one row, all items the same width). Section
`g.dg-mem-section.dg-c<N>` (or `.dg-plain`) with rect, label + size (each only if it fits). A label too wide for its
section goes above the bar (`.dg-mem-callout` + `.dg-mem-leader`, lanes from `placeCallouts()`: no overlap in a lane, a
line doesn't run through a lower label). Groups without `color=` get the palette colors not given with `color=`
(`assignColors()`). Offsets
`g.dg-mem-offsets` (overlapping labels left out, the row end always shown), legend `g.dg-legend` (`legend=off`).

`diagram:sequence` (`SequenceDiagram.js`, `parseSequence(code)` -> `{ participants, events, blocks, errors }`):
`participant`, messages `a (->|-->|->>|-->>|->x|-->x) b: text`, `note left of|right of|over a[, b]: text`,
frames `loop|alt|opt text` / `else text` (only in `alt`) / `end` (unclosed ones end after the last line, with an error).
`layoutColumns()`: boxes side by side, then the needs of message texts / notes / calls to itself push the columns
apart (short spans first). Then one vertical pass sets the y of every event. Frames cover the lifelines of what is
inside (+ padding per nested frame). Arrow heads are paths (no markers). Keys: participant box + lifeline `p<i>`,
message `m<i>` with `data-dg-of="p<from> p<to>"`, notes `data-dg-of` of their participants; `.dg-seq-hit` is an
invisible wide line for hovering a message.

`diagram:flow` (`FlowDiagram.js` parses, `GraphLayout.js` lays out and draws: `renderGraph(model, props, env)`,
also used by `diagram:state`; `parseFlow(code)` -> `{ root, nodes, groups, edges, errors }`): nodes
`id [text] | (text) | <text> | [[text]] | [(text)]`, edges `-> --> -.-> ==> -- <->` (chains, `: label` for all edges of
the line), groups `group Name {` … `}` (nested) or `group Name: a, b`; a node belongs to the group it first appears in.
Own layered layout, recursive per group (`layoutGroup()`, compound): the content of a group is one item in the level
above, so no other node lands inside a group. Per level: cycles broken by DFS (back edges turned around), layers by
longest path, dummy points for edges over several layers and from the group border to inner items (`borderEdges`),
order by barycenter, position across = mean of a left and a right packing towards the neighbours. `placeGroup()` sets
absolute boxes. Edges: ports spread over the side, path through the points (`edges=ortho|curved|straight`), arrow heads
as paths, self loops on the right. Keys: node `n<i>` (`data-dg-of` its groups), edge `e<i>` (`data-dg-of="n<from> n<to>"`),
group `g<i>` (`.dg-c<N>`), label `data-dg-of="e<i>"`; `.dg-flow-hit` invisible wide line. An edge end can also be a
group (`graphKey()` gives `n<i>` / `g<i>`), ports are spread per node or group and side.

`diagram:scatter` (`ScatterDiagram.js`, `parseScatter(code)` -> `{ points, groups, errors }`): points
`name: x, y[, size] [group]` (the last `:` ends the name, `raw` keeps the values as written for the editor), groups
`group id [color=N] [text]` (`GroupCore.js`, or created by their first point). Axes from `niceScale()` with 5 % room (from 0 when all
values are >= 0); `quadrants="…"` splits at the middle of both ranges into 4 tinted fields (`.dg-scatter-field`, palette
1-4, key `q<i>`), hides ticks and grid. Bubble radius by `sqrt(size / max)`, larger ones drawn first. `trend`: least
squares per group (or over all), clipped to the plot. Keys: point `p<i>` (`data-dg-of="g<j>"`), legend `g<j>`, label
`data-dg-of="p<i>"`. Shared with chart in `DataCore.js`: `DATA_VALUE`, `niceScale()`, `formatter()`, `renderLegend()`
(`solid: false`: tinted swatches like memory), `assignColors()`, `svgOf()`; memory uses `assignColors()` / `renderLegend()` too.

`diagram:timeline` (`TimelineDiagram.js`, `parseTimeline(code)` -> `{ items, groups, errors }`): items
`date[..date] title[  text] [group] [milestone]` (two spaces split title and text; the last words: a declared group id,
`milestone`; `raw` keeps the dates for the editor), groups `group id [color=N] [text]` (only declared ones, read first,
so a plain last word stays text). A period is a bar, an event a dot (milestone: diamond, bold title). Horizontal: period
bars in lanes above the axis (`.dg-chart-grid` behind them), event labels alternately above / below in rows that don't
overlap, dotted leaders; vertical: time downwards, ticks left of the axis, period bars right of it, labels alternately
right / left (periods right), pushed down so they don't overlap; the svg is only as wide as its labels need (left aligned). `today`: `.dg-timeline-today` line. Keys: item `i<n>`
(`data-dg-of="g<j>"`), legend `g<j>`, label / leader `data-dg-of="i<n>"`. Time logic in `TimeCore.js` (shared with gantt):
`parseDate()` -> `{ start, end, precision }` (UTC day numbers, `end` exclusive), `formatDay()`, `timeAxis(lo, hi, length,
space, scale)` (finest step that fits, or a tick per unit of a chosen `scale` with every n-th labeled), `todayProp()`.

`diagram:gantt` (`GanttDiagram.js`, `parseGantt(code, { skip })` -> `{ tasks, sections, markers, errors }`): tasks
`id text start length [N%]` (start: a date or `after id[, id]`, the latest end; length `Nd` / `Nw`, an end date or
`milestone`), `section name` (the tasks below it), `marker date ["text"]`. Dates resolve in dependency order (cycles and
unknown ids are errors, the task is left out, also a task that ends after `MAX_DAY`, year 9999); `weekends=skip` counts Monday to Friday and moves starts to a work day.
Rows: tasks without section, then per section a header row (`.dg-gantt-section`) and its tasks on a tinted band
(`.dg-gantt-band`, palette by section order); task texts in a left column, the time axis above. Bars with the progress
part (`.dg-gantt-progress`, percent inside the bar or behind it), milestones as diamonds, dependencies as orthogonal arrows
from the end to the start (`.dg-gantt-dependency`, `data-dg-of="t<a> t<b>"`), markers and `today` as vertical lines.
Keys: task `t<i>` (`data-dg-of="s<j>"`), section band `s<j>`, label `data-dg-of="t<i>"`.

`diagram:tree` (`TreeDiagram.js`, `parseTree(code)` -> `{ root, nodes, errors }`): one node per line, the parent is the
last line indented less (tabs = 4 spaces; a sibling indented differently: `treeIndent`). Text as in flow (`FLOW_SHAPES`,
`textLines()` of `DiagramCore.js`): `[box]` etc., `Text  [detail]` = second line, plain = box; `Text: N` = size (`raw`
keeps text and size for the editor). `root` is invisible above the lines without indentation. Main branches (children of
the only top node, else the top nodes) get palette colors, inherited downwards. `down` / `right`: tidy tree (subtree
outlines per level pushed together by `spacing`, parent centered over its children, levels aligned), elbow links;
`radial`: angle share by leaf count, ring radii so neighbours don't overlap, curved links. Nodes are drawn with
`nodeSize()` / `renderNode()` of `GraphLayout.js` (`node.of` / `node.className` override hover keys and classes).
`treemap`: squarified, nested cells with a header row, a parent's size is the sum of its children (no sizes at all: each
leaf 1). `depth=N` hides levels ≥ N (dashed border `.dg-tree-node--more` on nodes with hidden children). Keys: node /
cell `n<i>` with `data-dg-of` = its ancestors (hover lights up path and subtree), link `data-dg-of` = node, ancestors and
descendants.

`diagram:sankey` (`SankeyDiagram.js`, `parseSankey(code)` -> `{ nodes, links, flows, errors }`): `source -> target:
amount`; the same pair twice is summed, a flow closing a circle is dropped (`sankeyCycle`), `flows` keeps every line for
the editor. Columns by longest path from the sources, node size `max(in, out)`, across length by the fullest column;
nodes moved towards the weighted middle of their neighbours (a few sweeps both ways) and pushed apart, bands stacked in
the order of their other ends, cubic ribbons in the source color (`.dg-sankey-link`). `direction=down` swaps the axes
(labels below the nodes, svg as wide as the columns). Keys: node `n<i>`, link `l<j>` (`data-dg-of="n<a> n<b>"`).

`diagram:er` / `diagram:class` (`ErDiagram.js` `parseEr()` -> `{ tables, relations, errors }`, `ClassDiagram.js`
`parseClass()` -> `{ classes, relations, errors }`) are graph models for `GraphLayout.js` with `shape: 'table'` nodes:
`table: { kicker, title, titleClass, sections }`, each section rows of cells in aligned columns (er: name, type, keys,
note; class: visibility, member; fields and methods are separate sections, empty ones left out). Edges use the end kinds
`END_KINDS` (`arrow`, `open`, `triangle`, `diamond`, `diamondOpen`, crow's feet `one` / `zeroOne` / `many` / `zeroMany` /
`oneMany`), `startText` / `endText` (cardinalities beside the ends) and, in `direction=right`, `fromRow` / `toRow` to dock
at a table row. `model.endRoom` widens the layer gap for ends and labels and moves self loops up. er: relations
`A[.f] card--card B[.f]`, docking at the written fields or at a foreign key like `userId` / `user_id` (only that end);
unknown tables are drawn empty (`erUnknown`); default direction right. class: `: Base` and `<|--` / `*--` / `o--` put
the marked end (base, whole) first so it is drawn above; to an interface the header inheritance is dashed. Inside a
class `# name: type` / `# name(` is a protected member, not a comment (`CLASS_PROTECTED_REGEX`, `DiagramSyntax.notComment`).

`diagram:complexity` / `diagram:plot` (`ComplexityDiagram.js` `parseComplexity()` -> `{ curves, errors }`,
`PlotDiagram.js` `parsePlot()` -> `{ functions, points, errors }`) evaluate formulas of `FormulaCore.js`:
`parseFormula(text, { variable })` -> `{ tree, error }` (recursive descent; precedence functions, `!`, `^` right-assoc,
sign, `*` `/` and implicit multiplication, `+` `-`; a function without brackets takes the next `unary()` term),
`evaluateFormula(tree, value, logBase)` (NaN outside the domain, `!` via gamma), `constantValue()`, `rangeValue('a..b')`,
`tokenizeFormula()` for the highlighting, `formulaLineError()` turns an error into a line problem with `col`. `log` is
base 2 in complexity, base 10 in plot. `CurveCore.js`: `sampleCurve()` (adaptive, split at NaN and poles), `clipLines()`,
`linesPath()`, `hoverColumns()` (invisible `rect.dg-curve-hover` columns with a `<title>` of all values), `spreadLabels()`,
`curveLabel()`. complexity: `Name: formula` (`O(…)` stripped), linear y up to `max` or 4 × the second steepest curve,
`y=log` with powers of ten, `marker=N` line with values, names at the curve ends or `labels=legend`. plot:
`name(x) = formula ["label"]`, `point x, y ["text"]` (values may be formulas); formulas call the other functions
of the block (`parseFormula` option `functions` -> `{ call }` nodes, evaluated through `calls` of `evaluateFormula`,
`formulaCalls()`), circles (`plotCycle`) and callers of broken functions (`plotCalls`) get `tree: null`; `y=auto` from the 2–98 % quantiles,
`axes=cross|box`, `aspect=equal` changes a range so both units have the same length. Keys: curve / function `c<i>` /
`f<i>`.

`diagram:state` (`StateDiagram.js`, `parseState(code)` -> the graph model plus `states` / `transitions` / `notes` for the
diagram editor): transitions `a -> b -> c: label` (`-->` dashed), `[*]` at the start of a chain = start, at the end =
end (one start / end node per block), `state id ["text"] [{]`, `choice|fork|join id`, `note id: text`, a bare `id`, `}`.
A declaration moves a state into its block, otherwise it stays where it first appears; `state id {` turns the node into a
group in its place (composite), transitions to it end at the group box. A transition between a composite and its own
content is dropped (`stateInside`). Shapes in `GraphLayout.js`: `state` (rounded), `start`, `end`, `choice`, `bar`
(fork / join, across the flow), `note` (folded corner, joined by a `dg-flow-edge--note` line). Same properties as flow.

`diagram:chart` (`ChartDiagram.js`, `parseChart(code)` -> `{ series, rows, named, errors }`): `series A [color=N] [layer=N], B`
(optional, without it one series per value column and no legend), rows `label: value, value, … ["note"]` (empty value =
missing, a unit after a number is ignored, `CHART_VALUE`). `type=` picks the drawing, all from the same model:
`bar` / `line` / `area` (`renderCartesian()`: `niceScale()` 1/2/2.5/5 steps, `stacked` / `stacked=percent`,
`orientation=horizontal`, gaps in unstacked lines), `pie` (first value per row; `donut`, `total`, `sort=desc`, `others=N`,
labels that don't fit go outside with a leader), `radar` (>= 3 rows), `heatmap` (rows x series, `fill-opacity` by value,
color of the first series with `color=`), `funnel` (first value per row). Series colors as with memory groups
(`assignColors()`); overlapping areas (line/area, radar) are drawn by `layer=` then series order (`layerOrder()`); keys: series `s<i>` (bars, lines, legend), pie pieces `p<i>`, funnel steps `f<i>`. Classes
`.dg-chart-*`, legend swatches solid (`.dg-legend-item--solid`). A registered property can have
`when(props)`: it only has an effect with these properties, e.g. `donut` only for `type=pie`. Set without effect it gets
a warning (added to every render result by `DiagramCore._render()`), and the diagram editor hides its field
(and drops its value). The registry order is the field order of the diagram editor.
Neighbouring properties with the same `form.range` (e.g. `min-x` / `max-x`) share one row "from … to" (label `diagramEditor.ranges.<range>`);
the row is shown or hidden by the `when` of the first one.

Sections (`::: Title` ... `:::`): collapsible area around any other elements. `extractSections` (after `tocs`, before
`escape-html`) replaces a line `::: Title` by `\x06S<i>\x06Title` (`ctx.sections[i] = { open }`, `open` from the property
block directly above, whose placeholder line it removes) and a `:::` line closing an open section by `\x06E\x06`; a `:::`
without an open section stays text, open sections are closed at the end. Nested sections close the innermost one.
`buildSections` (after `escape-html`) turns them into `<details class="doc-section" [open]><summary class="doc-section__title">`
+ `<div class="doc-section__body">` and `</div></details>` (`SECTION_CLOSE_HTML`), each on its own line; the title is
formatted by the inline transforms, `parseParagraphs` keeps the tags as own segments (the opening tag gets `data-line`).
Starts collapsed, `open` starts it open. CSS `.doc-section*` in `htmlBuilder/exportCss/Sections.css` (chevron, open / close slides via
`::details-content` + `interpolate-size`, skipped with reduced motion or without browser support). `revealInSections(el)`
(`SharedRuntime.js`, in the export and the preview script) opens the sections around a target before
`[toc]`, sidebar toc, link and anchor scrolling; `getLineAnchors()` skips blocks without a box (inside closed sections).
Editor: `:::` is markup, the title `ehl-heading` (`EditorTokenizer`), `open` is suggested in the property block
(`SECTION_PROPERTIES`), toolbar `section` -> `insertSection()` in `ToolbarHelper.js` (wraps the selected lines).

Bullets: `parseUnorderedLists` reads the property block above the list. `bullet=a[,b,...]` (`LIST_BULLETS`: disc,
circle, square, dash, arrow, none) sets `class="md-bullets--<style>"` on the `<ul>` of every level (level % count).
Without it the CSS default applies: disc, circle, square, repeating from level 4.

Footnotes: `[^label]: text` lines (label = no `]` / whitespace) get a `\x05FN<i>\x05` prefix
(`footnote-definitions`, after `tocs`, `ctx.footnoteLabels`), so the text runs through escaping and the inline
transforms. `footnotes` (after `links`) removes these lines (with the line marker in front and one blank line after),
the first definition of a label wins, and replaces `[^label]` (not followed by `:`) by
`<sup class="fn-ref" id="fn-<nodeId>-<label>-ref"><a class="fn-ref__link" href="#fn-..." data-toc-target data-fn-text>N</a></sup>`
(numbered by first use, the id only on the first reference, `data-fn-text` = plain text for the CSS tooltip
`::after`). Without a definition: `<sup class="fn-ref fn-ref--missing">[^label]</sup>`. Unused definitions are
dropped. `footnote-list` (after `paragraphs`) appends `<section class="doc-footnotes"><ol>` with
`li#fn-<nodeId>-<label>` and a `.doc-footnotes__back` link. `initTocLinks()` handles every `a[data-toc-target]`
(scrolls instead of changing the hash); `buildTocs` strips the refs from the TOC text. On merged pages every
section has its own list.

Check marks: a list item (`-`, `*` or `1.`) whose text starts with `[ ]` / `[x]` / `[X]` (followed by a
space or the end) becomes `<li class="task-item [task-item--checked]">` with a
`<span class="task-box [task-box--checked]">` in front of the text (`buildListItemOpen()`). The box can't
be clicked; in `ul` it replaces the bullet, in `ol` the number stays.
Everywhere else (text, table cells, headings, also without spaces: `a[x]b`) the `check-marks` transform
(`parseCheckMarks()` in `Inline.js`, after `reference-links`, before `links`) turns `[ ]` / `[x]` / `[X]`
into the same `task-box` span. Not inside `[[slug]]` and not directly before `(` (`[x](url)` stays a link,
`[ ]\(` is a check mark); `\[ ]` is escaped. The editor tokenizer highlights them the same way.

Ordered lists: items are `1.` (shown as written) or `n.` (previous number + 1, first item 1). An item
gets `value="<n>"` only when its number is not the previous one + 1. Lists and headings directly next
to text (no blank line) are split out of the paragraph in `parseParagraphs`.

`options`: `codeBlockCache` (Map), `nodeId` (unique link anchor ids), `assets` (see Embeds), `lineAnchors` (boolean, adds
`data-line="<source line, 0-based>"` to every top-level block). For `lineAnchors` the `line-markers`
transform puts a `\x01L<n>\x01` marker line in front of every block after a blank line,
`parseParagraphs` moves it onto the next block, code blocks get it on restore. Only
`buildNodePreview` sets it, the export has no `data-line`. `activeTags` (Set / array, null = unfiltered) runs
`applyTagFilter` on the source first; `data-line` still points to the unfiltered source (`ctx.tagLineMap`).

`getFencedCodeBlocks(source)` returns the fenced code blocks without rendering (`line`: 0-based line of the opening fence,
`codeOffset`: lines from there to the first line of `code`, `properties`), blocks in comments left out.

### Property definitions (`@core/markdownParser/PropertyDefs.js`)

Every property (`{name=value}` above / in front of an element) is one object, defined next to the parser code that reads it.
The property check (console), the completions, the property modal of diagrams and `PropertyValidator.js` are all built from it,
nothing else lists property names.

```js
/** @typedef PropertyDef */
{ name, values?,   // string[] | () => string[]: the values it takes (with hasValue / valid only suggestions)
  hasValue?,       // takes any value (name=…), checked by valid if given
  list?,           // comma list of values (hover=row,col)
  valid?,          // value => boolean, best the parser's own function (e.g. parseTableWidth(v) !== null)
  flag?,           // may also stand without a value (default: only when it takes no value at all)
  when?,           // props => boolean: has an effect only with these other properties (diagrams)
  form? }          // diagram editor: { grow } wide text field, { range } shares a "from … to" row

getPropertyValues(def) / isFlagProperty(def) / getPropertyFieldType(def)   // 'check' | 'select' | 'text'
checkPropertyValue(def, value)               // { kind: 'needsValue'|'noValue'|'invalid', ... } | null
findPropertyIssues(props, defs, { skip })    // [{ name, kind: 'unknown'|'unused'|…, value?, values?, similar? }]
formatPropertyIssue(issue, element)          // text, element = key of structure.problems.elements
findSimilarName(name, candidates)            // typo: edit distance (swapped neighbours count 1) <= 1, from 5 chars <= 2,
                                             // or a common run >= 3 chars and 60 % of the shorter name
```

Where the definitions live: `CODE_BLOCK_PROPERTIES` / `INLINE_CODE_PROPERTIES` (`CodeBlocks.js`), `TREE_PROPERTIES`
(`CodeTree.js`), `TABLE_PROPERTIES` / `TABLE_TARGET_PROPERTIES` (`Tables.js`), `TOC_PROPERTIES`, `LIST_PROPERTIES`,
`SECTION_PROPERTIES`; embeds `EMBED_COMMON_PROPERTIES` + `EmbedType.properties` (`EmbedTypes.js`); diagrams
`DIAGRAM_COMMON_PROPERTIES` + `DiagramType.properties`. `PropertyElements.js` joins the element ones (`ELEMENT_PROPERTIES`) and
finds the element a property block belongs to: `getPropertyElement(line)` -> `{ type, diagram?, embed? }` | null (line
regexes, `getFenceElementType(lang)`, `getLineElementType(line)`; also used by `EditorStructures.js`, `EditorCompletions.js`).

Adding a property:
1. Definition next to the code that reads it (values / `valid` exactly as the parser takes them).
2. Texts: `editorTools.completions.<element>.<name>`; diagrams also `diagramEditor.props.<name>` and for a select
   `diagramEditor.values.<name>.<value>`.
3. The format guide (`FormatGuideBuilder.js`) mentions it.
4. Only for a modal field outside diagrams: the property modal of the element (`EditorStructures.js` / `StructureEdit*`).

`validateProperties()` (`PropertyValidator.js`, dev builds, next to the text check in `AppLoaderView`) logs definitions with a
wrong shape or a name twice (error), missing texts of 2. (error) and properties the format guide doesn't mention (warning).
A new element with properties: its list in `ELEMENT_PROPERTIES`, its line in `getPropertyElement()`, `structure.problems.elements.<element>`.

### HtmlBuilder (`@core/htmlBuilder/HtmlBuilder.js`)

Builds both the live preview and the self-contained HTML export.

```js
await buildDocument(project, theme?, { signal? })             // full export HTML; aborting signal rejects with AbortError
await buildPageDocument(project, theme?, { signal? })         // only the page of the first entry of the first tab (merged children
                                                              // included), no header / navigation / toc; no doc for a folder
await buildPrintDocument(project, theme?, { pageSize, landscape, margins, toc, tocTitle, tocPages, pageBreak, refPages, refPageFormat, singlePage, signal, onProgress })
                                                              // print layout (PDF): <html class="print-doc">, table of contents
                                                              // (pages + folders, tab groups, `.print-toc__page[data-page-for]`
                                                              // filled by the PDF printer), every page as `.print-entry`,
                                                              // ::: sections open; styles exportCss/Print.css.
                                                              // pageBreak 'entry' | 'chapter' (first page of a top-level item
                                                              // and of a tab, `.print-entry--chapter`) | 'none'; headings of
                                                              // nested pages get aria-level + page depth (PDF bookmarks);
                                                              // code blocks up to 20 lines get `.print-keep` (not split);
                                                              // refPages: hidden `.print-ref-page[data-page-for]` after every
                                                              // entry link, filled by the PDF printer (refPageFormat 'p. {page}')
buildPrintPageCss({ pageSize, landscape, margins })           // @page rule + --print-page-width / --print-margin-* (blob link in the doc)
await buildNodePreview(content, codeBlockCache, theme?, project?, nodeId?, { activeTags? })  // activeTags: tag filter
buildThemeCSS(theme) / buildBaseCSS() / buildLanguageCssForProject(project, theme, type)
getCachedThemeStyleUrl(theme) / revokeThemeCache(id)
revokeScriptCache(id)   // drops the cached doc script (node list + search index) for createTabId(tabs)
getPopulatedTabs(project)   // tabs with at least one node (what buildDocument renders)
shiftMarkdownHeadings(markdown, by)   // shifts ATX headings outside code fences, capped at h4
buildScript(tabs, { fresh? })         // buildDocument always passes fresh: true (script holds pages/aliases/search index)
// The export follows resolveExportTree() (see §5 Node Types): templates per page, nav from `nav`, search per section.
// plus the building blocks: buildHead, buildHeader, buildSidebar, buildTabNav, buildToc, buildSearchBar, buildScript, assembleDocument
```

`HtmlBuilder.js` assembles the documents and re-exports the public API of the other modules in `core/htmlBuilder/`:

| Module | Content |
|---|---|
| `ThemeCss.js` | theme -> CSS variables, `buildBaseCSS()` (fills the generated rules into the static CSS) |
| `exportCss/*.css` | static CSS of the export and the previews, one file per element (`Base`, `Layout`, `Text`, `CodeBlocks`, `Toc`, `Lists`, `Footnotes`, `Tree`, `Sections`, `Tables`, `Embeds`, `Search`, `Print`); `/* @generated ... */` placeholders (tab sizes, table lines, `--depth` of `[data-depth]` rows up to `MAX_INDENT_DEPTH`). `exportCss/ExportCss.js` loads them with `?raw` and joins them in order (`EXPORT_CSS`); no `@import`, the CSS is written into the export / preview iframes. A new file must be added to that list. `npm run check:css` (`scripts/CheckCss.js`, also before `npm run build`) warns about duplicates: a selector with more than one block with real properties, or a custom property set twice for the same selector (same `@media` context); blocks that only set custom properties don't count, `/* allow-duplicate */` before a rule excludes it; also reports files missing in `ExportCss.js`. It also checks all `*.global.css` of the app together (a selector alone in more than one block, the same selector list twice, a custom property twice; see Scoped CSS in §8) |
| `StyleCache.js` | theme and language style blobs, `revokeThemeCache()`, generated embed CSS (`buildEmbedStyleLink()`) |
| `DocumentLayout.js` | HTML parts (head, header, sidebar, tab nav, toc, page templates) |
| `DocumentScript.js` | search index, script blobs; wraps the runtime files into an IIFE |
| `runtime/*.js` | browser code of the export (`DocumentRuntime.js`), the node preview (`PreviewRuntime.js`) and a single exported page (`PageRuntime.js`: `[[links]]` scroll inside the page, `#id` in the URL reveals that element), shared parts (`SharedRuntime.js`: `revealInSections()`, `initCodeCopy()`, `initTocLinks()`, ...). Not modules: loaded with `?raw`, data (`allNodes`, `searchIndex`, `scrollEl`, ...) is injected as variables in front |

### ExportHelper (`@common/ExportHelper.js`)

```js
await exportProjectAsFolder(project, folderName?, { begin? })   // -> { success, message }
exportProjectAsJSON(project)                        // .dfproj string (wrapped envelope)
await exportProjectAsFile(project, fileName?, { begin? })      // .dfproj through the save dialog
await exportProjectAsHTML(project, fileName?, { singlePage?, split?, includeIndex?, sourceProject?, begin? })  // one .html, or a .zip (fflate)
                                                    // for several files, optional index.html with links
await exportProjectAsPDF(project, fileName?, { singlePage?, split?, sourceProject?, pdf?, tocTitle?, begin? })  // desktop: one .pdf per unit
                                                    // (electronAPI.printToPDF), several in a .zip; web: one document through
                                                    // the browser's print dialog (hidden .print-frame), no page numbers in the toc
await buildExportUnitPrintHtml(unit, theme, printOptions, { signal, layoutCache })  // -> { html, msg } print layout, CSS
                                                    // inlined; layoutCache (Map, caller clears it on content changes):
                                                    // reused when only paper size / margins change (page CSS only)
await buildExportUnitPdf(unit, theme, { pdf, tocTitle, headerText, signal, onProgress, onFirstPass, layoutCache })
                                                    // desktop: -> { data, msg }, one PDF file like the export (layout
                                                    // 30 %, printToPDF 70 %); onFirstPass(data): print before the TOC page numbers
getExportUnits(project, { split, singlePage, extension, sourceProject })  // -> [{ path, project, singlePage }]: 'single' one document,
                                                    // 'perTab' '<Tab>.html' (full document of the tab), 'perEntry'
                                                    // '<Tab>/<Entry>.html' (page only, folders none); names via uniqueSlug
getExportLinkWarnings(units)                        // -> string[]: links whose target isn't exported
await loadExportAssets(project, { signal })         // -> Map<id, { asset, blob }> of the assets the entries link to (missing left out)
await createExportAssets(loaded, mode, path, { links })  // -> resolver for `project.exportAssets` (AssetCache API + getLink(id)):
                                                    // 'data' data URLs (one HTML file, PDF), 'files' `assets/<name>` relative to
                                                    // path (ZIP, the bytes go to assets/); links: cards / text excerpts / [text](assets/..) link
                                                    // to the file (data: download), not in PDF
await preloadExportAssets(project, { signal })      // used assets into the open project's cache (preview, browser print)
getExportWarnings(source, prepared, { tags, scope, units, pdf })  // -> string[]: tag issues (only with tags) + lost links
                                                    // (pdf: + links to assets, not clickable)
                                                    // (units: HTML, else the prepared project's links)
await buildExportUnitHtml(unit, theme, { signal })  // -> { html, msg } standalone (CSS + script inlined)
prepareExportProject(project, { tags, scope })      // filterProjectByTags, then applyExportScope -> copy to export
applyExportScope(project, scope)                    // scope: { mode: 'project', excludedTabIds } | { mode: 'tab', tabId }
                                                    //   | { mode: 'entry', tabId, nodeId } (with its children); null: all
```

All exports ask for the target first (`pickSaveTarget` / folder dialog), then call `begin()`: the export dialog closes
and the rest runs in the background as a job of `exportProgress` (`@core/ExportProgress.js`: `start(label)` ->
`{ signal, report(fraction), finish() }`, `isRunning()`, `getState()`, `cancel()`, one job at a time, event
`export:progress`). The `Titlebar` shows a ring with the percent next to the window buttons, a click offers "Cancel
export" (abort -> result `common.export.cancelled`). PDF progress: 30 % building the print layout
(`buildPrintDocument` `onProgress`, yields to the UI), 70 % printing (`pdf:progress` events of the main process).
A second export while one runs is refused with a toast.

Export dialog (`core/modal/export/ExportProjectModal.js`, `show:modal:exportProject`): settings left (profile, format,
file name, doc theme / scope / split for HTML and PDF, PDF options, tags via `TagSelection`, starts with the preview
filter), live preview right (HTML: the built document, debounced, opens the active entry; PDF desktop: the real PDF
(`buildExportUnitPdf`, one print at a time, a stale one is cancelled via `pdf:cancel`; percent in the loading overlay, the first print is shown while the page numbers are filled in; layouts cached per scope / tags / theme / split) shown by `PdfPreview` (`@common/PdfPreview.js`:
pdf.js legacy build in the renderer, pages drawn on canvases when scrolled into view, `show(data, { signal })`,
`clear()`); PDF web: the print layout as HTML, pages at paper width, page breaks dashed; project / folder: the
exported entries). The chosen theme replaces
`settings.currentThemeId` / `isThemePreset` of the export copy. PDF in the web version: no split, only paper size,
orientation, table of contents and page breaks (margins, header / footer and background are set in the print dialog).
The exports get the prepared copy. Scope "one entry" exports only its page (`singlePage`); a folder can't be chosen there.
Split (HTML, not with "one entry"): one file / per tab / per entry, optional index.html; with several files the
preview has a file select (starts with the file of the active entry) and builds only that file.

Assets in the export: one HTML file embeds them (data URLs), several files (ZIP) get one `assets/` folder with the
used assets; desktop PDF embeds them (`buildExportUnitPrintHtml`), preview and browser print use the cache (preloaded).
The inlined CSS includes the generated embed rules (`buildEmbedCss()`).

Links in the export: every unit's project gets `exportLinks(link)` (never stored), which `parseReferenceLinks`
asks first. It returns `null` (target in the same file, normal link), `{ broken }` (status in `sourceProject`,
the project before tags and scope), `{ missing: true }` (target or its anchor not exported: plain text, warning) or
`{ href, file, hash, title }` (other file: `<a class="doc-ref" href="../Tab/Entry.html#hash" data-ref-file data-ref-hash>`).
PDF units (`extension: 'pdf'`) return `{ fileNote }` instead: the link text plus `<span class="doc-ref-file">(Tab/Entry.pdf)</span>`.
`hash` is the node id or the anchor's element id (`a-<nodeId>-<anchor>`); `DocumentRuntime` `resolveTarget()` also
resolves anchor ids. Clicking such a link in the preview switches to that file.

Warnings (`getExportWarnings`) are listed live under the settings, for every format. JSON / folder get the tag
filtered copy (markers and entry conditions removed, tag list kept) passed through `removeLinksLostByFilter`.

### FormatGuideBuilder (`@common/FormatGuideBuilder.js`)

Builds `docforge.README.md`: an English description of the folder-project format for tools and AI
assistants (layout, config fields, entry files, entry types, supported Markdown, comments and
properties, reference links, languages, how to make changes). Keep the Markdown and Properties sections
in sync with the parser when syntax changes. Dynamic parts are read from the code: `NODE_TYPE_INFO` /
`NODE_MERGE_MODE_INFO`, the language presets and project languages (name + aliases usable as code fence
tags, overrides marked), the theme preset ids, the project links and `APP_VERSION` / `PROJECT_SCHEMA_VERSION`.
The entry tree is left out on purpose so the file doesn't change on every rename. When you change the
format, the parser or the folder reconciliation, update the matching text here as well.

```js
buildFormatGuide(project)          // -> markdown, starts with FORMAT_GUIDE_MARKER (@core/AppMeta.js)
isFormatGuideEnabled(project)      // settings.formatGuide.enabled === true
isGeneratedFormatGuide(text)       // file content starts with the marker
```

Written on every folder save (see §15 Folder-Project Layout). The project settings modal
(File -> Project Settings) toggles it, edits `preferences` and exports the guide with a save dialog
for any project kind.

### ProjectPersistence (`@common/ProjectPersistence.js`)

```js
await confirmProjectLimit()                  // web: asks before the next new project deletes the least recently opened one; before saveProject()
await saveProject(project)                   // write (desktop) + add to recents -> project id
await saveOpenProject()                      // desktop: saveDocument, web: recents entry; marks saved, emits save:complete:openProject
getImportTargetProjects()                    // [{ id, name, isOpen }] - open project first, then recents
await loadTargetProject(projectId)           // open project, web snapshot, or read from disk (not opened)
await commitTargetProject(project, mutateFn, extension)
// open project -> notifyOpenProjectChange (stays unsaved until Ctrl+S); otherwise mutate + saveDocument / recents save
await renameRecentProject(projectId, newName)  // renames + saves the project (name only, not the file/folder) and its recents entry
```

---

## 15. Data Shapes

### Project

```js
{
  id:              'project_lf3k2abc9',
  name:            'New Project',
  createdAt:       1710000000000,
  tabs:            [ /* Tab, ... */ ],
  themes:          [ /* DocTheme, ... */ ],        // user themes owned by this project
  languages:       [ /* SyntaxDefinition, ... */ ],// project-specific languages
  languagesStyles: [ /* HighlightStyle, ... */ ],  // project-specific styles (any language)
  links:           [ /* Link, ... */ ],            // reference links (see §5 Reference Links)
  exportProfiles:  [ /* ExportProfile, ... */ ],   // saved export settings (see §5 Export Profiles)
  assets:          [ /* Asset, ... */ ],           // images and other files (see §5 Assets)
  settings: {
    isThemePreset:  true,          // true -> currentThemeId refers to a built-in preset
    currentThemeId: 'theme_Dark',  // null = fallback theme
    formatGuide: {                 // generated docforge.README.md (folder projects), see §14 FormatGuideBuilder
      enabled:     false,
      preferences: '',             // author's documentation preferences, included in the guide
    },
    tabSize:        2,             // 1-16, spaces per Tab / tab width (see §5 setProjectTabSize); new projects: state defaultTabSize
    tags: [                        // optional list of known tags (see §5 Tags)
      { id: 'tag_…', name: 'intern', color: '', description: '' },  // color: '#rrggbb' or '' = default color
    ],
  },

  sourcePath: null,   // absolute path (file: the .dfproj, folder: the project folder); null on web
  sourceKind: null,   // 'file' | 'folder' | 'in-app' (web) | null

  // runtime only - stripped on save (cleanSaveProject)
  session: {
    builtIn:        false,
    codeBlockCache: new Map(),
    version:        0,     // unique number of the current state, new on every tracked notifyProjectChange
    savedVersion:   0,     // version at the last save -> hasUnsavedChanges()
    history:        null,  // { undo, redo, open, chars } undo steps, @data/ProjectHistory.js
    recoveryChecked: false, // DocEditorView already offered the crash backup
    entryScroll:    Map,   // set by DocEditorArea: { [nodeId]: { editor, preview } } scroll positions (rememberEntryScroll)
    entryHistory:   { entries, index, navigating },  // set by @data/EntryHistory.js
    // desktop folder-project bookkeeping, consumed by the next save:
    deletedTabIds:  {},  // { [tabId]: folderName }
    deletedNodeIds: {},  // { [nodeId]: { tabFolderName, fileName } }
    unreadNodes: {},     // { [nodeId]: '<folder>/<file>' } file couldn't be read when loading, see §15 Saving
    renamedTabIds:  {},  // { [tabId]: oldFolderName }
    renamedNodeIds: {},  // { [nodeId]: { tabFolderName, fileName } }
    deletedThemeIds:    {},  // { [themeId]: true }
    deletedLanguageIds: {},  // { [langId]: true }
    // asset bytes (see §5 Assets)
    assetData:       Map,    // assetId -> Blob
    unsavedAssetIds: Set,    // bytes not at the project's own source yet
    assetSources:    [],     // AssetSource: other places to read bytes from
    assetCache:      null,   // AssetCache, created on first use
    removedAssetIds: Set,    // deleted / replaced assets, their web blobs are deleted on save
  },
}
```

### Tab

```js
{
  id:         'tab_lf3k2tab1',
  name:       'Dokumentation',
  folderName: 'Dokumentation',   // folder projects only - on-disk folder slug
  nodes:      [ /* Node, ... */ ],
}
```

### Node

```js
{
  id:       'node_lf3k2def4',
  name:     'display',
  fileName: 'display',           // folder projects only - on-disk .md slug
  content:  '# display\n\nThe display property...',
  type:     'page',              // 'page' | 'folder' | 'merged' (see §5 Node Types)
  mergeDescendants: 'embed',     // 'embed' | 'separate' - only used and saved for 'merged'
  tagExpression: '',             // condition of the entry, '' = none (see §5 Tags)
  inheritTags:   true,           // also needs the parent's condition
  propagateTags: true,           // children may inherit this condition
  // the three tag fields are only saved when not default
  updatedAt: 1767261600000,      // last change of the content (ms), null = unknown (not saved); see notifyProjectChange()
  children: [ /* Node, ... */ ],
}
```

### Link

```js
{
  id:     'link_…',
  slug:   'name-test',                          // [a-z0-9-], unique in the project
  name:   'Name Test',                          // text of [[slug]]
  target: { nodeId: 'node_…', anchor: null },   // anchor: null = whole entry, else name of {#name}
  refs:   ['node_…'],                           // entries whose content uses the slug (kept up to date)
}
```

### DocTheme

```js
{
  id:           'docTheme_lf3k2thm1',   // built-ins: 'theme_<name>'
  name:         'Dark Teal',
  builtIn:      false,
  createdAt:    1710000000000,
  lastOpenedAt: 1710000000000,
  settings: {
    entries: [
      { name: 'accent', value: '#22d4a8', active: true },
      // ... one per THEME_SCHEMA entry, see §10
    ],
    langStyleIds: {
      // [langId]: { id: styleId, isBuiltIn: bool }
    },
  },
}
```

### SyntaxDefinition

```js
{
  id:                'syntaxDefinition_…',
  name:              'C++',
  aliases:           ['cpp', 'c++'],   // used to match code fence language names
  builtIn:           false,
  createdAt, lastOpenedAt,
  examples:          [ { id: 'syntaxExample_…', name: 'Basics', code: '…' } ],  // example codes, in display order
  previewExampleId:  null,    // example shown on theme cards / previews, null = the first one (getPreviewExample)
  symbolHoisting:    false,   // true -> pre-scan so symbols are known before declaration
  rootStateId:       'syntaxState_…',
  states:            [ /* SyntaxState */ ],
  predefinedSymbols: [ { name: 'std', tokenType: 'namespace' } ],
}
```

### SyntaxState / SyntaxStateRule

```js
// SyntaxState
{ id: 'syntaxState_…', name: 'root', rules: [ /* Rule - first match wins */ ], onUnmatched: 'character' }

// SyntaxStateRule
{
  id: 'syntaxStateRule_…', name, type: 'match' | 'beginEnd' | 'include',
  caseInsensitive: false,
  context: { afterTokenType: TokenType[] | null, notAfterTokenType: TokenType[] | null },

  // type 'match'
  patternType: 'regex' | 'keywords' | 'word',
  pattern:     '' | [],
  action:      RuleAction,
  balancedLookahead: { open, close, after, skipWhitespaceBeforeOpen, skipWhitespaceAfterClose } | null,

  // type 'beginEnd'
  begin: '', end: '',
  dynamicEnd:       { captureGroup, template } | null,  // overrides `end`
  beginAction:      RuleAction,
  endAction:        RuleAction,
  contentTokenType: TokenType | null,
  innerStateId:     string | null,

  // type 'include'
  includeStateId:   string | null,
}

// RuleAction
{
  tokenType:  TokenType | null,
  captures:   { groups: { [idx]: { tokenType, register: SymbolRegister | null } } } | null,
  register:   { tokenType, scope: 'global' | 'state' } | null,
  transition: { type: 'push' | 'pop' | 'set', targetStateId, popCount } | null,
}
```

### HighlightStyle

```js
{
  id:               'highlightStyle_…',
  langId:           'syntaxDefinition_…',
  name:             'Default',
  tokenStyles:      [ { tokenType, color, bold, italic, underline, underlineStyle } ], // global per TokenType
  stateTokenStyles: [ { stateId, tokenType, color, bold, italic, underline } ],        // per state
  overrides:        [ { stateId, ruleId, style: TokenStyle } ],                        // per rule
  customRules:      [ {                                                                // own patterns (schema 2)
    id: 'styleRule_…', patternType: 'keywords' | 'regex', pattern: string[] | string,
    caseInsensitive, tokenType: string | null, stateId: string | null,                 // null: every type / state
    color, bold, italic, underline,
  } ],
}
```

Priority in the highlighter: `customRules` (first match wins) > `overrides` > `stateTokenStyles` > `tokenStyles` > `other`.
A custom rule matches the text of a whole token (word list: equal, regex: `^(?:pattern)$`, flag `i` if
`caseInsensitive`), only tokens of `tokenType` / in `stateId` if set. It never changes how the code is split
into tokens: styles stay shareable and built-in languages keep their structure. Empty patterns and invalid
regexes are ignored. The worker tests every token before tokens are joined (`customId` blocks joining).

### Asset

```js
{
  id:          'asset_…',
  name:        'logo.png',   // file name, unique in the project (ignoring case), Markdown: assets/logo.png
  mime:        'image/png',  // '' = unknown (MIME_TYPE, @core/MimeTypes.js)
  size:        48211,        // bytes, 0 = unknown
  hash:        null,         // SHA-256 hex of the bytes, null = unknown
  previewType: null,         // chosen preview type, null = from the MIME type
  meta:        {},           // data of the effective preview type, e.g. { width, height } for images
}
```

### RecentProject

```js
// Desktop
{ id, name, lastOpenedAt, sourcePath, sourceKind: 'file' | 'folder' }
// Web - full snapshot, no file on disk; asset bytes in storage blobs assets:<id>:<assetId>
{ id, name, lastOpenedAt, project: <Project>, sourceKind: 'in-app' }
```

### Project Preset (in `state.projectPresets`)

```js
{
  id, name, description,
  createdAt,
  project: wrapStoredProject(cleanExportProject(p)),  // project envelope, storageVersion = schema it was saved with
}
// asset bytes: storage blobs presetAssets:<id>:<assetId> (getPresetAssetPrefix)
```

### Folder-Project Layout (`sourceKind === 'folder'`)

Constants in `@core/AppMeta.js`. Tab folders and node files are named after
their names, made filesystem-safe with `uniqueSlug()` (collisions become
`Name (2)`), not after their IDs. That slug is stored as `tab.folderName` /
`node.fileName`.

```
<projectFolder>/
  docforge.config.json     <- FILE_EXTENSION_PROJECT_CONFIG
                              { id, name, settings, languagesStyles, links, tabs: [{ id, name, folderName,
                                nodes: [{ id, name, fileName, type, mergeDescendants?, tagExpression?, inheritTags?, propagateTags?, children }] }] }  - no content
  docforge.README.md       <- FORMAT_GUIDE_FILE, only if settings.formatGuide.enabled (generated, never read)
  docforge.exports.json    <- PROJECT_EXPORTS_FILE, exportProfiles envelope { profiles }, written once there were profiles
  themes/                  <- PROJECT_THEMES_DIR, one <slug>.dftheme per project.themes[]
  languages/               <- PROJECT_LANGUAGES_DIR, one <slug>.dflang per project.languages[]
  assets/                  <- PROJECT_ASSETS_DIR, one file per project.assets[] (named asset.name), config lists the entries;
                              .md files link to ../../assets/<name> (toFolderAssetLinks / fromFolderAssetLinks)
  tabs/                    <- PROJECT_TABS_DIR
    <tab folderName>/
      <node fileName>.md     flat, one file per node regardless of tree depth
```

Node files carry `id`, `name` and `updatedAt` (ISO time, left out while unknown, not in the config) in frontmatter:

```md
---
id: node_lf3k2def4
name: display
updatedAt: 2026-01-01T10:00:00.000Z
---

# display
```

**Loading is driven by what's on disk** (`ElectronDocumentIOAdapter._readFolder()` -> `DocumentManager._reconcileFolderProject()`):
- The config file only supplies the hierarchy and display names. Node files are matched to it by `folderName`/`fileName`, not by ID.
- A `.md` file that isn't referenced in the tab's tree is appended at the tab's root. Its ID comes from the frontmatter if present, and a new one is generated otherwise.
  If that ID is already in use (file or tab folder copied outside the app), it gets a new ID and is named after the file.
- A node whose file is missing takes the unreferenced file of its tab with the same ID (renamed outside the app), including the new name. If that file is in another tab folder, the node moves there with its ID, type and tags; it only stays as an empty node with a new ID while it still has children in the old tab.
- A node whose file was deleted is dropped; with children left it stays as an empty node. Nothing is dropped for files / folders in `__unreadableFiles` or if there is no tab folder at all (incomplete copy).
- A tab whose folder is missing takes the unknown folder with most of its files (renamed outside the app), including the new name.
- Files that can't be read (e.g. invalid JSON after a Git conflict) are skipped and listed in `__unreadableFiles`; `openDocument()` shows them in a toast. A broken config file still fails the whole load. A BOM is ignored.
- An unknown subfolder of `tabs/` becomes a new tab named after the folder.
- Every `*.dftheme` / `*.dflang` file is loaded in full. The filename doesn't matter because the ID is stored inside the file.
- An asset of the config whose file is missing in `assets/` is dropped; every other file there becomes a new asset (name only, MIME from the extension). Size, hash and image size follow when its bytes load (`initAssetInfoSync()`, see AssetCache).

**Saving** (`saveDocument()`):
1. `_absorbNewDiskContent()` re-reads the folder and pulls in tabs, nodes, themes and languages that were added on disk outside the app. It skips anything that has a pending delete or rename. A missing or broken config file doesn't stop this (`read(ref, 'folder', { knownTabs })`), the save writes a new one.
   Entries in `session.unreadNodes` (empty because their file couldn't be read when loading) get their content if the file is readable now (clears the undo steps); otherwise
   their file is neither written nor deleted, also after a rename or move. An edited entry is saved as usual.
2. `serializeProject()` recomputes the slugs and writes everything.
3. The adapter deletes the explicitly deleted folders/files listed in `session.deleted*`, then removes any orphaned `.md`/`.dflang`/`.dftheme` files and tab folders. Names that only differ in upper / lower case are renamed instead (Windows / macOS keep the old one), reading a folder ignores the case. Files that can't be read are never removed as orphans, a broken `docforge.exports.json` is only replaced once the project has profiles.
4. `__formatGuide` (from `buildFormatGuide()`, or `null` when disabled) is written to `docforge.README.md`.
   When it is `null`, an existing file is removed only if it starts with `FORMAT_GUIDE_MARKER`.
   The file watcher ignores this file.

While saving, the project path is excluded from the file watcher (`watcherAPI.ignorePathTree` / `releasePathTree`).

**File watcher:** besides `.md`, `.dfproj`, `.dftheme`, `.dflang` and the config files it reports every file directly in
`assets/` (not `.*`, `Thumbs.db`, `desktop.ini`). `DocEditorView`: a changed asset file only loads again
(`reloadAssetFile()`, no reload of the project); every other event, also a new or deleted asset file, reloads the project
(asks first with unsaved changes).

---

## 16. Persistence, Envelopes & Migration

Everything written to disk or storage is wrapped in an envelope (`@core/Envelope.js`):

```js
wrapEntity(kind, version, data)          // -> { kind, storageVersion, data }
unwrapEntity(raw, migrateFn, currentVersion)
// -> migrateFn(data, storedVersion, currentVersion). Handles un-enveloped legacy data (version 0).
isEnvelope(raw)                          // shape of wrapEntity()
unwrapNestedEntity(entry, migrateFn, currentVersion)
// entry nested in another file: envelope -> unwrapEntity, no envelope -> runtime data, migrateFn(entry, currentVersion)
findNewerEnvelope(raw)                   // first envelope (any depth) newer than the app: { kind, storageVersion, supportedVersion } | null
assertFileNotNewer(raw)                  // throws NewerFileVersionError (message = t('common.newerFileVersion'))
```

**Nested entries have their own envelope.** Every type with its own schema version is wrapped also
inside another file, so its own migration runs there: `themes[]` / `languages[]` / `languagesStyles[]`
of a stored project (`theme` / `language` / `highlightStyle`), the `styles` of a `.dflang`
(`languageStyle` packages), the `project` of a project preset and the themes of the theme presets.
Write a stored project with `wrapStoredProject(cleanSaveProject(p))` (or `cleanExportProject`) from
`@data/ProjectManager.js` (`wrapProjectEntries()` only wraps the nested lists); `migrateProject`
unwraps them again. `FILE_KIND_VERSIONS` in `Envelope.js` lists the kinds a user file can contain.

**Newer user files are rejected.** Every load / import of a user file calls `assertFileNotNewer` /
`findNewerEnvelope` on the parsed file (incl. all nested envelopes) and refuses it: `openDocument`,
`readFolderProjectData`, `parseImportData` (theme / language / style import modals),
`ImportProjectModal`, `importAppThemeFromText`. For a folder project the check covers the config and
every theme / language file (the adapter returns them as stored). `saveDocument` stops with
`data.document.newerOnDisk` if `_absorbNewDiskContent` finds such a file, instead of deleting it as
orphan. The app's own storage (state, presets, recents, backups) is not checked.

Schema versions live in `@core/AppMeta.js`:

| Constant | Migration (`@migration/…`) |
|---|---|
| `PROJECT_SCHEMA_VERSION` | `ProjectMigration.js` |
| `RECENT_PROJECT_SCHEMA_VERSION` | `RecentProjectMigration.js` |
| `PRESET_PROJECT_SCHEMA_VERSION` | `PresetProjectMigration.js` |
| `THEME_SCHEMA_VERSION` | `ThemeMigration.js` |
| `PRESET_THEME_SCHEMA_VERSION` | `PresetThemeMigration.js` |
| `SYNTAX_DEFINITION_SCHEMA_VERSION` | `SyntaxDefinitionMigration.js` |
| `LANGUAGE_STYLE_SCHEMA_VERSION` | `LanguageStyleMigration.js` |
| `UI_STATE_SCHEMA_VERSION` | `State._migrateUIState` (`UI_STATE_MIGRATION_STEPS`) |
| `APP_THEME_SCHEMA_VERSION` | `AppThemeMigration.js` |

**[FILE_FORMATS.md](FILE_FORMATS.md)** describes every file the app reads or writes and the history of each
schema version. Update it together with any schema bump.

`ProjectMigration`, `ThemeMigration` and `SyntaxDefinitionMigration` use a
`migrationSteps` map keyed by **target** version, of the form `{ 2: (old) => new, … }`.
The others merge the stored data with fresh defaults. When you change a persisted
shape, bump its constant and add a step.

Since project schema 5 the folder config is a `project` envelope and its theme / language files are
handed to `migrateProject` as stored envelopes. Config files written before have no envelope, so
`migrateProject` runs **every** step on their load - project steps must keep values that are already
in the new shape (e.g. step 3 only sets `type` when it is missing, step 4 keeps an existing
`settings.formatGuide`, step 5 only wraps entries that have no envelope yet).

File extensions: `.dfproj` (project), `.dftheme` (DocTheme), `.dflang` (SyntaxDefinition),
`.dflangstyle` (exported HighlightStyle), `.dfapptheme` (app theme).

A `.dflangstyle` file is `wrapEntity('languageStyle', LANGUAGE_STYLE_SCHEMA_VERSION, { style, refs, language })`.
`refs` comes from `buildHighlightStyleRefs()` and stores the names of the referenced states/rules, because
built-in languages get new state/rule ids on every app start. `language` is the wrapped custom language
(`wrapEntity('language', …)`), or `null` for built-in languages.

An exported `.dflang` file can carry the styles chosen in the export modal next to the envelope:
`{ ...wrapEntity('language', …), styles: [wrapEntity('languageStyle', …, { style, refs, language: null })] }`
(before language schema 2: bare `{ style, refs }`). `unwrapEntity` ignores the extra key, so
the file stays a valid plain language file (folder projects never write `styles`). On import every style
is remapped onto the new language id via `matchHighlightStyleToLang()`.

An exported `.dftheme` file can carry the project languages chosen in the export modal the same way:
`{ ...wrapEntity('theme', …), languages: [ /* .dflang entity, see buildLanguageExportEntity() */ ] }`
(each with all its project styles). On import the languages get new ids (`createImportedLanguage()` in
`ImportModalHelper.js`) and the theme's `settings.langStyleIds` is remapped to the new language/style ids.

### Unsaved Changes & Backups

Projects are only written on an explicit save. `@common/UnsavedChangesGuard.js` asks before the open
project is left with unsaved changes: navigation to the Hub (navigation guard), a new project from the
editor, Ctrl+R, app close (`onAppClose` -> `confirmAppSaveComplete()` or `cancelAppClose()`; main waits
for the ack only 500 ms, then without a timeout) and, on web, `beforeunload` (browser prompt).
`DocEditorView` asks before reloading external changes while the project has unsaved changes.

`@core/BackupManager.js` (`BACKUP_VERSION` 2) backs up the open project every 5 minutes while
`hasUnsavedChanges()` and its version changed since the last backup. Storage slots:

```js
'backups:index'     // { version, projects: [{ fileId, projectKey, projectName, sourcePath, lastBackupAt, resolvedAt }] }
'backups:<fileId>'  // { version, slots: [{ id, date, label, data: { project: wrapStoredProject(…) }, assets? }], assetKeys }  newest first, max 10
```

A slot stores the bytes of all assets as blobs `backupAssets:<fileId>:<key>`, the key is the SHA-256 of the
bytes: every file is stored once for all slots (`slot.assets = { prefix, files: { assetId: key } }`, `assetKeys` =
all stored for the file, unused ones are removed when slots go).
`await restoreBackupIntoOpenProject(slot)` loads them into the open project; an asset whose bytes changed since the
backup gets a new id (undo). Without stored bytes an equal file of the open project is used (hash, else name and size).
`addBackupAssetSources(project, slot)` lets a project restored as a copy read them.

`projectKey` (`getBackupProjectKey()`) is `<sourceKind>:<sourcePath>` on desktop, `id:<projectId>` on web.
`resolvedAt` is set on save, "Don't save", reloading external changes and a declined recovery. If
`lastBackupAt` is newer (`findRecoverySlot()`), the app most likely crashed and `DocEditorView` offers
`restoreBackupIntoOpenProject()` once per opened project (the result stays unsaved). It writes the
backup into the open project in place (`replaceProjectContent()`), as one undo step "Restore backup". Version 1 kept
all slots in the `backup` slot; they are moved into per-project files on start (always resolved).
Read slot projects with `getSlotProject(slot)`, which also migrates them.

Removal: `removeSlot(fileId, slotId)` (the last one removes the project), `removeProject(fileId)` (all backups,
backup manager ✕ on the project row) and `removeBackupsOf(projectOrRecentsEntry)` (Hub "Remove" of a recent project).
A recent project that is dropped because of the limit keeps its backups (maybe the only copy). On start,
`init()` removes the backups of projects not in `recentProjects` whose `lastBackupAt` is older than 30 days.

---

## 17. Electron / IPC

### `window.electronAPI` (preload)

```js
getPlatform() / getVersions() / ping()
minimize() / maximize() / close() / toggleDevTools()
isFullScreen() / onFullScreenChanged(cb)      // cb(isFullScreen), forwarded as eventBus 'window:fullscreen-changed'
zoom(step) / onZoomChanged(cb)                // step 1 in, -1 out, 0 reset (70-140 %, main: stepZoom() in SetupZoom.js); cb(factor)
onBeforeClose(cb) / confirmSaveComplete() / cancelClose()   // onBeforeClose acks right away (app:close-ack)
getPendingFiles() / onFileOpen(cb)            // files opened via OS (double-click / "open with")
getPathForFile(file)                          // path of a dropped File (webUtils)
updater.checkForUpdates() / downloadUpdate() / installNow()
updater.onChecking / onAvailable / onNotAvailable / onProgress / onDownloaded / onError (cb)
getUserDataPath() / getExePath() / joinPath(...segments)
writeFile(path, data)        // utf8, atomic (temp file + rename) -> { ok, error }
readFile(path)               // -> { ok, data, error }
writeBinaryFile(path, data)  // data: Uint8Array -> { ok, error }
readBinaryFile(path)         // -> { ok, data: Uint8Array, error }
readDir(path, options)       // -> { ok, entries: [{ name, isDirectory }], error }
mkdir(path) / removePath(path, options) / renamePath(oldPath, newPath) / deleteFile(path)   // -> { ok, error }
pathExists(path)             // -> { ok, exists }
openDialog(options)          // { type: 'file'|'folder'|'both', filters, defaultPath, promptToCreate, … } -> { canceled, filePaths }
saveDialog(options)
openFolder(path) / showInFolder(path)
trashPath(path)              // moves to the OS trash -> { ok, error }
gitStatus(path, subFolder)   // -> [{ path, status: 'new'|'changed' }] | null, see git:status
printToPDF(html, options)    // -> Uint8Array, see pdf:print
onPdfProgress(cb)            // cb({ id, fraction }) of pdf:print with options.progressId; returns unsubscribe
cancelPdf(progressId)        // stops that pdf:print (it rejects)
send(channel, data) / receive(channel, cb)
```

### `window.watcherAPI` (preload, chokidar in `main/fs/ProjectWatcherManager.js`)

Use it through the `watcherAPI` wrapper in `@core/PlatformFiles.js`, which becomes a no-op on web.

```js
watchProject(projectId, path) / unwatchProject(projectId) / isWatching(projectId)
ignoreNextChange(projectId, filePath)
ignorePathTree(projectId, dir) / releasePathTree(projectId, dir) / isPathIgnored(projectId, dir)
onFileChanged(cb) / onError(cb)   // return an unsubscribe fn
```

### IPC Channels (`main/ipc/`)

Registered once per app start (`registerIpcHandlers(getMainWindow)`), not per window: on macOS the app runs on without
a window and `createWindow()` can run again. Don't keep a window in a handler, use `event.sender` or `getMainWindow()`.

| Group | Channels |
|---|---|
| misc | `ping`, `file:getPendingFiles`, `app:save-complete` / `app:close-cancel` / `app:close-ack` (on), `app:before-close` (-> renderer), `file:open` (-> renderer), `zoom:changed` (-> renderer) |
| window | `window:minimize`, `window:maximize`, `window:close`, `window:toggleDevTools`, `window:zoom` (step -> factor), `window:isFullScreen` (+ event `window:fullscreen-changed`) |
| path | `path:userData`, `path:exe`, `path:join` |
| fs | `fs:write`, `fs:read`, `fs:writeBinary`, `fs:readBinary`, `fs:readdir`, `fs:mkdir`, `fs:rm`, `fs:rename`, `fs:exists`, `fs:delete`, `fs:trash` |
| dialog / shell | `dialog:open`, `dialog:save`, `folder:open`, `folder:show` |
| updater | `updater:checkForUpdates`, `updater:download`, `updater:installNow` (+ events `updater:checking/available/notAvailable/progress/downloaded/error`) |
| git | `git:status` (`GitHandler.js`, `main/fs/GitStatus.js`): `(folderPath, subFolder)` -> new / changed files (`null`: no repository or git). Read only, no network; uses the git in `PATH` and switches off programs set in the repository's own config (`core.fsmonitor`, hooks, filters), so opening a downloaded project runs nothing |
| pdf | `pdf:print` (`PdfHandler.js`): `(html, { pageSize, landscape, margins (mm), printBackground, headerText, footer, tocPages, refPages, bookmarks })` -> PDF bytes. Writes the HTML to a `.html` temp file, prints it in a hidden sandboxed window (`printToPDF`, navigation blocked). With `tocPages` / `refPages` it prints twice: pdf.js (`pdfjs-dist`, loaded on first use) looks up the named destination of every `[data-page-for]` id of the page (page of every entry), the numbers are filled into the TOC / after the links, then the final print. Header: project name, footer: `x / y` (Chromium templates). With `progressId` it sends `pdf:progress` `{ id, fraction }` (-> renderer), `pdf:cancel` (progressId) stops it. With `bookmarks` (default) a tagged PDF with bookmarks from the headings (`generateTaggedPDF` + `generateDocumentOutline`, about twice the size). Packaging leaves out everything of `pdfjs-dist` but `legacy/build/pdf.mjs` + `pdf.worker.mjs` (`build.files` in package.json); the renderer bundles its own copy. With `sendFirstPass` the progress event carries `firstPass` (PDF before the TOC page numbers). Print.css replaces the gradient layers of table stripes / highlights (Tables.css) by background colors: Chromium prints gradients as images (very slow). `@page { background: var(--bg) }` (Print.css) fills the page margins too |
| watcher | `watcher:watch-project`, `watcher:unwatch-project`, `watcher:ignore-next-change`, `watcher:ignore-path-tree`, `watcher:release-path-tree`, `watcher:is-path-ignored`, `watcher:is-watching` (+ events `watcher:file-changed`, `watcher:error`) |

---

## 18. UI Utilities

`@common/UIUtils.js`

```js
createActionMenu([{ name, description?, danger?, action }], { title? })   // "⋯" button, opens its items via MenuManager
deselectAllTabs({ element, isParent, condition }) / selectTab({ element, tabAction, isParent })
applyTreeDepth(root)              // [data-depth] -> CSS variable --depth, for indentation of any depth
addWheelScrollX(element)          // mouse wheel scrolls a tab bar sideways
addCheckboxEventListener / removeCheckboxEventListener / isCheckedBoxActive / toggleCheckBox / setCheckBox / setCheckboxDisabled
addTabIndenting(input) / addLineBreakIndenting(input)
bindNoWhitespaceInput(input)   // space key types nothing, pasted whitespace becomes '-' (language names / aliases)
// field without save button: blur / Enter saves, Escape restores; while typing .is-invalid + tooltip (or onCheck),
// leaving with an invalid value: toast + saved value back. Name fields of the language / style editor, asset manager
bindCommitInput(input, { getValue, validate?, onCommit, onCheck?, trim? = true }) // -> { check(), reset() }
```

`@common/Common.js`: `setHTML(element, html)` sanitizes and drops `<iframe>`s: create iframes with
`document.createElement('iframe')` and fill them with `setIframeContent(iframe, html)`.

`@common/MenuManager.js`: one shared menu host for all dropdowns and context menus. The host is a `popover` in the top layer, so menus are never clipped by an `overflow` of the opening element and show above modals. Panels are built on open and removed on close. Each panel is placed next to its anchor (or the cursor), flipped/shifted to stay inside the viewport and capped at the viewport height (then it scrolls).

```js
// MenuItem: { name, description?, shortcut?, shortcutContext?, danger?, action?(event), items?: MenuItem[] } | { divider: true }
// items -> submenu (opens on hover after 300 ms or on click)
openMenu(items, { anchor?, rect?, align?: 'start'|'end', x?, y? }, { trigger?, onClose?, className? })   // rect: anchor box in the viewport (e.g. inside an iframe)
closeMenu()
isMenuOpenFor(element)
toggleMenu(anchor, items | () => items, align = 'start', className?)   // below anchor, second click closes
addContextMenu(element, items | () => items, className?)               // right click at the cursor, returns remove fn
```

Closes on a press outside, `Escape`, scrolling outside the menu, resize and window blur. `className: 'dropdown--compact'` uses the smaller font of the "⋯" menus.

`@common/ColorPicker.js`: own color picker, used instead of `<input type="color">`. It opens as a popup in its own top layer `popover` (like MenuManager). The views (SV square + hue, HSL wheel + lightness, HSL sliders, RGB sliders) are drawn on canvases; the dropdown at the top right switches them and stores the choice in `settings.colorPickerMode`, so it applies to every picker and survives a restart. A hex field accepts any CSS color. The pipette uses the Chromium `EyeDropper` API (whole screen) and is hidden where it is missing (Firefox, Safari).

```js
// a color input is a <button class="color-swatch"> (styles/ColorPicker.global.css), the color is set via setSwatchColor()
bindColorSwatch(swatch, options)        // click opens the picker with the swatch color, second click closes; returns remove fn
setSwatchColor(swatch, value)           // shows the color (checkerboard under transparent colors), stored in swatch.dataset.color
openColorPicker(anchor, {
  value?,                               // start color, any CSS color
  allowAlpha? = false,                  // alpha slider; values with alpha < 1 are '#rrggbbaa', otherwise always '#rrggbb'
  palette?,                             // [{ color, name? }] | () => [...]; shown below the picker, name = tooltip
  placement? = 'bottom',                // 'bottom' | 'top' | 'right' | 'left', then opposite side, then the two others, clamped to the viewport
  align? = 'start',                     // 'start' | 'end' edge of the anchor
  onInput?(value),                      // every change while picking
  onChange?(value),                     // on close, only if the color changed
  onClose?(),
})
closeColorPicker() / isColorPickerOpenFor(element)
parseColor(value)                       // any CSS color -> { r, g, b, a } | null
```

Closes on a press outside, `Escape` and scrolling outside the picker; follows the anchor on resize. Components that use it call `closeColorPicker()` in `onDestroy()`. The theme editor (`ThemeContentHelper.js`) opens it to the right with `allowAlpha: false` and all theme colors as palette (`"<header>: <label>"`).

### UI Conventions & CSS

**Theme variables** (`renderer/main.global.css`, defined for `[data-theme="dark"]` and `"light"`; app themes
override them). Only use variables that exist: there is no `--danger` and no `--accent-subtle`.

| Purpose | Variables |
|---|---|
| Backgrounds, darkest to lightest (dark theme) | `--background-dark`, `--background` (page), `--background-elevated` (modals, cards, sidebars), `--background-raised` (hover), `--background-surface`, `--background-overlay` |
| Text | `--text-primary`, `--text-muted`, `--text-warning` |
| Error / danger | `--background-danger` (also as text color, `.text-error`), `--background-danger-lighter` / `-darker` |
| Accent | `--accent-color` (text, borders), `--accent-bg` (selected item), `--accent-bg-lighter` / `-darker`, `--focus-ring` |
| Borders | `--border-color`, `--border-color-secondary` |
| Links / code | `--link-color`, `--link-underline`, `--code-background`, `--code-text` |
| Sizes | `--icon-button-size-xs` (20px, dense rows and tables) / `-small` (24) / default (30) / `-large` (36), `--spacing-xxxs` (2px), `--spacing-xxs` (4px) … `--spacing-xxxl` (40px), `--font-size-xs` (10) / `-s` (12, UI default) / `-m` (14) / `-l` (18), `--modal-width-s/m/l/xl/xxl` |

**Shared looks**
- Settings-like windows look like the preferences view (`PreferencesView.css`): table of contents on the left
  (muted items, active one `--accent-bg`, scrolling marks the visible section), sections as cards
  (`--background-elevated` on `--background`, title with a bottom border), rows with label + small muted
  description on the left and the control on the right. Example: `ProjectSettingsModal` (`.project-settings*`).
- Search fields: `buildSearchFieldHTML()` (`@common/SearchField.js`) or the same `.search-wrapper` markup in a view; `--flush` without margin. `Escape` clears a filled one first (`initSearchFields()`).
- Empty list / no match / "not all shown": `.list-message` (`--center` for large areas); a search without a match: `buildNoMatchHTML()` or `toggleNoMatch()` (`SearchField.js`).
- Top bars: `.panel-header` (46px, `--panel-header-height`) for the first bar of a sidebar or main area, so neighbours line up; toolbars below use `--toolbar-height` (38px).
- Headings: `.section-title` (card, large area) and `.section-label` (over a group of rows, sidebar and column heads) set the text look, the component only spacing and borders; plus `.form-section-label` (spacing) for the parts of a modal.
- Drag handle of a list row: `.drag-grip` with `getGripIcon()` (`main.global.css`); the row sets its position and shows it on hover.
- Selected entry of a list in a modal (asset manager): accent border + `--accent-bg-darker` + inset accent bar.
- Global CSS: `main.global.css` (renderer root), shared modal CSS in `styles/SharedModals.global.css`;
  `npm run build` fails on duplicate selectors (`check:css`).

**Quirks of the global form classes**
- `.form-group` has `height: 100%`: inside a flex column it stretches; set `height: auto` there.
- `.form-row` is a flex row without `align-items`: add `align-items: center` for button + text.
- `.modal__body` has `padding: var(--spacing-m)`; a modal with its own full-size layout removes it
  (`.modal__body:has(> .project-settings)`).

### Tutorials (`@common/tutorial/`)

Step-by-step guides, one per view. `TutorialManager.js` runs them, `tutorials/<View>Tutorial.js` holds the steps of one
view, registered by `viewId` in `TUTORIALS` (lazy import). Styles: `styles/Tutorial.global.css`, texts: i18n file `Tutorial.js`.
Every tutorial file exports `defineTutorial({ ... })` (`TutorialDefinition.js`): JSDoc types `Tutorial` / `TutorialStep`
for the editor, in dev builds console warnings for unknown, missing or wrongly typed fields (also of the steps and
`secondary`), `apply` without `checks`, and a `viewId` that differs from its `TUTORIALS` key. Returns the object unchanged.

```js
initTutorials()            // Bootstrap: auto start on session:change:activeView, new texts on i18n:change
hasTutorial(viewId) / isTutorialRunning()
startTutorial(viewId)      // help menu "Tutorial" (disabled if the active view has none), marks it seen
stopTutorial({ silent? })  // ✕ or leaving the view: toast with the tip to restart it from the help menu
resetTutorialsSeen()       // dev entry in the help menu
formatTutorialText(text)   // escaped; `code`, **bold**, blank line = paragraph, line break = <br>
```

- A view's tutorial starts the first time the view is shown (`state.tutorialsSeen[viewId]` not set; it is set on
  every start) and stops when another view is shown; the new view's tutorial may then start at once. Building the same
  view again (undo, language change) keeps it.
- Host: a top layer `popover` (like `MenuManager`) with a ring around the target and the bubble (title of the tutorial,
  step title, text, checks, `3 / 8`, back / next). The bubble sits right, left, below or above the target, the first
  side with room, else inside the target's bottom right corner; without a target in the middle. While a modal is open it
  sits right of the modal box (narrower if needed), without ring and backdrop; without room it is compact (text folded
  in, "Show text" opens it) at the right edge of the window. The bubble can be dragged anywhere except on buttons and
  fields; the position stays until the step changes or a modal opens / closes.
  When the target of a step is found, everything around it is dimmed for a moment (`.tutorial__spot`, clicks go through).
  Targets are not looked up during a view change (`viewManager.isTransitioning()`), a re-rendered target is looked up again
  at once; while a step's target is missing the bubble stays where it is.
  A step with `backdrop: true` (the intro) dims and blocks the app like a modal (`.tutorial__backdrop`, app color
  `--backdrop-color`, also used by `.modal-overlay`); the short dimming uses the darker `--tutorial-dim-color`. On the first step the back button skips the tutorial.
- Tutorial: `{ id, viewId, title(), createContext?(), guard?(ctx), steps }`. `guard` returns `{ text, actionLabel, action }`
  while the steps can't go on (e.g. another language is open): shown in the bubble, next is disabled.
- Step: `{ title(ctx), text(ctx), target?(ctx) -> Element | selector, backdrop?, checks?(ctx) -> [{ label, done }], apply?(ctx),
  nextLabel?(ctx), onNext?(ctx), secondary? }` (`onNext` may be async, `false` stays on the step; `secondary:
  { label(), action(ctx), visible?(ctx) }` is an extra footer button, after its action the step goes on like next). A step with checks is interactive:
  the checks are read every 200 ms, when all are done it goes on by itself after 700 ms. While they are open, a step
  with `apply` shows "Do it for me" instead of next (makes the change, so later steps can build on it).
- Project hub (`ProjectHubTutorial.js`): changes nothing. Info steps for the templates, recent projects and import;
  interactive: open and close the create window, type in the search and clear it ("Do it for me" clears the search
  input and fires its `input` event, the search bar doesn't read `projectHubSearchQuery` back). The last step's
  `secondary` opens the create window.
- Appearance manager (`AppearanceManagerTutorial.js`): `ctx.themeAtStart` = active doc theme (`currentThemeId`,
  `isThemePreset`) at the start. Interactive: show only `doc` and then `all` (`appearanceManagerDisplay`; afterwards the
  guard asks to show all again, `ctx.sectionsDone`), use another doc theme. Info steps for themes, languages, styles,
  search / sort and import / export. The last step's `secondary` (only if the theme changed) sets the theme from the
  start again in one undo step.
- Theme editor (`ThemeEditorTutorial.js`): the first step creates the doc theme "Tutorial" (one undo step) and opens it
  like the language editor tutorial (`viewManager.show(..., { force: true })` after `confirmLeaveEditors()`);
  `ctx.themeId`. The guard asks to open it again, or to create it again if it was deleted. Fields are changed with
  `setThemeField()` / `resetThemeField()` of `ThemeContentHelper.js`. Interactive: change `accent`, preview source
  `openProject` and back to `showcase`, switch off `search-enabled`, reset `accent` (right click). The last step's
  `secondary` deletes the theme and goes to the appearance manager (a removed item needs no leave dialog).
- Style editor (`LanguageStyleEditorTutorial.js`): the first step copies the opened style (`ctx.sourceId`, from the
  route) as "Tutorial" (`duplicateHighlightStyle()`, same language, also for built-in styles) and opens it like the
  other editor tutorials; `ctx.styleId`, `ctx.entriesAtStart` (state / rule colors and own rules of the copy).
  Interactive: color and bold of `keyword`, click a word (`getEditorMemory().picked` changed; "Do it for me" emits
  `tokenPicked` with a preview span), add a state / rule color or own rule (more entries). The last step's `secondary`
  deletes the copy and opens the style it started in (`viewManager.show(..., { force: true })`), without it
  `getEditorBackRoute()`.
- Language editor (`LanguageEditorTutorial.js`): the first step creates the language "Tutorial" (states `root` and
  a prepared `general`, an example, a style; one undo step) and opens it (`viewManager.show(..., { force: true })`
  after `confirmLeaveEditors()`, a navigate event doesn't build the shown language editor again). Build steps are lists
  of specs (`SPECS`: rule name, pattern + texts it must / must not match, token type, register, transition, order,
  includes); checks, target (add state button, state / rule row, properties) and "Do it for me" (one undo step
  per step, `Tutorial: <step>`) are made from them. States and rules are found by name (case insensitive).
  Two hand-written steps besides the specs: `symbolsStep` (predefined symbol `print` in the Symbols tab, then back
  to the Preview tab) and `colorsStep` (the color of `keyword` in the quick colors differs from the color the step
  started with, kept in `ctx.colorAtStart`). The last step's `secondary` deletes the language with its styles and opens
  the language the tutorial started in (`ctx.sourceId`, `viewManager.show(..., { force: true })`), without it
  `getEditorBackRoute()`.
- Doc editor (`DocEditorTutorial.js`): the first step creates the tab "Tutorial" with the entries Welcome, Configuration
  and Options (names and Markdown in the UI language, one undo step) and opens it; `ctx = { tabId, ids }` (ids of the
  three entries). The guard asks to open the tab again, or to create it again if it was deleted. Entries made by the
  user (Installation, Windows) are found by name. Steps: create, write (heading, list, bold), views
  (`projectEditorMode`), child entry, drag Options into Configuration, type `merged`, "Link here" (link `port` to an
  anchor in Options), `[[port]]` in Installation, tag `intern` (project settings), tag region, preview filter
  (`previewTagFilter`), open and close the export window. The last step's `secondary` deletes the tab with its links
  and the tag, if the tutorial added it (`ctx.tagAtStart`), in one undo step.

---

## 19. Validation

`@common/Validations.js`: names across the app. One call checks a name and gives the message; the rules
of a type are data (`RULES`: `minLength`, `test`, `fileName`, own i18n key per code in `messages`, else
`common.validation.<code>`). Imports only i18n (it is loaded by `Common.js`, no cycles).

```js
validateName(VALIDATION_TYPE.ASSET, name, { isTaken: n => ... })  // -> null | { code, message }
                                        // isTaken may return the other item's name: {other} in the message
getValidationMessage(type, code, { value, other })   // message of a code, e.g. a hint before anything is entered
isFileNameSafe(name)                    // no \ / : * ? " < > |, no control chars, no trailing dot / space, not . / ..
toFileNameSafe(name, fallback = 'file') // those characters as _, trimmed, no trailing dots (imported asset names)
TAG_NAME_REGEX / LINK_SLUG_REGEX / TOKEN_TYPE_NAME_REGEX   // used by TagExpression, LinkManager, SyntaxDefinitionManager
```

Showing it in the UI (`@common/BaseModals.js`, `@common/InlineRename.js`):

```js
const check = bindNameValidation(input, errorEl, name => validateName(type, name), { hideClass })
// live on input: message in errorEl (hidden via hideClass, default 'hidden'), `is-invalid` on the input;
// check() runs it now (on open, before saving) and returns the error
buildRenameModal(id, { validate })      // same below its input ('invisible'); check again in onPrimary
startInlineRename(nameEl, { validate }) // message as tooltip while typing, toast when confirmed
```

Name fields that save on blur (language / style header name, state and rule names) show the message as
the input's `title` while typing and as a toast, then fall back to the old name.

`VALIDATION_CODE`: `empty` (only whitespace), `tooShort` (trimmed length), `invalid` (`fileName` / `test`), `taken` (`isTaken`).

| `VALIDATION_TYPE` | Rules |
|---|---|
| `PROJECT` | min length 3, file name safe (it becomes the file / folder name) |
| `THEME` | min length 3 |
| `LANGUAGE`, `LANGUAGE_STYLE` | min length 2 |
| `ASSET` | file name safe; own messages for `invalid` / `taken` |
| `TAG` | `TAG_NAME_REGEX` (`tags.settings.invalidName`, `duplicateName`) |
| `LINK` | slug, `LINK_SLUG_REGEX` (`links.modal.slugInvalid`, `slugUsed` with `{value}` / `{other}`) |
| `LINK_ANCHOR` | `LINK_SLUG_REGEX` (`links.modal.anchorInvalid`) |
| `LINK_NAME` | not empty |
| `TOKEN_TYPE` | `TOKEN_TYPE_NAME_REGEX` (`languageEditor.tokenTypes.invalid`) |
| `SYNTAX_NAME` | state / rule names in the language editor, unique via `isTaken` (`languageEditor.props.nameTaken`) |

---

## 20. Publishing a Release

1. Bump `version` in `package.json`. Run `npm i`.
2. Finalize the `CHANGELOG.md` date.
3. Change `APP_VERSION` in `AppMeta.js` and add a new entry to `APP_CHANGE_LOGS` in `@core/AppChangeLogs.js`. Its `changes` is an object keyed by group
   (`User Features`, `Changes`, `Fixes`, …); the groups are shown in the Changelog modal (Help menu).
   An item is a string or `{ text, items }` for an item with sub items of any depth (`- - ` or indented `  - ` lines in `CHANGELOG.md`).
   The entries are the same as in `CHANGELOG.md`, only `Technical Changes` are left out.
4. Merge `dev` into `main` and run `npm i` on `main`.
5. Commit, then tag on `main`: `git tag v1.4.0 && git push origin v1.4.0`.
6. The workflow builds win/mac/linux and publishes a **draft** GitHub Release.
7. **If this release breaks compatibility with older versions** (e.g. a changed storage
   format or an incompatible state schema), add this HTML comment anywhere in the
   draft's release notes on GitHub:

```md
  <!-- update-meta: minCompatibleVersion="2.0.0"; incompatibilityNote="note"; -->
```

  - `minCompatibleVersion`: the oldest version that may still auto-update to this
    release. Older installs will see the update in the modal, but the "Update" button
    will be disabled.
  - `incompatibilityNote`: a short, user-facing explanation of why the update can't
    be installed automatically and what the user should do instead. Keep it on one
    line and avoid the literal pattern `word=` inside the text.

  Repeat both fields in every later release's notes for as long as the
  incompatibility applies. Only the notes of the version being updated *to* are checked.
  Skip this step if the release is backward-compatible.

8. Review the draft, verify the artifacts, and publish it manually.
9. Existing installs pick it up via `electron-updater`.

To test the build locally:
```bash
npm run build
npm run dist:win   # or dist:mac / dist:linux / dist
```
