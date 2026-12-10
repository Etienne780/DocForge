import { eventBus } from '@core/EventBus.js';
import { viewManager } from '@core/ViewManager.js';
import { t } from '@core/i18n/I18n.js';
import { confirmLeaveEditors } from '@common/EditorLeaveGuard.js';
import { getOpenProject, notifyOpenProjectChange } from '@data/ProjectManager.js';
import {
  createDocTheme,
  findDocTheme,
  getThemeValue,
  openDocThemeEditor,
  removeDocThemeById,
  updateDocTheme,
} from '@data/DocThemeManager.js';
import { getFreeSyntaxName } from '@data/SyntaxDefinitionManager.js';
import {
  isThemeFieldDefault,
  resetThemeField,
  setThemeField,
} from '@views/themeEditor/components/themeSidebarLeft/components/helper/ThemeContentHelper.js';
import { defineTutorial } from '../TutorialDefinition.js';

/*
 * Tutorial of the theme editor: works in its own doc theme "Tutorial" (created by the first step),
 * so the theme the user opened stays untouched. The last step can delete it again.
 */

const tx = (key, vars) => t(`tutorial.themeEditor.${key}`, vars);

const THEME_EDITOR_ROUTE = 'navigate:themeEditor';
const ACCENT = 'accent';
const SEARCH = 'search-enabled';
const TUTORIAL_ACCENT = '#e0a030';

// ─── Tutorial theme ───────────────────────────────────────────────────────────

const tutorialTheme = ctx => findDocTheme(ctx.themeId, getOpenProject()?.themes);
const themeName = ctx => tutorialTheme(ctx)?.name ?? tx('themeName');

function createTutorialTheme() {
  const project = getOpenProject();
  const theme = createDocTheme(getFreeSyntaxName(tx('themeName'), (project.themes ?? []).map(theme => theme.name)));
  notifyOpenProjectChange(p => {
    p.themes ??= [];
    p.themes.push(theme);
  }, 'themes', { history: { label: tx('undoCreate') } });
  return theme;
}

function isThemeOpen(ctx) {
  const route = viewManager.getCurrentRoute();
  return route?.event === THEME_EDITOR_ROUTE && route.props?.themeId === ctx.themeId;
}

async function openTheme(ctx) {
  const project = getOpenProject();
  const theme = tutorialTheme(ctx);
  if (!project || !theme || isThemeOpen(ctx))
    return;
  if (viewManager.getCurrentRoute()?.event !== THEME_EDITOR_ROUTE) {
    openDocThemeEditor(project, theme);
    return;
  }

  // a navigate event doesn't build the shown view again: ask like a navigation, then force it
  const props = { themeId: theme.id };
  if (!(await confirmLeaveEditors(THEME_EDITOR_ROUTE, props)))
    return;
  updateDocTheme(project, theme.id, { lastOpenedAt: Date.now() }, { trackChange: false });
  await viewManager.show(THEME_EDITOR_ROUTE, props, { force: true });
}

/** Deletes the tutorial theme and goes back to the appearance manager (no leave dialog: it is gone). */
function deleteTutorialTheme(ctx) {
  const project = getOpenProject();
  if (project && tutorialTheme(ctx))
    removeDocThemeById(project, ctx.themeId);
  eventBus.emit('navigate:appearanceManager');
}

// ─── Targets ──────────────────────────────────────────────────────────────────

const inEditor = selector => document.querySelector(`.theme-editor ${selector}`);
const settingsTab = name => inEditor(`.theme-sidebar-left-header [data-tab-action="${name}"]`);
const isSettingsTabOpen = name => !!settingsTab(name)?.classList.contains('active');
const field = (tab, key) => inEditor(`.theme-sidebar-left-content-slot[data-tab="${tab}"] [data-key="${key}"][data-type]`);
const previewTab = source => inEditor(`.theme-doc-preview-header [data-tab-action="${source}"]`);
const previewSource = () => inEditor('.theme-doc-preview-header .tab-element.active')?.dataset.tabAction ?? null;

/** The field of a settings tab, or the tab first if another one is open. */
const fieldOrTab = (tab, key) => isSettingsTabOpen(tab) ? field(tab, key) : settingsTab(tab);

// ─── Steps ────────────────────────────────────────────────────────────────────

/** Text of a step with the labels of the editor. */
const stepText = key => ctx => tx(`steps.${key}.text`, {
  name: themeName(ctx),
  appearance: t('themeEditor.tabs.appearance'),
  layout: t('themeEditor.tabs.layout'),
  spacing: t('themeEditor.tabs.spacing'),
  mapping: t('themeEditor.tabs.mapping'),
  accent: t('themeEditor.labels.accent'),
  search: t('themeEditor.labels.search'),
  showcase: t('themeEditor.preview.showcase'),
  project: t('themeEditor.preview.project'),
  copy: t('common.clipboard.copy'),
  paste: t('common.clipboard.paste'),
  reset: t('themeEditor.reset'),
});

function infoStep(key, target = null) {
  return {
    title: () => tx(`steps.${key}.title`),
    text: stepText(key),
    target,
  };
}

const accentValue = ctx => getThemeValue(tutorialTheme(ctx), ACCENT);

const colorStep = {
  title: () => tx('steps.color.title'),
  text: stepText('color'),
  target: () => fieldOrTab('appearance', ACCENT),
  checks: ctx => {
    ctx.accentAtStart ??= accentValue(ctx);
    const changed = accentValue(ctx) !== ctx.accentAtStart;
    if (changed)
      ctx.accentChanged = true;
    return [{ label: tx('check.color'), done: changed }];
  },
  apply: ctx => {
    const theme = tutorialTheme(ctx);
    const accent = field('appearance', ACCENT);
    if (theme && accent)
      setThemeField(accent, theme, { value: TUTORIAL_ACCENT, active: true });
  },
};

const previewStep = {
  title: () => tx('steps.preview.title'),
  text: stepText('preview'),
  target: ctx => previewTab(ctx.sawProject ? 'showcase' : 'openProject'),
  checks: ctx => {
    if (previewSource() === 'openProject')
      ctx.sawProject = true;
    return [
      { label: tx('check.previewProject'), done: !!ctx.sawProject },
      { label: tx('check.previewShowcase'), done: !!ctx.sawProject && previewSource() === 'showcase' },
    ];
  },
  apply: ctx => {
    ctx.sawProject = true;
    eventBus.emit('themeEditor:preview-source', { source: 'showcase' });
  },
};

const searchStep = {
  title: () => tx('steps.search.title'),
  text: stepText('search'),
  target: () => fieldOrTab('layout', SEARCH),
  checks: ctx => [{ label: tx('check.searchOff'), done: getThemeValue(tutorialTheme(ctx), SEARCH) === false }],
  apply: ctx => {
    const theme = tutorialTheme(ctx);
    const search = field('layout', SEARCH);
    eventBus.emit('themeEditor:settings-tab', { tab: 'layout' });
    if (theme && search)
      setThemeField(search, theme, { value: false });
  },
};

const resetStep = {
  title: () => tx('steps.reset.title'),
  text: stepText('reset'),
  target: () => fieldOrTab('appearance', ACCENT),
  checks: ctx => {
    const accent = field('appearance', ACCENT);
    const isDefault = !!accent && isThemeFieldDefault(accent, tutorialTheme(ctx));
    return [{ label: tx('check.reset'), done: !!ctx.accentChanged && isDefault }];
  },
  apply: ctx => {
    const theme = tutorialTheme(ctx);
    const accent = field('appearance', ACCENT);
    eventBus.emit('themeEditor:settings-tab', { tab: 'appearance' });
    if (theme && accent)
      resetThemeField(accent, theme);
  },
};

export const themeEditorTutorial = defineTutorial({
  id: 'themeEditor',
  viewId: 'themeEditor',
  title: () => tx('title'),
  createContext: () => ({ themeId: null }),

  // the steps after the first one work on the tutorial theme
  guard: ctx => {
    if (!ctx.themeId || isThemeOpen(ctx))
      return null;
    if (tutorialTheme(ctx))
      return { text: tx('guard.text', { name: themeName(ctx) }), actionLabel: tx('guard.action', { name: themeName(ctx) }), action: () => openTheme(ctx) };
    return {
      text: tx('guard.missing', { name: tx('themeName') }),
      actionLabel: tx('guard.create'),
      action: () => {
        ctx.themeId = createTutorialTheme().id;
        ctx.accentAtStart = undefined;
        return openTheme(ctx);
      },
    };
  },

  steps: [
    {
      ...infoStep('intro'),
      backdrop: true,
      nextLabel: () => tx('steps.intro.next'),
      onNext: ctx => {
        if (!getOpenProject())
          return false;
        if (!tutorialTheme(ctx))
          ctx.themeId = createTutorialTheme().id;
        return openTheme(ctx);
      },
    },
    infoStep('tabs', () => inEditor('.theme-sidebar-left-header')),
    colorStep,
    previewStep,
    searchStep,
    infoStep('spacing', () => settingsTab('spacing')),
    resetStep,
    infoStep('mapping', () => settingsTab('mapping')),
    infoStep('resetAll', () => inEditor('.theme-sidebar-left-footer .button')),
    {
      ...infoStep('finish'),
      nextLabel: () => tx('steps.finish.keep'),
      secondary: {
        label: () => tx('steps.finish.delete'),
        visible: ctx => !!tutorialTheme(ctx),
        action: ctx => deleteTutorialTheme(ctx),
      },
    },
  ],
});
