import {
  createProject,
  createDefaultTab,
  createProjectSettings,
  createFormatGuideSettings,
  createProjectSession,
  createNode
} from '@data/ProjectManager.js';
import { normalizeNodeType, normalizeNodeMergeMode, normalizeNodeUpdatedAt } from '@data/NodeTypes.js';
import { normalizeNodeTagFields, normalizeTagList } from '@data/TagManager.js';
import { removeUnknownProperties, normalizeLineEndings, normalizeTabSize, DEFAULT_TAB_SIZE } from '@common/Common.js';
import { migrateTheme } from './ThemeMigration.js';
import { migrateSyntaxDefinition } from './SyntaxDefinitionMigration.js';
import { migrateHighlightStyle } from './LanguageStyleMigration.js';
import { migrateExportProfile } from './ExportProfileMigration.js';
import { normalizeAssetList } from '@data/AssetManager.js';
import { THEME_SCHEMA_VERSION, SYNTAX_DEFINITION_SCHEMA_VERSION, LANGUAGE_STYLE_SCHEMA_VERSION, EXPORT_PROFILE_SCHEMA_VERSION } from '@core/AppMeta.js';
import { wrapEntity, isEnvelope, unwrapNestedEntity } from '@core/Envelope.js';

/**
 * Wraps the entries of a nested list that are still stored without an envelope.
 * @param {Array|undefined} list
 * @param {string} kind
 * @param {number} version - schema version the entries without envelope have
 * @returns {Array|undefined}
 */
function _wrapLegacyEntries(list, kind, version) {
  if (!Array.isArray(list))
    return list;
  return list.map(entry => isEnvelope(entry) ? entry : wrapEntity(kind, version, entry));
}

const migrationSteps = {
  2: (oldProject) => {
    if (!oldProject || !oldProject.project)
      return oldProject;

    let project = oldProject.project;
    const theme = oldProject?.theme;

    if (theme) {
      const migratedTheme = migrateTheme(theme, 0);
      project = {
        ...project,
        themes: [migratedTheme],
        settings: {
          isThemePreset: false,
          currentThemeId: migratedTheme.id,
        },
      };
    }

    return project;
  },
  // nodes got a type (page | folder | merged); existing nodes become pages.
  // projects got reference links (project.links).
  // Folder projects carry no storageVersion and run every step on each load,
  // so existing values must be kept.
  3: (project) => {
    const toPage = (node) => ({
      ...node,
      type: node?.type ?? 'page',
      children: Array.isArray(node?.children) ? node.children.map(toPage) : [],
    });

    return {
      ...project,
      links: Array.isArray(project?.links) ? project.links : [],
      tabs: Array.isArray(project?.tabs)
        ? project.tabs.map(tab => ({ ...tab, nodes: Array.isArray(tab.nodes) ? tab.nodes.map(toPage) : [] }))
        : project?.tabs,
    };
  },
  // settings got the generated format guide (settings.formatGuide), off by default,
  // and the tab size (settings.tabSize). Existing projects keep the old tab
  // behaviour (2), not the preferences value for new projects.
  // Runs on every folder project load, so existing values must be kept.
  4: (project) => {
    const formatGuide = project?.settings?.formatGuide;
    return {
      ...project,
      settings: {
        ...project?.settings,
        formatGuide: {
          ...createFormatGuideSettings(),
          ...(formatGuide && typeof formatGuide === 'object' ? formatGuide : {}),
        },
        tabSize: normalizeTabSize(project?.settings?.tabSize ?? DEFAULT_TAB_SIZE),
      },
    };
  },
  // themes, languages and languagesStyles are stored in their own envelope
  // (wrapEntity), so their own migrations run inside a project file too.
  // Entries without one have the schema that was current up to project schema 4.
  // Folder projects bring their themes/languages from their own files (already wrapped).
  // Tags (settings.tags, node tag fields) and exportProfiles: defaults come from migrateProject / migrateNode.
  // Assets (project.assets, see @data/AssetManager.js): the list comes from migrateProject.
  5: (project) => ({
    ...project,
    themes:          _wrapLegacyEntries(project?.themes, 'theme', 2),
    languages:       _wrapLegacyEntries(project?.languages, 'language', 1),
    languagesStyles: _wrapLegacyEntries(project?.languagesStyles, 'highlightStyle', 1),
  }),
  // next file format changes ...
};

export function migrateProject(raw, storedVersion = 0) {
  let project = raw ?? {};

  for (const version of Object.keys(migrationSteps).map(Number).sort((a, b) => a - b)) {
    if (storedVersion < version) {
      project = migrationSteps[version](project);
    }
  }

  const defaultProject = createProject('unknown');

  const tmp = {
    ...defaultProject,
    ...project,
    settings: _migrateSettings(project.settings),
    session: createProjectSession(), // Always new session data
    tabs: Array.isArray(project.tabs)
      ? project.tabs.map(migrateTab)
      : [createDefaultTab()],
    // nested entries run their own migration (entries without envelope are runtime data)
    themes: Array.isArray(project.themes)
      ? project.themes.map(entry => unwrapNestedEntity(entry, migrateTheme, THEME_SCHEMA_VERSION)).filter(Boolean)
      : defaultProject.themes,
    languages: Array.isArray(project.languages)
      ? project.languages.map(entry => unwrapNestedEntity(entry, migrateSyntaxDefinition, SYNTAX_DEFINITION_SCHEMA_VERSION)).filter(Boolean)
      : defaultProject.languages,
    languagesStyles: Array.isArray(project.languagesStyles)
      ? project.languagesStyles.map(entry => unwrapNestedEntity(entry, migrateHighlightStyle, LANGUAGE_STYLE_SCHEMA_VERSION)).filter(Boolean)
      : defaultProject.languagesStyles,
    exportProfiles: Array.isArray(project.exportProfiles)
      ? project.exportProfiles.map(entry => unwrapNestedEntity(entry, migrateExportProfile, EXPORT_PROFILE_SCHEMA_VERSION)).filter(Boolean)
      : defaultProject.exportProfiles,
    assets: normalizeAssetList(project.assets),
  };

  // removes old props or user added ones
  removeUnknownProperties(tmp, defaultProject);
  return tmp;
}

/** Settings with defaults, clean tag list. */
function _migrateSettings(settings) {
  const merged = { ...createProjectSettings(), ...settings };
  merged.tags = normalizeTagList(merged.tags);
  return merged;
}

/**
 * Migrates a single tab object to the current schema.
 *
 * The tab is merged with a default tab definition and its nodes
 * are recursively migrated to ensure schema consistency.
 *
 * Behavior:
 * - Missing fields are filled from defaultTab
 * - Nodes are migrated recursively via migrateNode
 * - Invalid or missing node arrays are replaced with an empty array
 *
 * @param {Object} tab - Raw tab data
 * @returns {Object} Migrated tab object
 */
export function migrateTab(tab) {
  const defaultTab = createDefaultTab();

  return {
    ...defaultTab,
    ...tab,
    nodes: Array.isArray(tab.nodes)
      ? tab.nodes.map(node => migrateNode(node))
      : []
  };
}

/**
 * Migrates a node recursively into the current internal node schema.
 *
 * Each node is merged with a default node template and its children
 * are recursively processed to ensure full tree consistency.
 *
 * Behavior:
 * - Missing fields are filled from defaultNode
 * - Children are recursively migrated via migrateNode
 * - Invalid or missing children arrays are replaced with an empty array
 *
 * @param {Object} node - Raw node data
 * @returns {Object} Migrated node object
 */
export function migrateNode(node) {
  const defaultNode = createNode('');

  return {
    ...defaultNode,
    ...node,
    content: normalizeLineEndings(node.content ?? defaultNode.content),
    type: normalizeNodeType(node.type),
    mergeDescendants: normalizeNodeMergeMode(node.mergeDescendants),
    ...normalizeNodeTagFields(node),
    updatedAt: normalizeNodeUpdatedAt(node.updatedAt),
    children: Array.isArray(node.children)
      ? node.children.map(child => migrateNode(child))
      : []
  };
}