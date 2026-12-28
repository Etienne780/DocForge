import { buildStandardModal, openModal, closeModal } from '@core/ModalBuilder.js';
import {
  FILE_EXTENSION_PROJECT,
  RECENT_PROJECT_SOURCE_TYPE_FILE,
  RECENT_PROJECT_SOURCE_TYPE_FOLDER,
} from '@core/AppMeta.js';
import { eventBus } from '@core/EventBus.js';
import { isPlatformWeb } from '@core/Platform.js';
import { getNumberOfSegments, getPathSegment, normalizePath, combinePath, slicePath } from '@core/Path.js';
import {
  createProject,
  getAllProjectPresets,
  openProjectInEditor,
} from '@data/ProjectManager.js';
import { validateName, getValidationMessage, VALIDATION_TYPE, VALIDATION_CODE } from '@common/Validations.js';
import { addModalEnterAction } from '@common/BaseModals.js';
import { saveProject, confirmProjectLimit } from '@common/ProjectPersistence.js';
import { confirmLeaveOpenProject } from '@common/UnsavedChangesGuard.js';
import { escapeHTML } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';

const tx = key => escapeHTML(t(`projectModals.create.${key}`));

// ─── IDs ──────────────────────────────────────────────────────────
const modalId = 'application-create_project-modal';

const projectInputId = `${modalId}-input`;
const projectErrorId = `${modalId}-error`;
const projectPathId = `${modalId}-path`;
const projectPathErrorId = `${modalId}-path-error`;
const browseButtonId = `${modalId}-browse`;
const saveTypeContainerId = `${modalId}-save-type`;
const saveTypeFileId = `${modalId}-save-file`;
const saveTypeFolderId = `${modalId}-save-folder`;
const goToImportSelector = '[data-action-go-to-import]';

export function buildCreateProjectModal() {

  // ─── Build Modal ──────────────────────────────────────────────────
  const createProjectModal = buildStandardModal(modalId, {
    title: t('projectModals.create.title'),
    bodyHTML: `
      <div class="form-group">
        <label class="form-label" for="${projectInputId}">${escapeHTML(t('common.name'))}</label>
        <input type="text" class="form-input" id="${projectInputId}"
               autocomplete="off" placeholder="${tx('namePlaceholder')}">

        <span id="${projectErrorId}" class="body-label text-error" data-error-msg>${escapeHTML(getValidationMessage(VALIDATION_TYPE.PROJECT, VALIDATION_CODE.EMPTY))}</span>

        <!-- Save location – visible only on desktop -->
        <div class="form-group project-create-location desktop-only" data-section="location">
          <label class="form-label" for="${projectPathId}">${tx('location')}</label>

          <!-- Save type toggle: File vs Folder -->
          <div class="form-row form-row--space-between">
            <span class="form-label no-select">${tx('saveAs')}</span>
            <div class="button-group-hor" id="${saveTypeContainerId}">
              <button class="button button--small save-type-btn active" id="${saveTypeFileId}" data-save-type="file">${tx('file')}</button>
              <button class="button button--small save-type-btn" id="${saveTypeFolderId}" data-save-type="folder">${tx('folder')}</button>
            </div>
          </div>

          <div class="form-row">
            <input type="text" class="form-input form-input" id="${projectPathId}"
                   placeholder="${tx('selectFolder')}">
            <button class="button button--secondary" id="${browseButtonId}">${tx('browse')}</button>
          </div>
          <span id="${projectPathErrorId}" class="body-label text-error" data-error-msg>${tx('selectLocation')}</span>
        </div>

        <div class="project-import-center-label">
          <span class="form-label no-select">${tx('orImport')}</span>
        </div>
        
        <button class="button button--dashed project-import-button" data-action-go-to-import>${tx('import')}</button>
      </div>`,
    primaryLabel: t('common.create'),

    onPrimary: async () => {
      const value = document.getElementById(projectInputId).value.trim();
      const nameError = validateName(VALIDATION_TYPE.PROJECT, value);
      if (nameError) {
        eventBus.emit('toast:show', { message: nameError.message, type: 'error' });
        return;
      }

      // ─── Desktop: Check save location ─────────────────
      let savePath = null;
      let saveKind = RECENT_PROJECT_SOURCE_TYPE_FILE;
      if (!isPlatformWeb()) {
        saveKind = createProjectModal._state.saveType || RECENT_PROJECT_SOURCE_TYPE_FILE;
        const selectedPath = createProjectModal._state.selectedPath;
        const projName = createProjectModal._state.projectName;

        if (!selectedPath) {
          eventBus.emit('toast:show', {
            message: t('projectModals.create.selectLocation'),
            type: 'error'
          });
          return;
        }

        let fileName = projName;
        if (saveKind === RECENT_PROJECT_SOURCE_TYPE_FILE) {
          if (!fileName.endsWith(FILE_EXTENSION_PROJECT)) {
            fileName += FILE_EXTENSION_PROJECT;
          }
        }

        const fullPath = combinePath(selectedPath, fileName);
        savePath = normalizePath(fullPath);
      }

      // ─── Leave the open project (doc editor shortcut) ──
      if (!(await confirmProjectLimit()) || !(await confirmLeaveOpenProject()))
        return;

      // ─── Create project ────────────────────────────────
      let project;
      const selectedPreset = createProjectModal._state.selectedPreset;
      if (selectedPreset) {
        project = selectedPreset.factory();
        project.name = value;
      } else {
        project = createProject(value);
      }

      // ─── Set path and kind (desktop only) ─────────────
      if (!isPlatformWeb() && savePath) {
        if (saveKind === RECENT_PROJECT_SOURCE_TYPE_FILE && !savePath.endsWith(FILE_EXTENSION_PROJECT)) {
          savePath = savePath + FILE_EXTENSION_PROJECT;
        }
        project.sourcePath = savePath;
        project.sourceKind = saveKind;
      }

      // ─── Save project ──────────────────────────────────
      try {
        await saveProject(project);
      } catch (error) {
        eventBus.emit('toast:show', {
          message: t('projectModals.create.saveFailed', { message: error.message }),
          type: 'error'
        });
        return;
      }

      // ─── Open project (already added to recents by saveProject) ─────
      closeModal(createProjectModal);
      openProjectInEditor(project, { addToRecents: false });
    }
  });

  // ─── State ──────────────────────────────────────────────────────
  createProjectModal._state = {
    selectedPreset: null,
    selectedPath: null,
    saveType: RECENT_PROJECT_SOURCE_TYPE_FILE, // 'file' or 'folder'
    projectName: '',
  };

  // ─── Helper: Update input placeholder based on save type ──────
  function _updatePathPlaceholder() {
    const pathInput = document.getElementById(projectPathId);
    if (!pathInput)
      return;

    const saveType = createProjectModal._state.saveType || RECENT_PROJECT_SOURCE_TYPE_FILE;
    if (saveType === RECENT_PROJECT_SOURCE_TYPE_FILE) {
      pathInput.placeholder = t('projectModals.create.selectFile');
    } else {
      pathInput.placeholder = t('projectModals.create.selectFolder');
    }
  }

  function _updatePathTooltip() {
    const pathInput = document.getElementById(projectPathId);
    if (pathInput) {
      pathInput.title = pathInput.value || '';
    }
  }

  function _setSavePathWithProjectName() {
    const pathInput = document.getElementById(projectPathId);
    const projName = createProjectModal._state.projectName;
    const selectedPath = createProjectModal._state.selectedPath;
    const saveType = createProjectModal._state.saveType;

    const isFolderType = saveType === RECENT_PROJECT_SOURCE_TYPE_FOLDER;
    const isFileType = saveType === RECENT_PROJECT_SOURCE_TYPE_FILE;

    if (isFolderType) {

      if (selectedPath && projName)
        pathInput.value = normalizePath(combinePath(selectedPath, projName));
      else if (selectedPath)
        pathInput.value = normalizePath(selectedPath);
      else
        pathInput.value = '';

    } else if (isFileType) {

      if (selectedPath && projName)
        pathInput.value = normalizePath(combinePath(selectedPath, projName + FILE_EXTENSION_PROJECT));
      else if (selectedPath)
        pathInput.value = normalizePath(combinePath(selectedPath, FILE_EXTENSION_PROJECT));
      else
        pathInput.value = '';
    
    } else {
      pathInput.value = '';
    }

    _updatePathTooltip();
  }

  /** A name changed in the save dialog becomes the project name, if it is valid. */
  function _adoptFileName(fileName) {
    const input = document.getElementById(projectInputId);
    const hasExtension = fileName.toLowerCase().endsWith(FILE_EXTENSION_PROJECT);
    const name = (hasExtension ? fileName.slice(0, -FILE_EXTENSION_PROJECT.length) : fileName).trim();
    if (!input || !name || name === input.value.trim())
      return;

    const error = validateName(VALIDATION_TYPE.PROJECT, name);
    if (error) {
      eventBus.emit('toast:show', { message: t('projectModals.create.fileNameNotUsed', { message: error.message }), type: 'error' });
      return;
    }
    input.value = name;
    input.dispatchEvent(new Event('input'));
  }

  function _setSavePathWithoutProjectName() {
    const pathInput = document.getElementById(projectPathId);
    const selectedPath = createProjectModal._state.selectedPath;
    const saveType = createProjectModal._state.saveType;

    if (selectedPath)
      pathInput.value = normalizePath(selectedPath);
    else
      pathInput.value = '';

    _updatePathTooltip();
  }

  // ─── Input Validation ──────────────────────────────────────────
  const input = document.getElementById(projectInputId);
  if (input) {
    input.addEventListener('input', () => {
      const value = input.value.trim();
      const pathInput = document.getElementById(projectPathId);
      const errorElement = document.getElementById(projectErrorId);

      const nameError = validateName(VALIDATION_TYPE.PROJECT, value);

      if (!errorElement || !pathInput)
        return;

      input.classList.toggle('is-invalid', !!nameError);
      errorElement.textContent = nameError?.message ?? '';
      if (!nameError) {
        errorElement.classList.add('invisible');
        createProjectModal._state.projectName = value;
      } else {
        errorElement.classList.remove('invisible');
        createProjectModal._state.projectName = '';
      }

      _setSavePathWithProjectName();
    });
  }

  // ─── Save Type Toggle ──────────────────────────────────────────
  const saveTypeContainer = document.getElementById(saveTypeContainerId);
  if (saveTypeContainer) {
    saveTypeContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('.save-type-btn');
      if (!btn)
        return;

      saveTypeContainer.querySelectorAll('.save-type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const newSaveType = btn.dataset.saveType;
      createProjectModal._state.saveType = newSaveType;

      _updatePathPlaceholder();

      createProjectModal._state.selectedPath = null;
      const pathInput = document.getElementById(projectPathId);
      if (pathInput) {
        pathInput.value = '';
        _updatePathTooltip();
      }
    });
  }

  // ─── Browse path (Desktop) ──────────────────────────────────
  const pathInput = document.getElementById(projectPathId);
  pathInput.addEventListener('focus', () => {
    _setSavePathWithoutProjectName();
  });

  pathInput.addEventListener('input', () => {
    const value = pathInput.value.trim();
    createProjectModal._state.selectedPath = value;
  });

  pathInput.addEventListener('focusout', () => {
    _setSavePathWithProjectName();
  });

  pathInput.addEventListener('mouseenter', _updatePathTooltip);

  // ─── Browse Button (Desktop) ──────────────────────────────────
  const browseBtn = document.getElementById(browseButtonId);
  if (browseBtn) {
    browseBtn.addEventListener('click', async () => {
      if (!window.electronAPI) {
        eventBus.emit('toast:show', {
          message: t('projectModals.create.desktopOnly'),
          type: 'info'
        });
        return;
      }

      const saveType = createProjectModal._state.saveType || RECENT_PROJECT_SOURCE_TYPE_FILE;
      const projectName = document.getElementById(projectInputId)?.value.trim() || t('projectModals.create.defaultFileName');

      try {
        let selectedPath = null;

        if (saveType === RECENT_PROJECT_SOURCE_TYPE_FILE) {
          if (window.electronAPI.saveDialog) {
            const result = await window.electronAPI.saveDialog({
              defaultPath: `${projectName}${FILE_EXTENSION_PROJECT}`,
              filters: [{ name: t('projectModals.create.fileFilter'), extensions: ['dfproj'] }],
            });

            if (!result.canceled && result.filePath) {
              selectedPath = result.filePath;

              const sCount = getNumberOfSegments(selectedPath);
              _adoptFileName(getPathSegment(selectedPath, sCount - 1));
              selectedPath = slicePath(selectedPath, 0, sCount - 1);
            }
          } else {
            eventBus.emit('toast:show', {
              message: t('projectModals.create.noSaveDialog'),
              type: 'error'
            });
            return;
          }
        } else {
          if (window.electronAPI.openDialog) {
            const result = await window.electronAPI.openDialog({
              type: RECENT_PROJECT_SOURCE_TYPE_FOLDER,
              promptToCreate: true,
            });

            if (!result.canceled && result.filePaths.length > 0) {
              selectedPath = result.filePaths[0];
            }
          } else {
            eventBus.emit('toast:show', {
              message: t('projectModals.create.noFolderPicker'),
              type: 'error'
            });
            return;
          }
        }

        if (selectedPath) {
          createProjectModal._state.selectedPath = selectedPath;
          _setSavePathWithProjectName();
          const errorEl = document.getElementById(projectPathErrorId);
          if (errorEl) {
            errorEl.classList.add('invisible');
          }
        }

      } catch (error) {
        console.warn('[CreateProjectModal] Browse dialog error:', error);
        eventBus.emit('toast:show', {
          message: t('projectModals.create.selectFailed', { message: error.message }),
          type: 'error'
        });
      }
    });
  } else {
    console.warn('[CreateProjectModal] Browse button not found with ID:', browseButtonId);
  }

  // ─── Go to Import Modal ─────────────────────────────────────────
  const goToImportBtn = createProjectModal.querySelector(goToImportSelector);
  if (goToImportBtn) {
    goToImportBtn.addEventListener('click', () => {
      closeModal(createProjectModal);
      eventBus.emit('show:modal:importProject');
    });
  }

  // ─── Enter Key ────────────────────────────────────────────────
  addModalEnterAction(createProjectModal, { targetId: projectInputId });

  // ─── Event: show:modal:createProject ──────────────────────────
  eventBus.on('show:modal:createProject', (payload = {}) => {
    const input = document.getElementById(projectInputId);

    if (payload.preset) {
      const allPresets = getAllProjectPresets();
      const found = allPresets.find(p => p.id === payload.preset.id);
      if (found && input) {
        const tempProject = found.factory();
        input.value = tempProject.name || t('projectModals.create.newProject');
        createProjectModal._state.selectedPreset = found;
      } else if (input) {
        input.value = t('projectModals.create.newProject');
        createProjectModal._state.selectedPreset = null;
      }
    } else if (input) {
      input.value = t('projectModals.create.newProject');
      createProjectModal._state.selectedPreset = null;
    }
    createProjectModal._state.projectName = input.value.trim();

    // Reset location
    createProjectModal._state.selectedPath = null;
    createProjectModal._state.saveType = RECENT_PROJECT_SOURCE_TYPE_FILE;
    const pathInput = document.getElementById(projectPathId);
    if (pathInput) {
      pathInput.value = '';
      _updatePathTooltip();
      _updatePathPlaceholder();
    }
    const errorEl = document.getElementById(projectPathErrorId);
    if (errorEl) {
      errorEl.classList.add('invisible');
    }

    // Reset save type toggle
    const saveTypeContainer = document.getElementById(saveTypeContainerId);
    if (saveTypeContainer) {
      saveTypeContainer.querySelectorAll('.save-type-btn').forEach(b => b.classList.remove('active'));
      const fileBtn = document.getElementById(saveTypeFileId);
      if (fileBtn) fileBtn.classList.add('active');
    }

    if (input) {
      input.classList.remove('is-invalid');
      input.focus();
      input.select();
    }

    const errorElement = document.getElementById(projectErrorId);
    if (errorElement) {
      errorElement.classList.add('invisible');
    }

    openModal(createProjectModal);
  });

  // ─── Platform-specific visibility ──────────────────────────────
  const locationSection = createProjectModal.querySelector('[data-section="location"]');
  if (locationSection) {
    if (isPlatformWeb()) {
      locationSection.style.display = 'none';
    } else {
      locationSection.style.display = 'block';
    }
  }

  // Initial placeholder update
  _updatePathPlaceholder();

  return createProjectModal;
}