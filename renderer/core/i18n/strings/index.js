import common from './Common.js';
import preferences from './Preferences.js';
import titlebar from './Titlebar.js';
import appTheme from './AppTheme.js';
import hotkeys from './Hotkeys.js';
import backup from './Backup.js';
import projectModals from './ProjectModals.js';
import appModals from './AppModals.js';
import exportModals from './ExportModals.js';
import importModals from './ImportModals.js';
import hub from './Hub.js';
import editor from './Editor.js';
import find from './Find.js';
import structure from './Structure.js';
import editorTools from './EditorTools.js';
import sidebar from './Sidebar.js';
import links from './Links.js';
import appearance from './Appearance.js';
import themeEditor from './ThemeEditor.js';
import languageEditor from './LanguageEditor.js';
import languageStyleEditor from './LanguageStyleEditor.js';
import regexGlossary from './RegexGlossary.js';
import data from './Data.js';
import commands from './Commands.js';
import tutorial from './Tutorial.js';
import tags from './Tags.js';
import diagrams from './Diagrams.js';
import diagramEditor from './DiagramEditor.js';
import consoleTexts from './Console.js';
import features from './Features.js';

/**
 * All texts of the app UI. One file per area, the file name is the first part of the key
 * ('preferences.title' is `title` in Preferences.js). Format: see core/i18n/I18n.js
 */
export const strings = {
  common,
  preferences,
  titlebar,
  appTheme,
  hotkeys,
  backup,
  projectModals,
  appModals,
  exportModals,
  importModals,
  hub,
  editor,
  find,
  structure,
  editorTools,
  sidebar,
  links,
  appearance,
  themeEditor,
  languageEditor,
  languageStyleEditor,
  regexGlossary,
  data,
  commands,
  tutorial,
  tags,
  diagrams,
  diagramEditor,
  console: consoleTexts,
  features,
};
