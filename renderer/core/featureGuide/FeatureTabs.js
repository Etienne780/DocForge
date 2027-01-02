import projects from './tabs/Projects.js';
import docEditor from './tabs/DocEditor.js';
import formatting from './tabs/Formatting.js';
import blocks from './tabs/Blocks.js';
import diagrams from './tabs/Diagrams.js';
import files from './tabs/Files.js';
import entries from './tabs/Entries.js';
import tags from './tabs/Tags.js';
import appearance from './tabs/Appearance.js';
import languageEditor from './tabs/LanguageEditor.js';
import styleEditor from './tabs/StyleEditor.js';
import regexEditor from './tabs/RegexEditor.js';
import exportTab from './tabs/Export.js';
import app from './tabs/App.js';
import shortcuts from './tabs/Shortcuts.js';

/**
 * Chapters of the feature guide (Help -> All features, FeatureGuideModal.js). Every feature of the app has
 * an entry here: a new feature needs one too.
 *
 * An entry teaches its feature to someone who doesn't know it: what it is, when to use it, how to do it step by
 * step (with the names from the UI) and a real example with its result.
 *
 * content: one Markdown text per paragraph, several lines (table, list, code block) as an array. Besides the normal syntax:
 *   {{key:Format:bold}}      current key of a shortcut (its name in InitHotkeys.js)
 *   {{example}}              `example` of the entry: its source and the result
 *   {{props:table}}          properties with values and description, from the code (also several: {{props:col,row,cell}},
 *                            {{props:diagram}} the common ones of all diagrams, {{props:diagram:flow}} the ones of a type)
 *   {{settings}} {{languages}} {{docThemes}} {{shortcuts:docEditor}}   lists from the app
 *   [Text](#entry-id)        link to another entry
 *   ![Text](features/a.png)  image in featureGuide/images/ (png, webp, svg), anywhere in the text, also with {width=… caption=…}.
 *                            With a.de.png next to it, that one is used in German.
 *
 * @typedef {Object} FeatureEntry
 * @property {string} id - unique in all chapters
 * @property {{ en: string, de: string }} title
 * @property {{ en: (string|string[])[], de: (string|string[])[] }} content
 * @property {string[]|{ en: string[], de: string[] }} [example] - lines
 * @property {{ en: string, de: string }} keywords - comma list of other words for it, the search always looks in all languages
 *
 * @typedef {{ id: string, title: { en: string, de: string }, entries: FeatureEntry[] }} FeatureTab
 *
 * @type {FeatureTab[]}
 */
export const FEATURE_TABS = [
  projects,
  docEditor,
  formatting,
  blocks,
  diagrams,
  files,
  entries,
  tags,
  appearance,
  languageEditor,
  styleEditor,
  regexEditor,
  exportTab,
  app,
  shortcuts,
];
