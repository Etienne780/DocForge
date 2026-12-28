import { parseMarkdownAsync } from '@core/markdownParser/MarkdownParser.js';

// ─── Application changelog ──────────────────────────────────────────────────────
//
// One entry per released version, shown in the Changelog modal (Help menu).
// `changes` groups the items by category, e.g. 'User Features' / 'Changes' / 'Fixes'.
// An item is a string or `{ text, items }` for an item with sub items (any depth).
// Keep the entries the same as in CHANGELOG.md (without `Technical Changes`).
// Items are Markdown-light: only `inline code` is rendered in the modal.

const APP_CHANGE_LOGS = [
  {
    version: '3.0.0',
    date: '2026-12-28',
    changes: {
      'User Features': [
        {
          text: 'New language editor: create your own syntax highlighting for code blocks, or change a copy of a built-in language',
          items: [
            'Rules find text and give it a type like keyword, string or comment, the example code is highlighted live while you work',
            'A debugger shows step by step why a part of the code gets its color',
            'A regex editor shows regular expressions as a diagram, tests them on your own text and explains the syntax',
          ],
        },
        'New style editor to change the colors of a language with a live preview, also for single words like `if` and `else`',
        'New styles area in the appearance manager that shows all language styles with a preview',
        'New interactive tutorials for the project hub, the appearance manager and all editors. They start the first time you open an area and can be started again from the Help menu',
        {
          text: 'Diagrams drawn from plain text in code blocks',
          items: [
            '14 types, e.g. flowcharts, sequence and class diagrams, database tables, timelines, Gantt charts, mind maps, charts and mathematical functions',
            'A diagram editor with a live preview builds them without writing the text (toolbar or `Ctrl+Shift+M`)',
            'Every diagram can be downloaded as SVG or PNG from the preview',
          ],
        },
        'Images and other files can now be embedded in entries, just drag them onto the editor or paste them. HTML and PDF exports contain them too',
        'New assets window (Edit menu) to see where the images and files of a project are used and to rename, replace or delete them',
        {
          text: 'Tags: mark parts of your documentation that only belong to some versions of it, e.g. internal and public',
          items: [
            'Put `<!-- tag: internal -->` and `<!-- /tag -->` around any content, or give a whole entry a tag condition in its settings',
            'Filter the preview by tags or highlight all tagged parts with the new buttons in the editor toolbar',
            'Choose in the export window which tags an export contains',
          ],
        },
        'Projects can now be exported as PDF, with a table of contents, page numbers, bookmarks, headers and footers',
        {
          text: 'New export window with a live preview',
          items: [
            'Export the whole project, single tabs or just one entry, with any doc theme',
            'Split an export into one file per tab or per entry',
            'Save your settings as export profiles in the project',
            'Broken links and other problems are shown before you export',
          ],
        },
        'Exports now run in the background, the title bar shows the progress and can cancel them',
        'New console below the doc editor that lists problems in the whole project while you write, e.g. broken links or missing files. A click takes you to the place',
        'New statistics window (Edit menu) with the words and the last change of every entry and tab',
        'Folder projects in a Git repository now mark new and changed entries in the doc editor sidebar',
        'Folder projects can set up Git LFS for images and other large files with one click in the project settings',
        'Entries in the doc editor sidebar can be copied, cut and pasted, also into another project',
        'Lines in the doc editor can be moved up and down with `Shift+Alt+Up` / `Shift+Alt+Down`',
        'Values and colors in the doc theme editor can be copied and pasted',
        'A right click on a setting in the doc theme editor or in the preferences resets just this one setting',
        'Leaving the doc theme editor with changes now asks whether to keep them, so you can try things out safely',
        'When closing a project, you can now choose whether to save the changes in the text, the doc themes and the languages separately',
        'The app can now follow the dark or light mode of your system, set with the new color mode in the preferences',
        'Preferences and keyboard shortcuts can be exported and imported as a file, e.g. to take them to another computer',
        'When a new hotkey is already taken, you can now take it over and give the other shortcut a new key right away',
        'The backup manager can now delete all backups of a project at once',
        'The info window now shows when a newer version of DocForge is available',
      ],
      'Changes': [
        'Project files (`.dfproj`) are now much smaller. Older project files can still be opened and are converted on the next save, after that older versions of DocForge can\'t open them anymore',
        'Files created with a newer version of DocForge are no longer opened or imported, a message asks you to update instead',
        'Removing a project from the recent projects now also deletes its backups, and backups of projects that are no longer in the recent projects are deleted after 30 days',
        'A more consistent look across the whole app, with a new design for the backup manager, the project settings and the property windows in the doc editor',
        'The dark mode button in the title bar was removed, the color mode is now set in the preferences',
        '"Preview Export" in the File menu and its shortcut were removed, the preview is now part of the export window',
        'The project settings moved from the File menu to the Edit menu',
        'The overview window in the Help menu was replaced by the tutorials',
        '"Change type" in the menu of an entry is now part of the new "Entry settings"',
        'Entries, tabs, recent projects and templates are now renamed right in place instead of in a dialog',
        '`F2` is now one rename shortcut for the whole app',
        'The keys for the quick open search are now one setting for the whole app, your own keys are kept',
        'Languages and styles in the appearance manager now have a "⋯" menu (also on right click), and a click on a language opens it in the language editor',
        'Language names and aliases can no longer contain spaces, spaces in existing languages become `-`',
        'Lists now scroll on their own when you drag an entry to their top or bottom edge',
        '`Escape` now cancels dragging everywhere in the app and puts everything back',
        'Rows and columns in the table window of the doc editor are now moved by dragging them',
        'A tab created in the tab manager is now opened right away',
        'The preview in the doc theme editor no longer flickers while you change the theme',
        'Large projects now show a loading screen while opening instead of a frozen window',
        'The CSS Reference template in the project hub was replaced by an example project that shows what DocForge can do',
      ],
      'Fixes': [
        'Copying, renaming, moving or deleting entries and tabs directly in the folder of a project now works correctly',
        'Saving a folder project no longer loses entries, doc themes or languages whose files are damaged, locked by another program or in a Git conflict',
        'Renaming a tab of a folder project from e.g. `setup` to `Setup` no longer deletes its entries on save',
        'Entries and tabs named like a reserved Windows name, e.g. `CON`, no longer create files in folder projects that other programs can\'t open',
        'Reloading the app with `Ctrl+Shift+R` now asks about unsaved changes instead of discarding them',
        'A project that can\'t be opened now stays in the recent projects',
        'Restoring a backup of the open project no longer leaves the doc editor without a selected entry',
        'The app no longer freezes when a line in an entry starts with many spaces',
        'On macOS the window can be opened again from the dock after closing it, and `Cmd+Q` quits the app',
        'Clicking a search result in an HTML export now scrolls to the found text instead of only opening the page',
        'The sidebar width of the doc theme now sets the width of the whole sidebar in exported documents',
        'Deeply nested entries are now indented correctly in the doc editor sidebar and in HTML exports',
        'A long entry path in the navigation bar no longer pushes the buttons on the right out of the window',
        'Applying changes in the property window of a table or code block no longer makes the editor jump to another position',
        'Dragging a file into the app over the preview now shows the drop area right away',
        'Copying a language in the appearance manager now also copies its styles',
        'Resetting values in the theme editor now also updates the color pickers and other inputs',
        'Sorting the doc themes and languages by last opened now shows your recently opened ones first',
        'The messages after undo and redo are now also shown in German',
      ],
    },
  },
  {
    version: '2.5.0',
    date: '2026-11-28',
    changes: {
      'User Features': [
        'OTN: references to other objects in `any` values and object names in `@defType` are now highlighted',
        'Check marks with `[ ]` and `[x]` now work anywhere in the text, not only at the start of a list item',
        'The quick open search (`Ctrl+P`) in the doc editor now also finds tabs and switches to them',
        'Search modes in quick open like in VS Code: `#` searches only tabs, `@` only entries, and `>` lists commands (also with `Ctrl+Shift+P`)',
        'The command list (`Ctrl+Shift+P`) now works everywhere in the app',
        'New commands for preferences, hotkeys, project settings, saving, exporting, undo and redo, backups, help, dark mode, creating and importing projects and opening recent projects',
        'New commands in the doc editor to switch the view, open the tab manager, create a tab or an entry and find or replace',
        '`Ctrl+Shift+N` in the doc editor creates a new tab and opens it',
        'The tab manager can now be used with the keyboard: arrow keys switch the tab, `Alt` + arrow keys move it, `Delete` / `Backspace` deletes it, `F2` renames it, `Ctrl+Shift+N` creates a new one and `Enter` closes the tab manager',
        'New commands to open the appearance manager, go straight to its doc themes or languages, create, edit or choose a doc theme and create or edit a language',
        'Commands like editing a doc theme or opening a recent project now show a list to pick from, `Backspace` goes back',
        'The quick open search (`Ctrl+P`) now also works in the appearance manager and the theme and language editors, entries open in the doc editor',
        'New shortcuts to open the doc themes or the languages in the appearance manager, without a key by default (set one in Preferences -> Hotkeys)',
        'Every button of the doc editor toolbar now has a shortcut: `Ctrl+Shift+T` table, `Ctrl+Shift+L` horizontal rule, `Ctrl+Alt+N` footnote, `Ctrl+Shift+D` collapsible section, `Ctrl+Shift+G` tree and `Ctrl+Shift+A` link anchor',
        'New shortcuts for the tab manager and for switching to the next or previous tab, without a key by default (set one in Preferences -> Hotkeys)',
        '`Ctrl+Up` / `Ctrl+Down` in the doc editor now scroll the text by one line without moving the cursor, like in VS Code, and scroll the preview in preview only mode',
        '`Ctrl+0` in the doc editor puts the cursor back into the text where it was, so you can keep writing without clicking',
        'Go to a line of the open entry with `Ctrl+G` or `:` in quick open, like in VS Code, the line is shown while you type',
        'Line numbers in the doc editor, a click on a number selects the line (can be turned off in the preferences)',
        'The zoom shortcuts can now be changed in Preferences -> Hotkeys, and there is a new shortcut to reset the zoom (without a key by default)',
        'Shortcuts in the doc theme editor: `Ctrl+1` to `Ctrl+4` and `Ctrl+Tab` / `Ctrl+Shift+Tab` switch the settings tabs, `Ctrl+Alt+P` switches the preview between the showcase and the open project (`Ctrl+Alt+S` / `Ctrl+Alt+D` open one directly)',
      ],
      'Changes': [
        'Ctrl+F and Ctrl+H in the doc editor now search where you searched last, the shortcuts for a specific area only apply to that one search',
        'Hovering striped or highlighted table cells no longer makes them much brighter than other cells',
        'The export preview in the doc editor now opens with `Ctrl+Shift+Alt+P`, like exporting with `Ctrl+Shift+Alt+S`',
        'The hotkeys list now shows the shortcuts grouped by area (e.g. editor toolbar, find & replace), and its search finds several words in any order, keys written like `strg+shift+t` and texts in all languages',
        'Improved the look of the preferences',
        '`Ctrl+0` no longer resets the zoom of the app, it now focuses the doc editor',
        'The built-in templates in the project hub are now always shown in the same order, with the empty project first',
      ],
      'Fixes': [
        'Fix the language tag of a code block being cut off when it is the first element in a collapsible section',
        'Fix grammar mistakes in the changelog of older versions',
        'Fix table rows with more or fewer cells than the header making the table wider or uneven, they now always have the columns of the header',
        'Fix text that only looks like a table, with a header and separator row of different lengths, being shown as a table',
      ],
    },
  },
  {
    version: '2.4.0',
    date: '2026-11-14',
    changes: {
      'User Features': [
        'New project settings (File -> Project Settings) with the tab size of the project and an optional format guide that describes the project for tools and AI assistants. New projects use the tab size from the preferences',
        'C++: more standard types like mutexes, locks and threads are now highlighted',
        'Search bar and filters in the links tab of the doc editor',
        'Broken links now list the entries that use them',
        'Table headers now stay visible while scrolling through a table',
        'Right-clicking a link, a recent project or a template opens the same actions as its "⋯" menu',
        'Doc theme cards in the appearance manager now have a "⋯" menu (also on right click) to export, rename, duplicate or delete the theme',
        'Export preview now shows a loading indicator while it builds',
        'Comments in entries that are hidden in the preview and the export. Lines can be commented out with `Ctrl+#`',
        'Tables can highlight rows, columns and cells, show hover effects and stripes on rows or columns, and have custom column widths, line widths and alignment',
        'New table colors in the theme editor for highlights, hover effects and stripes',
        'Code blocks can show a copy button, line numbers and indent guides, and the language label can be changed or hidden',
        'New color for the indent guides of code blocks in the theme editor',
        'Syntax highlighting for inline code',
        'Check marks in lists with `- [ ]` and `- [x]`, also in numbered lists, with a toolbar button and `Ctrl+Shift+X`',
        'New color for check marks in the theme editor',
        'Collapsible sections with `::: Title` and `:::` around any other content, can be nested and start collapsed unless they have the `open` property, with a toolbar button to insert one, an edit button (also `Ctrl+.`) for the title and start state and their own colors in the theme editor',
        'Tree blocks (` ```tree `) show folder structures with folder and file icons and comments, folders can be collapsible and start collapsed, with a toolbar button to insert one',
        'The bullets of a list can be set to disc, circle, square, dash, arrow or none, also per level',
        'New color for bullets and list numbers in the theme editor',
        'Footnotes with `[^1]` in the text and `[^1]: text` anywhere in the entry, listed at the end of the entry and shown on hover, with a toolbar button to insert one',
        'New color for footnote numbers in the theme editor',
        'Header, sidebar and table of contents can have their own background and text color in the theme editor',
        'Hovering a color in the theme editor makes it softly pulse in the preview to show where it is used',
        'Reopening an entry in the doc editor now returns to the scroll position where you left it',
        'Go back and forward between the opened entries in the doc editor with `Alt+Left` and `Alt+Right`',
        'Move up and down through the entry tree of the doc editor with `Alt+Up` and `Alt+Down`, with `Ctrl` also into collapsed entries',
        'The contents tab of the doc editor now lists the entries that link to the open entry',
        'Entries can be moved to another tab or under another entry with "Move to tab" in their "⋯" menu',
        'Choosing an entry, e.g. the target of a link, now opens a searchable list grouped by tab',
        'When creating an entry you can now choose its tab and parent entry',
        '`Ctrl+N` in the doc editor creates a new entry under the open entry',
        '`[toc]` on its own line shows a table of contents of the headings below it, in one of four looks, optionally with a title, numbered or only up to a heading level',
        'Quick open with `Ctrl+P` or the search field in the title bar of the doc editor: search any entry by name and open it, recently opened entries come first',
        'Pressing Enter in a list item in the doc editor now starts the next list item; Enter in an empty item ends the list',
        'Numbered list items can be written as `n.` to be numbered automatically; the ordered list button and `Ctrl+Shift+O` now insert `n.`',
        'When removing a project from the recent projects, its file or folder can now also be moved to the recycle bin',
        'Leaving a project with unsaved changes (also by closing the app) now asks whether to save or discard them',
        'A dot next to the project name in the navigation bar shows that the project has unsaved changes',
        'After a crash, opening the project offers to restore the unsaved changes from its latest backup',
        'When an open project with unsaved changes is changed outside of DocForge, you can now choose whether to reload it',
        'Project, theme and language files can now be dragged onto the app to open or import them',
        'Opening a project, theme or language file from the file explorer now opens it in DocForge, also when the app is already running',
        'New color picker in the theme editor with a color square, a color wheel and sliders, the colors of the theme for quick reuse and a pipette to pick a color from anywhere on the screen',
        {
          text: 'Improvements to the text input of the doc editor',
          items: [
            'Markdown, links, footnotes, properties and comments are highlighted while writing. Broken links, footnotes without text, and code blocks, sections, property blocks and comments without an end are marked; hovering a broken link or a missing end shows the reason',
            'Suggestions for links, footnotes, code block languages, `[toc]` and the properties of tables, code blocks, tree blocks, lists and `[toc]` while writing, also with `Ctrl+Space`',
            'Ready-made snippets in the suggestions: `<` for a comment, `[` for an external link, `:::` for a collapsible section, check marks for a new list and `{#` for anchor names from the heading or from links that point to a missing anchor. A placeholder like the title is selected after inserting. Enter stays a normal key until a suggestion is chosen with the arrow keys',
            'Tables, code blocks, tree blocks, lists and `[toc]` get an edit button (also `Ctrl+.`) to set their properties without writing them and to edit tables in a grid; Alt + arrow keys move between the cells',
          ],
        },
        'Undo and redo for all project changes with `Ctrl+Z` and `Ctrl+Y` (also `Ctrl+Shift+Z`) or the new Edit menu, e.g. deleted or moved entries, tabs, theme and language changes. It opens where the change was made and shows what was undone. Restoring a backup can be undone too',
        'Preferences (File -> Preferences or `Ctrl+,`) with all app settings on one page, a search and a section for every area',
        'Every keyboard shortcut can be changed or removed in the preferences, with a warning when a key is already used',
        'New shortcuts for word wrap, the doc editor view (split, editor only, preview only, next view) and switching between the doc editor and the appearance manager, without a key until you set one in the preferences',
        'App themes in the preferences: seven built-in themes (DocForge, High contrast, Soft, Solarized, Nord, Gruvbox, Catppuccin), each with a dark and a light variant',
        'Own app themes: duplicate a theme and change every color of the app and the doc editor text, copy colors from other themes, export and import them as files',
        {
          text: 'Find and replace in the doc editor',
          items: [
            'Find and replace in the selection, the entry, the tab or all tabs, with match case, whole word, regular expressions and preserve case',
            'Replacing all matches first shows a preview of every change that you can go through one by one; single tabs, entries and matches can be left out',
            'New search tab in the right sidebar that lists all matches by tab and entry',
          ],
        },
        'The app can be switched between English and German in the preferences',
        'A backslash before a punctuation character shows it as plain text, e.g. `\\*` for a `*` that doesn\'t start italic text or `\\#` for a line that isn\'t a heading. Escapes have their own color in the doc editor',
      ],
      'Changes': [
        'Clearer icons for the toolbar buttons of the doc editor (inline code, lists, check mark, quote, code block, links, anchor, rule, table, tree and footnote)',
        'Ctrl+Z in the doc editor text now only undoes the text of the open entry and keeps working after switching between entries',
        'Entries in the document editor\'s left sidebar now show a "⋯" menu (also on right click). Hold Shift to show all entry actions as buttons like before',
        'On mobile, the sidebar of the HTML export now closes after selecting an entry',
        'Level 3 headings (`###`) are no longer shown in uppercase',
        'The slug in the links tab is now shown in the tooltip to keep the list readable',
        'The File and Help menus in the title bar are now sorted more clearly and divided into sections',
        'Projects are no longer saved automatically; changes are saved with Ctrl+S or File -> Save Project',
        'Backups are now only created while a project has unsaved changes, every 5 minutes, with up to 10 backups per project',
        'The backup manager now lists the backups by project, and restoring a backup of the open project replaces its content instead of creating a new project',
        'Restoring a backup of another project now creates a new folder with the project name in the chosen location',
        'Repeated toast messages are now shown as one with a counter and move to the bottom',
        'Clicking a doc theme card in the appearance manager now opens the theme editor right away',
        'Deleting a doc theme now asks for confirmation',
        'In fullscreen, the title bar now hides the minimize, maximize and close buttons like a native title bar',
        'Numbered lists now show the numbers as they are written, e.g. a list starting with `2.` starts at 2',
        'Nested bullet lists deeper than three levels now repeat the bullets of the first levels',
        'Tabs in code blocks now have the same width in the doc editor, the preview and the HTML export, set by the tab size of the project',
      ],
      'Fixes': [
        'Fix the layout of the recent project cards in the project hub when the window is too small',
        'Fix an escaped pipe (`\\|`) in a table cell splitting the cell instead of being shown as `|`',
        'Fix the theme editor preview switching to the showcase when choosing a language while the open project is shown',
        'Fix extra blank lines being ignored and code blocks directly below text being shown incorrectly in the preview',
        'Fix keyboard shortcuts not working after clicking into a preview',
        'Fix open menus and popups staying open when clicking into a preview',
        'Fix the search bar of the HTML export on small screens',
        'Fix dropdowns in dialogs staying open when the dialog is closed with Escape',
        'Fix code blocks being displayed incorrectly after opening a document with Windows line endings',
        'Fix dropdown menus being cut off at the edge of the window',
        'Fix links with a custom text inside tables being split into two cells',
        'Fix long lists in the links tab being squeezed together',
        'Fix a short flicker in the HTML export when following a link',
        'Fix the "Override tag text color" toggle in the theme editor not showing its saved state',
        'Improved scrolling behavior of the doc editor preview in split mode; the preview now also follows the cursor',
        'Fix unchanged lines in diff code blocks being slightly shifted compared to added and removed lines',
        'Fix indented added and removed lines in diff code blocks losing their indentation in the preview',
        'Fix backups created during the same session all containing the latest state instead of the state at the time of the backup',
        'Fix the Tabs, Doc themes and Languages buttons in the backup manager not switching the displayed content',
        'Fix restoring a backup in the web version opening another project',
        'Fix the colors flashing when clicking the dark/light mode button repeatedly',
        'Fix long tab names stretching the tab dropdown',
        'Fix lines directly below a heading being shown in one row in the preview instead of below each other',
        'Fix the large space between a list and the text directly above or below it',
      ],
    },
  },
  {
    version: '2.3.0',
    date: '2026-10-04',
    changes: {
      'User Features': [
        'Partial syntax highlighting for `Whitespace` (Stack, Arithmetic, Heap, I/O — Flow Control not yet supported)',
        'Added a toolbar to the left sidebar of the document editor. Entries can now be expanded or collapsed all at once, and creating new entries has been moved into the toolbar.',
        'Hold Ctrl while collapsing/expanding an entry to collapse/expand its child entries',
        'Clicking on an already open tab entry scrolls to the top',
        'External changes to `.dfproj` files are now detected',
        'Doc themes, languages and language styles can now be exported and imported into any project. When importing a language style, the target language is checked against the style and languages that don\'t fully match show a warning',
        'New "Languages" tab in the theme editor to choose which style a theme uses for each language',
        'Custom languages whose name or aliases overlap with a built-in language are marked on their card and in the language popup',
        'Added more built-in language styles (Light+, One Dark, Monokai, Dracula, GitHub Light) for all built-in languages',
        'Export preview in the document editor (File -> Preview Export, `Ctrl+Shift+P`)',
        'Entry types: `Page`, `Folder` (only groups its children) and `Merged` (shows its children on the same page)',
        'Create templates from your own projects',
        'Rename projects in the project hub',
        'Exported themes can include the project\'s languages',
        'Reference links between entries (`[[slug]]`, anchors with `{#name}`) with a Links overview that shows broken links',
        'Formatting hotkeys in the editor (e.g. `Ctrl+B` bold, `Ctrl+I` italic, `Ctrl+K` link), shown on the toolbar tooltips',
      ],
      'Changes': [
        'Made the update modal larger',
        'Project cards in the project hub use a ⋯ menu for their actions',
      ],
      'Fixes': [
        'Selecting another tab entry resets the scroll position correctly',
        'HTML export could contain outdated entries and search results',
        'Child entries of a deleted entry no longer reappear after saving a folder project',
        'Deleted themes and languages no longer reappear after saving a folder project',
        'External changes to project config, themes and languages are now detected',
        'After loading external changes, the tab list showed outdated tabs and newly created tabs got lost',
      ],
    },
  },
  {
    version: '2.2.0',
    date: '2026-09-18',
    changes: {
      'User Features': [
        'Double-clicking a node in the project editor expands it',
        'External changes to project files and folders are now detected and update the editor automatically',
        'Added support for nested unordered and ordered lists',
        'Added support for diff code blocks. Use `diff` or `diff:langName` (e.g. `diff:cpp`) instead of `cpp`. Lines starting with `+` or `-` are displayed as added or removed changes.',
      ],
      'Changes': [
        'Doubled the debounce time in the project editor from 150 ms to 300 ms to prevent flashing while typing',
        'Newly created projects now have a default node',
        'Scrollbars of exported projects now use a different color',
        'Renamed `Search in project` to `Search in tab` in the theme editor',
        'Show element names on hover in the exported project sidebar',
        'Searches now include content from code blocks and inline code',
      ],
      'Fixes': [
        'Fixed the word wrap of the project editor not being loaded correctly',
        'Fixed external links not opening correctly in the system browser',
        'Fixed an issue where the left sidebar arrow button was not always visible in exported projects',
        'Removed the auto updater from macOS',
        'Faster loading times for languages',
        'Fixed C++ language highlighting for template functions',
      ],
    },
  },
  {
    version: '2.1.0',
    date: '2026-08-23',
    changes: {
      'User Features': [
        'Visually highlight the active node when viewing the exported project',
      ],
      'Fixes': [
        'Fix the title bar briefly appearing on the loading screen during startup',
        'Fix the app window being unintentionally draggable after startup in the project hub',
        'Fix C++ type highlighting for `using` aliases and for undefined variable types',
        'Fix the project path field appearing empty in the Create Project dialog when the project name is invalid',
        'Fix split view scrolling synchronization in the project editor',
        'Fix the node preview position not updating after node changes',
        'Fix the position of the project preview in the theme editor after updating',
        'Fix the padding of dropdowns',
      ],
    },
  },
  {
    version: '2.0.0',
    date: '2026-08-16',
    changes: {
      'User Features': [
        {
          text: 'Projects now live on disk instead of in the appdata folder',
          items: [
            {
              text: 'New UI for the main page',
              items: [
                'List of presets',
                'List of recently opened projects',
              ],
            },
            'Every project now has one corresponding theme',
            {
              text: 'New save type: Folder',
              items: [
                'Stores the files in a folder-like structure',
              ],
            },
          ],
        },
        {
          text: 'Syntax highlighting for over 40 languages inside of code blocks',
          items: [
            {
              text: 'Assembly',
              items: [
                'aarch64',
                'x86_64',
                '...',
              ],
            },
            'Batch (bat)',
            'Brainfuck',
            'C',
            'C++',
            'C#',
            'CSS',
            'Dockerfile',
            'Go',
            'GraphQL',
            'Groovy',
            'Haskell',
            'Holy C',
            'HTML',
            'Ini',
            'Java',
            'JavaScript',
            'JSON',
            'Kotlin',
            'LESS',
            'Lua',
            'Objective-C',
            'Objective-C++',
            'OTN',
            'Perl',
            'PHP',
            'PL/SQL',
            'PowerShell (ps1)',
            'Python',
            'Ruby',
            'Rust',
            'SASS',
            'Scala',
            'Shell',
            {
              text: 'SQL',
              items: [
                'PostgreSQL',
                'MySQL',
                'SQLite',
              ],
            },
            'Swift',
            'TOML',
            {
              text: 'T-SQL',
              items: [
                'SQL Server',
              ],
            },
            'TypeScript',
            'XML',
            'YAML',
          ],
        },
        'New word wrap toggle in `Doc-editor`',
        {
          text: 'Extended DocTheme settings',
          items: [
            'use the currently open project for preview',
            'sidebar-min-width',
            {
              text: 'sidebar-width-type',
              items: [
                'sidebar-width-px',
                'sidebar-width-per',
              ],
            },
            'toc-min-width',
            {
              text: 'toc-width-type',
              items: [
                'toc-width-px',
                'toc-width-per',
              ],
            },
            {
              text: 'search-enabled',
              items: [
                'search-position',
                'search-show-in-tab',
              ],
            },
          ],
        },
      ],
      'Fixes': [
        'Fixed inconsistent loading behavior',
      ],
    },
  },
  {
    version: '1.3.0',
    date: '2026-05-09',
    changes: {
      'User Features': [
        'Improved visual design of the theme selection button in the project manager',
        'Added "Create New Project" option to the top `File` menu',
        'Added "Open Project" button in the project manager sidebar',
        'Added validation feedback for short names (Create/Rename Project, DocTheme, Language)',
        'Improved dropdown closing behavior',
        'Added an overview modal',
      ],
      'Improvements': [
        'Improved drag and drop behavior for UI elements',
        'Extended dropdown system with support for submenus',
      ],
      'Fixes': [
        'Fixed visual issues in drag and drop interactions',
        'Fixed inconsistencies in dropdown menu behavior',
      ],
    },
  },
  {
    version: '1.2.0',
    date: '2026-04-27',
    changes: {
      'User Features': [
        'Added an "Include theme" button to the project export',
        'Better project import dialog',
        'Added a "Documentation Preview" label above the preview area to clarify what it shows',
        {
          text: 'Extended DocTheme settings',
          items: [
            'list-item-gap',
            'table-cell-padding',
            'blockquote-border-width',
            'blockquote-radius',
            'padding-content',
            'scrollbar-size',
          ],
        },
        {
          text: 'Added typography controls',
          items: [
            'line-height',
            'code-line-height',
          ],
        },
        {
          text: 'Added layout controls',
          items: [
            'sidebar-width',
            'toc-width',
          ],
        },
      ],
      'Improvements': [
        'Improved DocTheme schema structure and consistency',
      ],
      'Fixes': [
        'Fixed macOS titlebar behavior',
        'Minor stability fixes in theme system',
        'Fixed the visibility of the theme selection sidebar',
        'Fixed the HTML project export',
      ],
    },
  },
  {
    version: '1.1.0',
    date: '2026-04-23',
    changes: {
      'Fixes': [
        'Fixed issues when creating new DocThemes',
        'Fixed the display of the release notes in the update dialog',
        'Fixed saving and loading',
      ],
    },
  },
  {
    version: '1.0.0',
    date: '2026-04-23',
    changes: {
      'User Features': [
        'Dynamic tab system: create, delete, and reorder tabs per project',
        'Split-view editor with live Markdown preview',
        'Markdown support: tables, lists, blockquotes, and horizontal rules',
        'Hierarchical project structure (projects -> tabs -> nodes)',
        'DocTheme system with customizable fonts and colors',
        'Drag-and-drop reordering for tabs and nodes',
        'Search for projects and themes',
        'Sorting by creation date or alphabetical order',
        'Export tabs as standalone HTML with embedded CSS and sidebar navigation',
        'Export projects as `.dfproj`',
      ],
    },
  },
].sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }));

/**
 * @typedef {string | { text: string, items: ChangeLogItem[] }} ChangeLogItem
 * @typedef {{ version: string, date: string, changes: Object<string, ChangeLogItem[]> }} ChangeLogEntry
 */

export async function getHTMLFormatedLatestChangeLog() {
  return getHTMLFormatedChangeLog(getLatestChangeLog()?.version);
}

export async function getHTMLFormatedChangeLog(version) {
  const entry = getChangeLog(version);
  if (!entry)
    return 'No changelog available';

  const markdown = getChangeLogGroups(entry)
    .map(({ group, items }) => `#### ${group}\n${items.map(item => _itemToMarkdown(item)).join('\n')}`)
    .join('\n\n');
  return parseMarkdownAsync(markdown);
}

function _itemToMarkdown(item, depth = 0) {
  const indent = '  '.repeat(depth);
  if (typeof item === 'string')
    return `${indent}- ${item}`;
  return [`${indent}- ${item.text}`, ...(item.items ?? []).map(sub => _itemToMarkdown(sub, depth + 1))].join('\n');
}

/**
 * @param {ChangeLogEntry} entry
 * @returns {{ group: string, items: ChangeLogItem[] }[]} Non-empty groups in declaration order
 */
export function getChangeLogGroups(entry) {
  return Object.entries(entry?.changes ?? {})
    .filter(([, items]) => items?.length)
    .map(([group, items]) => ({ group, items }));
}

/** @returns {ChangeLogEntry[]} All changelog entries, newest version first */
export function getChangeLogs() {
  return APP_CHANGE_LOGS;
}

export function getLatestChangeLog() {
  return APP_CHANGE_LOGS[0];
}

export function getChangeLog(version) {
  return APP_CHANGE_LOGS.find(entry => entry.version === version) ?? null;
}
