import { eventBus } from '@core/EventBus.js';
import { viewManager } from '@core/ViewManager.js';
import { revokeThemeCache } from '@core/htmlBuilder/HtmlBuilder.js';
import { getOpenProject, notifyOpenProjectChange, hasUnsavedChanges, cleanSaveProject } from '@data/ProjectManager.js';
import { askChoice, askChoiceWithChecks } from '@common/BaseModals.js';
import { saveProjectItemsOnly } from '@common/ProjectPersistence.js';
import { t } from '@core/i18n/I18n.js';

// The theme / language / style editors change the open project live. Each opened editor
// keeps a snapshot of its item, so leaving it with changes asks: keep them ("save"),
// restore the snapshot ("don't save") or stay. Editors opened from another editor
// (style editor from the language editor) are stacked, the back button returns to the one below.

// label / checkLabel: i18n keys naming the item in the editor leave dialog / the project leave dialog
const EDITORS = {
  'navigate:themeEditor': {
    list: 'themes', idProp: 'themeId', extension: 'themes',
    label: 'common.unsaved.docTheme', checkLabel: 'common.unsaved.check.docTheme',
  },
  'navigate:languageEditor': {
    list: 'languages', idProp: 'langId', extension: 'languages',
    label: 'common.unsaved.language', checkLabel: 'common.unsaved.check.language',
  },
  'navigate:languageStyleEditor': {
    list: 'languagesStyles', idProp: 'styleId', extension: 'languagesStyles',
    label: 'common.unsaved.languageStyle', checkLabel: 'common.unsaved.check.languageStyle',
  },
};

const EDITOR_VIEWS = new Set(['themeEditor', 'languageEditor', 'languageStyleEditor']);

// changed by opening, not by editing
const IGNORED_KEYS = new Set(['lastOpenedAt']);

/** @type {{ event: string, props: Object, id: string, project: Object, snapshot: Object }[]} */
let _sessions = [];

// the project data when the first editor of the stack opened (items as their snapshots)
// and whether it was unsaved then: tells if there are changes besides the edited items
let _baseline = null;
let _restUnsaved = false;

/** @type {Set<() => Promise<boolean>>} */
const _leaveChecks = new Set();

/**
 * Registers a question before the shown view is left (e.g. unsaved example text of the
 * language editor preview, which is not in the project yet). The check resolves false to stay.
 * @param {() => Promise<boolean>} check
 * @returns {() => void} unregister (call it in onDestroy)
 */
export function registerLeaveCheck(check) {
  _leaveChecks.add(check);
  return () => _leaveChecks.delete(check);
}

/**
 * Runs the registered leave checks one after the other.
 * @returns {Promise<boolean>} false if one of them wants to stay
 */
export async function runLeaveChecks() {
  for (const check of [..._leaveChecks]) {
    if (!(await check()))
      return false;
  }
  return true;
}

/**
 * Called by an editor view in mount() once its item exists. Starts a session with a snapshot,
 * or keeps the session if the editor is built again (undo, back from a stacked editor).
 */
export function beginEditorSession() {
  const route = viewManager.getCurrentRoute();
  const editor = EDITORS[route?.event];
  const id = route?.props?.[editor?.idProp];
  const project = getOpenProject();
  const item = _findItem(project, editor, id);
  if (!item)
    return;

  _sessions = _sessions.filter(s => s.project === project);
  const index = _sessions.findIndex(s => s.event === route.event && s.id === id);
  if (index >= 0) {
    _sessions.length = index + 1;
    return;
  }

  if (!_sessions.length) {
    _baseline = _projectData(project);
    _restUnsaved = hasUnsavedChanges(project);
  }

  const snapshot = structuredClone(item);
  _sessions.push({ event: route.event, props: route.props ?? {}, id, project, snapshot });
  _putItem(_baseline, editor.list, snapshot);
}

/** True if an open editor session has changes (the project leave dialog then lists them). */
export function hasEditorChanges() {
  const project = getOpenProject();
  return _sessions.some(s => s.project === project && _hasChanges(s));
}

/**
 * Asks before the open project is left while editors have changes: one dialog with a checkbox for
 * the other project changes and for every changed item, only the checked ones are saved.
 * @param {Object} project - the open project
 * @param {(choice: 'save'|'discard') => Promise<boolean>} resolveLeave - resolveLeaveOpenProject
 * @returns {Promise<boolean>} true if the project can be left
 */
export async function confirmLeaveProjectWithEditors(project, resolveLeave) {
  const changed = _sessions.filter(s => s.project === project && _hasChanges(s));
  const restChanged = _hasRestChanges(project);
  const key = s => `${s.event}:${s.id}`;

  const checks = [
    ...(restChanged ? [{ id: 'project', label: t('common.unsaved.check.project', { name: project.name }) }] : []),
    ...changed.map(s => {
      const editor = EDITORS[s.event];
      return { id: key(s), label: t(editor.checkLabel, { name: _findItem(project, editor, s.id)?.name ?? '' }) };
    }),
  ];

  const choices = [
    { id: 'discard', label: t('common.dontSave') },
    { id: 'cancel',  label: t('common.cancel') },
    { id: 'save',    label: t('common.save'), style: 'primary' },
  ];

  // only one part changed: the plain question, saving the project saves just that part
  if (checks.length === 1) {
    const single = await askChoice({
      title: t('common.unsaved.title'),
      message: restChanged
        ? t('common.unsaved.message', { name: project.name })
        : t('common.unsaved.editorMessage', { items: _describeItems(project, changed) }),
      choices,
    });
    return single === 'save' || single === 'discard' ? resolveLeave(single) : false;
  }

  const { choice, checked } = await askChoiceWithChecks({
    title: t('common.unsaved.title'),
    message: t('common.unsaved.selectMessage'),
    checks,
    needsCheck: ['save'],
    choices,
  });

  if (choice === 'discard')
    return resolveLeave('discard');
  if (choice !== 'save')
    return false;

  const keep = changed.filter(s => checked.includes(key(s)));
  const drop = changed.filter(s => !checked.includes(key(s)));

  if (!restChanged || checked.includes('project')) {
    if (drop.length)
      _restore(project, drop);
    const ok = await resolveLeave('save');
    if (!ok && drop.length)
      _showRestored();
    return ok;
  }

  // only some items: written on top of the saved project, the rest is discarded
  const ok = await saveProjectItemsOnly(project, keep.map(s => {
    const editor = EDITORS[s.event];
    return { list: editor.list, item: _findItem(project, editor, s.id) };
  }));
  if (!ok) {
    eventBus.emit('toast:show', { message: t('common.unsaved.saveFailed'), type: 'error' });
    return false;
  }
  return resolveLeave('discard');
}

/**
 * Route of the back button in an editor: the editor below in the stack, else the appearance manager.
 * @returns {{ event: string, props: Object }}
 */
export function getEditorBackRoute() {
  const below = _sessions.length > 1 ? _sessions[_sessions.length - 2] : null;
  return below
    ? { event: below.event, props: below.props }
    : { event: 'navigate:appearanceManager', props: {} };
}

/**
 * Navigation guard part: asks before editors with changes are left by navigating to `event`.
 * @param {string} event
 * @param {Object} props
 * @returns {Promise<boolean>} true if the navigation can go on
 */
export async function confirmLeaveEditors(event, props) {
  const project = getOpenProject();
  _sessions = _sessions.filter(s => s.project === project);

  const left = _sessionsLeftBy(event, props);
  const changed = left.filter(s => _hasChanges(s));
  if (!changed.length)
    return true;

  const choice = await askChoice({
    title: t('common.unsaved.title'),
    message: t('common.unsaved.editorMessage', { items: _describeItems(project, changed) }),
    choices: [
      { id: 'discard', label: t('common.dontSave') },
      { id: 'cancel',  label: t('common.cancel') },
      { id: 'save',    label: t('common.save'), style: 'primary' },
    ],
  });

  if (choice === 'save') {
    // the changes stay in the project, the next editor session compares against them
    left.forEach(s => { s.snapshot = structuredClone(_findItem(project, EDITORS[s.event], s.id)); });
    return true;
  }

  if (choice === 'discard') {
    _restore(project, changed);
    return true;
  }

  return false;
}

/** Ends the sessions once a view without an editor is shown, starts them anew after a save. */
export function initEditorLeaveGuard() {
  eventBus.on('session:change:activeView', ({ value } = {}) => {
    if (!EDITOR_VIEWS.has(value)) {
      _sessions = [];
      _baseline = null;
    }
  });

  eventBus.on('save:complete:openProject', () => {
    const project = getOpenProject();
    if (!project || hasUnsavedChanges(project))
      return;
    _sessions = _sessions.filter(s => s.project === project);
    _sessions.forEach(s => {
      const item = _findItem(project, EDITORS[s.event], s.id);
      if (item)
        s.snapshot = structuredClone(item);
    });
    _baseline = _sessions.length ? _projectData(project) : null;
    _restUnsaved = false;
  });
}

// ─── Internals ────────────────────────────────────────────────────────────────

/** Sessions left when `event` is shown: the ones above its editor, all for any other view. */
function _sessionsLeftBy(event, props) {
  const editor = EDITORS[event];
  if (!editor)
    return [..._sessions];

  const index = _sessions.findIndex(s => s.event === event && s.id === props?.[editor.idProp]);
  if (index >= 0)
    return _sessions.slice(index + 1);

  // another item in an editor that is open already: that one is left too
  const sameEditor = _sessions.findIndex(s => s.event === event);
  return sameEditor >= 0 ? _sessions.slice(sameEditor) : [];
}

function _findItem(project, editor, id) {
  if (!project || !editor || !id)
    return null;
  return (project[editor.list] ?? []).find(item => item.id === id) ?? null;
}

/** e.g. 'the language "C++" and the language style "Dark"' */
function _describeItems(project, sessions) {
  return sessions
    .map(s => {
      const editor = EDITORS[s.event];
      return t(editor.label, { name: _findItem(project, editor, s.id)?.name ?? '' });
    })
    .join(t('common.unsaved.and'));
}

function _hasChanges(s) {
  const item = _findItem(s.project, EDITORS[s.event], s.id);
  if (!item)
    return false; // removed (e.g. undo of its creation)
  return _serialize(item) !== _serialize(s.snapshot);
}

function _serialize(item) {
  return JSON.stringify(item, (key, value) => (IGNORED_KEYS.has(key) ? undefined : value));
}

/** Saved data of the project as plain object (ignored keys left out). */
function _projectData(project) {
  return JSON.parse(_serialize(cleanSaveProject(project)));
}

/** Replaces (or adds) the item with the same id in `data[list]`. */
function _putItem(data, list, item) {
  if (!data)
    return;
  data[list] ??= [];
  const copy = JSON.parse(_serialize(item));
  const index = data[list].findIndex(entry => entry.id === item.id);
  if (index >= 0)
    data[list][index] = copy;
  else
    data[list].push(copy);
}

/** True if the project has changes besides the edited items (compared with their snapshots). */
function _hasRestChanges(project) {
  if (_restUnsaved || !_baseline)
    return true;
  const data = _projectData(project);
  _sessions
    .filter(s => s.project === project)
    .forEach(s => _putItem(data, EDITORS[s.event].list, s.snapshot));
  return JSON.stringify(data) !== JSON.stringify(_baseline);
}

/** Builds the shown editor again after its item was restored while staying in it. */
function _showRestored() {
  const route = viewManager.getCurrentRoute();
  if (route && EDITORS[route.event])
    viewManager.show(route.event, route.props ?? {}, { force: true });
}

function _restore(project, sessions) {
  const extensions = new Set(sessions.map(s => EDITORS[s.event].extension));
  extensions.forEach(extension => {
    notifyOpenProjectChange(p => {
      sessions
        .filter(s => EDITORS[s.event].extension === extension)
        .forEach(s => {
          const item = _findItem(p, EDITORS[s.event], s.id);
          if (!item)
            return;
          // in place: views keep their reference to the item
          const { lastOpenedAt } = item;
          Object.keys(item).forEach(key => delete item[key]);
          Object.assign(item, structuredClone(s.snapshot), lastOpenedAt !== undefined ? { lastOpenedAt } : {});
        });
    }, extension);
  });

  sessions
    .filter(s => s.event === 'navigate:themeEditor')
    .forEach(s => revokeThemeCache(s.id));
}
