import {
  FILE_EXTENSION_PROJECT,
  FILE_EXTENSION_PROJECT_CONFIG,
  FILE_EXTENSION_SYNTAXDEFINITION,
  FILE_EXTENSION_DOCTHEME,
  SYNTAX_DEFINITION_SCHEMA_VERSION,
  THEME_SCHEMA_VERSION,
  PROJECT_THEMES_DIR,
  PROJECT_LANGUAGES_DIR,
  PROJECT_TABS_DIR,
  RECENT_PROJECT_SOURCE_TYPE_FILE,
  RECENT_PROJECT_SOURCE_TYPE_FOLDER,
  FORMAT_GUIDE_FILE,
  PROJECT_EXPORTS_FILE,
  PROJECT_ASSETS_DIR,
} from '@core/AppMeta.js'
import { wrapEntity, isEnvelope } from '@core/Envelope.js';
import { uniqueSlug } from '@core/DocumentManager.js';
import { generateNodeId } from '@data/ProjectManager.js';
import { normalizeLineEndings } from '@common/Common.js';
import { isGeneratedFormatGuide } from '@common/FormatGuideBuilder.js';
import { toFolderAssetLinks, fromFolderAssetLinks } from '@data/AssetManager.js';

import { DocumentIOAdapter } from './DocumentIOAdapter.js';
import { t } from '@core/i18n/I18n.js';

const PROJECT_EXT_NO_DOT = FILE_EXTENSION_PROJECT.replace(/\./g, "");
const CONFIG_FILE = FILE_EXTENSION_PROJECT_CONFIG;
const THEMES_DIR = PROJECT_THEMES_DIR;
const LANGUAGES_DIR = PROJECT_LANGUAGES_DIR;
const TABS_DIR = PROJECT_TABS_DIR;
const LANG_EXT = FILE_EXTENSION_SYNTAXDEFINITION;
const THEME_EXT = FILE_EXTENSION_DOCTHEME;
const ASSETS_DIR = PROJECT_ASSETS_DIR;

// See @core/AppMeta.js for the full on-disk layout of a 'folder' project.
export class ElectronDocumentIOAdapter extends DocumentIOAdapter {
  supportsLiveSave() { 
    return true;
  }
  supportsFolders()  { 
    return true;
  }

  async open(kind) {
    const result = await window.electronAPI.openDialog({
      type: kind,
      filters: kind === RECENT_PROJECT_SOURCE_TYPE_FILE ? [{ name: t('data.document.fileFilter'), extensions: [PROJECT_EXT_NO_DOT] }] : undefined,
    });
    if (result.canceled || !result.filePaths.length) 
        return null;

    const path = result.filePaths[0];
    const data = await this.read(path, kind);
    return { ref: path, kind, data };
  }

  async read(ref, kind, options = {}) {
    if (kind === RECENT_PROJECT_SOURCE_TYPE_FOLDER)
      return this._readFolder(ref, options);

    const result = await window.electronAPI.readBinaryFile(ref);
    return result.ok ? result.data : null;
  }

  async write(ref, kind, data, { assetFiles = [] } = {}) {
    return kind === RECENT_PROJECT_SOURCE_TYPE_FOLDER 
        ? this._writeFolder(ref, data, assetFiles) 
        : (await window.electronAPI.writeBinaryFile(ref, data)).ok;
  }

  async readAsset(folderPath, name) {
    const assetsDirPath = await window.electronAPI.joinPath(folderPath, ASSETS_DIR);
    const filePath = await window.electronAPI.joinPath(assetsDirPath, name);
    const result = await window.electronAPI.readBinaryFile(filePath);
    return result.ok ? new Blob([result.data]) : null;
  }

  async pickSaveTarget(kind, suggestedName) {
    if (kind === RECENT_PROJECT_SOURCE_TYPE_FOLDER) {
      const result = await window.electronAPI.openDialog({ type: RECENT_PROJECT_SOURCE_TYPE_FOLDER, promptToCreate: true, defaultPath: suggestedName });
      if (result.canceled || !result.filePaths.length) 
        return null;
      
      const folderPath = await window.electronAPI.joinPath(result.filePaths[0], suggestedName);
      await window.electronAPI.mkdir(folderPath);
      return folderPath;
    }

    const result = await window.electronAPI.saveDialog({
      defaultPath: `${suggestedName}.dfproj`,
      filters: [{ name: t('data.document.fileFilter'), extensions: [PROJECT_EXT_NO_DOT] }],
    });
    return result.canceled ? null : result.filePath;
  }

  // ─── Folder read ────────────────────────────────────────────────────────
  //
  // Returns a JSON string shaped like:
  //   {
  //     project: { name, settings, tabs: [{ id, name, folderName, nodes: [{id,name,fileName,children}] }] },
  //     themes:    [wrapEntity('theme', ...), ...],     (as stored, migrated by migrateProject)
  //     languages: [wrapEntity('language', ...), ...],
  //     __nodeContents: { [folderName]: { [fileName]: { name, content, id, updatedAt } } }
  //     __assetFiles: [name, ...]   (files in assets/, read lazily by AssetManager)
  //     __unreadableFiles: [path, ...]   (skipped, e.g. invalid JSON after a Git conflict)
  //   }
  //
  // A project can have several user-created themes - which one is active is
  // tracked in project.settings (currentThemeId/isThemePreset), part of the
  // config file, not here.
  //
  // `project.tabs` here is only the hierarchy/names known from the config file -
  // it is reconciled against what's actually on disk under tabs/ (incl. unknown
  // tab folders and node files not referenced anywhere) by
  // DocumentManager._reconcileFolderProject.
  //
  // With `knownTabs` a missing or broken config is no error (`project` is null),
  // these tabs are used for the known names then.
  async _readFolder(folderPath, { knownTabs = null } = {}) {
    const configPath = await window.electronAPI.joinPath(folderPath, CONFIG_FILE);
    const configResult = await _readText(configPath);
    let config = null;
    try {
      if (!configResult.ok) 
        throw new Error(CONFIG_FILE + ' is missing or is inaccessible');
      config = JSON.parse(configResult.data);
    } catch (error) {
      if (!knownTabs)
        throw error;
    }

    const __unreadableFiles = [];
    const themes = await this._readThemes(folderPath, __unreadableFiles);
    const languages = await this._readLanguages(folderPath, __unreadableFiles);
    const tabs = (isEnvelope(config) ? config.data?.tabs : config?.tabs) ?? knownTabs ?? [];
    const __nodeContents = _useKnownCase(await this._readAllTabFolders(folderPath, __unreadableFiles), tabs);
    const exportProfiles = await this._readExportProfiles(folderPath, __unreadableFiles);
    const __assetFiles = await this._listAssetFiles(folderPath);

    return JSON.stringify({ project: config, themes, languages, exportProfiles, __nodeContents, __assetFiles, __unreadableFiles });
  }

  /** Names of the files in assets/ (no subfolders). */
  async _listAssetFiles(folderPath) {
    const assetsDirPath = await window.electronAPI.joinPath(folderPath, ASSETS_DIR);
    const dirResult = await window.electronAPI.readDir(assetsDirPath);
    if (!dirResult.ok)
      return [];
    return dirResult.entries.filter(entry => !entry.isDirectory && !_isSystemFile(entry.name)).map(entry => entry.name);
  }

  /** docforge.exports.json as stored (envelope), null if missing or unreadable. */
  async _readExportProfiles(folderPath, unreadable) {
    const filePath = await window.electronAPI.joinPath(folderPath, PROJECT_EXPORTS_FILE);
    const result = await _readText(filePath);
    if (!result.ok)
      return null;
    try {
      return JSON.parse(result.data);
    } catch {
      unreadable.push(PROJECT_EXPORTS_FILE);
      return null;
    }
  }

  /**
   * Reads every `*.dftheme` file under `themes/` - one project can have
   * several user-created themes (see @core/DocThemeManager.js), same pattern
   * as _readLanguages below. Filenames are purely cosmetic (human-readable
   * slug of the theme's name, see _writeThemes) - matching happens by the
   * `id` embedded in the file itself, so it doesn't matter what the file is
   * actually called on disk. Returned as stored (envelope): the version check
   * and the migration happen in DocumentManager / migrateProject.
   */
  async _readThemes(folderPath, unreadable) {
    const themesDirPath = await window.electronAPI.joinPath(folderPath, THEMES_DIR);
    const dirResult = await window.electronAPI.readDir(themesDirPath);
    if (!dirResult.ok) 
        return [];

    const themes = [];
    for (const entry of dirResult.entries) {
      if (entry.isDirectory || !entry.name.endsWith(THEME_EXT)) 
          continue;

      const filePath = await window.electronAPI.joinPath(themesDirPath, entry.name);
      const entity = _parseEntityFile(await _readText(filePath), 'theme');
      if (entity)
        themes.push(entity);
      else
        unreadable.push(`${THEMES_DIR}/${entry.name}`);
    }
    return themes;
  }

  /**
   * Same as _readThemes - filename is cosmetic, matching is by `id`.
   */
  async _readLanguages(folderPath, unreadable) {
    const languagesDirPath = await window.electronAPI.joinPath(folderPath, LANGUAGES_DIR);
    const dirResult = await window.electronAPI.readDir(languagesDirPath);
    if (!dirResult.ok) 
        return [];

    const languages = [];
    for (const entry of dirResult.entries) {
      if (entry.isDirectory || !entry.name.endsWith(LANG_EXT)) 
          continue;

      const filePath = await window.electronAPI.joinPath(languagesDirPath, entry.name);
      const entity = _parseEntityFile(await _readText(filePath), 'language');
      if (entity)
        languages.push(entity);
      else
        unreadable.push(`${LANGUAGES_DIR}/${entry.name}`);
    }
    return languages;
  }

  /**
   * Reads every tab folder present under `tabs/` and returns a flat
   * { [folderName]: { [fileName]: { name, content, id, updatedAt } } } map. `folderName`
   * is used as the tab name by the caller when it doesn't match any tab
   * already known from the config file - that's how a manually created
   * folder becomes a new tab.
   */
  async _readAllTabFolders(folderPath, unreadable) {
    const tabsDirPath = await window.electronAPI.joinPath(folderPath, TABS_DIR);
    const tabsDirResult = await window.electronAPI.readDir(tabsDirPath);
    if (!tabsDirResult.ok)
      return {};

    const nodeContents = {};

    for (const entry of tabsDirResult.entries) {
      if (!entry.isDirectory) 
        continue;

      const tabDirPath = await window.electronAPI.joinPath(tabsDirPath, entry.name);
      const dirResult = await window.electronAPI.readDir(tabDirPath);
      if (!dirResult.ok) {
        unreadable.push(`${TABS_DIR}/${entry.name}`);
        continue;
      }

      const tabNodeContents = {};
      for (const fileEntry of dirResult.entries) {
        if (fileEntry.isDirectory || !fileEntry.name.endsWith('.md'))
          continue;

        const filePath = await window.electronAPI.joinPath(tabDirPath, fileEntry.name);
        const fileResult = await _readText(filePath);
        if (!fileResult.ok) {
          unreadable.push(`${TABS_DIR}/${entry.name}/${fileEntry.name}`);
          continue;
        }

        const fileName = fileEntry.name.replace(/\.md$/, '');
        const { frontmatter, content } = _splitFrontmatter(normalizeLineEndings(fileResult.data));
        const id = frontmatter.id || generateNodeId();
        const name = frontmatter.name || fileName;
        tabNodeContents[fileName] = { name, content: fromFolderAssetLinks(content), id, updatedAt: frontmatter.updatedAt ?? null };
      }

      nodeContents[entry.name] = tabNodeContents;
    }

    return nodeContents;
  }

  // ─── Folder write ───────────────────────────────────────────────────────

  async _writeFolder(folderPath, jsonString, assetFiles = []) {
    const { project, themes, languages, exportProfiles, __nodeContents, __deletedTabFolders, __deletedNodeFiles, __formatGuide, __assetNames, __unreadNodes = {} } = JSON.parse(jsonString);
    // '<folder>/<file>' of entries that couldn't be read when loading: never written, moved or deleted
    const keptFiles = new Set(Object.values(__unreadNodes));

    await window.electronAPI.mkdir(folderPath);

    const configPath = await window.electronAPI.joinPath(folderPath, CONFIG_FILE);
    let allOk = (await window.electronAPI.writeFile(configPath, JSON.stringify(project, null, 2))).ok;

    allOk = await this._writeThemes(folderPath, themes ?? []) && allOk;
    allOk = await this._writeLanguages(folderPath, languages ?? []) && allOk;
    // Explicit deletes run before the regular write/orphan-diff below, so a
    // tab/node that got renamed to reuse a just-deleted name still ends up
    // correct: the old content is removed first, then the new content for
    // that name is (re)written fresh by _writeTabFolders.
    allOk = await this._deleteExplicit(folderPath, __deletedTabFolders ?? [], __deletedNodeFiles ?? [], keptFiles) && allOk;

    const tabs = (isEnvelope(project) ? project.data?.tabs : project.tabs) ?? [];
    allOk = await this._writeTabFolders(folderPath, tabs, __nodeContents ?? {}, __unreadNodes) && allOk;
    allOk = await this._writeFormatGuide(folderPath, __formatGuide ?? null) && allOk;
    allOk = await this._writeExportProfiles(folderPath, exportProfiles ?? null) && allOk;
    allOk = await this._writeAssets(folderPath, assetFiles, __assetNames ?? []) && allOk;

    return allOk;
  }

  /**
   * Writes the given asset files to assets/ and removes the files there that are
   * no asset of the project anymore (the save absorbed new files on disk before).
   * @param {string} folderPath
   * @param {{ name: string, blob: Blob }[]} assetFiles - only the ones not on disk yet
   * @param {string[]} assetNames - every asset of the project
   * @returns {Promise<boolean>}
   */
  async _writeAssets(folderPath, assetFiles, assetNames) {
    const assetsDirPath = await window.electronAPI.joinPath(folderPath, ASSETS_DIR);
    let allOk = true;

    for (const { name, blob } of assetFiles) {
      const filePath = await window.electronAPI.joinPath(assetsDirPath, name);
      const data = new Uint8Array(await blob.arrayBuffer());
      allOk = (await window.electronAPI.writeBinaryFile(filePath, data)).ok && allOk;
    }

    const current = new Set(assetNames.map(name => name.toLowerCase()));
    const dirResult = await window.electronAPI.readDir(assetsDirPath);
    if (!dirResult.ok)
      return allOk;

    for (const entry of dirResult.entries) {
      if (entry.isDirectory || _isSystemFile(entry.name) || current.has(entry.name.toLowerCase()))
        continue;
      const filePath = await window.electronAPI.joinPath(assetsDirPath, entry.name);
      allOk = (await window.electronAPI.removePath(filePath)).ok && allOk;
    }
    return allOk;
  }

  /** docforge.exports.json; not created for a project that never had profiles. */
  async _writeExportProfiles(folderPath, file) {
    if (!file)
      return true;
    const filePath = await window.electronAPI.joinPath(folderPath, PROJECT_EXPORTS_FILE);
    if (!file.data?.profiles?.length) {
      // a broken file stays, its profiles could not be loaded
      const existing = await _readText(filePath);
      if (!existing.ok || !_isJson(existing.data))
        return true;
    }
    return (await window.electronAPI.writeFile(filePath, JSON.stringify(file, null, 2))).ok;
  }

  /**
   * @brief Writes the generated format guide next to the config, or removes
   * it when the guide is disabled. Only a file that starts with
   * FORMAT_GUIDE_MARKER is removed, so a hand-written file is never touched.
   *
   * @param {string} folderPath
   * @param {string|null} guide - markdown, null = disabled
   * @returns {Promise<boolean>}
   */
  async _writeFormatGuide(folderPath, guide) {
    const guidePath = await window.electronAPI.joinPath(folderPath, FORMAT_GUIDE_FILE);

    if (guide !== null)
      return (await window.electronAPI.writeFile(guidePath, guide)).ok;

    const existing = await window.electronAPI.readFile(guidePath);
    if (!existing.ok || !isGeneratedFormatGuide(existing.data))
      return true;

    return (await window.electronAPI.removePath(guidePath)).ok;
  }

  /**
   * @brief Explicitly deletes tab folders/node files that DocumentManager
   * tracked as removed (project.session.deletedTabIds/deletedNodeIds), in
   * addition to the regular orphan-diff cleanup in _writeTabFolders.
   *
   * This exists because a tab/node's folderName/fileName is only known for
   * certain at the moment it's deleted (it's recomputed from `name` on every
   * save) - tracking it explicitly at delete time is more robust than only
   * ever relying on "not present in the current tabs list" at the next save.
   *
   * @param {string} folderPath
   * @param {string[]} deletedTabFolders - tab folder names to remove entirely.
   * @param {{tabFolderName: string, fileName: string}[]} deletedNodeFiles
   * @param {Set<string>} keptFiles
   * @returns {Promise<boolean>}
   */
  async _deleteExplicit(folderPath, deletedTabFolders, deletedNodeFiles, keptFiles) {
    const tabsDirPath = await window.electronAPI.joinPath(folderPath, TABS_DIR);
    let allOk = true;
  
    for (const folderName of deletedTabFolders) {
      if (!folderName)
        continue;
      allOk = await this._removeTabFolder(tabsDirPath, folderName, keptFiles) && allOk;
    }
  
    for (const entry of deletedNodeFiles) {
      const { tabFolderName, fileName } = entry ?? {};
      if (!tabFolderName || !fileName || keptFiles.has(`${tabFolderName}/${fileName}`.toLowerCase()))
        continue;
      const tabDirPath = await window.electronAPI.joinPath(tabsDirPath, tabFolderName);
      const filePath = await window.electronAPI.joinPath(tabDirPath, `${fileName}.md`);
      allOk = (await window.electronAPI.removePath(filePath)).ok && allOk;
    }
  
    return allOk;
  }

  /**
   * Writes one `*.dftheme` file per theme, named after a filesystem-safe,
   * de-duplicated slug of the theme's *name* (e.g. "Solarized Dark.dftheme")
   * instead of its id - so the themes/ folder is actually readable when
   * browsed or diffed directly. Renaming a theme in the app therefore
   * renames its file on the next save too; the old file is removed by the
   * orphan cleanup below since its slug is no longer "current".
   */
  async _writeThemes(folderPath, themes) {
    const themeDirPath = await window.electronAPI.joinPath(folderPath, THEMES_DIR);
    const usedNames = new Set();
    const currentFileNames = new Set();

    let allOk = true;
    if (themes.length) {
      await window.electronAPI.mkdir(themeDirPath);
      for (const theme of themes) {
        const fileName = uniqueSlug(theme.name, usedNames);
        currentFileNames.add(fileName);
        const themePath = await window.electronAPI.joinPath(themeDirPath, `${fileName}${THEME_EXT}`);
        const written = (await window.electronAPI.writeFile(themePath, JSON.stringify(wrapEntity('theme', THEME_SCHEMA_VERSION, theme), null, 2))).ok;
        allOk = allOk && written;
      }
    }

    allOk = await this._removeOrphanedFiles(themeDirPath, currentFileNames, THEME_EXT) && allOk;
    return allOk;
  }

  /**
   * Same naming scheme as _writeThemes, keyed off the language's name
   * (e.g. "Python.dflang") instead of its id.
   */
  async _writeLanguages(folderPath, languages) {
    const languagesDirPath = await window.electronAPI.joinPath(folderPath, LANGUAGES_DIR);
    const usedNames = new Set();
    const currentFileNames = new Set();

    let allOk = true;
    if (languages.length) {
      await window.electronAPI.mkdir(languagesDirPath);
      for (const lang of languages) {
        const fileName = uniqueSlug(lang.name, usedNames);
        currentFileNames.add(fileName);
        const langPath = await window.electronAPI.joinPath(languagesDirPath, `${fileName}${LANG_EXT}`);
        const written = (await window.electronAPI.writeFile(langPath, JSON.stringify(wrapEntity('language', SYNTAX_DEFINITION_SCHEMA_VERSION, lang), null, 2))).ok;
        allOk = allOk && written;
      }
    }

    // Remove language files that no longer belong to the project, same
    // reconcile-by-rewrite approach as node file cleanup below.
    allOk = await this._removeOrphanedFiles(languagesDirPath, currentFileNames, LANG_EXT) && allOk;
    return allOk;
  }

  async _writeTabFolders(folderPath, tabs, nodeContentsByTab, unreadNodes = {}) {
    const tabsDirPath = await window.electronAPI.joinPath(folderPath, TABS_DIR);
    await window.electronAPI.mkdir(tabsDirPath);

    let allOk = true;
    const currentFolderNames = new Set(tabs.map(tab => tab.folderName));
    const keptFiles = new Set(Object.values(unreadNodes));

    for (const tab of tabs) {
      const tabDirPath = await window.electronAPI.joinPath(tabsDirPath, tab.folderName);
      await window.electronAPI.mkdir(tabDirPath);

      const tabNodeContents = nodeContentsByTab[tab.folderName] ?? {};
      const currentFileNames = new Set(Object.keys(tabNodeContents));

      for (const [fileName, { name, content, id, updatedAt }] of Object.entries(tabNodeContents)) {
        if (id in unreadNodes)
          continue;
        const filePath = await window.electronAPI.joinPath(tabDirPath, `${fileName}.md`);
        const written = (await window.electronAPI.writeFile(filePath, _buildFrontmatter({ id, name, updatedAt }, toFolderAssetLinks(content)))).ok;
        allOk = allOk && written;
      }

      allOk = await this._removeOrphanedFiles(tabDirPath, currentFileNames, '.md', name => keptFiles.has(`${tab.folderName}/${name}`.toLowerCase())) && allOk;
    }

    allOk = await this._removeOrphanedTabFolders(tabsDirPath, currentFolderNames, keptFiles) && allOk;
    return allOk;
  }

  /**
   * @brief Deletes every file matching `extension` in `dirPath` whose fileName
   * (without extension) is not in `currentFileName`.
   *
   * A file whose name only differs in upper / lower case is the current one on
   * Windows / macOS (written under its old name): it is renamed instead.
   * A file that can't be read (e.g. invalid JSON after a Git conflict) stays: it
   * was never loaded, so it is no leftover of the project.
   *
   * Must run after the current files have already been written, so a file is
   * never deleted and re-created in the same pass. Missing/empty directories
   * are treated as "nothing to clean up" rather than an error.
   *
   * @param {string} dirPath
   * @param {Set<string>} currentFileNames
   * @param {string} extension - e.g. '.md', '.dflang' (with leading dot)
   * @param {(fileName: string) => boolean} [isKept] - files to leave alone
   * @returns {Promise<boolean>}
   */
  async _removeOrphanedFiles(dirPath, currentFileNames, extension, isKept = () => false) {
    const dirResult = await window.electronAPI.readDir(dirPath);
    if (!dirResult.ok) 
        return true;

    let allOk = true;
    const currentNames = new Set([...currentFileNames].map(name => name + extension));

    for (const entry of dirResult.entries) {
      if (entry.isDirectory || !entry.name.endsWith(extension)) 
          continue;

      if (currentNames.has(entry.name) || isKept(entry.name.slice(0, -extension.length))) 
          continue;

      if (await this._fixNameCase(dirPath, entry.name, currentNames, dirResult.entries))
          continue;

      const filePath = await window.electronAPI.joinPath(dirPath, entry.name);
      const file = await _readText(filePath);
      if (!file.ok || (extension !== '.md' && !_parseEntityFile(file)))
          continue;

      const removed = (await window.electronAPI.removePath(filePath)).ok;
      allOk = allOk && removed;
    }

    return allOk;
  }

  /**
   * Renames an entry that is a current one with another upper / lower case.
   * A failed rename is no error: the folder read ignores the case (_useKnownCase).
   * @returns {Promise<boolean>} true if it is a current one, it must not be deleted
   */
  async _fixNameCase(dirPath, name, currentNames, entries) {
    const current = [...currentNames].find(item => item.toLowerCase() === name.toLowerCase());
    // Linux: both exist, this one is the old one
    if (!current || entries.some(entry => entry.name === current))
      return false;

    const oldPath = await window.electronAPI.joinPath(dirPath, name);
    const newPath = await window.electronAPI.joinPath(dirPath, current);
    const result = await window.electronAPI.renamePath(oldPath, newPath);
    if (!result.ok)
      console.warn(`[ElectronDocumentIOAdapter] renaming "${name}" to "${current}" failed:`, result.error);
    return true;
  }

  /**
   * @brief Deletes every subfolder of `tabsDirPath` whose name is not in `currentTabNames`
   * (see _removeOrphanedFiles for names with another upper / lower case).
   *
   * @param {string} tabsDirPath
   * @param {Set<string>} currentTabNames
   * @param {Set<string>} keptFiles
   * @returns {Promise<boolean>}
   */
  async _removeOrphanedTabFolders(tabsDirPath, currentTabNames, keptFiles) {
    const dirResult = await window.electronAPI.readDir(tabsDirPath);
    if (!dirResult.ok) 
      return true;

    let allOk = true;

    for (const entry of dirResult.entries) {
      if (!entry.isDirectory) 
        continue;

      if (currentTabNames.has(entry.name)) 
        continue;

      if (await this._fixNameCase(tabsDirPath, entry.name, currentTabNames, dirResult.entries))
        continue;

      allOk = await this._removeTabFolder(tabsDirPath, entry.name, keptFiles) && allOk;
    }

    return allOk;
  }

  /**
   * Deletes a tab folder. With kept files in it only the other files go.
   * @param {string} tabsDirPath
   * @param {string} folderName
   * @param {Set<string>} keptFiles
   * @returns {Promise<boolean>}
   */
  async _removeTabFolder(tabsDirPath, folderName, keptFiles) {
    const tabDirPath = await window.electronAPI.joinPath(tabsDirPath, folderName);
    if (![...keptFiles].some(path => path.startsWith(`${folderName.toLowerCase()}/`)))
      return (await window.electronAPI.removePath(tabDirPath, { recursive: true })).ok;
    return this._removeOrphanedFiles(tabDirPath, new Set(), '.md', name => keptFiles.has(`${folderName}/${name}`.toLowerCase()));
  }
}

/**
 * Folder and file names from disk in the upper / lower case of the config: Windows, macOS and
 * Git can keep the old one after a rename.
 * @param {Object} nodeContents - { [folderName]: { [fileName]: file } }
 * @param {Object[]} tabs - of the config
 * @returns {Object} same shape
 */
function _useKnownCase(nodeContents, tabs) {
  const rename = (contents, knownNames) => {
    const known = new Map(knownNames.filter(name => !(name in contents)).map(name => [name.toLowerCase(), name]));
    return Object.fromEntries(Object.entries(contents).map(([name, value]) =>
      [knownNames.includes(name) ? name : known.get(name.toLowerCase()) ?? name, value]));
  };
  const fileNames = nodes => (nodes ?? []).flatMap(node => [node.fileName ?? node.name, ...fileNames(node.children)]).filter(Boolean);

  const result = rename(nodeContents, tabs.map(tab => tab.folderName ?? tab.name).filter(Boolean));
  for (const tab of tabs) {
    const folder = tab.folderName ?? tab.name;
    if (result[folder])
      result[folder] = rename(result[folder], fileNames(tab.nodes));
  }
  return result;
}

/** Files the OS puts into folders (.DS_Store, Thumbs.db, ...), never assets. */
function _isSystemFile(name) {
  return name.startsWith('.') || /^(thumbs\.db|desktop\.ini)$/i.test(name);
}

/** readFile without the BOM some editors write, it breaks JSON and frontmatter. */
async function _readText(filePath) {
  const result = await window.electronAPI.readFile(filePath);
  return result.ok ? { ...result, data: result.data.replace(/^\uFEFF/, '') } : result;
}

function _isJson(text) {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {{ ok: boolean, data?: string }} file - from _readText
 * @param {string} kind
 * @returns {Object|null} the envelope of a theme/language file, null if unreadable
 */
function _parseEntityFile(file, kind) {
  return file.ok && _isJson(file.data) ? _asEnvelope(JSON.parse(file.data), kind) : null;
}

/**
 * A theme/language file as stored. Files without an envelope (version 0) get one,
 * so migrateProject runs all their steps.
 * @param {*} raw - parsed file content
 * @param {string} kind
 * @returns {Object|null} null for content that is no object
 */
function _asEnvelope(raw, kind) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    return null;
  return isEnvelope(raw) ? raw : wrapEntity(kind, 0, raw);
}

// ─── Node file frontmatter helpers ─────────────────────────────────────────
//
// Node files store `id` and `name` in a small YAML-ish frontmatter block so
// a node's identity/display name survives even when it isn't referenced by
// the config file's node tree (see the orphan-node handling in
// DocumentManager._reconcileFolderProject). `updatedAt` (last change of the content,
// ISO time) is left out while it is unknown.

function _buildFrontmatter({ id, name, updatedAt }, content) {
  const changed = updatedAt ? `\nupdatedAt: ${new Date(updatedAt).toISOString()}` : '';
  return `---\nid: ${id}\nname: ${_escapeFrontmatterValue(name)}${changed}\n---\n\n${content}`;
}

function _escapeFrontmatterValue(value) {
  return normalizeLineEndings(value).replace(/\n/g, ' ');
}

// Expects LF line endings (see _readAllTabFolders).
function _splitFrontmatter(raw) {
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(raw);
  if (!match)
    return { frontmatter: {}, content: raw };

  const frontmatter = {};
  for (const line of match[1].split('\n')) {
    const separatorIndex = line.indexOf(':');
    if (separatorIndex === -1) 
      continue;

    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim();
    if (key) 
      frontmatter[key] = value;
  }

  return { frontmatter, content: match[2].replace(/^\n/, '') };
}