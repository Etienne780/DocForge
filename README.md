# DocForge

A desktop app for writing and organizing project documentation, for Windows, macOS and Linux.

Write your documentation in Markdown, organize it into tabs, pages and folders, style it with your own themes and export it as a standalone HTML site or as PDF.

![The doc editor with the page tree, the Markdown text and the live preview](assets/screenshots/doc-editor.png)

## Features

- **Document editor** with a live preview, suggestions while writing and a page tree with tabs and folders
- **Extended Markdown**: tables, code blocks, collapsible sections, folder trees, footnotes, embedded images and files
- **Diagrams** from plain text, e.g. flowcharts, sequence diagrams, Gantt charts and charts, also with a visual editor
- **Tags** to build different versions of a documentation from one project, e.g. internal and public
- **Export** as a responsive HTML site with navigation and search, or as PDF
- **Themes** for colors, fonts, spacing and layout of your documents, with a theme editor
- **Syntax highlighting** for over 40 languages, and an editor to create your own
- **Project check** that finds broken links, missing files and other problems while you write
- **Files or folders**: save a project as a single file, or as a folder of Markdown files that works well with Git
- **Undo, backups and recovery** after a crash

### Project hub

Start from a template or continue with a recent project. The example project shows what DocForge can do.

![The project hub with templates and recent projects](assets/screenshots/project-hub.png)

### Appearance manager

Manage the doc themes, languages and highlight styles of a project, and create your own.

![The appearance manager with doc themes and languages](assets/screenshots/appearance-manager.png)

## Download

Download the latest version for Windows, macOS or Linux from the [Releases](https://github.com/Etienne780/DocForge/releases) page. The installed app updates automatically on Windows and Linux. On macOS, new versions have to be downloaded manually.

## Development

Requires [Node.js](https://nodejs.org/) (version 22 is used in CI).

```bash
npm install
npm run dev
```

| Script | Description |
|---|---|
| `npm run dev` | Runs the Vite dev server and Electron in development mode |
| `npm run build` | Builds the renderer for production (`renderer/dist`) |
| `npm run start` | Runs Electron with the production build |
| `npm run dist` | Packages the app with electron-builder (`dist:win`, `dist:mac`, `dist:linux` for a single platform) |
| `npm run clean` | Removes the build output |

Further documentation:

- [DEV_REFERENCE.md](DEV_REFERENCE.md): architecture, state, events, APIs and the release process
- [FILE_FORMATS.md](FILE_FORMATS.md): every file format DocForge reads and writes
- [CHANGELOG.md](CHANGELOG.md): changes per version
- [ROADMAP.md](ROADMAP.md): planned features

## License

[MIT](LICENSE) © 2026 Brot780
