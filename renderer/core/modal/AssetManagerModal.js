import { buildDoneModal, openModal, closeModal, onModalClose, isModalOpen } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { pickImportFile } from '@core/PlatformFiles.js';
import { getEmbedTypeIds } from '@core/markdownParser/MarkdownParser.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { getPresetLanguages } from '@data/SyntaxDefinitionManager.js';
import { findAsset, getAssetBlob } from '@data/AssetManager.js';
import { getAssetCache } from '@data/AssetCache.js';
import { detectAssetPreviewType, getEmbedTypeLabel, updateAssetPreview, formatAssetSize } from '@data/AssetImport.js';
import { getAssetUsages, checkAssetName, renameAsset, replaceAssetFile, deleteAssets } from '@data/AssetEdit.js';
import { askChoice } from '@common/BaseModals.js';
import { escapeHTML, setIframeContent } from '@common/Common.js';
import { buildNodePreview } from '@core/htmlBuilder/HtmlBuilder.js';
import { getCurrentTheme } from '@data/DocThemeManager.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => escapeHTML(t(`projectModals.assets.${key}`, vars));

const modalId = 'application-asset_manager-modal';
const TEXT_PREVIEW_LINES = 12;

/**
 * Files of the open project: rename (links follow), preview type and syntax definition,
 * replace the file, delete, where they are used. Every change is applied right away (undo).
 * Event `show:modal:assetManager` { assetId?, onClose? }: assetId is selected first.
 */
export function buildAssetManagerModal() {
  let selectedId = null;
  let filter = '';
  let onClose = null;
  let renderToken = 0;

  const modal = buildDoneModal(modalId, {
    title: t('projectModals.assets.title'),
    doneLabel: t('common.close'),
    wide: 'xl',
    zIndex: '1050',
    bodyHTML: `
      <div class="asset-manager">
        <div class="asset-manager__sidebar">
          <input class="form-input" data-asset-search placeholder="${tx('search')}" spellcheck="false" autocomplete="off">
          <div class="asset-manager__list" data-asset-list></div>
          <button class="button button--secondary" data-asset-remove-unused></button>
        </div>
        <div class="asset-manager__detail" data-asset-detail></div>
      </div>`,
  });

  const list = modal.querySelector('[data-asset-list]');
  const detail = modal.querySelector('[data-asset-detail]');
  const removeUnused = modal.querySelector('[data-asset-remove-unused]');

  const render = () => {
    const project = getOpenProject();
    if (!project) {
      closeModal(modal);
      return;
    }
    const usages = getAssetUsages(project);
    const assets = [...(project.assets ?? [])].sort((a, b) => a.name.localeCompare(b.name));
    if (!findAsset(project, selectedId))
      selectedId = assets[0]?.id ?? null;
    _renderList(project, assets, usages);
    _renderDetail(project, usages);
  };

  const _renderList = (project, assets, usages) => {
    const query = filter.toLowerCase();
    const shown = assets.filter(asset => asset.name.toLowerCase().includes(query));
    list.innerHTML = shown.length ? shown.map(asset => {
      const unused = !usages.has(asset.name.toLowerCase());
      const type = asset.previewType ?? detectAssetPreviewType(project, asset);
      return `<button class="asset-manager__item${asset.id === selectedId ? ' asset-manager__item--active' : ''}" data-asset-id="${escapeHTML(asset.id)}">
          <span class="asset-manager__item-name" title="${escapeHTML(asset.name)}">${escapeHTML(asset.name)}</span>
          <span class="asset-manager__item-info">${escapeHTML(getEmbedTypeLabel(type))} · ${escapeHTML(formatAssetSize(asset.size))}${unused ? ` · <span class="asset-manager__unused">${tx('unused')}</span>` : ''}</span>
        </button>`;
    }).join('') : `<span class="form-tags-empty">${assets.length ? tx('noMatch') : tx('empty')}</span>`;

    const unusedCount = assets.filter(asset => !usages.has(asset.name.toLowerCase())).length;
    removeUnused.textContent = t('projectModals.assets.removeUnused', { count: unusedCount });
    removeUnused.disabled = unusedCount === 0;
  };

  const _renderDetail = (project, usages) => {
    const asset = findAsset(project, selectedId);
    const token = ++renderToken;
    if (!asset) {
      detail.innerHTML = `<div class="asset-manager__detail-empty"><span class="form-tags-empty">${tx('empty')}</span></div>`;
      return;
    }

    const detected = detectAssetPreviewType(project, asset);
    const effective = asset.previewType ?? detected;
    const lang = typeof asset.meta?.lang === 'string' ? asset.meta.lang : '';
    const used = usages.get(asset.name.toLowerCase()) ?? [];
    const size = asset.meta?.width > 0 && asset.meta?.height > 0 ? ` · ${asset.meta.width} × ${asset.meta.height} px` : '';
    const ext = asset.name.includes('.') ? asset.name.split('.').pop() : '?';

    detail.innerHTML = `
      <div class="asset-manager__preview" data-asset-preview>
        <span class="asset-manager__badge">${escapeHTML(ext)}</span>
      </div>
      <div class="asset-manager__info text-muted">${escapeHTML(asset.mime || '?')} · ${escapeHTML(formatAssetSize(asset.size))}${escapeHTML(size)}</div>

      <div class="asset-manager__detail-wrapper">
        <div class="form-group form-group--spaced">
          <label class="form-label" for="${modalId}-name">${tx('name')}</label>
          <input id="${modalId}-name" class="form-input" data-asset-name value="${escapeHTML(asset.name)}" spellcheck="false" autocomplete="off">
          <span class="body-label text-muted" data-asset-name-note>${tx('renameHint')}</span>
        </div>

        <div class="asset-manager__row asset-manager__row--fields form-group--spaced">
          <label class="asset-manager__field">
            <span class="form-label">${tx('shownAs')}</span>
            <select data-asset-type>
              <option value="">${escapeHTML(t('structure.embed.asAuto', { type: getEmbedTypeLabel(detected) }))}</option>
              ${getEmbedTypeIds().map(type => `<option value="${escapeHTML(type)}"${type === asset.previewType ? ' selected' : ''}>${escapeHTML(getEmbedTypeLabel(type))}</option>`).join('')}
            </select>
          </label>
          <label class="asset-manager__field${effective === 'text' ? '' : ' hidden'}" data-asset-lang-field>
            <span class="form-label">${tx('syntax')}</span>
            <select data-asset-lang>
              <option value="">${tx('noSyntax')}</option>
              ${_languageNames(project, lang).map(name => `<option value="${escapeHTML(name)}"${name === lang ? ' selected' : ''}>${escapeHTML(name)}</option>`).join('')}
            </select>
          </label>
        </div>
        <span class="body-label text-muted">${tx('shownAsHint')}</span>

        <div class="asset-manager__row form-group--spaced">
          <button class="button button--secondary" data-asset-replace>${tx('replace')}</button>
          <button class="button button--danger" data-asset-delete>${tx('delete')}</button>
        </div>

        <p class="form-section-label form-group--spaced">${tx('usages', { count: used.length })}</p>
        <div class="asset-manager__usages">
          ${used.length ? used.map(usage => `
            <button class="asset-manager__usage" data-open-node="${escapeHTML(usage.nodeId)}" title="${tx('openEntry')}">
              <span class="asset-manager__usage-name">${escapeHTML(usage.name)}</span>
              <span class="asset-manager__usage-tab text-muted">${escapeHTML(usage.tabName)}</span>
            </button>`).join('') : `<span class="form-tags-empty">${tx('notUsed')}</span>`}
        </div>
      </div>`;

    _bindDetail(project, asset);
    _renderPreview(project, asset, effective, token);
  };

  const _bindDetail = (project, asset) => {
    const nameInput = detail.querySelector('[data-asset-name]');
    const note = detail.querySelector('[data-asset-name-note]');
    let renaming = false;
    const check = () => {
      const name = nameInput.value;
      const problem = name === asset.name ? null : checkAssetName(project, asset.id, name);
      nameInput.classList.toggle('is-invalid', !!problem);
      note.textContent = problem ? problem.message : t('projectModals.assets.renameHint');
      note.classList.toggle('asset-manager__error', !!problem);
      return problem;
    };
    const reset = () => {
      nameInput.value = asset.name;
      check();
    };
    // leaving the field saves; an unusable name falls back to the old one
    const commit = async () => {
      if (renaming || nameInput.value === asset.name)
        return;
      if (check()) {
        reset();
        return;
      }
      renaming = true;
      await renameAsset(project, asset.id, nameInput.value);
      renaming = false;
    };
    nameInput.addEventListener('input', check);
    nameInput.addEventListener('blur', commit);
    nameInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        nameInput.blur();
      } else if (event.key === 'Escape') {
        // Escape: undo the field and leave it, the modal stays open
        event.preventDefault();
        event.stopPropagation();
        reset();
        nameInput.blur();
      }
    });

    const typeSelect = detail.querySelector('[data-asset-type]');
    const langSelect = detail.querySelector('[data-asset-lang]');
    const updatePreview = () => updateAssetPreview(project, asset.id, {
      previewType: typeSelect.value || null,
      lang: langSelect.value || null,
    });
    typeSelect.addEventListener('change', updatePreview);
    langSelect.addEventListener('change', updatePreview);

    detail.querySelector('[data-asset-replace]').addEventListener('click', async () => {
      const picked = await pickImportFile(['*'], { binary: true });
      if (picked.canceled)
        return;
      if (!picked.data) {
        eventBus.emit('toast:show', { message: picked.error ?? t('editor.assets.importFailed'), type: 'error' });
        return;
      }
      const result = await replaceAssetFile(project, asset.id, { name: picked.fileName, blob: new Blob([picked.data]) });
      if (result === 'same')
        eventBus.emit('toast:show', { message: t('projectModals.assets.sameFile'), type: 'info' });
      else if (result === 'replaced')
        selectedId = (project.assets ?? []).find(a => a.name === asset.name)?.id ?? null;
      render();
    });

    detail.querySelector('[data-asset-delete]').addEventListener('click', async () => {
      const count = getAssetUsages(project).get(asset.name.toLowerCase())?.length ?? 0;
      const ok = await _confirmDelete(
        t('projectModals.assets.deleteTitle'),
        count
          ? t('projectModals.assets.deleteUsedMessage', { name: asset.name, count })
          : t('projectModals.assets.deleteMessage', { name: asset.name }),
      );
      if (ok)
        await deleteAssets(project, [asset.id]);
    });

    detail.querySelectorAll('[data-open-node]').forEach(button => button.addEventListener('click', () => {
      closeModals();
      eventBus.emit('editor:open-node', { nodeId: button.dataset.openNode });
    }));
  };

  // blob URL of the text preview, revoked when it is replaced or the modal closes
  let previewFrame = null;
  const _disposeFrame = () => {
    if (previewFrame?.src.startsWith('blob:'))
      URL.revokeObjectURL(previewFrame.src);
    previewFrame = null;
  };

  /** Image: the image; text: the first lines; else the extension badge. */
  const _renderPreview = async (project, asset, type, token) => {
    if (type !== 'image' && type !== 'text')
      return;
    const blob = type === 'text' ? await getAssetBlob(project, asset) : null;
    const loaded = type === 'image' ? await getAssetCache(project).load(asset.id) : null;
    const box = detail.querySelector('[data-asset-preview]');
    if (token !== renderToken || !box)
      return;

    if (loaded) {
      const img = document.createElement('img');
      img.className = 'asset-manager__image';
      img.alt = asset.name;
      img.src = loaded.url;
      box.replaceChildren(img);
    } else if (blob) {
      // first lines as a code block with the syntax definition of the asset, like the embed
      const text = (await blob.slice(0, 64 * 1024).text()).split(/\r\n?|\n/).slice(0, TEXT_PREVIEW_LINES).join('\n');
      const lang = typeof asset.meta?.lang === 'string' && /^[\w#+.-]+$/.test(asset.meta.lang) ? asset.meta.lang : '';
      const fence = '`'.repeat(Math.max(3, 1 + Math.max(0, ...(text.match(/`+/g) ?? []).map(run => run.length))));
      const html = await buildNodePreview(`{label=none}\n${fence}${lang}\n${text}\n${fence}`, project.session?.codeBlockCache ?? null, getCurrentTheme(project), project, null, { bare: true });
      if (token !== renderToken || !box.isConnected)
        return;
      // setHTML() drops iframes
      const frame = document.createElement('iframe');
      frame.className = 'asset-manager__text';
      frame.title = asset.name;
      box.replaceChildren(frame);
      setIframeContent(frame, html);
      _disposeFrame();
      previewFrame = frame;
    }
  };

  /** Closes this modal and the one that opened it (going to an entry). */
  const closeModals = () => {
    const callback = onClose;
    onClose = null;
    closeModal(modal);
    callback?.({ leave: true });
  };

  list.addEventListener('click', event => {
    const item = event.target.closest('[data-asset-id]');
    if (!item)
      return;
    selectedId = item.dataset.assetId;
    render();
  });

  modal.querySelector('[data-asset-search]').addEventListener('input', event => {
    filter = event.target.value;
    render();
  });

  removeUnused.addEventListener('click', async () => {
    const project = getOpenProject();
    if (!project)
      return;
    const usages = getAssetUsages(project);
    const unused = (project.assets ?? []).filter(asset => !usages.has(asset.name.toLowerCase()));
    if (!unused.length)
      return;
    const ok = await _confirmDelete(
      t('projectModals.assets.removeUnusedTitle'),
      t('projectModals.assets.removeUnusedMessage', { count: unused.length, names: unused.slice(0, 5).map(a => a.name).join(', ') + (unused.length > 5 ? ', …' : '') }),
    );
    if (ok)
      await deleteAssets(project, unused.map(asset => asset.id));
  });

  // undo / redo and every change of the project while open
  eventBus.on('session:change', ({ key }) => {
    if (key === 'openProject' && isModalOpen(modal))
      render();
  });

  onModalClose(modal, () => {
    const callback = onClose;
    onClose = null;
    renderToken++;
    _disposeFrame();
    callback?.({ leave: false });
  });

  eventBus.on('show:modal:assetManager', ({ assetId = null, onClose: callback = null } = {}) => {
    if (!getOpenProject()) {
      eventBus.emit('toast:show', { message: t('projectModals.settings.noProject'), type: 'error' });
      return;
    }
    onClose = callback;
    selectedId = assetId;
    filter = '';
    modal.querySelector('[data-asset-search]').value = '';
    openModal(modal);
    render();
  });

  return modal;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function _confirmDelete(title, message) {
  return askChoice({
    title,
    message,
    choices: [
      { id: 'cancel', label: t('common.cancel') },
      { id: 'delete', label: t('common.delete'), style: 'danger' },
    ],
  }).then(choice => choice === 'delete');
}

function _languageNames(project, current) {
  const names = [...(project.languages ?? []), ...getPresetLanguages()].map(lang => lang.name).filter(Boolean);
  if (current)
    names.push(current);
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}

