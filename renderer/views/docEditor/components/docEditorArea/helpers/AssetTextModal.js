import { buildModal, openModal, onModalClose } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { buildNodePreview } from '@core/htmlBuilder/HtmlBuilder.js';
import { findAsset } from '@data/AssetManager.js';
import { getAssetCache } from '@data/AssetCache.js';
import { escapeHTML, setIframeContent, normalizeLineEndings } from '@common/Common.js';
import { t } from '@core/i18n/I18n.js';

let modalCounter = 0;

/**
 * Shows a whole text file (a click on a [text](assets/name) link in the preview),
 * highlighted like a code block with line numbers, in a large modal.
 * Text excerpts have their own dialog in the page (EmbedTypes renderText).
 * @param {object} options
 * @param {Object} options.project
 * @param {string} options.assetId
 * @param {string|null} [options.lang] - syntax definition of the embed
 * @param {Object|null} [options.theme] - doc theme of the preview
 */
export async function openAssetTextModal({ project, assetId, lang = null, theme = null }) {
  const asset = findAsset(project, assetId);
  const loaded = asset ? await getAssetCache(project).load(asset.id) : null;
  if (!loaded) {
    eventBus.emit('toast:show', { message: t('editor.assets.notFound'), type: 'error' });
    return;
  }

  const text = normalizeLineEndings(await loaded.blob.text());
  // a fence longer than every backtick run of the file
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map(run => run.length));
  const fence = '`'.repeat(Math.max(3, longest + 1));
  const langTag = lang && /^[\w#+.-]+$/.test(lang) ? lang : '';
  const markdown = `{numbers copy label="${asset.name.replace(/"/g, '')}"}\n${fence}${langTag}\n${text.replace(/\n$/, '')}\n${fence}`;

  const overlayId = `asset-text-${++modalCounter}`;
  const modal = buildModal(overlayId, {
    headerHTML: `
      <span class="modal__title">${escapeHTML(asset.name)}</span>
      <button class="icon-button" data-modal-close>✕</button>`,
    bodyHTML: '',
    footerHTML: `<button class="button button--secondary" data-modal-close>${escapeHTML(t('common.close'))}</button>`,
    extraClass: 'modal--wide-xl asset-text-modal',
  });

  const html = await buildNodePreview(markdown, project.session?.codeBlockCache ?? null, theme, project);
  // setHTML() drops iframes
  const frame = document.createElement('iframe');
  frame.className = 'asset-text-modal__frame';
  frame.title = asset.name;
  modal.querySelector('.modal__body').appendChild(frame);
  setIframeContent(frame, html);
  onModalClose(modal, () => setTimeout(() => {
    if (frame.src.startsWith('blob:'))
      URL.revokeObjectURL(frame.src);
    modal.remove();
  }, 300));
  openModal(modal);
}
