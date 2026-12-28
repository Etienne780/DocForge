import { buildDoneModal, openModal, closeModal } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { isPlatformWeb } from '@core/Platform.js';
import { pathExists } from '@core/PlatformFiles.js';
import { combinePath } from '@core/Path.js';
import { RECENT_PROJECT_SOURCE_TYPE_FOLDER } from '@core/AppMeta.js';
import {
  backupManager,
  getBackupProjectKey,
  getSlotProject,
  restoreBackupIntoOpenProject,
  addBackupAssetSources,
} from '@core/BackupManager.js';
import { uniqueSlug } from '@core/DocumentManager.js';
import {
  createProject,
  createProjectSession,
  getOpenProject,
  hasUnsavedChanges,
  openProjectInEditor,
} from '@data/ProjectManager.js';
import { escapeHTML } from '@common/Common.js';
import { buildSearchFieldHTML } from '@common/SearchField.js';
import { buildConfirmationDeleteModal, askChoice } from '@common/BaseModals.js';
import { saveProject, confirmProjectLimit } from '@common/ProjectPersistence.js';
import { confirmLeaveOpenProject } from '@common/UnsavedChangesGuard.js';
import { getChevronRightIcon, getTrashIcon } from '@ui/Icon.js';
import { t, getUiLanguage } from '@core/i18n/I18n.js';

const SECTIONS = ['tabs', 'themes', 'languages'].map(key => ({
  key,
  get label() { return t(`backup.sections.${key}`); },
}));
const tx = (key, vars) => escapeHTML(t(`backup.${key}`, vars));

let _backupDeleteCallback = null

export function buildBackupManagerModal() {
  const modalId = 'application-backup_manager-modal';
  const deleteBackupModalId = `${modalId}_delete_backup_modal`;

  const deleteBackupModal = buildConfirmationDeleteModal(deleteBackupModalId, {
    title: t('backup.deleteTitle'),
    message: t('backup.deleteMessage'),
    zIndex: '1001',
    onConfirm: () => {
      _backupDeleteCallback?.();
      _backupDeleteCallback = null;
      closeModal(deleteBackupModal);
    }
  });

  const backupManagerModal = buildDoneModal(modalId, {
    title: t('backup.title'),
    doneLabel: t('common.close'),
    wide: 'xl',
    bodyHTML: `
      <div class="backup-manager">

        <div class="backup-manager__sidebar">
          ${buildSearchFieldHTML({ placeholder: t('backup.search'), className: 'search-wrapper--flush', attributes: 'data-backup-search' })}
          <div class="backup-manager-slot-list" data-slot-list></div>
        </div>

        <div class="backup-manager__detail">

          <div class="list-message list-message--center" data-detail-empty>${tx('selectBackup')}</div>

          <div class="backup-manager-detail-content hidden" data-detail-content>

            <div class="backup-manager-detail-header">
              <div class="backup-manager-detail-header__left">
                <span class="section-title backup-manager-detail-header__title" data-detail-label></span>
                <span class="backup-manager-detail-header__date" data-detail-date></span>
              </div>
              <button class="button button--primary" data-action-restore>${tx('restore')}</button>
            </div>

            <div class="segmented backup-manager-section-tabs" data-section-tabs></div>
            <div class="backup-manager-section-panel">
              <div data-list-panel></div>
              <div class="hidden" data-item-detail>
                <button class="backup-manager-back-btn" data-action-back>${tx('back')}</button>
                <div data-item-detail-content></div>
              </div>
            </div>

          </div>

        </div>

      </div>`,
  });

  let filter = ''; // search text of the project list
  let expandedFileId = null; // project whose backups are listed in the sidebar
  let expandedSlots = [];
  let selectedSlotId = null;
  let activeSlot = null;
  let activeSlotProject = null;

  function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString(getUiLanguage(), { month: 'short', day: 'numeric', year: 'numeric' })
      + ' · '
      + d.toLocaleTimeString(getUiLanguage(), { hour: '2-digit', minute: '2-digit' });
  }

  /** True if the backups of `fileId` belong to the open project. */
  function isOpenProjectFile(fileId) {
    const openProject = getOpenProject();
    if (!openProject)
      return false;

    const key = getBackupProjectKey(openProject);
    return backupManager.getProjects().some(e => e.fileId === fileId && e.projectKey === key);
  }

  // ─── Item detail ────────────────────────────────────────────────────────────

  function getDetailRows(sectionKey, item) {
    switch (sectionKey) {
      case 'tabs':
        return [
          { label: t('backup.details.name'), value: item.name },
          { label: t('backup.details.nodes'), value: item.nodes?.length ?? 0 },
        ];

      case 'themes':
        return [
          { label: t('backup.details.name'),    value: item.name },
          { label: t('backup.details.created'), value: item.createdAt ? new Date(item.createdAt).toLocaleDateString(getUiLanguage()) : null },
          { label: t('backup.details.entries'), value: item.settings?.entries?.length ?? 0 },
        ];

      case 'languages':
        return [
          { label: t('backup.details.name'),     value: item.name },
          { label: t('backup.details.aliases'),  value: item.aliases?.join(', ') || t('backup.details.none') },
          { label: t('backup.details.states'),   value: item.states?.length ?? 0 },
          { label: t('backup.details.hoisting'), value: t(item.symbolHoisting ? 'backup.details.yes' : 'backup.details.no') },
          { label: t('backup.details.created'),  value: item.createdAt ? new Date(item.createdAt).toLocaleDateString(getUiLanguage()) : null },
        ];

      default:
        return [];
    }
  }

  function showItemDetail(sectionKey, item) {
    backupManagerModal.querySelector('[data-list-panel]').classList.add('hidden');
    backupManagerModal.querySelector('[data-item-detail]').classList.remove('hidden');

    const content = backupManagerModal.querySelector('[data-item-detail-content]');
    content.innerHTML = '';

    const table = document.createElement('div');
    table.className = 'form-tabel';

    getDetailRows(sectionKey, item).forEach(({ label, value }) => {
      if (value === null || value === undefined) return;

      const row = document.createElement('div');
      row.className = 'row';

      const lbl = document.createElement('span');
      lbl.className = 'text-muted';
      lbl.textContent = label;

      const val = document.createElement('span');
      val.className = 'form-tag form--accent';
      val.textContent = value;

      row.appendChild(lbl);
      row.appendChild(val);
      table.appendChild(row);
    });

    content.appendChild(table);
  }

  function showListPanel() {
    backupManagerModal.querySelector('[data-item-detail]').classList.add('hidden');
    backupManagerModal.querySelector('[data-list-panel]').classList.remove('hidden');
  }

  backupManagerModal.querySelector('[data-action-back]')?.addEventListener('click', showListPanel);

  // ─── Section renderers ──────────────────────────────────────────────────────

  function renderListSection(sectionKey, items, getName, getExtra = null) {
    const panel = backupManagerModal.querySelector('[data-list-panel]');
    panel.innerHTML = '';
    showListPanel();

    const itemList = !items
      ? []
      : Array.isArray(items)
        ? items
        : Object.values(items);

    if (itemList.length === 0) {
      panel.innerHTML = `
        <div class="list-message">${tx('noEntries')}</div>
      `;
      return;
    }

    panel.innerHTML = `
      <div class="form-tabel">
        ${itemList.map((item, index) => {
          const extra = getExtra?.(item);

          return `
            <div class="row backup-manager-list-row" data-item-index="${index}">
              <span>${escapeHTML(getName(item))}</span>

              <span class="backup-manager-row-right">
                ${extra ? `<span class="backup-manager-row-info">${escapeHTML(extra)}</span>` : ''}
                <span class="backup-manager-chevron" aria-hidden="true">${getChevronRightIcon()}</span>
              </span>
            </div>
          `;
        }).join('')}
      </div>
    `;

    panel.querySelectorAll('[data-item-index]').forEach(row => {
      const index = Number(row.dataset.itemIndex);
      row.addEventListener('click', () => {
        showItemDetail(sectionKey, itemList[index]);
      });
    });
  }

  function renderSection(project, sectionKey) {
    backupManagerModal.querySelectorAll('[data-section-tab]').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.sectionTab === sectionKey);
    });

    switch (sectionKey) {
      case 'tabs':
        renderListSection(
          'tabs', project?.tabs,
          tab => tab.name,
          tab => t('backup.nodeCount', { count: tab.nodes?.length ?? 0 })
        );
        break;

      case 'themes':
        renderListSection('themes', project?.themes, theme => theme.name, null);
        break;

      case 'languages':
        renderListSection(
          'languages', project?.languages,
          l => l.name,
          l => l.aliases?.length ? l.aliases.slice(0, 2).join(', ') : null
        );
        break;
    }
  }

  // ─── Section tabs ───────────────────────────────────────────────────────────

  function renderSectionTabs(project) {
    const tabs = backupManagerModal.querySelector('[data-section-tabs]');

    tabs.innerHTML = SECTIONS.map(s => {
      const value = project?.[s.key];
      const count = Array.isArray(value) ? value.length : 0;

      return `
        <button type="button" class="segmented__button" data-section-tab="${s.key}">
          ${escapeHTML(s.label)} <span class="backup-manager-section-count">${count}</span>
        </button>
      `;
    }).join('');

    tabs.querySelectorAll('[data-section-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        renderSection(project, btn.dataset.sectionTab);
      });
    });
  }

  // ─── Slot selection ─────────────────────────────────────────────────────────

  function showDetailEmpty() {
    selectedSlotId = null;
    activeSlot = null;
    activeSlotProject = null;
    backupManagerModal.querySelector('[data-detail-content]').classList.add('hidden');
    backupManagerModal.querySelector('[data-detail-empty]').classList.remove('hidden');
  }

  function selectSlot(id) {
    const slot = expandedSlots.find(s => s.id === id);
    const project = getSlotProject(slot);
    if (!slot || !project) {
      showDetailEmpty();
      return;
    }

    selectedSlotId = id;
    activeSlot = slot;
    activeSlotProject = project;

    backupManagerModal.querySelector('[data-detail-empty]').classList.add('hidden');
    backupManagerModal.querySelector('[data-detail-content]').classList.remove('hidden');

    backupManagerModal.querySelector('[data-detail-label]').textContent = `${slot.label} — ${project.name}`;
    backupManagerModal.querySelector('[data-detail-date]').textContent = formatDate(slot.date);
    backupManagerModal.querySelector('[data-action-restore]').textContent =
      t(isOpenProjectFile(expandedFileId) ? 'backup.restore' : 'backup.restoreAsCopy');

    backupManagerModal.querySelectorAll('[data-slot-btn]').forEach(btn => {
      btn.classList.toggle('backup-manager-slot-btn--active', btn.dataset.slotBtn === id);
    });

    renderSectionTabs(project);
    renderSection(project, SECTIONS[0].key);
  }

  // ─── Slot list ──────────────────────────────────────────────────────────────

  async function expandProject(fileId) {
    expandedFileId = fileId;
    expandedSlots = fileId ? await backupManager.loadSlots(fileId) : [];
    renderSlotList();

    if (expandedSlots.length > 0)
      selectSlot(expandedSlots[0].id);
    else
      showDetailEmpty();
  }

  function renderSlotList() {
    const list = backupManagerModal.querySelector('[data-slot-list]');
    const projects = backupManager.getProjects();

    if (projects.length === 0) {
      list.innerHTML = `<div class="list-message">${tx('noBackups')}</div>`;
      return;
    }

    const query = filter.trim().toLowerCase();
    const shown = projects.filter(entry =>
      `${entry.projectName ?? ''}\n${entry.sourcePath ?? ''}`.toLowerCase().includes(query));
    if (!shown.length) {
      list.innerHTML = `<div class="list-message">${escapeHTML(t('common.searchbar.noMatches'))}</div>`;
      return;
    }

    list.innerHTML = shown.map(entry => {
      const isExpanded = entry.fileId === expandedFileId;
      const slotsHTML = !isExpanded ? '' : expandedSlots.map(slot => `
        <div class="backup-manager-slot-btn${slot.id === selectedSlotId ? ' backup-manager-slot-btn--active' : ''}" data-slot-btn="${slot.id}">
          <div class="backup-manager-slot_container">
            <span class="backup-manager-slot-btn__label">${escapeHTML(slot.label)}</span>
            <span class="backup-manager-slot-btn__date">${formatDate(slot.date)}</span>
          </div>
          <button type="button" class="icon-button icon-button--small icon-button--danger backup-manager-remove" data-remove-icon title="${tx('deleteBackup')}" aria-label="${tx('deleteBackup')}">${getTrashIcon()}</button>
        </div>
      `).join('');

      return `
        <div class="backup-manager-project-row${isExpanded ? ' backup-manager-project-row--expanded' : ''}"
             data-project-file="${entry.fileId}" title="${escapeHTML(entry.sourcePath ?? entry.projectName)}">
          <span class="backup-manager-chevron" aria-hidden="true">${getChevronRightIcon()}</span>
          <button type="button" class="backup-manager-project-btn" aria-expanded="${isExpanded}">
            ${isOpenProjectFile(entry.fileId) ? tx('open', { name: entry.projectName }) : escapeHTML(entry.projectName)}
          </button>
          <button type="button" class="icon-button icon-button--small icon-button--danger backup-manager-remove" data-remove-project="${entry.fileId}" title="${tx('deleteAllBackups')}" aria-label="${tx('deleteAllBackups')}">${getTrashIcon()}</button>
        </div>
        ${slotsHTML}
      `;
    }).join('');

    list.querySelectorAll('[data-project-file]').forEach(btn => {
      btn.addEventListener('click', () => {
        const fileId = btn.dataset.projectFile;
        expandProject(fileId === expandedFileId ? null : fileId);
      });
    });

    list.querySelectorAll('[data-slot-btn]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectSlot(btn.dataset.slotBtn);
      });
    });

    list.querySelectorAll('[data-remove-icon]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const slotId = btn.closest('[data-slot-btn]')?.dataset.slotBtn;
        const fileId = expandedFileId;

        _backupDeleteCallback = () => {
          if (slotId)
            handleDeleteSlot(fileId, slotId);
        };
        openDeleteModal(t('backup.deleteMessage'));
      });
    });

    list.querySelectorAll('[data-remove-project]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const fileId = btn.dataset.removeProject;
        const name = projects.find(entry => entry.fileId === fileId)?.projectName ?? '';

        _backupDeleteCallback = () => handleDeleteProject(fileId);
        openDeleteModal(t('backup.deleteAllMessage', { name }));
      });
    });
  }

  // ─── Delete ─────────────────────────────────────────────────────────────────

  function openDeleteModal(message) {
    deleteBackupModal.querySelector('.modal__confirm-message').textContent = message;
    openModal(deleteBackupModal);
  }

  async function handleDeleteProject(fileId) {
    const ok = await backupManager.removeProject(fileId);
    eventBus.emit('toast:show', ok
      ? { message: t('backup.deletedAll'), type: 'success' }
      : { message: t('backup.deleteFailed'), type: 'error' });
  }

  async function handleDeleteSlot(fileId, slotId) {
    const removed = await backupManager.removeSlot(fileId, slotId);
    if (!removed) {
      eventBus.emit('toast:show', { message: t('backup.deleteFailed'), type: 'error' });
      return;
    }

    eventBus.emit('toast:show', { message: t('backup.deleted'), type: 'success' });
  }

  // ─── Restore ────────────────────────────────────────────────────────────────

  async function handleRestore() {
    if (!activeSlot || !activeSlotProject)
      return;

    if (isOpenProjectFile(expandedFileId))
      await restoreIntoOpenProject();
    else
      await restoreAsCopy();
  }

  /** Same project: replaces its content, the user decides by saving. */
  async function restoreIntoOpenProject() {
    if (hasUnsavedChanges(getOpenProject())) {
      const choice = await askChoice({
        title: t('backup.restoreTitle'),
        message: t('backup.restoreUnsaved'),
        choices: [
          { id: 'cancel',  label: t('common.cancel') },
          { id: 'restore', label: t('backup.replace'), style: 'danger' },
        ],
      });
      if (choice !== 'restore')
        return;
    }

    if (!(await restoreBackupIntoOpenProject(activeSlot))) {
      eventBus.emit('toast:show', { message: t('backup.noProjectData'), type: 'error' });
      return;
    }

    eventBus.emit('toast:show', { message: t('backup.restoredSave'), type: 'success' });
    closeModal(backupManagerModal);
  }

  /** Other project: restores it as a new project (desktop: new folder inside the chosen location). */
  async function restoreAsCopy() {
    const newProj = createProject(activeSlotProject.name);
    const restored = {
      ...activeSlotProject,
      id: newProj.id,
      createdAt: newProj.createdAt,
      sourcePath: null,
      sourceKind: null,
      session: createProjectSession(),
    };
    addBackupAssetSources(restored, activeSlot);

    if (!isPlatformWeb()) {
      // ask where to put it before writing anything
      const { canceled, filePaths } = await window.electronAPI.openDialog({
        type: 'folder',
        title: t('backup.chooseLocation'),
        buttonLabel: t('backup.restoreHere'),
      });

      if (canceled || !filePaths?.length)
        return;

      const targetPath = combinePath(filePaths[0], uniqueSlug(restored.name, new Set()));
      if (await pathExists(targetPath)) {
        eventBus.emit('toast:show', { message: t('backup.folderExists', { name: restored.name }), type: 'error' });
        return;
      }

      restored.sourcePath = targetPath;
      restored.sourceKind = RECENT_PROJECT_SOURCE_TYPE_FOLDER;
    }

    if (!(await confirmProjectLimit()) || !(await confirmLeaveOpenProject()))
      return;

    try {
      await saveProject(restored);
    } catch (error) {
      eventBus.emit('toast:show', { message: t('backup.restoreFailed', { message: error.message }), type: 'error' });
      return;
    }

    closeModal(backupManagerModal);
    openProjectInEditor(restored, { addToRecents: false });
    eventBus.emit('toast:show', { message: t('backup.restored'), type: 'success' });
  }

  backupManagerModal.querySelector('[data-action-restore]')?.addEventListener('click', handleRestore);

  const search = backupManagerModal.querySelector('[data-backup-search]');
  search.addEventListener('input', () => {
    filter = search.value;
    renderSlotList();
  });

  async function setupModal() {
    const projects = backupManager.getProjects();
    const openKey = getOpenProject() ? getBackupProjectKey(getOpenProject()) : null;

    // keep the expanded project if it still has backups, otherwise prefer the open project
    const keep = projects.find(e => e.fileId === expandedFileId);
    const preferred = keep ?? projects.find(e => e.projectKey === openKey) ?? projects[0] ?? null;
    const previousSlotId = keep ? selectedSlotId : null;

    await expandProject(preferred?.fileId ?? null);
    if (previousSlotId && expandedSlots.some(s => s.id === previousSlotId))
      selectSlot(previousSlotId);
  }

  eventBus.on('backupManager:change', () => {
    setupModal();
  });

  eventBus.on('show:modal:backupManager', () => {
    search.value = '';
    filter = '';
    setupModal();
    openModal(backupManagerModal);
  });

  return backupManagerModal;
}
