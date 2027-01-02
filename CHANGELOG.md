# DocForge — Changelog

## Version 3.1.0 — XXXX-XX-XX

### User Features
- Text in the doc editor can now be struck through with `~~text~~`, the new toolbar button or `Ctrl+D`
- Text in the doc editor can now be marked like with a text marker, with `==text==`, the new toolbar button or `Ctrl+Shift+K`. The color can be changed in the doc theme editor
- Quotes can now contain several paragraphs, lists, tables, code blocks and other quotes
- Headings can now have six levels, `#####` and `######` are new. Their sizes can be changed in the doc theme editor
- New callout boxes for notes, tips, important information, warnings and cautions, written as a quote that starts with e.g. `> [!NOTE]`. Their colors can be changed in the doc theme editor
- Web addresses like `https://example.com` in the text are now links in the preview and in exports
- Existing Markdown files and whole folders, e.g. from a repository or Obsidian, can now be imported as entries together with their images and links (File menu, or just drop them onto the app)
- Both sidebars of the doc editor and the language editor can now be closed to a narrow bar
- New window that shows and searches everything DocForge can do, with examples and pictures (Help menu or `F1`)
- New View menu with everything about how the app looks, e.g. the view of the doc editor, its sidebars and console, the zoom and dark or light colors

### Changes
- Quote lines directly below each other are now shown as one quote
- Headings of entries that are shown together on one page now keep their levels down to the sixth level in exports, before they ended at the fourth
- Column widths in pixels are now always kept in tables, a table that gets wider than the page scrolls sideways
- The scrollbar below wide diagrams is now thinner and no longer sticks to the diagram
- The console now warns about properties that can't be read, e.g. because a `;` is missing
- The console now also warns about footnotes without a text and about code blocks, sections and comments without an end
- Improved autocomplete in the doc editor
- Bold text inside of italic text now has the same color as the italic text around it
- The keys for showing suggestions in the doc editor and for reloading the app can now be changed in the keyboard shortcuts
- Shortened the tooltip of the diagram button in the doc editor toolbar
- Removed the keyboard shortcuts `Word wrap on`, `Word wrap off`, `Line numbers on` and `Line numbers off` of the doc editor, use `Word wrap on / off` and `Line numbers on / off` instead
- The toolbar of the doc editor now stays at two rows in small windows, buttons without space are in a `⋯` menu

### Fixes
- Links with `_` or `*` in their address no longer break
- Bold text inside of italic text is now highlighted correctly in the doc editor
- Bold and italic text in tables no longer reaches over into the next cell
- Images with only a height set no longer leave large gaps next to them
- The console no longer warns about text in curly braces inside inline code, like `{name}`
- Undo and redo with the Cmd key in the text of the doc editor now work reliably on macOS
- Fixed wrong menu and setting names in the descriptions of the preferences, and features that had two different names in the German texts
- Changed keys for undo and redo now also work while writing in the doc editor
- Clicking an arrow in the entry tree with the Cmd key now also opens or closes everything below it on macOS
- Saving several times in a row no longer makes the app load its own changes from the disk again and again
- Many files changed outside the app at once, e.g. by git, are now loaded together instead of one by one
- The field for a new tag in the project settings is now aligned with the `Add` button next to it

### Technical Changes
- Table column widths in px also get a generated `min-width` rule (`registerEmbedRule()`)
- New `@data/MarkdownImport.js`, `ImportMarkdownModal` (`show:modal:importMarkdown`) and folder / multi file pickers in `PlatformFiles.js`
- New `@common/CollapsibleSidebar.js` (state keys `docSidebar*` and `langSidebar*`: `LeftOpen`, `LeftWidth`, `RightOpen`, `RightWidth`), event `layout:reset`, menu items with `checked` (`MenuManager`)
- New `core/featureGuide/` (content of the feature guide), `FeatureGuideModal` (`show:modal:features`), `buildPreviewPage()` in `HtmlBuilder.js`
- New doc theme entries `heading-h5`, `heading-h6`, `mark`, `callout-note`, `callout-tip`, `callout-important`, `callout-warning`, `callout-caution`
- Improved docu readability

<!-- update-meta: minCompatibleVersion="2.0.0"; incompatibilityNote="This version is not compatible with previous versions. Every project that was created needs to be exported as a .dfproj file to avoid being lost. The exported project can be imported into the new version without any loss."; -->

## Version 3.0.0 — 2026-12-28

### User Features
- New language editor: create your own syntax highlighting for code blocks, or change a copy of a built-in language:
  - Rules find text and give it a type like keyword, string or comment, the example code is highlighted live while you work
  - A debugger shows step by step why a part of the code gets its color
  - A regex editor shows regular expressions as a diagram, tests them on your own text and explains the syntax
- New style editor to change the colors of a language with a live preview, also for single words like `if` and `else`
- New styles area in the appearance manager that shows all language styles with a preview
- New interactive tutorials for the project hub, the appearance manager and all editors. They start the first time you open an area and can be started again from the Help menu
- Diagrams drawn from plain text in code blocks:
  - 14 types, e.g. flowcharts, sequence and class diagrams, database tables, timelines, Gantt charts, mind maps, charts and mathematical functions
  - A diagram editor with a live preview builds them without writing the text (toolbar or `Ctrl+Shift+M`)
  - Every diagram can be downloaded as SVG or PNG from the preview
- Images and other files can now be embedded in entries, just drag them onto the editor or paste them. HTML and PDF exports contain them too
- New assets window (Edit menu) to see where the images and files of a project are used and to rename, replace or delete them
- Tags: mark parts of your documentation that only belong to some versions of it, e.g. internal and public:
  - Put `<!-- tag: internal -->` and `<!-- /tag -->` around any content, or give a whole entry a tag condition in its settings
  - Filter the preview by tags or highlight all tagged parts with the new buttons in the editor toolbar
  - Choose in the export window which tags an export contains
- Projects can now be exported as PDF, with a table of contents, page numbers, bookmarks, headers and footers
- New export window with a live preview:
  - Export the whole project, single tabs or just one entry, with any doc theme
  - Split an export into one file per tab or per entry
  - Save your settings as export profiles in the project
  - Broken links and other problems are shown before you export
- Exports now run in the background, the title bar shows the progress and can cancel them
- New console below the doc editor that lists problems in the whole project while you write, e.g. broken links or missing files. A click takes you to the place
- New statistics window (Edit menu) with the words and the last change of every entry and tab
- Folder projects in a Git repository now mark new and changed entries in the doc editor sidebar
- Folder projects can set up Git LFS for images and other large files with one click in the project settings
- Entries in the doc editor sidebar can be copied, cut and pasted, also into another project
- Lines in the doc editor can be moved up and down with `Shift+Alt+Up` / `Shift+Alt+Down`
- Values and colors in the doc theme editor can be copied and pasted
- A right click on a setting in the doc theme editor or in the preferences resets just this one setting
- Leaving the doc theme editor with changes now asks whether to keep them, so you can try things out safely
- When closing a project, you can now choose whether to save the changes in the text, the doc themes and the languages separately
- The app can now follow the dark or light mode of your system, set with the new color mode in the preferences
- Preferences and keyboard shortcuts can be exported and imported as a file, e.g. to take them to another computer
- When a new hotkey is already taken, you can now take it over and give the other shortcut a new key right away
- The backup manager can now delete all backups of a project at once
- The info window now shows when a newer version of DocForge is available

### Changes
- Project files (`.dfproj`) are now much smaller. Older project files can still be opened and are converted on the next save, after that older versions of DocForge can't open them anymore
- Files created with a newer version of DocForge are no longer opened or imported, a message asks you to update instead
- Removing a project from the recent projects now also deletes its backups, and backups of projects that are no longer in the recent projects are deleted after 30 days
- A more consistent look across the whole app, with a new design for the backup manager, the project settings and the property windows in the doc editor
- The dark mode button in the title bar was removed, the color mode is now set in the preferences
- "Preview Export" in the File menu and its shortcut were removed, the preview is now part of the export window
- The project settings moved from the File menu to the Edit menu
- The overview window in the Help menu was replaced by the tutorials
- "Change type" in the menu of an entry is now part of the new "Entry settings"
- Entries, tabs, recent projects and templates are now renamed right in place instead of in a dialog
- `F2` is now one rename shortcut for the whole app
- The keys for the quick open search are now one setting for the whole app, your own keys are kept
- Languages and styles in the appearance manager now have a "⋯" menu (also on right click), and a click on a language opens it in the language editor
- Language names and aliases can no longer contain spaces, spaces in existing languages become `-`
- Lists now scroll on their own when you drag an entry to their top or bottom edge
- `Escape` now cancels dragging everywhere in the app and puts everything back
- Rows and columns in the table window of the doc editor are now moved by dragging them
- A tab created in the tab manager is now opened right away
- The preview in the doc theme editor no longer flickers while you change the theme
- Large projects now show a loading screen while opening instead of a frozen window
- The CSS Reference template in the project hub was replaced by an example project that shows what DocForge can do

### Fixes
- Copying, renaming, moving or deleting entries and tabs directly in the folder of a project now works correctly
- Saving a folder project no longer loses entries, doc themes or languages whose files are damaged, locked by another program or in a Git conflict
- Renaming a tab of a folder project from e.g. `setup` to `Setup` no longer deletes its entries on save
- Entries and tabs named like a reserved Windows name, e.g. `CON`, no longer create files in folder projects that other programs can't open
- Reloading the app with `Ctrl+Shift+R` now asks about unsaved changes instead of discarding them
- A project that can't be opened now stays in the recent projects
- Restoring a backup of the open project no longer leaves the doc editor without a selected entry
- The app no longer freezes when a line in an entry starts with many spaces
- On macOS the window can be opened again from the dock after closing it, and `Cmd+Q` quits the app
- Clicking a search result in an HTML export now scrolls to the found text instead of only opening the page
- The sidebar width of the doc theme now sets the width of the whole sidebar in exported documents
- Deeply nested entries are now indented correctly in the doc editor sidebar and in HTML exports
- A long entry path in the navigation bar no longer pushes the buttons on the right out of the window
- Applying changes in the property window of a table or code block no longer makes the editor jump to another position
- Dragging a file into the app over the preview now shows the drop area right away
- Copying a language in the appearance manager now also copies its styles
- Resetting values in the theme editor now also updates the color pickers and other inputs
- Sorting the doc themes and languages by last opened now shows your recently opened ones first
- The messages after undo and redo are now also shown in German

### Technical Changes
- Project schema changed: `PROJECT_SCHEMA_VERSION` 4 -> 5, `themes`, `languages` and `languagesStyles` are stored in their own envelope (`theme` / `language` / `highlightStyle`), `docforge.config.json` is a `project` envelope; tags: `settings.tags` (`{ id, name, color, description }`) and per entry `tagExpression`, `inheritTags`, `propagateTags`; `assets` (`@data/AssetManager.js`); `updatedAt` per entry (set by `notifyProjectChange()`, in the frontmatter of folder projects)
- Syntax definition schema changed: `SYNTAX_DEFINITION_SCHEMA_VERSION` 1 -> 2, `exampleCode` became the list `examples` (`{ id, name, code }`) plus `previewExampleId`, the `styles` of an exported `.dflang` are `languageStyle` envelopes
- Project preset schema changed: `PRESET_PROJECT_SCHEMA_VERSION` 2 -> 3, `project` is a `project` envelope instead of `projectVersion` + snapshot
- Theme preset schema changed: `PRESET_THEME_SCHEMA_VERSION` 1 -> 2, every theme is a `theme` envelope
- Every type with its own schema version keeps its own envelope when it is nested in another file; new `wrapStoredProject()` / `wrapProjectEntries()` and `migrateHighlightStyle()`
- UI state schema changed: `UI_STATE_SCHEMA_VERSION` 1 -> 2, `isDarkMode` became `colorMode`, `isDarkMode` is runtime only (`initColorMode()` / `setColorMode()` in `AppThemeManager.js`)
- User files with a newer envelope (also nested) are rejected: `findNewerEnvelope()` / `assertFileNotNewer()` / `NewerFileVersionError` in `Envelope.js`
- View components renamed with the prefix of their view (`DocSidebarLeft`, `ThemeDocPreview`, `HubToolbar`, ...), folders, files, classes and root CSS classes
- Language style schema changed: `LANGUAGE_STYLE_SCHEMA_VERSION` 1 -> 2, new `customRules` (own patterns of a style, `createStyleCustomRule()` / `addStyleCustomRule()` / `updateStyleCustomRule()` / `removeStyleCustomRule()` / `moveStyleCustomRule()`), the highlighter marks their tokens with `data-c` in the annotate mode
- Style editor (`views/languageStyleEditor`): events `languageStyleEditor:*`, `renameHighlightStyle()`, `updateHighlightStateTokenStyle()` / `removeHighlightStateTokenStyle()`, `updateStyleOverride()` / `removeStyleOverride()`, texts in the new i18n file `LanguageStyleEditor.js`; `PreviewCodeView` option `onTokenClick` and `setMarkSelector()`, token tooltip CSS in `styles/CodePreview.global.css`
- Syntax highlighter worker: regexes cached by source + flags instead of rule id, invalid regexes never match, endless empty matches are stopped, annotate mode with rule / state data and stats (`highlightDefAsHTML()`); the CSS of a style is replaced when it changed
- Syntax highlighter worker: debug mode `highlightDefAsHTML({ debug: true })` records the run step by step (`DebugStep`: rules tried, tokens, captures, symbols, symbol tables, transition, state stack), only built when asked for
- Language editor events `languageEditor:debug`, `languageEditor:debugRunToRule` and `languageEditor:debug-step`; shortcuts `LanguageEditor:debugStep` / `debugBack` / `debugRunToRule` / `debugRestart`
- Regex editor `openRegexEditor()` in `@common/regexEditor` with `RegexSupportCheck.check()`, `renderRegexDiagram()` and matching in a worker; new dependency `@eslint-community/regexpp`
- Regex editor events `regexEditor:step` and `regexEditor:debug-step`; shortcuts `LanguageEditor:regexNextMatch` / `regexPrevMatch`; own regex engine `runRegex()` for the step debugger; regex glossary (`RegexGlossaryData.js`, texts in the new i18n file `RegexGlossary.js`)
- i18n: a backslash before `{` escapes a placeholder (`\{name}` is plain text), `getPlaceholderNames()`
- Shortcuts `Navigate:quickOpen` / `quickOpenTabs` / `quickOpenEntries` moved to the context `global`, user keys are migrated
- Tutorials: `TutorialManager.js` and one file per tutorial in `@common/tutorial/` (`defineTutorial()`), state key `tutorialsSeen`, texts in the new i18n file `Tutorial.js`; `OverviewModal` and the state key `hasViewedOverview` removed
- Tags: `@core/tags/TagExpression.js` (parse / evaluate tag expressions), `@core/tags/TagFilter.js` (`findTagRanges()`, `applyTagFilter()`, `rewriteTagMarkers()`), `@data/TagManager.js` (tag list, `isNodeIncluded()`, `renameTagInProject()` / `removeTagFromProject()`), `setProjectTags()`, `@common/TagColors.js`, tag overlay `@core/tags/TagOverlay.js` (setting `docEditorTagOverlayEnabled`, shortcut `Editor:tagOverlayToggle`), texts in the new i18n file `Tags.js`
- New editor highlighting token `tag` (`--editor-color-tag`)
- Shared setting rows `@common/SettingRows.js` (`.setting-row*` / `.setting-group*`) for the preferences, the project settings and the property modal
- Diagrams: `core/markdownParser/diagrams/` (`registerDiagramType()`, `renderDiagramBlock()`, shared graph layout `GraphLayout.js`, shared data diagram parts `DataCore.js`, time axis `TimeCore.js`, `nodeSize()` / `renderNode()` of `GraphLayout.js` shared with the tree, table nodes and edge end kinds in `GraphLayout.js` (er, class), formula parser `FormulaCore.js` and curve sampling `CurveCore.js` (complexity, plot), group lines `GroupCore.js` (scatter, timeline), per-type property texts `diagramPropertyTextKey()`), theme group `diagram`, `exportCss/Diagrams.css`, `initDiagramHover()`, download from the preview (`'diagram:menu'`, `DiagramDownload.js`, `openMenu()` option `rect`), diagram editor (`registerDiagramEdit()`, `helpers/diagramEditor/`), editor highlighting and completions (`registerDiagramSyntax()`), texts in the new i18n files `Diagrams.js` and `DiagramEditor.js`; font stacks moved to `htmlBuilder/ThemeFonts.js`
- Console: `DocConsole`, `@data/ConsoleManager.js` (events `console:problems`, `console:message`, `console:change`, `console:open`), `@data/ProblemCheck.js` (property check `markdownParser/PropertyCheck.js`, project check `@data/ProjectCheck.js`, `findNodeTagIssues()`, element detection `PropertyElements.js`), `line` in `editor:open-node`, state keys `docConsoleOpen` / `docConsoleHeight`, `collapsedSize` in `ResizeController`, `getFencedCodeBlocks()`
- Statistics: `ProjectStatisticsModal` (`show:modal:projectStatistics`), `getProjectStatistics()` in `@data/ProjectStatistics.js`, `countWords()` in `StringUtils.js`
- Git status: `@data/GitStatus.js` (event `git:statusChange`), IPC `git:status` / `electronAPI.gitStatus()`, `main/fs/GitStatus.js`
- Property definitions `PropertyDefs.js` (`PropertyDef`, next to the parser code as `*_PROPERTIES`, `EmbedType.properties`, `DiagramType.properties`) for checks, completions and the diagram editor; dev check `PropertyValidator.js`
- Export: `prepareExportProject()` / `applyExportScope()` in `ExportHelper.js`, `filterProjectByTags()`, `@common/TagSelection.js`; `buildPageDocument()` (`runtime/PageRuntime.js`), `getExportUnits()` / `buildExportUnitHtml()` / `getExportWarnings()` (`exportLinks` on the export copies), `collectTagIssues()`, `removeLinksLostByFilter()`, export profiles `@data/ExportProfileManager.js` (`project.exportProfiles`, `exportProfile` envelopes, `EXPORT_PROFILE_SCHEMA_VERSION` 1, folder projects: `docforge.exports.json`), `setModalCloseGuard()` / `setModalSaveHandler()` in `ModalBuilder.js`, `@common/ItemMenu.js` (examples, export profiles), new dependency `fflate` (ZIP); `ExportPreviewModal` and the shortcut `PreviewExport` removed
- i18n files in `core/i18n/strings/` start with a capital letter (`ExportModals.js`), the keys stay the same
- Background exports: `@core/ExportProgress.js` (event `export:progress`), `pickSaveTarget()` in `Platform.js`, `begin` option of the `exportProjectAs*()` functions
- PDF export: `buildPrintDocument()` (`exportCss/Print.css`), `exportProjectAsPDF()`, IPC `pdf:print` / `pdf:progress` (`main/ipc/PdfHandler.js`, `electronAPI.printToPDF`), new dependency `pdfjs-dist` (page numbers of the table of contents and links, `@common/PdfPreview.js` in the export preview; only `legacy/build` is packaged); export profiles: format `pdf`, `theme` and the PDF options
- Dropdown base classes `@common/Dropdown.js` / `SearchDropdown.js` (extended by `SearchSelect`, `EntryPicker`, `ItemMenu`), shared CSS `.dropdown-button` / `.popup-panel` / `.popup-row` instead of `.entry-picker__*` / `.dropdown-item--*`
- Language cards: language and style modal of the appearance manager removed (`openLangSectionModal()`, `openStyleSectionModal()`, `setCardState()`), `buildSectionModal()` is now `buildStyleListModal()`, new `mountItemCB` option of `AsyncRenderer`
- Clipboard: `@core/Clipboard.js` (`clipboard` envelope, `CLIPBOARD_SCHEMA_VERSION` 1, format `web application/x-docforge+json`) and `@data/ClipboardData.js`; events `clipboard:request` / `clipboard:cut:change`, shortcuts `Edit:copy` / `Edit:cut` / `Edit:paste`
- `moveNodeToTab()` option `afterNodeId`, `cleanCopyNode()`, `insertSyntaxStateRule()`, `insertSyntaxState()`, `remapSyntaxStateReferences()`, `setThemeField()`
- Settings moved out of the app state into `@core/Settings.js` (own slot `settings`, events `settings:change`, `SETTINGS_SCHEMA_VERSION` 1); shortcut user keys in a `shortcuts` envelope (`SHORTCUTS_SCHEMA_VERSION` 1, migration moved from `InitHotkeys.js` to `SettingsMigration.js`); new files `docforge.settings.json` / `docforge.shortcuts.json` (`@data/SettingsTransfer.js`); `askChoiceWithChecks()` checks can be `disabled`
- Undo / redo also in modals with `data-history-aware`; `viewManager.show()` with `force` keeps the scroll positions
- Appearance manager: new `AppearanceLanguageStyleCards` (display `sty`, `appearanceManager:create` type `style`), `buildLanguageStyleCardFooter()`, `buildLanguageCardBody()` takes a style id
- Storage: `LocalStorageAdapter` renamed to `WebStorageAdapter`, subscribe / `*Once` option `storageClass` (`STORAGE_CLASS`), web stores `large` slots (recent projects, project presets, backups) in IndexedDB; blob API `saveBlob()` / `loadBlob()` / `deleteBlob()` / `deleteBlobs()`; IPC `fs:writeBinary` / `fs:readBinary`
- MIME types as constants in `@core/MimeTypes.js` (`MIME_TYPE`, `IMAGE_MIME_TYPES`, `TEXT_MIME_TYPES`)
- `.dfproj` is a ZIP (`project.json` + `assets/`, `@core/ProjectArchive.js`), old JSON files are still read; folder projects got `assets/`; asset bytes of web projects, templates and backups as storage blobs; `AssetCache` (object URLs, priority queue, event `asset:loaded`)
- Asset import `@data/AssetImport.js` (drop / paste into the editor, `ImportAssetsModal`, `setAssetFileHandler()`), entry clips carry their `assets`
- Embeds `{props}![alt](target)` (`markdownParser/Embeds.js`, preview types in `EmbedTypes.js`, `registerEmbedType()`), generated embed CSS (`buildEmbedCss()`, `exportCss/Embeds.css`); CSP `img-src` allows `https:`
- Structure edit for embeds (`StructureEditEmbed.js`, `ClipEditor.js`, `findEmbedsInLine()`), asset defaults via `updateAssetPreview()`, preview message `asset:open` (`AssetTextModal.js`); `@data/AssetEdit.js` (rename, replace, delete, usages) and `AssetManagerModal`
- Export with assets: `project.exportAssets` (`createExportAssets()`, data URLs or `assets/` in the ZIP), embed CSS inlined
- Editor: embed highlighting (`getEmbedError` of `EditorHighlighter`), completions for asset targets and embed properties
- Name validation: `validateName()` / `VALIDATION_TYPE` / `VALIDATION_CODE` in `Validations.js` (rules per type, message per error code), used by every name field; `bindNameValidation()` in `BaseModals.js`; name regexes of tags, link slugs and token types moved there; removed `isNameValid()`, `getValidation()`, `getValidationError()`, `isValidTokenTypeName()`
- File dialogs and desktop file access moved from `Platform.js` (now without imports) to `PlatformFiles.js`; shared helpers `getFileExtension()` (`Path.js`), `clamp()`, `toHexColor()` (`Common.js`) replace local copies
- The web version can now store much larger projects, templates and backups, it is no longer limited by the small browser storage
- Dev presets (`DevProjectPresets.js`, new generated `StressTestProjectPreset.js`) are loaded with a dynamic import only in dev and are no longer in the release build; `registerPresets()` is async
- App loading overlay `@common/AppLoading.js` (`showAppLoading()`, `runWithAppLoading()`), views can set `static appLoadingLabel`

<!-- update-meta: minCompatibleVersion="2.0.0"; incompatibilityNote="This version is not compatible with previous versions. Every project that was created needs to be exported as a .dfproj file to avoid being lost. The exported project can be imported into the new version without any loss."; -->

## Version 2.5.0 — 2026-11-28

### User Features
- OTN: references to other objects in `any` values and object names in `@defType` are now highlighted
- Check marks with `[ ]` and `[x]` now work anywhere in the text, not only at the start of a list item
- The quick open search (`Ctrl+P`) in the doc editor now also finds tabs and switches to them
- Search modes in quick open like in VS Code: `#` searches only tabs, `@` only entries, and `>` lists commands (also with `Ctrl+Shift+P`)
- The command list (`Ctrl+Shift+P`) now works everywhere in the app
- New commands for preferences, hotkeys, project settings, saving, exporting, undo and redo, backups, help, dark mode, creating and importing projects and opening recent projects
- New commands in the doc editor to switch the view, open the tab manager, create a tab or an entry and find or replace
- `Ctrl+Shift+N` in the doc editor creates a new tab and opens it
- The tab manager can now be used with the keyboard: arrow keys switch the tab, `Alt` + arrow keys move it, `Delete` / `Backspace` deletes it, `F2` renames it, `Ctrl+Shift+N` creates a new one and `Enter` closes the tab manager
- New commands to open the appearance manager, go straight to its doc themes or languages, create, edit or choose a doc theme and create or edit a language
- Commands like editing a doc theme or opening a recent project now show a list to pick from, `Backspace` goes back
- The quick open search (`Ctrl+P`) now also works in the appearance manager and the theme and language editors, entries open in the doc editor
- New shortcuts to open the doc themes or the languages in the appearance manager, without a key by default (set one in Preferences -> Hotkeys)
- Every button of the doc editor toolbar now has a shortcut: `Ctrl+Shift+T` table, `Ctrl+Shift+L` horizontal rule, `Ctrl+Alt+N` footnote, `Ctrl+Shift+D` collapsible section, `Ctrl+Shift+G` tree and `Ctrl+Shift+A` link anchor
- New shortcuts for the tab manager and for switching to the next or previous tab, without a key by default (set one in Preferences -> Hotkeys)
- `Ctrl+Up` / `Ctrl+Down` in the doc editor now scroll the text by one line without moving the cursor, like in VS Code, and scroll the preview in preview only mode
- `Ctrl+0` in the doc editor puts the cursor back into the text where it was, so you can keep writing without clicking
- Go to a line of the open entry with `Ctrl+G` or `:` in quick open, like in VS Code, the line is shown while you type
- Line numbers in the doc editor, a click on a number selects the line (can be turned off in the preferences)
- The zoom shortcuts can now be changed in Preferences -> Hotkeys, and there is a new shortcut to reset the zoom (without a key by default)
- Shortcuts in the doc theme editor: `Ctrl+1` to `Ctrl+4` and `Ctrl+Tab` / `Ctrl+Shift+Tab` switch the settings tabs, `Ctrl+Alt+P` switches the preview between the showcase and the open project (`Ctrl+Alt+S` / `Ctrl+Alt+D` open one directly)

### Changes
- Ctrl+F and Ctrl+H in the doc editor now search where you searched last, the shortcuts for a specific area only apply to that one search
- Hovering striped or highlighted table cells no longer makes them much brighter than other cells
- The export preview in the doc editor now opens with `Ctrl+Shift+Alt+P`, like exporting with `Ctrl+Shift+Alt+S`
- The hotkeys list now shows the shortcuts grouped by area (e.g. editor toolbar, find & replace), and its search finds several words in any order, keys written like `strg+shift+t` and texts in all languages
- Improved the look of the preferences
- `Ctrl+0` no longer resets the zoom of the app, it now focuses the doc editor
- The built-in templates in the project hub are now always shown in the same order, with the empty project first

### Fixes
- Fix the language tag of a code block being cut off when it is the first element in a collapsible section
- Fix grammar mistakes in the changelog of older versions
- Fix table rows with more or fewer cells than the header making the table wider or uneven, they now always have the columns of the header
- Fix text that only looks like a table, with a header and separator row of different lengths, being shown as a table

### Technical Changes
- Changelog items in `@core/AppChangeLogs.js` can be nested to any depth and match `CHANGELOG.md`
- New `check-marks` parser transform (`parseCheckMarks()` in `Inline.js`)
- New shortcut context `tabManager` (set while the tab manager is open) with `TabManager:*` shortcuts and `tabManager:*` events
- New `Find` / `Replace` shortcuts and `session.editorSearch.savedScope`; `Find:entry` / `Replace:entry` have no default key
- `ExportBase.css` split into one file per element in `htmlBuilder/exportCss/`, joined by `ExportCss.js`
- New `npm run check:css` (`scripts/CheckCss.js`) warns about duplicated rules in the export CSS and in all `*.global.css`, also runs before `npm run build`
- View and component CSS is scoped with CSS `@scope` (`@core/ScopedCss.js`), rules for elements in `document.body` moved to `X.global.css`
- `main.css` and `styles/*.css` renamed to `*.global.css`
- New `openAppearanceManager()` (`@common/AppearanceNav.js`) and `appearanceManager:create` event
- New command registry (`@core/CommandRegistry.js`, commands in `init/InitCommands.js`), QuickOpen is app-wide and opened by `quickOpen:open` (was `editor:quick-open`)
- `Navigate:commands` is now a global shortcut; new `needsLeaveConfirm()` / `resolveLeaveOpenProject()` in `UnsavedChangesGuard.js`; `navigate:docEditor` takes `{ open }`
- New `EditorLineNumbers` helper, state key `docEditorLineNumbersEnabled` and `Editor:lineNumbers*` shortcuts; highlighter line queries and `onLayout()`
- QuickOpen `:` mode with `@common/GoToLine.js` (target set by `EditorArea`) and `highlighter.setTargetLine()`
- Zoom keys moved from the main process to renderer shortcuts (`zoomIn` / `zoomInAlt` / `zoomOut` / `zoomReset`, IPC `window:zoom`); own app menu without the zoom items (`SetupAppMenu.js`); the `+` key is `plus` in combos
- App theme colors are a replaceable blob stylesheet (`setStyleSheet()` in `@core/ScopedCss.js`) instead of inline styles on `<html>`, new `appTheme:applied` event

<!-- update-meta: minCompatibleVersion="2.0.0"; incompatibilityNote="This version is not compatible with previous versions. Every project that was created needs to be exported as a .dfproj file to avoid being lost. The exported project can be imported into the new version without any loss."; -->

## Version 2.4.0 — 2026-11-14

### User Features
- New project settings (File -> Project Settings) with the tab size of the project and an optional format guide that describes the project for tools and AI assistants. New projects use the tab size from the preferences
- C++: more standard types like mutexes, locks and threads are now highlighted
- Search bar and filters in the links tab of the doc editor
- Broken links now list the entries that use them
- Table headers now stay visible while scrolling through a table
- Right-clicking a link, a recent project or a template opens the same actions as its "⋯" menu
- Doc theme cards in the appearance manager now have a "⋯" menu (also on right click) to export, rename, duplicate or delete the theme
- Export preview now shows a loading indicator while it builds
- Comments in entries that are hidden in the preview and the export. Lines can be commented out with `Ctrl+#`
- Tables can highlight rows, columns and cells, show hover effects and stripes on rows or columns, and have custom column widths, line widths and alignment
- New table colors in the theme editor for highlights, hover effects and stripes
- Code blocks can show a copy button, line numbers and indent guides, and the language label can be changed or hidden
- New color for the indent guides of code blocks in the theme editor
- Syntax highlighting for inline code
- Check marks in lists with `- [ ]` and `- [x]`, also in numbered lists, with a toolbar button and `Ctrl+Shift+X`
- New color for check marks in the theme editor
- Collapsible sections with `::: Title` and `:::` around any other content, can be nested and start collapsed unless they have the `open` property, with a toolbar button to insert one, an edit button (also `Ctrl+.`) for the title and start state and their own colors in the theme editor
- Tree blocks (` ```tree `) show folder structures with folder and file icons and comments, folders can be collapsible and start collapsed, with a toolbar button to insert one
- The bullets of a list can be set to disc, circle, square, dash, arrow or none, also per level
- New color for bullets and list numbers in the theme editor
- Footnotes with `[^1]` in the text and `[^1]: text` anywhere in the entry, listed at the end of the entry and shown on hover, with a toolbar button to insert one
- New color for footnote numbers in the theme editor
- Header, sidebar and table of contents can have their own background and text color in the theme editor
- Hovering a color in the theme editor makes it softly pulse in the preview to show where it is used
- Reopening an entry in the doc editor now returns to the scroll position where you left it
- Go back and forward between the opened entries in the doc editor with `Alt+Left` and `Alt+Right`
- Move up and down through the entry tree of the doc editor with `Alt+Up` and `Alt+Down`, with `Ctrl` also into collapsed entries
- The contents tab of the doc editor now lists the entries that link to the open entry
- Entries can be moved to another tab or under another entry with "Move to tab" in their "⋯" menu
- Choosing an entry, e.g. the target of a link, now opens a searchable list grouped by tab
- When creating an entry you can now choose its tab and parent entry
- `Ctrl+N` in the doc editor creates a new entry under the open entry
- `[toc]` on its own line shows a table of contents of the headings below it, in one of four looks, optionally with a title, numbered or only up to a heading level
- Quick open with `Ctrl+P` or the search field in the title bar of the doc editor: search any entry by name and open it, recently opened entries come first
- Pressing Enter in a list item in the doc editor now starts the next list item; Enter in an empty item ends the list
- Numbered list items can be written as `n.` to be numbered automatically; the ordered list button and `Ctrl+Shift+O` now insert `n.`
- When removing a project from the recent projects, its file or folder can now also be moved to the recycle bin
- Leaving a project with unsaved changes (also by closing the app) now asks whether to save or discard them
- A dot next to the project name in the navigation bar shows that the project has unsaved changes
- After a crash, opening the project offers to restore the unsaved changes from its latest backup
- When an open project with unsaved changes is changed outside of DocForge, you can now choose whether to reload it
- Project, theme and language files can now be dragged onto the app to open or import them
- Opening a project, theme or language file from the file explorer now opens it in DocForge, also when the app is already running
- New color picker in the theme editor with a color square, a color wheel and sliders, the colors of the theme for quick reuse and a pipette to pick a color from anywhere on the screen
- Improvements to the text input of the doc editor:
  - Markdown, links, footnotes, properties and comments are highlighted while writing. Broken links, footnotes without text, and code blocks, sections, property blocks and comments without an end are marked; hovering a broken link or a missing end shows the reason
  - Suggestions for links, footnotes, code block languages, `[toc]` and the properties of tables, code blocks, tree blocks, lists and `[toc]` while writing, also with `Ctrl+Space`
  - Ready-made snippets in the suggestions: `<` for a comment, `[` for an external link, `:::` for a collapsible section, check marks for a new list and `{#` for anchor names from the heading or from links that point to a missing anchor. A placeholder like the title is selected after inserting. Enter stays a normal key until a suggestion is chosen with the arrow keys
  - Tables, code blocks, tree blocks, lists and `[toc]` get an edit button (also `Ctrl+.`) to set their properties without writing them and to edit tables in a grid; Alt + arrow keys move between the cells
- Undo and redo for all project changes with `Ctrl+Z` and `Ctrl+Y` (also `Ctrl+Shift+Z`) or the new Edit menu, e.g. deleted or moved entries, tabs, theme and language changes. It opens where the change was made and shows what was undone. Restoring a backup can be undone too
- Preferences (File -> Preferences or `Ctrl+,`) with all app settings on one page, a search and a section for every area
- Every keyboard shortcut can be changed or removed in the preferences, with a warning when a key is already used
- New shortcuts for word wrap, the doc editor view (split, editor only, preview only, next view) and switching between the doc editor and the appearance manager, without a key until you set one in the preferences
- App themes in the preferences: seven built-in themes (DocForge, High contrast, Soft, Solarized, Nord, Gruvbox, Catppuccin), each with a dark and a light variant
- Own app themes: duplicate a theme and change every color of the app and the doc editor text, copy colors from other themes, export and import them as files
- Find and replace in the doc editor:
  - Find and replace in the selection, the entry, the tab or all tabs, with match case, whole word, regular expressions and preserve case
  - Replacing all matches first shows a preview of every change that you can go through one by one; single tabs, entries and matches can be left out
  - New search tab in the right sidebar that lists all matches by tab and entry
- The app can be switched between English and German in the preferences
- A backslash before a punctuation character shows it as plain text, e.g. `\*` for a `*` that doesn't start italic text or `\#` for a line that isn't a heading. Escapes have their own color in the doc editor

### Changes
- Clearer icons for the toolbar buttons of the doc editor (inline code, lists, check mark, quote, code block, links, anchor, rule, table, tree and footnote)
- Ctrl+Z in the doc editor text now only undoes the text of the open entry and keeps working after switching between entries
- Entries in the document editor's left sidebar now show a "⋯" menu (also on right click). Hold Shift to show all entry actions as buttons like before
- On mobile, the sidebar of the HTML export now closes after selecting an entry
- Level 3 headings (`###`) are no longer shown in uppercase
- The slug in the links tab is now shown in the tooltip to keep the list readable
- The File and Help menus in the title bar are now sorted more clearly and divided into sections
- Projects are no longer saved automatically; changes are saved with Ctrl+S or File -> Save Project
- Backups are now only created while a project has unsaved changes, every 5 minutes, with up to 10 backups per project
- The backup manager now lists the backups by project, and restoring a backup of the open project replaces its content instead of creating a new project
- Restoring a backup of another project now creates a new folder with the project name in the chosen location
- Repeated toast messages are now shown as one with a counter and move to the bottom
- Clicking a doc theme card in the appearance manager now opens the theme editor right away
- Deleting a doc theme now asks for confirmation
- In fullscreen, the title bar now hides the minimize, maximize and close buttons like a native title bar
- Numbered lists now show the numbers as they are written, e.g. a list starting with `2.` starts at 2
- Nested bullet lists deeper than three levels now repeat the bullets of the first levels
- Tabs in code blocks now have the same width in the doc editor, the preview and the HTML export, set by the tab size of the project

### Fixes
- Fix the layout of the recent project cards in the project hub when the window is too small
- Fix an escaped pipe (`\|`) in a table cell splitting the cell instead of being shown as `|`
- Fix the theme editor preview switching to the showcase when choosing a language while the open project is shown
- Fix extra blank lines being ignored and code blocks directly below text being shown incorrectly in the preview
- Fix keyboard shortcuts not working after clicking into a preview
- Fix open menus and popups staying open when clicking into a preview
- Fix the search bar of the HTML export on small screens
- Fix dropdowns in dialogs staying open when the dialog is closed with Escape
- Fix code blocks being displayed incorrectly after opening a document with Windows line endings
- Fix dropdown menus being cut off at the edge of the window
- Fix links with a custom text inside tables being split into two cells
- Fix long lists in the links tab being squeezed together
- Fix a short flicker in the HTML export when following a link
- Fix the "Override tag text color" toggle in the theme editor not showing its saved state
- Improved scrolling behavior of the doc editor preview in split mode; the preview now also follows the cursor
- Fix unchanged lines in diff code blocks being slightly shifted compared to added and removed lines
- Fix indented added and removed lines in diff code blocks losing their indentation in the preview
- Fix backups created during the same session all containing the latest state instead of the state at the time of the backup
- Fix the Tabs, Doc themes and Languages buttons in the backup manager not switching the displayed content
- Fix restoring a backup in the web version opening another project
- Fix the colors flashing when clicking the dark/light mode button repeatedly
- Fix long tab names stretching the tab dropdown
- Fix lines directly below a heading being shown in one row in the preview instead of below each other
- Fix the large space between a list and the text directly above or below it

### Technical Changes
- Menus and dropdowns use the shared `@common/MenuManager.js`; removed the old dropdown helpers from `@common/UIUtils.js`
- `PROJECT_SCHEMA_VERSION` 4: `project.settings.formatGuide` (`{ enabled, preferences }`), generated by `@common/FormatGuideBuilder.js`, and `project.settings.tabSize`
- Added the `defaultTabSize` state key, `setProjectTabSize()` in `ProjectManager.js` and `getProjectTabSize()` / `normalizeTabSize()` in `Common.js`; code blocks get a `code-tab-N` class
- Added the `lineAnchors` option to `parseMarkdownAsync` (`data-line` on blocks) and `docPreview.getLineAnchors()` for the scroll sync
- Added the `comments` transform and `removeMarkdownMeta()` to `MarkdownParser.js`, `toggleComment()` to `ToolbarHelper.js` and the `Format:comment` shortcut
- Added property blocks (`{...}` above an element) to `MarkdownParser.js`: `properties` / `unused-properties` transforms, `ctx.properties` and `codeBlocks[i].properties`
- Added table properties (`createTableLayout()` in `MarkdownParser.js`, `buildTableColumnHoverJs()` in `HtmlBuilder.js`) and the `table-highlight`, `table-hover` and `table-stripe` theme entries
- Added code properties (`buildCodeBlockHTML()`, `addIndentGuides()`, `renderInlineCode()` in `MarkdownParser.js`, `buildCodeCopyJs()` in `HtmlBuilder.js`) the `code-indent-guide` theme entry; the code block cache now only holds the `<pre>`
- Added the `fs:trash` IPC channel, `trashPath()` / `pathExists()` in `Platform.js` and `trashRecentProjectSource()` in `ProjectManager.js`
- Added the dev-only project preset `DocForge Test Project` (`DevTestProjectPreset.js`) that uses every feature
- The open project is no longer a `StorageManager` key; `saveOpenProject()`, `hasUnsavedChanges()` and `project.session.version`/`savedVersion` replace `isDirty`
- Added `viewManager.setNavigationGuard()`, `@common/UnsavedChangesGuard.js`, `askChoice()` in `BaseModals.js` and the `app:close-ack` / `app:close-cancel` IPC channels
- `BACKUP_VERSION` 2: one storage slot per project (`backups:<fileId>`) plus `backups:index`; old backups are moved over on start
- Added `@core/FileImportManager.js` and the `FileDrop` component for dropped and OS-opened files; `show:modal:importProject` accepts `{ data, filePath }`
- Added `getPathForFile()` to the preload and `readTextFile()` / `getPathForFile()` / `getPendingFiles()` to `Platform.js`
- Shortcut actions can return `false` to skip `preventDefault()`
- Added `@common/ColorPicker.js` (own color picker popup, replaces `<input type="color">`) and the `colorPickerMode` state key
- Added the editor highlighting (`EditorHighlighter.js`, `EditorTokenizer.js`) and `@common/EditorColors.js` with the `editorColors` state key
- Added the editor suggestions (`EditorAutocomplete.js`, `EditorCompletions.js`); `TABLE_HOVER_TYPES` and `TABLE_ALIGNS` are exported from `MarkdownParser.js`
- Added the structure edit (`EditorStructureEdit.js`, `EditorStructures.js`, `StructureEditModal.js`, `TableGridEditor.js`), the `Edit:structure` shortcut and `editor:edit-structure`; `parsePropertyBlock()` is exported from `MarkdownParser.js`
- Added find / replace (`FindWidget`, `ReplacePreviewModal.js`, `@common/TextSearch.js`, `@data/ProjectSearch.js`), the `editorSearch` / `isEditorSearchOpen` session keys, the `editor:find:*`, `editor:search:*`, `editor:select-range` and `editor:replace-content` events and `highlighter.setMarks()`
- Added check mark list items (`buildListItemOpen()` in `MarkdownParser.js`), the `checkbox` theme entry and `toggleCheckMark()` in `ToolbarHelper.js`
- Added `n.` list items and `value` attributes in `parseOrderedLists`, `continueListOnEnter()` in `ToolbarHelper.js`
- Added the `header-*`, `sidebar-*` and `toc-*` color theme entries (`buildAreaColorCSS()`), `getThemeColorVar()` and the `themeEditor:preview:flash` event
- Added the `themePreviewHighlightAmount` / `themePreviewHighlightDuration` state keys, `NUMBER_RANGES` and `getStateNumber()` in `State.js`
- `migrateProject()` and `migratePresetTheme()` now run `migrateTheme()` on every theme, so new theme entries are added with their defaults
- Added `@common/EntryPicker.js` (link target, move, create location) and the `location` option of `NodeTypeModal`
- Added the `Entry:new` shortcut and `editor:new-entry`
- Added the `tocs` / `heading-ids-and-tocs` transforms (headings get `id="h-<nodeId>-<slug>"`) and `buildTocLinkJs()` in `HtmlBuilder.js`
- Added `@common/QuickOpen.js`, the `Navigate:quickOpen` shortcut, `editor:quick-open`, `collectProjectEntries()` and `getRecentEntryIds()`
- Added tree blocks (`buildTreeHTML()` in `MarkdownParser.js`), the `bullet` list property (`LIST_BULLETS`) and the `bullet` theme entry
- Added `@data/AppThemeManager.js` (app themes, `appThemeId` state key, `.dfapptheme` files in `<userData>/app-themes`, `APP_THEME_SCHEMA_VERSION`), `@common/AppThemeModal.js` and `AppThemeMigration.js`; `state.editorColors` is migrated into a custom theme
- Added the preferences view (`navigate:preferences`, `@common/PreferencesNav.js`), user keys in `ShortcutManager` (`setOverrides()`, `setShortcutCombo()`, `findConflicts()`, ...) with the `shortcutOverrides` state key, `getStateDefault()` and `viewManager.getPreviousRoute()`
- Added `@data/ProjectHistory.js` (undo / redo, hooked into `notifyProjectChange()`), `EditorTextHistory.js`, the `Edit:undo` / `Edit:redo` shortcuts, the `historySize` state key, `viewManager.getCurrentRoute()` / `show()` and `disabled` menu items; `session.version` numbers are now unique
- Added footnotes (`footnote-definitions` / `footnotes` / `footnote-list` transforms), the `footnote` theme entry, `getFootnoteLabels()` / `insertFootnote()` in `ToolbarHelper.js`
- Added `@data/EntryHistory.js`, the `Navigate:back` / `Navigate:forward` / `Navigate:tree*` shortcuts, `editor:history`, `editor:tree-step`, `findAdjacentTreeNode()`, the `rememberEntryScroll` state key, `getBacklinks()` and `moveNodeToTab()`
- Moved the changelog entries from `AppMeta.js` to `@core/AppChangeLogs.js`; entries can have sub items (`{ text, items }`)
- Added UI translations (`core/i18n`: `t()`, `{{t:key}}` templates, dev-only text check in the app loader), the `uiLanguage` state key and the `i18n:change` event; shared modals are rebuilt on a language change, shortcut descriptions are functions
- Split `MarkdownParser.js` into `core/markdownParser/` and `HtmlBuilder.js` into `core/htmlBuilder/` (export CSS and runtime scripts are now real files loaded with `?raw`); both entry files moved into their folder (`@core/markdownParser/MarkdownParser.js`, `@core/htmlBuilder/HtmlBuilder.js`)
- Added a `mimeType` to every file association in `package.json`
- Editor suggestions: snippet contexts in `EditorCompletions.js` (`<`, `[`, `:::`, list markers, `{#`), completion items can have `select`, results `passEnter`, `getCompletions()` takes `nodeId` and `EditorAutocomplete` the `getNodeId` option
- Added backslash escapes to the Markdown parser (`Escapes.js`: `escapes` / `restore-escapes` transforms, `ESCAPE_REGEX` in `ParserUtils.js`, exported from `MarkdownParser.js`); `comments` skips escapes, `addTransform()` inserts before `restore-escapes` by default, the editor token `escape` (`--editor-color-escape`) is in every app theme
- Added `FILE_FORMATS.md`, which describes every file the app reads or writes and the history of each schema version
- `getLogoPath()` in `main/Common.js` now points to `assets/icons/logo/logo.png`; the logo is shipped through `build.extraResources`

<!-- update-meta: minCompatibleVersion="2.0.0"; incompatibilityNote="This version is not compatible with previous versions. Every project that was created needs to be exported as a .dfproj file to avoid being lost. The exported project can be imported into the new version without any loss."; -->

---

## Version 2.3.0 — 2026-10-04

### User Features
- Partial syntax highlighting for `Whitespace` (Stack, Arithmetic, Heap, I/O — Flow Control not yet supported)
- Added a toolbar to the left sidebar of the document editor. Entries can now be expanded or collapsed all at once, and creating new entries has been moved into the toolbar.
- Hold Ctrl while collapsing/expanding an entry to collapse/expand its child entries
- Clicking on an already open tab entry scrolls to the top
- External changes to `.dfproj` files are now detected
- Doc themes, languages and language styles can now be exported and imported into any project. When importing a language style, the target language is checked against the style and languages that don't fully match show a warning
- New "Languages" tab in the theme editor to choose which style a theme uses for each language
- Custom languages whose name or aliases overlap with a built-in language are marked on their card and in the language popup
- Added more built-in language styles (Light+, One Dark, Monokai, Dracula, GitHub Light) for all built-in languages
- Export preview in the document editor (File -> Preview Export, `Ctrl+Shift+P`)
- Entry types: `Page`, `Folder` (only groups its children) and `Merged` (shows its children on the same page)
- Create templates from your own projects
- Rename projects in the project hub
- Exported themes can include the project's languages
- Reference links between entries (`[[slug]]`, anchors with `{#name}`) with a Links overview that shows broken links
- Formatting hotkeys in the editor (e.g. `Ctrl+B` bold, `Ctrl+I` italic, `Ctrl+K` link), shown on the toolbar tooltips

### Changes
- Made the update modal larger
- Project cards in the project hub use a ⋯ menu for their actions

### Fixes
- Selecting another tab entry resets the scroll position correctly
- HTML export could contain outdated entries and search results
- Child entries of a deleted entry no longer reappear after saving a folder project
- Deleted themes and languages no longer reappear after saving a folder project
- External changes to project config, themes and languages are now detected
- After loading external changes, the tab list showed outdated tabs and newly created tabs got lost

### Technical Changes
- Added `underlineStyle` to the `createTokenStyle` function in `SyntaxDefinitionManager.js`. Uses the `text-decoration-style` CSS property.
- Added `@core/InputManager.js` file used in `doc editor ` sidebar left
- Syntax highlighter symbol tables are prototype-less objects (`Object.create(null)`) in `SyntaxHighlightWorker.js`
- Added the `.dflangstyle` file format (`LANGUAGE_STYLE_SCHEMA_VERSION`, `LanguageStyleMigration.js`) and the export/import modals for themes, languages and language styles
- Project schema changed: `PROJECT_SCHEMA_VERSION` 2 -> 3, nodes have `type` and `mergeDescendants`, projects have `links`
- Added `@data/LinkManager.js` and the `editor:insert`, `editor:open-node` and `links:open-editor` events
- Added `@data/NodeTypes.js`; the HTML export is built from `resolveExportTree()`
- `buildDocument` always rebuilds the cached document script
- Added `ExportPreviewModal` (`show:modal:exportPreview`) and the `PreviewExport` shortcut
- Project preset schema changed: `PRESET_PROJECT_SCHEMA_VERSION` 1 -> 2, presets have `description`, `createdAt` and `projectVersion`
- Added `CreateTemplateModal` (`show:modal:createTemplate`) and `createActionMenu()` in `UIUtils.js`
- `.dftheme` files can carry `languages` (same format as `.dflang`) next to the theme envelope; added `buildLanguageExportEntity()`, `parseImportLanguageEntity()` and `createImportedLanguage()`
- Added the `editor:format` event and `Format:<action>` shortcuts in the `docEditor` context
- Shortcut labels can target the `title` attribute (`data-shortcut-target="title"`); the initial DOM scan now looks for `data-shortcut-label`
- `APP_CHANGE_LOGS` in `AppMeta.js` now groups `changes` by category (object keyed by group name) instead of a flat list with comments; added `getChangeLogs()` and `getChangeLogGroups()`, fixed `getHTMLFormatedChangeLog()` calling a missing function

<!-- update-meta: minCompatibleVersion="2.0.0"; incompatibilityNote="This version is not compatible with previous versions. Every project that was created needs to be exported as a .dfproj file to avoid being lost. The exported project can be imported into the new version without any loss."; -->

---

## Version 2.2.0 — 2026-09-18

### User Features
- Double-clicking a node in the project editor expands it
- External changes to project files and folders are now detected and update the editor automatically
- Added support for nested unordered and ordered lists
- Added support for diff code blocks. Use `diff` or `diff:langName` (e.g. `diff:cpp`) instead of `cpp`. Lines starting with `+` or `-` are displayed as added or removed changes.

### Changes
- Doubled the debounce time in the project editor from 150 ms to 300 ms to prevent flashing while typing
- Newly created projects now have a default node
- Scrollbars of exported projects now use a different color
- Renamed `Search in project` to `Search in tab` in the theme editor
- Show element names on hover in the exported project sidebar
- Searches now include content from code blocks and inline code

### Fixes
- Fixed the word wrap of the project editor not being loaded correctly
- Fixed external links not opening correctly in the system browser
- Fixed an issue where the left sidebar arrow button was not always visible in exported projects
- Removed the auto updater from macOS
- Faster loading times for languages
- Fixed C++ language highlighting for template functions

### Technical Changes
- Change `state`, `PresetProject`, `PresetTheme` and `RecentProject` to use the `wrapEntity / unwrapEntity` structure
- Fixed an issue where some attributes were missing when saving.
- Added new migration files `PresetProjectMigration.js`, `PresetThemeMigration.js` and `RecentProjectMigration.js`
- Added `TempFileManager` to detect and remove stale temporary files left behind by failed or interrupted write operations
- Added dompurify package
- Added balanced lookahead to syntax definition match

<!-- update-meta: minCompatibleVersion="2.0.0"; incompatibilityNote="This version is not compatible with previous versions. Every project that was created needs to be exported as a .dfproj file to avoid being lost. The exported project can be imported into the new version without any loss."; -->

---

## Version 2.1.0 — 2026-08-23

### User Features
- Visually highlight the active node when viewing the exported project

### Fixes
- Fix the title bar briefly appearing on the loading screen during startup
- Fix the app window being unintentionally draggable after startup in the project hub
- Fix C++ type highlighting for `using` aliases and for undefined variable types
- Fix the project path field appearing empty in the Create Project dialog when the project name is invalid
- Fix split view scrolling synchronization in the project editor
- Fix the node preview position not updating after node changes
- Fix the position of the project preview in the theme editor after updating
- Fix the padding of dropdowns

### Technical Changes
- Added base view onLoad function (gets called when the view is finished loading into the DOM)
- Added ability to skip version view

<!-- update-meta: minCompatibleVersion="2.0.0"; incompatibilityNote="This version is not compatible with previous versions. Every project that was created needs to be exported as a .dfproj file to avoid being lost. The exported project can be imported into the new version without any loss."; -->

---

## Version 2.0.0 — 2026-08-16

### User Features
- Projects now live on disk instead of in the appdata folder:
  - New UI for the main page
    - List of presets
    - List of recently opened projects
  - Every project now has one corresponding theme
  - New save type: Folder
    - Stores the files in a folder-like structure
- Syntax highlighting for over 40 languages inside of code blocks:
  - Assembly
    - aarch64
    - x86_64
    - ...
  - Batch (bat)
  - Brainfuck
  - C
  - C++
  - C#
  - CSS
  - Dockerfile
  - Go
  - GraphQL
  - Groovy
  - Haskell
  - Holy C
  - HTML
  - Ini
  - Java
  - JavaScript
  - JSON
  - Kotlin
  - LESS
  - Lua
  - Objective-C
  - Objective-C++
  - OTN
  - Perl
  - PHP
  - PL/SQL
  - PowerShell (ps1)
  - Python
  - Ruby
  - Rust
  - SASS
  - Scala
  - Shell
  - SQL
    - PostgreSQL
    - MySQL
    - SQLite
  - Swift
  - TOML
  - T-SQL
    - SQL Server
  - TypeScript
  - XML
  - YAML
- New word wrap toggle in `Doc-editor`
- Extended DocTheme settings:
  - use the currently open project for preview
  - sidebar-min-width
  - sidebar-width-type
    - sidebar-width-px
    - sidebar-width-per
  - toc-min-width
  - toc-width-type
    - toc-width-px
    - toc-width-per
  - search-enabled
    - search-position
    - search-show-in-tab

### Fixes
- Fixed inconsistent loading behavior

### Technical Changes
- Introduced versioning for every file type
- New way to open, read, and write projects with the `DocumentManager`
- New migration system
- New file version for projects: v2
  - Themes are now stored inside the project
  - Languages are now stored inside the project
- New file version for themes: v2

---

## Version 1.3.0 — 2026-05-09

### User Features
- Improved visual design of the theme selection button in the project manager
- Added "Create New Project" option to the top `File` menu
- Added "Open Project" button in the project manager sidebar
- Added validation feedback for short names (Create/Rename Project, DocTheme, Language)
- Improved dropdown closing behavior
- Added an overview modal

### Improvements
- Improved drag and drop behavior for UI elements
- Extended dropdown system with support for submenus

### Fixes
- Fixed visual issues in drag and drop interactions
- Fixed inconsistencies in dropdown menu behavior

### Technical Changes
- Added `ResizeController` class
- Introduced validation module with centralized validation rules and error definitions
- Moved create project modal styles from `SidebarLeft.css` to `SharedModals.css`
- Added new CSS variable `--list-element-height` in `main.css`
- Extended dropdown system with submenu support
- Added helper functions in `UIUtils.js`:
  - `createDropDownGroup()`
  - `openMenuItem()` / `closeMenuItem()`
  - `openGroup()` / `closeGroup()`
- Added new Overview modal implementation
- Added option to open user data path from the help menu in dev builds

---

## Version 1.2.0 — 2026-04-27

### User Features
- Added an "Include theme" button to the project export
- Better project import dialog
- Added a "Documentation Preview" label above the preview area to clarify what it shows
- Extended DocTheme settings:
  - list-item-gap
  - table-cell-padding
  - blockquote-border-width
  - blockquote-radius
  - padding-content
  - scrollbar-size
- Added typography controls:
  - line-height
  - code-line-height
- Added layout controls:
  - sidebar-width
  - toc-width

### Improvements
- Improved DocTheme schema structure and consistency

### Fixes
- Fixed macOS titlebar behavior
- Minor stability fixes in theme system
- Fixed the visibility of the theme selection sidebar
- Fixed the HTML project export

---

## Version 1.1.0 — 2026-04-23

### Fixes
- Fixed issues when creating new DocThemes
- Fixed the display of the release notes in the update dialog
- Fixed saving and loading

---

## Version 1.0.0 — 2026-04-23

### User Features
- Dynamic tab system: create, delete, and reorder tabs per project
- Split-view editor with live Markdown preview
- Markdown support: tables, lists, blockquotes, and horizontal rules
- Hierarchical project structure (projects -> tabs -> nodes)
- DocTheme system with customizable fonts and colors
- Drag-and-drop reordering for tabs and nodes
- Search for projects and themes
- Sorting by creation date or alphabetical order
- Export tabs as standalone HTML with embedded CSS and sidebar navigation
- Export projects as `.dfproj`

---

### Technical Changes
- Multi-view architecture: Project Manager, Doc Editor, Theme Manager, Theme Editor
- Lazy-loaded views for improved performance
- Central state management for projects, tabs, and nodes
- SessionState for session-scoped data
- Persistent State for data stored across sessions
- StorageManager with platform-specific adapters
- Event-driven architecture for navigation and project updates
- Component system for reusable document elements
- ComponentRegistry with dynamic discovery and lifecycle handling
