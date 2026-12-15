import { buildStandardModal, openModal, closeModal, onModalClose } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { FORMAT_GUIDE_FILE } from '@core/AppMeta.js';
import { exportWithSaveDialog } from '@core/Platform.js';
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
      <div class="form-row">
        <button id="${assetsId}" class="button button--secondary">${tx('manageAssets')}</button>
        <span class="body-label text-muted" id="${assetsCountId}"></span>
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

function _readForm() {
  return {
    enabled: isCheckedBoxActive(document.getElementById(guideEnabledId)),
    preferences: document.getElementById(guidePreferencesId).value,
  };
}
