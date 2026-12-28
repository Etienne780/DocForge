import { eventBus } from '@core/EventBus.js';
import { isPlatformWeb } from '@core/Platform.js';
import { getGitStatus } from '@core/PlatformFiles.js';
import { PROJECT_TABS_DIR } from '@core/AppMeta.js';
import { getOpenProject } from '@data/ProjectManager.js';

/**
 * GitStatus - which entries of the open folder project differ from the last commit.
 * Compares the saved files, so changes show up after saving. Read again when the project
 * is opened, loaded again or saved, and when the window gets the focus.
 * Emits 'git:statusChange' when something changed.
 */

let _project = null;
let _sourcePath = null;
/** @type {Map<string, 'new'|'changed'>} '<tab folder>/<file name>.md' -> status */
let _files = new Map();
let _running = false;
let _runAgain = false;

export function initGitStatus() {
  if (isPlatformWeb())
    return;

  eventBus.on('session:change:openProject', () => {
    const project = getOpenProject();
    if (project !== _project || (project?.sourcePath ?? null) !== _sourcePath)
      refreshGitStatus();
  });
  eventBus.on('project:unsavedChange', ({ project, unsaved }) => {
    if (!unsaved && project === getOpenProject())
      refreshGitStatus();
  });
  // e.g. after a commit in another program
  window.addEventListener('focus', () => refreshGitStatus());
}

export async function refreshGitStatus() {
  const project = getOpenProject();
  const isOtherProject = project?.id !== _project?.id;
  _project = project;
  _sourcePath = project?.sourcePath ?? null;
  if (isOtherProject)
    _setFiles([]);

  if (_running) {
    _runAgain = true;
    return;
  }
  if (project?.sourceKind !== 'folder' || !_sourcePath) {
    _setFiles([]);
    return;
  }

  _running = true;
  try {
    const files = await getGitStatus(_sourcePath, PROJECT_TABS_DIR);
    if (project === _project)
      _setFiles(files ?? []);
  } catch (error) {
    console.error('[GitStatus] failed to read the status:', error);
  } finally {
    _running = false;
  }

  if (_runAgain) {
    _runAgain = false;
    refreshGitStatus();
  }
}

/**
 * @param {Object} tab
 * @param {Object} node
 * @returns {'new'|'changed'|null} null: unchanged, not saved yet or no repository
 */
export function getEntryGitStatus(tab, node) {
  if (!_files.size || !tab?.folderName || !node?.fileName)
    return null;
  return _files.get(`${tab.folderName}/${node.fileName}.md`.normalize('NFC')) ?? null;
}

function _setFiles(files) {
  const prefix = `${PROJECT_TABS_DIR}/`;
  const next = new Map(files
    .filter(file => file.path.startsWith(prefix))
    .map(file => [file.path.slice(prefix.length).normalize('NFC'), file.status]));

  const isSame = next.size === _files.size && [...next].every(([file, status]) => _files.get(file) === status);
  _files = next;
  if (!isSame)
    eventBus.emit('git:statusChange');
}
