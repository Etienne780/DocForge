import { FILE_EXTENSION_SYNTAXDEFINITION } from '@core/AppMeta.js';
import { loadTargetProject, commitTargetProject } from '@common/ProjectPersistence.js';
import {
  buildImportEntityModal,
  assertImportSaved,
  getSelectedImportProjectId,
  parseImportLanguageEntity,
  createImportedLanguage,
} from './ImportModalHelper.js';
import { t } from '@core/i18n/I18n.js';

/** Language import (.dflang), with the styles included in the file. */
export function buildImportLanguageModal() {
  return buildImportEntityModal({
    modalId: 'application-import_language-modal',
    event: 'importLanguage',
    entity: 'language',
    extension: FILE_EXTENSION_SYNTAXDEFINITION,
    title: t('importModals.languageModal.title'),
    fromLabel: t('importModals.languageModal.from'),
    rows: [
      { label: t('importModals.languageModal.aliases'), attr: 'import-aliases' },
      { label: t('importModals.languageModal.styles'), attr: 'import-styles' },
    ],

    parse: parseImportLanguageEntity, // { lang, styles: [{ style, refs }] }
    getName: ({ lang }) => lang.name ?? t('importModals.languageModal.untitled'),
    renderPreview: (modal, { pending }) => {
      const { lang, styles } = pending;
      modal.querySelector('[data-import-aliases]').textContent = lang.aliases?.length ? lang.aliases.join(', ') : '-';
      const stylesEl = modal.querySelector('[data-import-styles]');
      stylesEl.textContent = styles.length ? t('importModals.included', { count: styles.length }) : '-';
      stylesEl.title = styles.map(s => s.style.name).join(', ');
    },
    importInto: _importLanguage,
  });
}

async function _importLanguage(modal, { pending }) {
  const { lang, styles } = createImportedLanguage(pending);

  const project = await loadTargetProject(getSelectedImportProjectId(modal));
  if (!project)
    throw new Error(t('importModals.projectNotLoaded'));

  assertImportSaved(await commitTargetProject(project, p => {
    p.languages ??= [];
    p.languages.push(lang);
    if (styles.length) {
      p.languagesStyles ??= [];
      p.languagesStyles.push(...styles);
    }
  }, 'languages'), project);

  return { name: lang.name, project };
}
