import { FILE_EXTENSION_DOCTHEME, THEME_SCHEMA_VERSION } from '@core/AppMeta.js';
import { wrapEntity } from '@core/Envelope.js';
import { findDocTheme } from '@data/DocThemeManager.js';
import { escapeHTML } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';
import { buildExportEntityModal, buildExportCheckRowsHTML, getCheckedExportItems } from './ExportModalHelper.js';
import { buildLanguageExportEntity } from './ExportLanguageModal.js';
const tx = (key, vars) => escapeHTML(t(`exportModals.${key}`, vars));

const LANGUAGE_ATTR = 'export-language';

/** Doc theme export (.dftheme), optionally with the project's own languages. Payload: { project, themeId } */
export function buildExportDocThemeModal() {
  return buildExportEntityModal({
    modalId: 'application-export_doc_theme-modal',
    event: 'exportDocTheme',
    entity: 'theme',
    extension: FILE_EXTENSION_DOCTHEME,
    bodyHTML: `
    <div data-export-languages-section>
      <div class="section-label form-section-label">${tx('theme.includeLanguages')}</div>
      <div class="style-list_scroll" data-export-languages></div>
    </div>`,

    find: ({ project, themeId }) => findDocTheme(themeId, project?.themes),
    onOpen: (modal, ctx) => {
      // only the project's own languages - built-in languages exist in every project
      ctx.languages = ctx.project?.languages ?? [];
      modal.querySelector('[data-export-languages-section]').classList.toggle('hidden', !ctx.languages.length);
      modal.querySelector('[data-export-languages]').innerHTML =
        `<div class="form-tabel">${buildExportCheckRowsHTML(ctx.languages, LANGUAGE_ATTR)}</div>`;
    },
    buildFile: (modal, { item: theme, project, languages }) => {
      // languages (with their project styles) sit next to the theme data, so the
      // file stays readable as a plain theme
      const entity = wrapEntity('theme', THEME_SCHEMA_VERSION, theme);
      const selected = getCheckedExportItems(modal, languages, LANGUAGE_ATTR);
      if (selected.length) {
        entity.languages = selected.map(lang => buildLanguageExportEntity(
          lang,
          (project?.languagesStyles ?? []).filter(style => style.langId === lang.id),
        ));
      }
      return entity;
    },
  });
}
