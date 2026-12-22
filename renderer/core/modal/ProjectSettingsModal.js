import { buildStandardModal, openModal, closeModal, onModalClose } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { FORMAT_GUIDE_FILE } from '@core/AppMeta.js';
import { isPlatformWeb } from '@core/Platform.js';
import { exportWithSaveDialog } from '@core/PlatformFiles.js';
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

// sidebar of the modal, in this order
const SECTIONS = [
  { id: 'editor', label: () => tx('editor') },
  { id: 'tags', label: () => escapeHTML(t('tags.settings.title')) },
  { id: 'assets', label: () => tx('assets') },
  { id: 'formatGuide', label: () => tx('formatGuide') },
];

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
      <div class="project-settings">
        <nav class="project-settings__nav">
          ${SECTIONS.map(({ id, label }) => `<button type="button" class="project-settings__nav-item" data-section="${id}">${label()}</button>`).join('')}
        </nav>
        <div class="project-settings__content" data-settings-content>
          <section class="project-settings__section" data-section-id="editor">
            <h3 class="project-settings__section-title">${tx('editor')}</h3>
            <div class="project-settings__row">
              <div>
                <label class="project-settings__label" for="${tabSizeId}">${tx('tabSize')}</label>
                <div class="project-settings__description">${tx('tabSizeHint')}</div>
              </div>
              <input id="${tabSizeId}" type="number" class="form-input project-settings__number"
                min="${TAB_SIZE_RANGE.min}" max="${TAB_SIZE_RANGE.max}" step="1">
            </div>
          </section>
          <section class="project-settings__section" data-section-id="tags">
            <h3 class="project-settings__section-title">${escapeHTML(t('tags.settings.title'))}</h3>
            <div class="project-settings__description">${escapeHTML(t('tags.settings.hint'))}</div>
            <div id="${tagsId}"></div>
          </section>
          <section class="project-settings__section" data-section-id="assets">
            <h3 class="project-settings__section-title">${tx('assets')}</h3>
            <div class="project-settings__row">
              <div class="project-settings__label" id="${assetsCountId}"></div>
              <button id="${assetsId}" class="button button--secondary">${tx('manageAssets')}</button>
            </div>
            <div class="project-settings__row" data-git-lfs>
              <div>
                <div class="project-settings__label">${tx('gitLfsLabel')}</div>
                <div class="project-settings__description">${tx('gitLfsHint')}</div>
              </div>
              <button id="${gitLfsId}" class="button button--secondary">${tx('gitLfs')}</button>
            </div>
          </section>
          <section class="project-settings__section" data-section-id="formatGuide">
            <h3 class="project-settings__section-title">${tx('formatGuide')}</h3>
            <div class="project-settings__row">
              <div>
                <div class="project-settings__label">${tx('generate', { file: FORMAT_GUIDE_FILE })}</div>
                <div class="project-settings__description">${tx('generateHint')}</div>
              </div>
              <button id="${guideEnabledId}" class="checkbox-element" data-checkbox="true"></button>
            </div>
            <div class="project-settings__block">
              <label class="project-settings__label" for="${guidePreferencesId}">${tx('preferences')}</label>
              <textarea id="${guidePreferencesId}" class="form-input project-settings__textarea" rows="8"
                placeholder="${tx('preferencesPlaceholder')}"></textarea>
            </div>
            <div class="project-settings__actions">
              <button id="${guideExportId}" class="button button--secondary">${tx('exportGuide')}</button>
            </div>
          </section>
        </div>
      </div>`,
    primaryLabel: t('common.save'),
    wide: 'l',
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

  // table of contents: click scrolls to the section, scrolling marks the visible one
  const content = settingsModal.querySelector('[data-settings-content]');
  const setActive = id => settingsModal.querySelectorAll('.project-settings__nav-item').forEach(item =>
    item.classList.toggle('project-settings__nav-item--active', item.dataset.section === id));
  const updateActive = () => {
    const visible = [...content.querySelectorAll('[data-section-id]:not(.hidden)')];
    let active = visible[0]?.dataset.sectionId;
    for (const section of visible) {
      if (section.offsetTop - content.offsetTop <= content.scrollTop + 40)
        active = section.dataset.sectionId;
    }
    // at the very end the last section is active, even if it is short
    if (content.scrollTop + content.clientHeight >= content.scrollHeight - 2)
      active = visible.at(-1)?.dataset.sectionId ?? active;
    setActive(active);
  };
  settingsModal.querySelector('.project-settings__nav').addEventListener('click', event => {
    const id = event.target.closest('[data-section]')?.dataset.section;
    const section = id && content.querySelector(`[data-section-id="${id}"]`);
    if (section)
      content.scrollTo({ top: section.offsetTop - content.offsetTop, behavior: 'smooth' });
  });
  content.addEventListener('scroll', updateActive);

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
    content.scrollTop = 0;
    updateActive();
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
