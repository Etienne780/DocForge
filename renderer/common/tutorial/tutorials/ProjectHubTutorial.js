import { eventBus } from '@core/EventBus.js';
import { session } from '@core/SessionState.js';
import { isPlatformWeb } from '@core/Platform.js';
import { closeModal } from '@core/ModalBuilder.js';
import { t } from '@core/i18n/I18n.js';
import { defineTutorial } from '../TutorialDefinition.js';

/*
 * Tutorial of the project hub: templates, the create window, recent projects, search and import.
 * Changes nothing, the last step can open the create window.
 */

const tx = (key, vars) => t(`tutorial.projectHub.${key}`, vars);

const CREATE_MODAL_ID = 'application-create_project-modal';

// ─── Targets ──────────────────────────────────────────────────────────────────

const inHub = selector => document.querySelector(`.project-hub ${selector}`);
/** A section with its header (the content is hidden while it is collapsed). */
const section = slot => inHub(`[data-slot="${slot}"]`)?.closest('.project-hub__tab-element') ?? null;
const searchBar = () => inHub('.hub-toolbar__search');
const searchInput = () => searchBar()?.querySelector('input') ?? null;
const importButton = () => inHub('.hub-toolbar > .button');

// ─── Steps ────────────────────────────────────────────────────────────────────

/** Text of a step with the labels of the hub. */
const stepText = key => () => tx(`steps.${key}.text`, {
  startNew: t('hub.startNew'),
  recent: t('hub.recentProjects'),
  open: t('hub.recent.open'),
  rename: t('hub.recent.rename'),
  reveal: t('hub.recent.reveal'),
  createTemplate: t('hub.recent.createTemplate'),
  remove: t('hub.recent.remove'),
  import: t('hub.import'),
});

function infoStep(key, target = null) {
  return {
    title: () => tx(`steps.${key}.title`),
    text: stepText(key),
    target,
  };
}

/** Empty project, as with "Create project" in the File menu. */
const openCreateWindow = () => eventBus.emit('show:modal:createProject', {});
const isCreateOpen = () => !!document.getElementById(CREATE_MODAL_ID)?.classList.contains('modal-overlay--open');

const createWindowStep = {
  title: () => tx('steps.create.title'),
  text: () => tx(isPlatformWeb() ? 'steps.create.textWeb' : 'steps.create.text'),
  target: () => section('template-gallery'),
  checks: ctx => {
    const open = isCreateOpen();
    if (open)
      ctx.createSeen = true;
    return [
      { label: tx('check.createOpened'), done: !!ctx.createSeen },
      { label: tx('check.createClosed'), done: !!ctx.createSeen && !open },
    ];
  },
  apply: ctx => {
    if (isCreateOpen()) {
      closeModal(document.getElementById(CREATE_MODAL_ID));
      return;
    }
    openCreateWindow();
  },
};

const searchQuery = () => session.get('projectHubSearchQuery') ?? '';

const searchStep = {
  title: () => tx('steps.search.title'),
  text: stepText('search'),
  target: searchBar,
  checks: ctx => {
    if (searchQuery().trim())
      ctx.searched = true;
    return [
      { label: tx('check.searched'), done: !!ctx.searched },
      { label: tx('check.searchCleared'), done: !!ctx.searched && !searchQuery() },
    ];
  },
  apply: ctx => {
    ctx.searched = true;
    const input = searchInput();
    if (input) {
      // the search bar writes the query on input
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    session.set('projectHubSearchQuery', '');
  },
};

export const projectHubTutorial = defineTutorial({
  id: 'projectHub',
  viewId: 'projectHub',
  title: () => tx('title'),
  createContext: () => ({}),

  steps: [
    {
      ...infoStep('intro'),
      backdrop: true,
      nextLabel: () => tx('steps.intro.next'),
    },
    infoStep('templates', () => section('template-gallery')),
    createWindowStep,
    {
      ...infoStep('recent', () => section('recent-projects')),
      // "Open in File Explorer" is desktop only
      text: () => stepText(isPlatformWeb() ? 'recentWeb' : 'recent')(),
    },
    searchStep,
    infoStep('import', importButton),
    {
      ...infoStep('finish'),
      secondary: {
        label: () => tx('steps.finish.create'),
        action: openCreateWindow,
      },
    },
  ],
});
