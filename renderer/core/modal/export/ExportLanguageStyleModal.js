import { FILE_EXTENSION_LANGUAGE_STYLE, LANGUAGE_STYLE_SCHEMA_VERSION, SYNTAX_DEFINITION_SCHEMA_VERSION } from '@core/AppMeta.js';
import { wrapEntity } from '@core/Envelope.js';
import { findHighlightStyle, findSyntaxDefinition, buildHighlightStyleRefs } from '@data/SyntaxDefinitionManager.js';
import { escapeHTML } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';
import { buildExportEntityModal } from './ExportModalHelper.js';
const tx = (key, vars) => escapeHTML(t(`exportModals.${key}`, vars));

/** Language style export (.dflangstyle), with its language if that is not built in. Payload: { project, styleId } */
export function buildExportLanguageStyleModal() {
  return buildExportEntityModal({
    modalId: 'application-export_language_style-modal',
    event: 'exportLanguageStyle',
    entity: 'style',
    extension: FILE_EXTENSION_LANGUAGE_STYLE,
    bodyHTML: `
    <div class="form-tabel">
      <div class="row">
        <span class="text-muted">${tx('style.language')}</span>
        <span class="form-tag form--accent" data-export-lang-name>-</span>
      </div>
      <div class="row">
        <span class="text-muted" data-export-lang-info></span>
      </div>
    </div>`,

    find: ({ project, styleId }) => findHighlightStyle(project, styleId),
    onOpen: (modal, ctx) => {
      const lang = ctx.lang = findSyntaxDefinition(ctx.item.langId, ctx.project?.languages);
      modal.querySelector('[data-export-lang-name]').textContent = lang?.name ?? t('exportModals.style.unknownLanguage');
      modal.querySelector('[data-export-lang-info]').textContent = !lang
        ? t('exportModals.style.langMissing')
        : t(lang.builtIn ? 'exportModals.style.langBuiltIn' : 'exportModals.style.langCustom');
    },
    buildFile: (modal, { item: style, lang }) => wrapEntity('languageStyle', LANGUAGE_STYLE_SCHEMA_VERSION, {
      style,
      refs: buildHighlightStyleRefs(style, lang),
      language: lang && !lang.builtIn ? wrapEntity('language', SYNTAX_DEFINITION_SCHEMA_VERSION, lang) : null,
    }),
  });
}
