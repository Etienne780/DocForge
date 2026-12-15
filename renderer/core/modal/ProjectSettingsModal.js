import { buildStandardModal, openModal, closeModal, onModalClose } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { FORMAT_GUIDE_FILE } from '@core/AppMeta.js';
import { exportWithSaveDialog, isPlatformWeb } from '@core/Platform.js';
import { createFormatGuideSettings, setFormatGuideSettings, setProjectTabSize, setProjectTags } from '@data/ProjectManager.js';
import { ProjectSettingsTags } from './ProjectSettingsTags.js';
import { getProjectTabSize, normalizeTabSize, TAB_SIZE_RANGE } from '@common/Common.js';
import { buildFormatGuide } from '@common/FormatGuideBuilder.js';
import { setCheckBox, isCheckedBoxActive } from '@common/UIUtils.js';
import { escapeHTML } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';
import { MIME_TYPE } from '@core/MimeTypes.js';

const tx = (key, vars) => escapeHTML(t(`projectModals.settings.${key}`, vars));

const modalId = 'application-project_settings-modal';
const guideEnabledId = `${modalId}-guide_enabled`;
const guidePreferencesId = `${modalId}-guide_preferences`;
const guideExportId = `${modalId}-guide_export`;
const tabSizeId = `${modalId}-tab_size`;
const tagsId = `${modalId}-tags`;
const assetsId = `${modalId}-assets`;
const assetsCountId = `${modalId}-assets_count`;
const gitLfsId = `${modalId}-git_lfs`;

// assets that Git LFS should keep out of the history (folder projects)
const GIT_LFS_EXTENSIONS = [
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'ico', 'tif', 'tiff', 'psd',
  'mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v',
  'mp3', 'wav', 'ogg', 'flac', 'm4a',
  'pdf', 'zip', '7z',
];

export function buildProjectSettingsModal() {
  let activeProject = null;

  const settingsModal = buildStandardModal(modalId, {
    title: t('projectModals.settings.title'),
    bodyHTML: `
      <div class="form-section-label">${tx('editor')}</div>
      <div class="form-group">
        <label class="form-label" for="${tabSizeId}">${tx('tabSize')}</label>
        <input id="${tabSizeId}" type="number" class="form-input project-settings__number"
          min="${TAB_SIZE_RANGE.min}" max="${TAB_SIZE_RANGE.max}" step="1">
      </div>
      <span class="body-label text-muted">
        ${tx('tabSizeHint')}
      </span>
      <div class="form-section-label form-group--spaced">${escapeHTML(t('tags.settings.title'))}</div>
      <span class="body-label text-muted">
        ${escapeHTML(t('tags.settings.hint'))}
      </span>
      <div id="${tagsId}"></div>
      <div class="form-section-label form-group--spaced">${tx('assets')}</div>
      <div class="form-row project-settings__assets">
        <button id="${assetsId}" class="button button--secondary">${tx('manageAssets')}</button>
        <span class="body-label text-muted" id="${assetsCountId}"></span>
      </div>
      <div class="form-group--spaced" data-git-lfs>
        <div class="form-row">
          <button id="${gitLfsId}" class="button button--secondary">${tx('gitLfs')}</button>
        </div>
        <span class="body-label text-muted">${tx('gitLfsHint')}</span>
      </div>
      <div class="form-section-label form-group--spaced">${tx('formatGuide')}</div>
      <div class="form-row">
        <button id="${guideEnabledId}" class="checkbox-element" data-checkbox="true"></button>
        <span>${tx('generate', { file: FORMAT_GUIDE_FILE })}</span>
      </div>
      <span class="body-label text-muted">
        ${tx('generateHint')}
      </span>
      <div class="form-group form-group--spaced">
        <label class="form-label" for="${guidePreferencesId}">${tx('preferences')}</label>
        <textarea id="${guidePreferencesId}" class="form-input project-settings__textarea" rows="8"
          placeholder="${tx('preferencesPlaceholder')}"></textarea>
      </div>
      <div class="form-row form-group--spaced">
        <button id="${guideExportId}" class="button button--secondary">${tx('exportGuide')}</button>
      </div>`,
    primaryLabel: t('common.save'),
    wide: 'm',
    onPrimary: () => {
      if (!activeProject)
        return;

      setFormatGuideSettings(activeProject, _readForm());
      setProjectTabSize(activeProject, _readTabSize(activeProject));
      const tagResult = tagList.getResult();
      if (tagResult.changed)
        setProjectTags(activeProject, tagResult.tags, tagResult.operations);
      activeProject = null;
      closeModal(settingsModal);
    },
  });

  const tagList = new ProjectSettingsTags(document.getElementById(tagsId));
  onModalClose(settingsModal, () => tagList.close());

  document.getElementById(assetsId).addEventListener('click', () => eventBus.emit('show:modal:assetManager', {
    onClose: ({ leave }) => {
      if (leave)
        closeModal(settingsModal);
      else if (activeProject)
        _showAssetCount(activeProject);
    },
  }));

  document.getElementById(gitLfsId).addEventListener('click', async () => {
    if (!activeProject?.sourcePath)
      return;
    const result = await _addGitLfsRules(activeProject.sourcePath);
    eventBus.emit('toast:show', {
      message: t(`projectModals.settings.gitLfs_${result}`),
      type: result === 'failed' ? 'error' : 'success',
    });
  });

  document.getElementById(guideExportId).addEventListener('click', async () => {
    if (!activeProject)
      return;

    // export what is in the form, even if it is not saved yet
    const project = {
      ...activeProject,
      settings: { ...activeProject.settings, formatGuide: _readForm() },
    };

    const name = FORMAT_GUIDE_FILE.replace(/\.md$/, '');
    const ok = await exportWithSaveDialog(buildFormatGuide(project), name, '.md', MIME_TYPE.markdown);
    if (ok)
      eventBus.emit('toast:show', { message: t('projectModals.settings.guideExported'), type: 'success' });
  });

  eventBus.on('show:modal:projectSettings', ({ project = null } = {}) => {
    if (!project) {
      eventBus.emit('toast:show', { message: t('projectModals.settings.noProject'), type: 'error' });
      return;
    }

    activeProject = project;
    const formatGuide = { ...createFormatGuideSettings(), ...project.settings?.formatGuide };
    setCheckBox(document.getElementById(guideEnabledId), formatGuide.enabled);
    document.getElementById(guidePreferencesId).value = formatGuide.preferences;
    document.getElementById(tabSizeId).value = String(getProjectTabSize(project));
    tagList.load(project);
    _showAssetCount(project);
    const folder = !isPlatformWeb() && project.sourceKind === 'folder' && !!project.sourcePath;
    settingsModal.querySelector('[data-git-lfs]').classList.toggle('hidden', !folder);

    openModal(settingsModal);
  });

  return settingsModal;
}

/** Tab size from the form, the current one if the field is empty or invalid. */
function _readTabSize(project) {
  const raw = document.getElementById(tabSizeId).value.trim();
  return raw && Number.isFinite(Number(raw)) ? normalizeTabSize(raw) : getProjectTabSize(project);
}

function _showAssetCount(project) {
  document.getElementById(assetsCountId).textContent = t('projectModals.settings.assetCount', { count: project.assets?.length ?? 0 });
}

/**
 * Adds the Git LFS rules for assets that are missing in `.gitattributes` of the project folder.
 * @returns {Promise<'added'|'exists'|'failed'>}
 */
async function _addGitLfsRules(folderPath) {
  const api = window.electronAPI;
  const path = await api.joinPath(folderPath, '.gitattributes');
  const read = (await api.pathExists(path))?.exists ? await api.readFile(path) : { ok: true, data: '' };
  if (!read?.ok)
    return 'failed';

  const text = read.data ?? '';
  const present = new Set(text.split(/\r?\n/).map(line => line.trim().split(/\s+/)[0]));
  const missing = GIT_LFS_EXTENSIONS.map(ext => `assets/*.${ext}`).filter(pattern => !present.has(pattern));
  if (!missing.length)
    return 'exists';

  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = ['# DocForge assets (Git LFS)', ...missing.map(pattern => `${pattern} filter=lfs diff=lfs merge=lfs -text`)];
  const prefix = !text ? '' : text.endsWith('\n') ? eol : eol + eol;
  const result = await api.writeFile(path, text + prefix + lines.join(eol) + eol);
  return result?.ok ? 'added' : 'failed';
}

function _readForm() {
  return {
    enabled: isCheckedBoxActive(document.getElementById(guideEnabledId)),
    preferences: document.getElementById(guidePreferencesId).value,
  };
}
