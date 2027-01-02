import { eventBus } from './EventBus.js';
import { buildInfoModal } from './modal/InfoModal.js';
import { buildUpdateModal } from './modal/UpdateModal.js';
import { buildCreateProjectModal } from './modal/CreateProjectModal.js';
import { buildCreateTemplateModal } from './modal/CreateTemplateModal.js';
import { buildChangelogModal } from './modal/ChangelogModal.js';
import { buildFeatureGuideModal } from './modal/FeatureGuideModal.js';
import { buildBackupManagerModal } from './modal/BackupManagerModal.js';
import { buildProjectSettingsModal } from './modal/ProjectSettingsModal.js';
import { buildAssetManagerModal } from './modal/AssetManagerModal.js';
import { buildProjectStatisticsModal } from './modal/ProjectStatisticsModal.js';
import { buildExportProjectModal } from './modal/export/ExportProjectModal.js';
import { buildImportProjectModal } from './modal/import/ImportProjectModal.js';
import { buildExportDocThemeModal } from './modal/export/ExportDocThemeModal.js';
import { buildExportLanguageModal } from './modal/export/ExportLanguageModal.js';
import { buildExportLanguageStyleModal } from './modal/export/ExportLanguageStyleModal.js';
import { buildImportDocThemeModal } from './modal/import/ImportDocThemeModal.js';
import { buildImportLanguageModal } from './modal/import/ImportLanguageModal.js';
import { buildImportLanguageStyleModal } from './modal/import/ImportLanguageStyleModal.js';
import { buildImportAssetsModal } from './modal/import/ImportAssetsModal.js';
import { buildImportMarkdownModal } from './modal/import/ImportMarkdownModal.js';

/* 
  Call following events to open a specific modal:

  name | events | payload | html-id
  ---|---|---|---
  InfoModal | show:modal:info | {} | application-info-modal
  UpdateModal | show:modal:update | {} | application-update-modal
  CreateProjectModal | show:modal:createProject | {} | application-create_project-modal
  CreateTemplateModal | show:modal:createTemplate | { project? , recentProjectId? } | application-create_template-modal
  ChangelogModal | show:modal:changelog | {} | application-changelog-modal
  FeatureGuideModal | show:modal:features | {} | application-feature_guide-modal
  BackupModal | show:modal:backupManager | {} | application-backup_manager-modal
  ProjectSettingsModal | show:modal:projectSettings | { project } | application-project_settings-modal
  AssetManagerModal | show:modal:assetManager | { assetId?, onClose?({ leave }) } | application-asset_manager-modal
  ProjectStatisticsModal | show:modal:projectStatistics | {} | application-project_statistics-modal
  ExportProjectModal | show:modal:exportProject | { Project: Object } | application-export_project-modal
  ImportProjectModal | show:modal:importProject | { } | application-import_project-modal
  ExportDocThemeModal | show:modal:exportDocTheme | { project, themeId } | application-export_doc_theme-modal
  ExportLanguageModal | show:modal:exportLanguage | { project, langId } | application-export_language-modal
  ExportLanguageStyleModal | show:modal:exportLanguageStyle | { project, styleId } | application-export_language_style-modal
  ImportDocThemeModal | show:modal:importDocTheme | { projectId?, data?, filePath? } | application-import_doc_theme-modal
  ImportLanguageModal | show:modal:importLanguage | { projectId?, data?, filePath? } | application-import_language-modal
  ImportLanguageStyleModal | show:modal:importLanguageStyle | { projectId?, langId?, data?, filePath? } | application-import_language_style-modal
  ImportAssetsModal | show:modal:importAssets | { items, resolve } | application-import_assets-modal
  ImportMarkdownModal | show:modal:importMarkdown | { folder? | files? } | application-import_markdown-modal

*/

const _sharedModals = {
  info: null,
  update: null,
  createProject: null,
  createTemplate: null,
  changelog: null,
  features: null,
  backupManager: null,
  projectSettings: null,
  assetManager: null,
  projectStatistics: null,
  exportProject: null,
  importProject: null,
  exportDocTheme: null,
  exportLanguage: null,
  exportLanguageStyle: null,
  importDocTheme: null,
  importLanguage: null,
  importLanguageStyle: null,
  importAssets: null,
  importMarkdown: null,
};

const _builders = {
  info: buildInfoModal,
  update: buildUpdateModal,
  createProject: buildCreateProjectModal,
  createTemplate: buildCreateTemplateModal,
  changelog: buildChangelogModal,
  features: buildFeatureGuideModal,
  backupManager: buildBackupManagerModal,
  projectSettings: buildProjectSettingsModal,
  assetManager: buildAssetManagerModal,
  projectStatistics: buildProjectStatisticsModal,
  exportProject: buildExportProjectModal,
  importProject: buildImportProjectModal,
  exportDocTheme: buildExportDocThemeModal,
  exportLanguage: buildExportLanguageModal,
  exportLanguageStyle: buildExportLanguageStyleModal,
  importDocTheme: buildImportDocThemeModal,
  importLanguage: buildImportLanguageModal,
  importLanguageStyle: buildImportLanguageStyleModal,
  importAssets: buildImportAssetsModal,
  importMarkdown: buildImportMarkdownModal,
};

/** Per modal: event subscriptions and overlays (body children) made while it was built. */
const _built = {};

export function initSharedModals() {
  _buildAll();
  // the modals hold their texts in their HTML: build them again in the new language
  eventBus.on('i18n:change', () => _rebuildAll());
}

function _buildAll() {
  for (const [name, build] of Object.entries(_builders))
    _sharedModals[name] = _buildTracked(name, build);
}

/**
 * Runs a builder and remembers what it added: every eventBus.on() during the build and the
 * elements it appended to <body> (the modal and its sub modals), so it can be removed again.
 */
function _buildTracked(name, build) {
  const subscriptions = [];
  const on = eventBus.on;
  eventBus.on = (event, handler) => {
    const unsubscribe = on.call(eventBus, event, handler);
    subscriptions.push(unsubscribe);
    return unsubscribe;
  };

  const before = new Set(document.body.children);
  try {
    return build();
  } finally {
    eventBus.on = on;
    const elements = [...document.body.children].filter(element => !before.has(element));
    _built[name] = { subscriptions, elements };
  }
}

function _rebuildAll() {
  for (const name of Object.keys(_builders)) {
    const built = _built[name];
    built?.subscriptions.forEach(unsubscribe => unsubscribe());
    built?.elements.forEach(element => element.remove());
  }
  _buildAll();
}

export function getSharedModal(name) {
  const modal = _sharedModals[name];
  if (!modal) 
    throw new Error(`[SharedModals] Modal '${name}' not found or not yet initialized`);
  return modal;
}