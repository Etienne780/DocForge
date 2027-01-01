import { eventBus } from '@core/EventBus.js';
import { viewManager } from '@core/ViewManager.js';
import { t } from '@core/i18n/I18n.js';
import { confirmLeaveEditors, getEditorBackRoute } from '@common/EditorLeaveGuard.js';
import { getOpenProject } from '@data/ProjectManager.js';
import {
  TokenType,
  duplicateHighlightStyle,
  findHighlightStyle,
  getHighlightStylesForLang,
  removeHighlightStyle,
  updateHighlightTokenStyle,
  updateHighlightStateTokenStyle,
} from '@data/SyntaxDefinitionManager.js';
import { getFreeName } from '@common/Common.js';
import {
  LANG_STYLE_EDITOR_EVENTS,
  getEditorMemory,
  getTypeLook,
  findStateEntry,
  resolveTokenLook,
} from '@views/languageStyleEditor/components/helpers/LangStyleEditorHelper.js';
import { defineTutorial } from '../TutorialDefinition.js';

/*
 * Tutorial of the style editor: works in a copy "Tutorial" of the opened style (same language,
 * also for a built-in style), so the opened style stays untouched. The last step can delete it again.
 */

const tx = (key, vars) => t(`tutorial.languageStyleEditor.${key}`, vars);

const STYLE_EDITOR_ROUTE = 'navigate:languageStyleEditor';
const KEYWORD = TokenType.KEYWORD;
const TUTORIAL_COLOR = '#e0a030';

// ─── Tutorial style ───────────────────────────────────────────────────────────

const tutorialStyle = ctx => ctx.styleId ? findHighlightStyle(getOpenProject(), ctx.styleId) : null;
const styleName = ctx => tutorialStyle(ctx)?.name ?? tx('styleName');
const memory = ctx => getEditorMemory(ctx.styleId);
const entryCount = style => (style?.stateTokenStyles?.length ?? 0) + (style?.overrides?.length ?? 0) + (style?.customRules?.length ?? 0);

/** Copies the opened style, null if there is none (e.g. its language is gone). */
function createTutorialStyle(ctx) {
  const project = getOpenProject();
  const source = findHighlightStyle(project, ctx.sourceId);
  if (!project || !source)
    return null;
  const names = getHighlightStylesForLang(project, source.langId).map(style => style.name);
  const copy = duplicateHighlightStyle(project, source.id, getFreeName(tx('styleName'), names), { history: { label: tx('undoCreate') } });
  if (copy) {
    ctx.styleId = copy.id;
    ctx.entriesAtStart = entryCount(copy);
  }
  return copy;
}

function isStyleOpen(ctx) {
  const route = viewManager.getCurrentRoute();
  return route?.event === STYLE_EDITOR_ROUTE && route.props?.styleId === ctx.styleId;
}

async function openStyle(ctx) {
  const project = getOpenProject();
  const style = tutorialStyle(ctx);
  if (!project || !style || isStyleOpen(ctx))
    return;
  const props = { project, styleId: style.id, langId: style.langId };
  if (viewManager.getCurrentRoute()?.event !== STYLE_EDITOR_ROUTE) {
    eventBus.emit(STYLE_EDITOR_ROUTE, props);
    return;
  }

  // a navigate event doesn't build the shown view again: ask like a navigation, then force it
  if (!(await confirmLeaveEditors(STYLE_EDITOR_ROUTE, props)))
    return;
  await viewManager.show(STYLE_EDITOR_ROUTE, props, { force: true });
}

/**
 * Deletes the tutorial style (no leave dialog: it is gone) and opens the style the tutorial started in,
 * else goes back like the back button. The editor is built again: a navigate event wouldn't do it.
 */
async function deleteTutorialStyle(ctx) {
  const project = getOpenProject();
  if (project && tutorialStyle(ctx))
    removeHighlightStyle(project, ctx.styleId);

  const source = ctx.sourceId ? findHighlightStyle(project, ctx.sourceId) : null;
  const { event, props } = source
    ? { event: STYLE_EDITOR_ROUTE, props: { project, styleId: source.id, langId: source.langId } }
    : getEditorBackRoute();
  if (event === viewManager.getCurrentRoute()?.event)
    await viewManager.show(event, props, { force: true });
  else
    eventBus.emit(event, props);
}

// ─── Targets ──────────────────────────────────────────────────────────────────

const inEditor = selector => document.querySelector(`.language-style-editor ${selector}`);
const list = () => inEditor('.lang-style-sidebar-left__body');
const keywordRow = () => list()?.querySelector(`.lss-row[data-kind="type"][data-type="${KEYWORD}"]`) ?? null;
/** A part of the keyword row; its group "More types" is opened if it is closed (kept like a click on it). */
const inKeywordRow = (ctx, selector) => {
  const row = keywordRow();
  const group = row?.closest('details');
  if (group && !group.open) {
    group.open = true;
    memory(ctx).otherOpen = true;
  }
  return row ? row.querySelector(selector) ?? row : list();
};
const previewBody = () => inEditor('.lang-preview__body');
const pickedCard = () => inEditor('.lss-picked');

// ─── Steps ────────────────────────────────────────────────────────────────────

/** Text of a step with the labels of the editor. */
const stepText = key => ctx => tx(`steps.${key}.text`, {
  name: styleName(ctx),
  keyword: KEYWORD,
  background: t('languageStyleEditor.header.background'),
  customRules: t('languageStyleEditor.list.customRules'),
  original: t('languageStyleEditor.preview.restore'),
});

function infoStep(key, target = null) {
  return {
    title: () => tx(`steps.${key}.title`),
    text: stepText(key),
    target,
  };
}

const keywordLook = ctx => getTypeLook(tutorialStyle(ctx), KEYWORD);

const colorStep = {
  title: () => tx('steps.color.title'),
  text: stepText('color'),
  target: ctx => inKeywordRow(ctx, '.color-swatch'),
  checks: ctx => {
    ctx.colorAtStart ??= keywordLook(ctx).color;
    return [{ label: tx('check.color', { keyword: KEYWORD }), done: keywordLook(ctx).color !== ctx.colorAtStart }];
  },
  apply: ctx => {
    if (tutorialStyle(ctx))
      updateHighlightTokenStyle(getOpenProject(), ctx.styleId, KEYWORD, { color: TUTORIAL_COLOR }, keywordLook(ctx).color);
  },
};

const boldStep = {
  title: () => tx('steps.bold.title'),
  text: stepText('bold'),
  target: ctx => inKeywordRow(ctx, '[data-fmt="bold"]'),
  checks: ctx => [{ label: tx('check.bold', { keyword: KEYWORD }), done: !!keywordLook(ctx).bold }],
  apply: ctx => {
    if (tutorialStyle(ctx))
      updateHighlightTokenStyle(getOpenProject(), ctx.styleId, KEYWORD, { bold: true }, keywordLook(ctx).color);
  },
};

/** Clicks a word of the preview: a keyword if there is one. */
function pickWord() {
  const lines = inEditor('.lang-preview__lines');
  const span = lines?.querySelector(`[data-t="${KEYWORD}"]`) ?? lines?.querySelector('[data-t]');
  if (!span)
    return;
  eventBus.emit(LANG_STYLE_EDITOR_EVENTS.tokenPicked, {
    tokenType: span.dataset.t,
    stateId: span.dataset.s || null,
    ruleId: span.dataset.r || null,
    customId: span.dataset.c || null,
    text: span.textContent,
  });
}

const pickStep = {
  title: () => tx('steps.pick.title'),
  text: stepText('pick'),
  target: previewBody,
  checks: ctx => {
    const picked = memory(ctx).picked;
    if (ctx.pickedAtStart === undefined)
      ctx.pickedAtStart = picked;
    return [{ label: tx('check.picked'), done: !!picked && picked !== ctx.pickedAtStart }];
  },
  apply: () => pickWord(),
};

const scopedStep = {
  title: () => tx('steps.scoped.title'),
  text: stepText('scoped'),
  target: () => pickedCard() ?? previewBody(),
  checks: ctx => [{ label: tx('check.scoped'), done: entryCount(tutorialStyle(ctx)) > (ctx.entriesAtStart ?? 0) }],
  apply: ctx => {
    if (!memory(ctx).picked)
      pickWord();
    const style = tutorialStyle(ctx);
    const picked = memory(ctx).picked;
    if (!style || !picked)
      return;
    // like "Own color ... only in state" of the clicked word
    if (!findStateEntry(style, picked.stateId, picked.tokenType)) {
      const { look } = resolveTokenLook(style, picked);
      const base = { color: look.color, bold: !!look.bold, italic: !!look.italic, underline: !!look.underline };
      updateHighlightStateTokenStyle(getOpenProject(), ctx.styleId, picked.stateId, picked.tokenType, {}, base);
    }
    eventBus.emit(LANG_STYLE_EDITOR_EVENTS.select, { kind: 'state', stateId: picked.stateId, tokenType: picked.tokenType });
  },
};

export const languageStyleEditorTutorial = defineTutorial({
  id: 'languageStyleEditor',
  viewId: 'languageStyleEditor',
  title: () => tx('title'),
  createContext: () => ({ sourceId: viewManager.getCurrentRoute()?.props?.styleId ?? null, styleId: null }),

  // the steps after the first one work on the tutorial style
  guard: ctx => {
    if (!ctx.styleId || isStyleOpen(ctx))
      return null;
    if (tutorialStyle(ctx))
      return { text: tx('guard.text', { name: styleName(ctx) }), actionLabel: tx('guard.action', { name: styleName(ctx) }), action: () => openStyle(ctx) };
    return {
      text: tx('guard.missing', { name: tx('styleName') }),
      actionLabel: tx('guard.create'),
      action: () => {
        ctx.colorAtStart = undefined;
        ctx.pickedAtStart = undefined;
        return createTutorialStyle(ctx) ? openStyle(ctx) : undefined;
      },
    };
  },

  steps: [
    {
      ...infoStep('intro'),
      backdrop: true,
      nextLabel: () => tx('steps.intro.next'),
      onNext: ctx => {
        if (!tutorialStyle(ctx) && !createTutorialStyle(ctx))
          return false;
        return openStyle(ctx);
      },
    },
    infoStep('header', () => inEditor('.lang-style-header')),
    infoStep('types', list),
    colorStep,
    boldStep,
    pickStep,
    scopedStep,
    infoStep('advanced', () => inEditor('.lss-advanced')),
    infoStep('text', () => inEditor('.lang-style-preview__toolbar')),
    {
      ...infoStep('finish'),
      nextLabel: () => tx('steps.finish.keep'),
      secondary: {
        label: () => tx('steps.finish.delete'),
        visible: ctx => !!tutorialStyle(ctx),
        action: ctx => deleteTutorialStyle(ctx),
      },
    },
  ],
});
