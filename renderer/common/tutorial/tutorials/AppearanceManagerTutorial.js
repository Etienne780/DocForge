import { session } from '@core/SessionState.js';
import { t } from '@core/i18n/I18n.js';
import { getOpenProject, notifyOpenProjectChange } from '@data/ProjectManager.js';
import { getDocThemes, getPresetDocThemes, setCurrentTheme } from '@data/DocThemeManager.js';
import { defineTutorial } from '../TutorialDefinition.js';

/*
 * Tutorial of the appearance manager: sections, doc themes, languages, styles, search and import.
 * The only change is the active doc theme, the last step can set the one from the start again.
 */

const tx = (key, vars) => t(`tutorial.appearanceManager.${key}`, vars);

// ─── Targets ──────────────────────────────────────────────────────────────────

const inView = selector => document.querySelector(`.appearance-manager ${selector}`);
const slot = name => inView(`[data-slot="${name}"]`);
const tabButton = id => inView(`[data-display-option="${id}"]`);
const display = () => session.get('appearanceManagerDisplay') ?? 'all';

// ─── Active theme ─────────────────────────────────────────────────────────────

const activeTheme = () => {
  const settings = getOpenProject()?.settings;
  return { id: settings?.currentThemeId ?? null, preset: !!settings?.isThemePreset };
};
const themeChanged = ctx => !!ctx.themeAtStart && activeTheme().id !== ctx.themeAtStart.id;

function restoreTheme(ctx) {
  const { id, preset } = ctx.themeAtStart ?? {};
  if (!themeChanged(ctx))
    return;
  notifyOpenProjectChange(p => {
    p.settings.currentThemeId = id;
    p.settings.isThemePreset = preset;
  }, 'settings', { history: { label: tx('undoRestore') } });
}

// ─── Steps ────────────────────────────────────────────────────────────────────

/** Text of a step with the labels of the view. */
const stepText = key => () => tx(`steps.${key}.text`, {
  all: t('appearance.tabs.all'),
  doc: t('appearance.tabs.doc'),
  useTheme: t('common.themeCard.useTheme'),
  manageStyles: t('common.themeCard.manageStyles'),
  duplicate: t('appearance.duplicate'),
  import: t('appearance.import'),
  export: t('appearance.export'),
});

function infoStep(key, target = null) {
  return {
    title: () => tx(`steps.${key}.title`),
    text: stepText(key),
    target,
  };
}

const sectionsStep = {
  title: () => tx('steps.sections.title'),
  text: stepText('sections'),
  target: ctx => tabButton(ctx.sawDoc ? 'all' : 'doc'),
  checks: ctx => {
    if (display() === 'doc')
      ctx.sawDoc = true;
    return [
      { label: tx('check.showDoc'), done: !!ctx.sawDoc },
      { label: tx('check.showAll'), done: !!ctx.sawDoc && display() === 'all' },
    ];
  },
  apply: ctx => {
    ctx.sawDoc = true;
    session.set('appearanceManagerDisplay', 'all');
  },
  onNext: ctx => { ctx.sectionsDone = true; },
};

const useThemeStep = {
  title: () => tx('steps.useTheme.title'),
  text: stepText('useTheme'),
  target: () => slot('docThemeCards')?.querySelector('[data-activate-theme]') ?? slot('docThemeCards'),
  checks: ctx => [{ label: tx('check.themeUsed'), done: themeChanged(ctx) }],
  apply: ctx => {
    const project = getOpenProject();
    const other = [
      ...getPresetDocThemes().map(theme => ({ id: theme.id, preset: true })),
      ...getDocThemes(project).map(theme => ({ id: theme.id, preset: false })),
    ].find(theme => theme.id !== ctx.themeAtStart?.id);
    if (other)
      setCurrentTheme(project, other.id, other.preset);
  },
};

export const appearanceManagerTutorial = defineTutorial({
  id: 'appearanceManager',
  viewId: 'appearanceManager',
  title: () => tx('title'),
  createContext: () => ({ themeAtStart: activeTheme() }),

  // after the sections step every section has to be shown
  guard: ctx => {
    if (!ctx.sectionsDone || display() === 'all')
      return null;
    return {
      text: tx('guard.text'),
      actionLabel: tx('guard.action', { all: t('appearance.tabs.all') }),
      action: () => session.set('appearanceManagerDisplay', 'all'),
    };
  },

  steps: [
    {
      ...infoStep('intro'),
      backdrop: true,
      nextLabel: () => tx('steps.intro.next'),
    },
    sectionsStep,
    infoStep('themes', () => slot('docThemeCards')),
    useThemeStep,
    infoStep('languages', () => slot('languageThemeCards')),
    infoStep('styles', () => slot('languageStyleCards')),
    infoStep('search', () => inView('.appearance-manager_action-container')),
    infoStep('import', () => slot('docThemeCards')?.querySelector('.form-top-actions')),
    {
      ...infoStep('finish'),
      nextLabel: ctx => themeChanged(ctx) ? tx('steps.finish.keep') : t('tutorial.finish'),
      secondary: {
        label: () => tx('steps.finish.restore'),
        visible: ctx => themeChanged(ctx),
        action: ctx => restoreTheme(ctx),
      },
    },
  ],
});
