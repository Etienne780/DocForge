# DocForge Roadmap

Last updated: 01.01.2027

## Syntax Pattern

Every new syntax follows this pattern, the brackets say what it does.

| Syntax | Meaning | Examples |
|---|---|---|
| doubled characters | format text | `**bold**`, `~~text~~`, `==text==` |
| `[...]` | link, points to something | `[text](url)`, `[[slug]]`, `[^1]` |
| `!` in front of a link | shows the target here | `![alt](assets/x.png)`, `![[slug]]` (planned) |
| `{...}` | settings of the element behind or below it, `{#name}` gives a place a name | `{width=50%}`, `{open}`, `{#install}` |
| `{{...}}` | is replaced by a value or generated content | `{{version}}`, `{{toc}}` (planned) |
| ` ```name ` | content that is no Markdown | code, `tree`, `diagram:flow`, `math` (planned) |
| `:::` | area around normal Markdown | collapsible sections |
| `<x-name>` | own component, `<slot-name>` is a slot in it | `<x-infolist>`, `<slot-item>` (planned) |
| `<name>` | small HTML tags, only a fixed list | `<kbd>`, `<sub>`, `<sup>`, `<br>` (planned) |
| `<!-- -->` | never visible, only controls something | comments, tags |

Rules for new features:
1. If there is a common syntax (GitHub, Obsidian), use it.
2. Otherwise the table decides, no new brackets or characters.
3. What can be a setting `{...}` of an existing element gets no own syntax.

## Version 1.0

### PRIORITY 1 — Project Manager View [Fin]

- Project overview (list of all projects)
- Create / delete / duplicate projects
- Search field for projects
- Sorting (recently opened / alphabetical)
- Favorites (optional)
- UI for project metadata (name, theme, createdAt)

### PRIORITY 2 — Save locally and web [Fin]

- Abstract `StorageAdapter` base class (interface)
  - `save(stateSnapshot)`  — persist full state
  - `load()`               — return parsed state object or null
  - `clear()`              — wipe stored data

- Sub-classes:
  - `LocalStorageAdapter`  — web, uses `localStorage`
  - `ElectronAdapter`      — desktop, uses `electron-store` or file system via IPC

- `StorageManager` — coordinates adapters
  - Accepts one or more adapters (e.g. local + cloud)
  - Debounced autosave on `state:change` (800ms)
  - Wires `save:request` -> immediate save
  - Emits `save:complete` after successful write
  - On `load()`: tries adapters in priority order, returns first valid result
  - Replaces current save/load logic in `State.js`

### PRIORITY 3 — Theme Manager/Editor (DocTheme + Syntax Themes base) [Fin]

#### Tabs inside the manager:
- Doc Theme
- Syntax Themes (base)

#### DocTheme Editor
- Colors, fonts, spacing, layout
- Live preview

#### UI
- Live preview in editor

### PRIORITY 4 — Fix HTML export [Fin]

- Update `ExportHelper.js` to work with the new tab system
  - Export single tab or all tabs (user choice)
  - Multi-tab export generates one HTML file with tab navigation

- DocTheme integration
  - Inject active `project.docThemeId` CSS variables into the exported HTML
  - Export is fully self-contained — no external stylesheets needed

- Regression check
  - Node tree structure (nested children) renders correctly
  - Code blocks, tables, blockquotes all survive the export pipeline

### PRIORITY 5 — Titlebar [Fin]

- Add menu buttons: File, Help
  - File
    - New Project
    - Open Project Manager
    - Export current Tab as HTML
    - Export all Tabs as HTML
  - Help
    - About DocForge
    - Keyboard Shortcuts overview
    - Open DevTools

- Menu behavior
  - Dropdown opens on click, closes on outside click or Escape
  - Keyboard navigable (arrow keys, Enter, Escape)
  - Disabled entries (e.g. Export when no project is active) are visually greyed out

## Version 2.0

### PRIORITY 1 — General Purpose [Fin]

### Doc Editor
- Entry types — customize how an entry and its children are exported [Fin]
  - Type is chosen when creating an entry and can be changed later (tree action button).
  - `Page` (default): own page, children are own pages (previous behavior).
  - `Folder`: no own page, only groups its children in the navigation (click expands/collapses).
    Its content is kept in the editor but never exported.
  - `Merged`: children are shown as sections on this page instead of own pages.
    - Children of children: include all descendants, or keep them as own entries (moved one level up in the navigation).
    - Section headings are shifted down by their depth (`#` -> `##` ...), capped at h4.
    - Links, search results and the URL hash of merged children open the page and scroll to the section.
  - Inside a merged page the own type of a section is ignored (a folder only shows its name as heading).
  - Editor: icon per type in the tree, merged sections shown in italics, a permanent notice above
    the input when the content is not exported as its own page.
  - Optional preview in the type dialog (navigation + pages of the export).
- Reference nodes using links to connect different parts of the documentation. [Fin]
  - Links are defined once per project (slug, name, target entry + optional `{#anchor}`) and used as `[[slug]]` / `[[slug|Text]]`.
  - Links tab in the right sidebar: status with reason for broken links, usages, unknown slugs; `{#}` in the toolbar creates an anchor + link at the cursor.
- Add hotkeys for bold, italic, inline code, and other formatting options. [Fin]
  - `Ctrl+B` bold, `Ctrl+I` italic, `Ctrl+E` inline code, `Ctrl+Shift+E` code block, `Ctrl+K` link
  - `Ctrl+1/2/3` headings, `Ctrl+Shift+U` / `Ctrl+Shift+O` lists, `Ctrl+Shift+Q` blockquote
- Create project templates from existing projects. [Fin]
- Improve preview scrolling behavior. [Fin]
- Split view scrolling: take the cursor position into account, and avoid the preview scrolling a lot while the editor only scrolls a little (or not at all). [Fin]

### Appearance
- Export/import themes and languages/language styles. [Fin]
- Export themes with the option to include languages (select which ones). [Fin]
- Export languages with the option to include language styles (select which ones). [Fin]

#### Theme
- Select a style for a language within a theme. [Fin]
- Stay at the current position when parameters are changed. [Fin]
- Make colors easier to understand: show which element a color changes. [Fin]
  - More control over colors per area: e.g. the header gets its own background and text color, so a dark header with white text works while the rest of the page stays light with dark text. [Fin]

### PRIORITY 2 — new Custom html elements [Fin]
- Own color picker [Fin]
- Own input field for the editor with autocomplete suggestions [Fin]
  - Some kind of display of custome elements with simple highlighting (Tabels, Node refs) [Fin] 
 - Implement basic autocompletion for node references and meta props [Fin] 
  - Ctrl+f to search in text element [Fin]
  - Maybe define a codeblock area with regex in the input filed to display the indenting lines [Fin]
  - combine this with popups to display tables better make it easier to create theme. or a popup for the attributes that shows like all of theme or something. so changes can only be wirtten or made with UI depending on user preferences [Fin]
- MD Checkmards (check marks should not be interactable) [Fin]
- MD Tree element (Used to display folder structures can have custome props to change behavior like if a certain element or the whole element is collapsible) [Fin]
  -  ```
     |-Top
     |-|-sub
     |-|-|-child of sub
     |
     |-|-sub 2
     |-|-|-child of sub
     ```
  - Better bullet points [Fin]
  - ~~Collapsible parts in input field~~
- Lists [Fin]
  - Pressing Enter on a list item automatically starts a new list item
  - Auto-numbered items with `n.`: rendered as the next number in the list (first item = 1), so items never have to be renumbered by hand
    - The numbered list button in the toolbar inserts `n.`; Enter on an `n.` item continues with `n.`
  - Numbered lists keep the written number (`2.` stays 2 in the preview); Enter on a numbered item continues with the next number (`1.` -> `2.` -> `3.`)
  - Reduce the large space between a list and normal text
- Collapsible sections (`::: Title` ... `:::`) around any other content, start collapsed, `{open}` property, edit modal and theme colors [Fin]
- Mark blocks without an end (code block, section, property block, comment) in the editor, tooltip with the reason, also for broken links [Fin]

### PRIORITY 3 — Undo / Redo System [Fin]

- Global history system per project [Fin]
- Ring buffer (50–100 states) [Fin]
- Snapshot only when real changes occur [Fin]
- Debounced editor input [Fin]

#### Undo/Redo for:
- Node content [Fin]
- Node structure [Fin]
- Tabs [Fin]
- Themes [Fin]
- Custom languages [Fin]

### PRIORITY 4 — Editor & Navigation [Fin]

#### Editor
- Search & replace across the whole project (with preview of all matches) [Fin]
- Outline of the current entry's headings in the right sidebar, clickable [Fin]
- Footnotes [Fin]
- Table of contents block (`[toc]`) [Fin]

#### Navigation
- Remember the scroll position per entry (should be abel to disabled in the preferences) [Fin]
- Back / forward between opened entries (`Alt+Left` / `Alt+Right`) [Fin]
- Backlinks: "Linked from" list per entry [Fin]
- Quick open for entries (`Ctrl+P`) [Fin]
- Move entries between tabs [Fin]

### PRIORITY 5 - Preferenes/Settings [Fin]
- The preferences tab is an item in the file drop down [Fin]
- The Preferences tab should have a tab where all settings are on page to scroll down. but some settings open under menus like app-themes or hotkeys dose undermenus can also be accesed from the drop down entry as child element sof the main prefernces item [Fin]
- Page to customize every hotkey [Fin]
- Customize the whole theme of the app. Light and darkmode get turned in to themes. there should also be more themens aviablable. [Fin]
- - The user should be able to create custome themes and save theme [Fin]
- - Custome themes are saved in appdata in a seperate folder. In web themes should not be stored. a user can only load a theme from a file [Fin]
- - custome themes should be exportedable with its own file extensions [Fin]
- - A theme also customizes the editor colors [Fin]
- - The Theme page is logically grouped. [Fin]
- - You can copy colors from other themes so it is easier to create or own. While coping you can select a whole group fo colors to copy and then deselect some or just select theme on by one. [Fin]
- - if there are to many colors then there should also be a search bar [Fin]
- More built-in app themes (Nord, Gruvbox, Catppuccin) [Fin]
- Tab size: default for new projects in the preferences, own value per project in the project settings [Fin]
- Shortcuts to switch between doc editor and appearance manager (toggle + one per view, no key by default) [Fin]
- Multi-language support (app UI language) [Fin]
  - Languages: English and German, setting in the preferences (`auto` = system language) [Fin]
  - All languages of a text in one place: one entry per key with a text per language, files split by area (`core/i18n/strings/<area>.js`) [Fin]
  - Named placeholders (`{name}`), every placeholder must be listed in `vars` (can be left out if there are none) [Fin]
  - Plural via `plural: '<var>'` with `one` / `other` per language, picked with `Intl.PluralRules` [Fin]
  - `{{t:key}}` in the HTML templates of views and components [Fin]
  - Dev builds check all texts in the app loader and write the results to the console: unknown var, missing language, duplicate key, wrong plural form = error; defined but unused var = warning [Fin]
  - Changing the language rebuilds the shown view, the title bar and the navbar [Fin]
  - Preferences view translated [Fin]
  - Whole app UI translated: title bar and menus, project hub, doc editor, appearance manager, theme editor, all modals, tooltips, toasts, hotkeys and undo labels [Fin]
  - Shared modals are built again after a language change [Fin]
  - Native file dialogs use the translated texts (they are passed in from the renderer) [Fin]

## Version 3.0

### PRIORITY 1 — Theme Editor (Syntax Themes) [Fin]

#### Custom Languages [Fin]
- `Language editor` and `Language style editor` [Fin]
- Create new language [Fin]
- Regex token definitions [Fin]
- Token types (keyword, string, comment, number, operator, etc.) [Fin]
- Define example code [Fin]
- Internal syntax engine [Fin]
- Multiple themes per language [Fin]
- Ability to modify existing languages [Fin]

### PRIORITY 2 — Tutorial [Fin]
- Step-by-step guide that shows what the app can do and how to do common tasks [Fin]
- Each step highlights a section of the app and shows a message next to it [Fin]
- Each step has a short header that names what it teaches [Fin]
- Interactive steps: after the info text the user does the action themselves (e.g. click a button, type something) so the steps are easier to remember [Fin]
- Footer with step count (e.g. `3 / 8`) and back / next buttons [Fin]
- Own tutorial per section, each with its own "seen" flag: [Fin]
  - Project hub [Fin]
  - Project (doc editor) [Fin]
  - Appearance manager [Fin]
  - Theme editor [Fin]
  - Language editor [Fin]
  - Style editor [Fin]
- Starts automatically the first time a section is opened [Fin]
- Can be started again at any time from the help menu in the title bar. This can be seen as a tipp at the end of the tutorial [Fin]

### PRIORITY 3 — Images & Assets [Fin]
- General image support in Markdown (`![alt](assets/x.png)`), in the preview and the HTML export [Fin]
- Images are always stored in the project (no references to files on the user's system). Drag & drop / paste copies the image into the project's assets [Fin]
- Embeds: `![alt](target)` is the preview of a link target, `[text](target)` stays a plain link. Target = project asset or `http(s)` URL (CSP `img-src` needs `https:`). Types are told apart and edited in the structure edit modal [Fin]
  - Preview registry: a preview type per kind of target (by MIME type / extension), new types can be added later. Anything without its own type gets the default preview: a simple card (name / domain, URL, icon, nothing is fetched) [Fin]
  - First types: image -> the image [Fin]; text / code file -> a short excerpt (code highlighted) [Fin], opens in a fullscreen modal to show the whole file [Fin]; web pages for now only the default card [Fin]
- Asset data in the project: `assets[]` with `{ id, name, mime, size, hash, previewType, meta }` [Fin]. `name` is the original file name (unique, `logo (2).png` on collision), Markdown links to `assets/<name>`. `meta` holds the data specific to the effective preview type (`previewType` if set, else derived from `mime`; images: `{ width, height }` of the original, text: syntax definition), filled on import and added later if missing; when the type changes, `meta` is rebuilt for the new type. Same `hash` on import = same asset
- Storage per format:
  - Folder project: files under `assets/`; paths in the `.md` files rewritten to the folder depth (`../../assets/x.png`) on save and back on load [Fin]
  - `.dfproj`: always a ZIP container (`project.json` + `assets/`, via `fflate`); old JSON files are still read and become a ZIP on the next save [Fin]
  - Web: move the whole web project storage from localStorage to IndexedDB (projects as JSON strings, assets as blobs), with a one-time migration of `recentProjects` [Fin]
  - Templates and backups keep the asset bytes as blobs [Fin]; copying entries between projects takes the assets along [Fin]
- Storage adapter: rename `LocalStorageAdapter` to `WebStorageAdapter`; `subscribe` options get a neutral hint (e.g. `storageClass: 'large'`) that the web adapter maps to IndexedDB and Electron ignores. Adapter methods receive the options; `saveOnce`/`loadOnce`/`clearOnce` take them as a parameter. Separate blob API (`saveBlob`/`loadBlob`/`deleteBlob`) for assets [Fin]
- `AssetCache` per open project: each asset is loaded only once (shared promise), all assets are preloaded in the background in batches without blocking, object URLs live until the project is closed (then revoked) [Fin]
  - Priority queue: loads already running are not changed, queued ones have a priority that can change. The assets of the open entry (and any asset the builder needs but doesn't have yet) move up, so they load in the next batch [Fin]
- Builder: cached images get their `src` right away (no flicker while typing); not yet loaded ones get a placeholder with `width`/`height`, so the size is already right, and their `src` is set once loaded. HTML export loads all assets first and embeds or copies them [Fin] (one HTML file: data URLs, ZIP: `assets/` folder, PDF: embedded)
- Embed properties as inline properties directly in front of the embed (like inline code): `{float=left width=200}![alt](assets/x.png)` [Fin]
  - The preview type comes from the target: asset -> `asset.previewType` if set, else `asset.mime`; URL -> file extension; otherwise the default type. `as=<type>` overrides it for one embed (e.g. `as=image` for a URL without extension, `as=card` to show an image only as a card) [Fin]
  - On import the detected preview type is shown and can be changed if it is wrong (dialog only when a file is no image) [Fin]; a changed type is stored as `asset.previewType` [Fin] (also changeable later [Fin])
  - Common properties for all types (layout of the preview box): `width`, `height`, `align`, `float`, `caption`, `display=block|inline` (default: an embed alone on its line is a block, otherwise inline). Each preview type registers its own properties in the registry (image: `fit`, `clip`; text: `lines`, `lang`); unknown ones are ignored [Fin]
  - Properties that don't fit the type (e.g. the target changed from image to text file) stay in the text without effect; the modal marks them and offers to remove them [Fin]
- Image properties:
  - `width` / `height` in px or %; `width`/`height` attributes always hold the aspect ratio, so the placeholder is right before loading [Fin]
  - Both set: `fit` decides how the box is kept, the aspect ratio is always kept (no stretching): `fit=contain` (default, the whole image is visible and scaled into the box) or `fit=cover` (the box is filled, the overflowing part is cut off) [Fin]
  - `align=left|center|right` (own block), `float=left|right` (text flows around), neither = inline in the text [Fin]
  - `caption="..."` -> `<figure>` + `<figcaption>` [Fin]
  - `clip=x,y,w,h` (each value px or %, e.g. `clip=10%,40,50%,200`): show only a part of the image; the clip counts as the image for size and aspect ratio. Wrapper with `overflow: hidden` (no `object-view-box`, it is Chromium only) [Fin]
  - Per-image values (`%` width, clip) as generated CSS rules in a blob stylesheet (CSP-conform), cached by content [Fin]
- Text / code assets get a syntax definition assigned (project languages or presets, same names as `lang=` of code blocks), stored in the asset's `meta`; preset from the file extension on import, changeable on import and later. Used by the excerpt and the fullscreen modal [Fin]
- Text / code properties: `lines=N` (length of the excerpt, default 4), `lang` (overrides the asset's syntax definition for one embed; for URLs the default comes from the extension) [Fin]
- Editor: syntax highlighting of embeds (`{props}![alt](target)`) and autocompletion (asset names after `](assets/`, properties of the embed's type in `{...}`) [Fin]
- Embeds as a new type in the structure edit modal (`StructureEditModal`): resolves the preview type like the builder and shows the common fields plus the fields of the type. Image: clip editor: `x`/`y`/`w`/`h` inputs above a preview of the whole image, draw / move / resize the clip rect on the image, inputs and rect stay in sync, px/% toggle, area outside the clip darkened [Fin]
- Asset manager (own modal; File menu, command, project settings, button in the embed form): list with search and unused files, rename (links follow), shown as + syntax definition, replace the file, delete, usages with jump to the entry [Fin]

### PRIORITY 4 — Diagrams [Fin]
- Code blocks with their own language (`diagram:<type>`) so they stay readable as text in other Markdown viewers [Fin]
- Settings via the `{...}` property system [Fin]
- `diagram:memory`: bar with colored sections (offset, length, group, text) and a legend [Fin]
- `diagram:sequence`: calls over time between participants, with labels [Fin]
- `diagram:flow`: boxes, arrows, labels and groups, automatic layout, `direction=down|right` [Fin]
- Colors through theme entries [Fin]

### PRIORITY 5 — Export [Fin]
- PDF export (page break per entry) [Fin]
- Multi-page static export (one HTML file per entry, e.g. for GitHub Pages) [Fin]
- Tags: mark content and entries with tag expressions (`<!-- tag: a && !b -->`) and filter exports and the preview by active tags [Fin]
- Export scope (whole project, without some tabs, one tab, one entry) and split (one file / per tab / per entry, several files as ZIP) for HTML and PDF [Fin]
- Export profiles saved in the project [Fin]

### PRIORITY 6 — Project Quality [Fin]
- Project check in the console: empty entries, missing files, broken links, unused anchors, tag problems [Fin]
- Tag overlay: toggle that highlights each tag section in the entry (in the tag's color), so you can see exactly where tags are used [Fin]
- Tag view: select active tags; entries in the left doc sidebar that are hidden with these tags are grayed out, and inside each entry the tag sections that don't match the current selection are grayed out too [Fin]
- Statistics: words per entry / tab, last changed [Fin]
- Git status for folder projects (mark changed files) [Fin]

### PRIORITY 7 — Unified UI [Fin]
- Unify the UI across all views, modals and editors (same controls, lists, spacing and behavior everywhere) [Fin]

### PRIORITY 8 — Markdown & Editor Extensions [Fin]
- Strikethrough `~~text~~` and marked text `==text==` [Fin]
- Quotes with several paragraphs, lists, tables, code blocks and nested quotes [Fin]
- Callout boxes `> [!NOTE]`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION` with colors in the theme [Fin]
- Automatic links for `http(s)://` addresses [Fin]
- Headings with six levels (`#####`, `######`), also in merged pages and `[toc]` [Fin]
- Markdown import: files and whole folders (e.g. a repository or Obsidian) with images and links [Fin]
- Collapsible sidebars in the doc editor and the language editor, reset of the layout [Fin]
- View menu with everything about how the app looks, each with a hotkey [Fin]
- Doc editor toolbar: at most two rows, the rest in a `⋯` menu [Fin]

### PRIORITY 9 — Spell Check

- Spell check in the doc editor (desktop app only, browsers offer no check of single words)
- Only normal text is checked: paragraphs, headings, lists, tables, quotes and the text of links. Code blocks, inline code, diagrams, addresses, `[[links]]`, `{...}` properties and comments are left out
- Uses the word check of Electron (`webFrame.isWordMisspelled()` / `getWordSuggestions()`) with the tokens of the editor highlighting, the underline is drawn by the editor. The built-in check of the text field can't leave out code
- Right click on a word: suggestions and "Add to dictionary"
- The languages of a project are set in the project settings and saved in the project, one or several (e.g. German + English for technical terms). A word is correct if one of them knows it. The spell check uses them directly, so it only has to be switched on or off
- Projects without languages use the selection in the preferences, also one or several and independent of the app language (default: app language + English)
- On macOS the system detects the language, so the languages of the project have no effect on the check there
- Can be switched on and off in the View menu, the preferences and with a hotkey (no default key), off by default
- Typing in long entries has to stay smooth

### PRIORITY 10 — Markdown Export

- Export as normal `.md` files that other programs can read (e.g. GitHub, Obsidian), the counterpart to the Markdown import
- New format in the export window next to HTML and PDF, with the same scope, tags and export profiles
- One file per entry in folders like the entry tree, as ZIP together with the used files in `assets/`
- `[[links]]` become normal relative links to the file and heading, embeds point to the exported files
- Tags are applied like in the other exports, the tag comments are removed
- Exporting and importing again should keep the entry tree, links and images
- Open: what happens to syntax only DocForge knows (`{...}` properties, `::: sections`, `[toc]`, diagrams, `n.` lists): keep, convert or remove
- Open: one single file for a whole tab or project as an option

### PRIORITY 11 — Markdown Syntax Conversion
Brings the Markdown of a project to the newest syntax when it changed between two versions, like the migrations of the JSON files. First use: `[toc]` -> `{{toc}}`.

#### Modal
- Opens when a project with an older syntax is opened and something in it would change, asks whether to convert it
- Shows what changes: every kind of change with the number of places, the affected entries and a before / after view
- Choices: convert, later, don't ask again for this version
- Can also be opened at any time from the Edit menu

#### Conversion
- Own version number for the Markdown syntax, saved in the project (`.dfproj` and folder projects). Projects without one have the syntax of 3.0
- One migration step per version in `renderer/migration/`, they run one after another up to the newest version
- Code blocks, inline code, comments and escaped characters are never changed
- A backup is made before, the whole conversion is one undo step
- Nothing is changed without asking. If the user declines, the old syntax keeps working and the version stays as it is
- Also for templates, imported projects and entries pasted from an older project

### PRIORITY 12 — Variables
- Values that are defined once per project and used everywhere with `{{name}}`, e.g. `{{version}}`
- Built-in variables like the name of the project
- Create, rename and delete them in the project settings, renaming changes all usages
- Suggestions while writing, unknown variables are marked and listed in the console
- Not replaced in code blocks and inline code
- `{{toc}}` is the new syntax of `[toc]`, with the same properties above it. The toolbar and the suggestions insert `{{toc}}`, `toc` can't be used as the name of a variable
- `[toc]` keeps working, existing projects can be converted with the syntax conversion (Priority 11)

### PRIORITY 13 — Building Blocks (Reusable Content)
- Write content once as a normal entry and show it in other entries with `![[slug]]`, like in Obsidian. A change of the entry changes it everywhere
- A link with an anchor shows only this section
- `{only=code}![[slug]]` shows only the code blocks
- Pass values: `{author="Anna" status=done}![[info-box]]`, the entry uses them with `{{author}}`. A missing value falls back to the variable of the project, otherwise the console reports it
- Header and footer for every page: an entry for each can be selected in the project settings, without any syntax. Single entries can turn them off in their settings. The headers and footers of the PDF pages stay separate
- Entries that are only a building block get no own page in the export
- Warnings for deleted targets, protection against entries that contain each other
- HTML, PDF and preview show the content in place

### PRIORITY 14 — Math Formulas
- Formulas in the text with `$...$` and as own block with a ` ```math ` code block, like on GitHub
- In the preview and in the HTML and PDF export, without loading anything from the internet
- Amounts like `$5` stay text

### PRIORITY 15 — Code Tabs
- `{tabs}` above a `:::` area: every code block in it is a tab, e.g. the same example in JavaScript and Python
- The selected language is taken over by all code tabs of the page
- PDF export: all tabs below each other

### PRIORITY 16 — Check External Links
- Check the web addresses of a project on request (never on its own) and list dead ones in the console
- A click takes you to the place, like the other problems
- Desktop app only, browsers block such requests

### PRIORITY 17 — Small HTML Tags
- `<kbd>` (keys), `<sub>` / `<sup>` (text below / above the line) and `<br>` (line break, e.g. in table cells) in the text, like on GitHub
- Only these tags and without attributes, every other HTML stays text
- Work in headings, lists, tables and quotes, but not in code
- `<kbd>` gets its look from the theme
- Highlighted in the editor, a tag without an end is marked

## Version 4.0

### PRIORITY 1 — Own Components
Own elements with their own logic (HTML, CSS, JS), e.g. a list with a sidebar that shows a text for every entry, or something that visualizes data. They are independent and don't extend existing elements.

#### Syntax
```md
{width=30%}
<x-infolist>

{title="build"}
<slot-item>
Builds the **project**.
</slot-item>

</x-infolist>
```
- The app adds the prefix `x-` / `slot-`, the name itself is free (letters, digits, `-`)
- With only one slot the content stands directly in the component, without content `<x-clock />` is enough
- Tags only count alone on their line, unknown names stay text and are listed in the console

#### Component
- Options: name, type and default value. They are passed with `{...}`, with suggestions and error checks while writing like the existing properties
- Slots: one or several, a slot can also be used several times. The Markdown in it arrives formatted, the component decides where it is shown
- Options and slots are defined in the UI and not in the code, so the app knows them without running it
- Can read the variables of the project (Version 3.0, Priority 12), but not change them
- Gets the CSS variables of the theme, so it fits every theme, also when the theme changes
- Events from outside: mouse position, keys, size. Keys only from the preview, never from the editor

#### Security
- Every component runs in its own `<iframe sandbox="allow-scripts">` inside of the preview, never with `allow-same-origin`: no access to the app, files, the project or the rest of the page
- No internet access (own CSP in the frame)
- Only fixed messages between the frame and the page (options, slots, variables, theme, events, height)
- Components of foreign projects only run after the user trusts the project. This is saved on the computer and not in the project

#### To solve
- Links, search, `[toc]` and jumps to headings inside of slots
- Images in slots have to be passed into the frame
- Typing in the editor must not reload the frame, the component keeps its state
- Endless loops must not freeze the app
- Tooltips and menus end at the edge of the frame
- PDF export shows a still image

#### Steps
1. Options, theme variables and one slot, in the preview and the HTML export
2. Several slots, variables and events from outside
3. Own editor with a live preview, export and import as a file like themes
4. PDF export

### PRIORITY 2 — Command Line Export
- Export a project from the command line with a saved export profile, e.g. to build the documentation with every release
