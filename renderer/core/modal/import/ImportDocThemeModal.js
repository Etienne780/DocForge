import { FILE_EXTENSION_DOCTHEME, THEME_SCHEMA_VERSION } from '@core/AppMeta.js';
import { unwrapEntity } from '@core/Envelope.js';
import { generateDocThemeId } from '@data/DocThemeManager.js';
import { migrateTheme } from '@migration/ThemeMigration.js';
import { loadTargetProject, commitTargetProject } from '@common/ProjectPersistence.js';
import {
  buildImportEntityModal,
  assertImportSaved,
  getSelectedImportProjectId,
  parseImportLanguageEntity,
  createImportedLanguage,
} from './ImportModalHelper.js';
import { t } from '@core/i18n/I18n.js';

/** Doc theme import (.dftheme), with the languages included in the file. */
export function buildImportDocThemeModal() {
  return buildImportEntityModal({
    modalId: 'application-import_doc_theme-modal',
    event: 'importDocTheme',
    entity: 'theme',
    extension: FILE_EXTENSION_DOCTHEME,
    title: t('importModals.themeModal.title'),
    fromLabel: t('importModals.themeModal.from'),
    rows: [{ label: t('importModals.themeModal.languages'), attr: 'import-languages' }],

    parse: obj => {
      const theme = unwrapEntity(obj, migrateTheme, THEME_SCHEMA_VERSION);
      if (!theme)
        return null;
      const languages = Array.isArray(obj.languages) ? obj.languages.map(parseImportLanguageEntity).filter(Boolean) : [];
      return { theme, languages };
    },
    getName: ({ theme }) => theme.name ?? t('importModals.themeModal.untitled'),
    renderPreview: (modal, { pending }) => {
      const languagesEl = modal.querySelector('[data-import-languages]');
      languagesEl.textContent = pending.languages.length ? t('importModals.included', { count: pending.languages.length }) : '-';
      languagesEl.title = pending.languages.map(l => l.lang.name).join(', ');
    },
    importInto: _importTheme,
  });
}

async function _importTheme(modal, { pending }) {
  // copy, so a failed import can be retried with the original mapping
  const theme = {
    ...JSON.parse(JSON.stringify(pending.theme)),
    id: generateDocThemeId(),
    builtIn: false,
    createdAt: Date.now(),
    lastOpenedAt: Date.now(),
  };

  // included languages get new ids -> the theme's language -> style mapping follows them
  const languages = pending.languages.map(createImportedLanguage);
  const langStyleIds = theme.settings?.langStyleIds;
  for (const { lang, oldLangId, styleIdMap } of languages) {
    const entry = langStyleIds?.[oldLangId];
    if (!entry)
      continue;
    delete langStyleIds[oldLangId];
    langStyleIds[lang.id] = { ...entry, id: styleIdMap[entry.id] ?? entry.id };
  }

  const project = await loadTargetProject(getSelectedImportProjectId(modal));
  if (!project)
    throw new Error(t('importModals.projectNotLoaded'));

  if (languages.length) {
    assertImportSaved(await commitTargetProject(project, p => {
      p.languages ??= [];
      p.languagesStyles ??= [];
      for (const { lang, styles } of languages) {
        p.languages.push(lang);
        p.languagesStyles.push(...styles);
      }
    }, 'languages'), project);
  }

  assertImportSaved(await commitTargetProject(project, p => {
    p.themes ??= [];
    p.themes.push(theme);
  }, 'themes'), project);

  return { name: theme.name, project };
}
