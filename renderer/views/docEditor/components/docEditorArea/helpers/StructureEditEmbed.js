import { escapeHTML } from '@common/Common.js';
import {
  resolveEmbedTarget, resolveEmbedType, getEmbedType, getEmbedTypeIds, getEmbedTypeProps, getEmbedTextLanguage,
  parseEmbedLength, EMBED_TEXT_DEFAULT_LINES, EMBED_TEXT_ALL_LINES,
} from '@core/markdownParser/MarkdownParser.js';
import { closeModal } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { getAssetPath, findAsset } from '@data/AssetManager.js';
import { getAssetCache } from '@data/AssetCache.js';
import { detectAssetPreviewType, getEmbedTypeLabel } from '@data/AssetImport.js';
import { ClipEditor } from './ClipEditor.js';
import { formatPropertyList } from './EditorStructures.js';
import { addCheckboxEventListener, isCheckedBoxActive } from '@common/UIUtils.js';
import { t } from '@core/i18n/I18n.js';

const tx = (key, vars) => escapeHTML(t(`structure.embed.${key}`, vars));

const ALIGNS = ['left', 'center', 'right'];
const FLOATS = ['left', 'right'];
const DISPLAYS = ['block', 'inline'];
const LENGTH_REGEX = /^\d+(?:\.\d+)?(?:px|%)?$/;

/**
 * Form of an embed (`{props}![alt](target)`) or a normal link (`[text](target)`) in the
 * structure edit modal: "Show preview" switches between them (the `!`), target and
 * alt / link text, the preview type (`as=`), the common layout properties, the fields of the
 * type (image: fit + clip editor, text: lines + language), properties without effect
 * for the type (can be removed) and, for assets, a button to the asset manager.
 *
 * @param {object} options
 * @param {{ props: Object, alt: string, target: string, title: string, preview?: boolean }} options.embed - as written
 * @param {Object} options.project
 * @param {string[]} options.languages - suggestions for `lang`
 * @param {string} options.overlayId
 * @returns {{ html: () => string, bind: (modal: HTMLElement) => void, read: (modal: HTMLElement) => Object|null }}
 *   read: { text, props?, bare? } (props / bare: the properties and the embed without them, not for a link)
 */
export function createEmbedForm({ embed, project, languages, overlayId }) {
  const state = {
    props: { ...embed.props },
    removed: new Set(),
    clipEditor: null,
    typeId: null,
  };
  const id = name => `${overlayId}-${name}`;

  const html = () => `
    <div class="structure-edit__check">
      <button class="checkbox-element" data-checkbox="${embed.preview === false ? 'false' : 'true'}" data-embed-preview aria-label="${tx('preview')}"></button>
      <span>${tx('preview')}</span>
    </div>

    <div class="form-group form-group--spaced">
      <label class="form-label" for="${id('target')}">${tx('target')}</label>
      <input id="${id('target')}" class="form-input" data-embed-field="target" list="${id('assets')}"
        value="${escapeHTML(embed.target.replace(/^<|>$/g, ''))}" spellcheck="false" autocomplete="off">
      <datalist id="${id('assets')}">
        ${(project?.assets ?? []).map(asset => `<option value="${escapeHTML(getAssetPath(asset))}"></option>`).join('')}
      </datalist>
      <span class="structure-edit__hint" data-embed-target-note></span>
    </div>

    <div class="form-group form-group--spaced">
      <label class="form-label" for="${id('alt')}" data-embed-alt-label>${embed.preview === false ? tx('linkText') : tx('alt')}</label>
      <input id="${id('alt')}" class="form-input" data-embed-field="alt" value="${escapeHTML(embed.alt.replace(/\\([[\]\\])/g, '$1'))}" autocomplete="off">
    </div>

    <div data-embed-preview-fields${embed.preview === false ? ' class="hidden"' : ''}>
    <div class="form-group form-group--spaced">
      <label class="form-label" for="${id('as')}">${tx('as')}</label>
      <select id="${id('as')}" class="structure-edit__select" data-embed-field="as"></select>
    </div>

    <div class="structure-edit__section">${tx('layout')}</div>
    <div class="structure-edit__row structure-edit__row--wrap">
      ${_lengthField('width', tx('width'), state.props.width)}
      ${_lengthField('height', tx('height'), state.props.height)}
      ${_selectField('display', tx('displayMode'), DISPLAYS, state.props.display, tx('auto'))}
      ${_selectField('align', tx('align'), ALIGNS, state.props.align, tx('none'))}
      ${_selectField('float', tx('float'), FLOATS, state.props.float, tx('none'))}
    </div>
    <div class="form-group form-group--spaced">
      <label class="form-label" for="${id('caption')}">${tx('caption')}</label>
      <input id="${id('caption')}" class="form-input" data-embed-field="caption"
        value="${escapeHTML(typeof state.props.caption === 'string' ? state.props.caption : '')}" autocomplete="off">
    </div>

    <div data-embed-type-fields></div>
    <div data-embed-unused></div>
    </div>
    <div data-embed-asset></div>`;

  const bind = modal => {
    const targetInput = modal.querySelector('[data-embed-field="target"]');
    const asSelect = modal.querySelector('[data-embed-field="as"]');
    _renderAsOptions(modal, state.props.as);
    _renderTypeArea(modal);

    targetInput.addEventListener('change', () => {
      _collectTypeFields(modal);
      _renderAsOptions(modal, asSelect.value);
      _renderTypeArea(modal);
    });
    asSelect.addEventListener('change', () => {
      _collectTypeFields(modal);
      _renderTypeArea(modal);
    });
    // without preview a normal link: no preview type and layout
    addCheckboxEventListener(modal.querySelector('[data-embed-preview]'), checked => {
      modal.querySelector('[data-embed-preview-fields]').classList.toggle('hidden', !checked);
      modal.querySelector('[data-embed-alt-label]').textContent = t(`structure.embed.${checked ? 'alt' : 'linkText'}`);
    });
  };

  /** Target and preview type as the builder resolves them. */
  const _resolve = modal => {
    const raw = modal.querySelector('[data-embed-field="target"]').value.trim();
    const as = modal.querySelector('[data-embed-field="as"]').value;
    const target = resolveEmbedTarget(raw, project);
    const missing = target.kind === 'other' || (target.kind === 'asset' && !target.asset);
    const type = missing ? null : resolveEmbedType(target, as ? { as } : {}, { project });
    const detected = missing ? null : resolveEmbedType(target, {}, { project });
    return { raw, target, type, detected, missing };
  };

  const _renderAsOptions = (modal, current) => {
    const select = modal.querySelector('[data-embed-field="as"]');
    const { detected } = _resolve(modal);
    const auto = detected ? tx('asAuto', { type: getEmbedTypeLabel(detected.id) }) : tx('asAutoMissing');
    select.innerHTML = `<option value="">${auto}</option>`
      + getEmbedTypeIds().map(type => `<option value="${escapeHTML(type)}"${type === current ? ' selected' : ''}>${escapeHTML(getEmbedTypeLabel(type))}</option>`).join('');
  };

  /** Fields of the type, properties without effect and the asset defaults. */
  const _renderTypeArea = modal => {
    const { target, type, missing } = _resolve(modal);
    state.typeId = type?.id ?? null;
    state.clipEditor = null;

    modal.querySelector('[data-embed-target-note]').textContent = missing
      ? t(target.kind === 'asset' ? 'structure.embed.assetMissing' : 'structure.embed.targetUnknown')
      : '';

    const fields = modal.querySelector('[data-embed-type-fields]');
    if (type?.id === 'image') {
      fields.innerHTML = `
        <div class="structure-edit__section">${tx('image')}</div>
        <div class="form-group">
          <label class="form-label" for="${id('fit')}">${tx('fit')}</label>
          <select id="${id('fit')}" class="structure-edit__select" data-embed-field="fit">
            <option value="contain"${state.props.fit !== 'cover' ? ' selected' : ''}>${tx('fitContain')}</option>
            <option value="cover"${state.props.fit === 'cover' ? ' selected' : ''}>${tx('fitCover')}</option>
          </select>
          <span class="structure-edit__hint">${tx('fitHint')}</span>
        </div>
        <div class="form-group form-group--spaced">
          <label class="form-label">${tx('clip.title')}</label>
          <div data-embed-clip></div>
        </div>`;
      _createClipEditor(fields.querySelector('[data-embed-clip]'), target);
    } else if (type?.id === 'text') {
      const lang = typeof state.props.lang === 'string' ? state.props.lang : '';
      const defaultLang = getEmbedTextLanguage(target, {}, { project }) ?? tx('noLanguage');
      fields.innerHTML = `
        <div class="structure-edit__section">${tx('text')}</div>
        <div class="structure-edit__row structure-edit__row--wrap">
          <label class="structure-edit__field">
            <span class="structure-edit__label">${tx('lines')}</span>
            <input class="form-input structure-edit__number" data-embed-field="lines" list="${id('lines')}"
              value="${escapeHTML(typeof state.props.lines === 'string' ? state.props.lines : '')}" placeholder="${EMBED_TEXT_DEFAULT_LINES}">
          </label>
          <datalist id="${id('lines')}"><option value="${EMBED_TEXT_ALL_LINES}"></option></datalist>
          <label class="structure-edit__field">
            <span class="structure-edit__label">${tx('language')}</span>
            <input class="form-input" data-embed-field="lang" list="${id('languages')}" value="${escapeHTML(lang)}"
              placeholder="${escapeHTML(defaultLang)}" spellcheck="false" autocomplete="off">
          </label>
          <datalist id="${id('languages')}">
            ${languages.map(name => `<option value="${escapeHTML(name)}"></option>`).join('')}
          </datalist>
        </div>
        <span class="structure-edit__hint">${tx('textHint')}</span>`;
    } else {
      fields.innerHTML = '';
    }

    _renderUnused(modal);
    _renderAssetInfo(modal, target);
  };

  const _createClipEditor = (container, target) => {
    const meta = target.asset?.meta;
    const size = meta?.width > 0 && meta?.height > 0 ? { width: meta.width, height: meta.height } : null;
    const editor = new ClipEditor(container, {
      src: target.kind === 'url' ? target.href : null,
      size,
      clip: typeof state.props.clip === 'string' ? state.props.clip : null,
    });
    state.clipEditor = editor;
    if (target.kind === 'asset' && target.asset) {
      getAssetCache(project).load(target.asset.id).then(loaded => {
        if (loaded && state.clipEditor === editor)
          editor.setSource(loaded.url);
      });
    }
  };

  /** Properties the type doesn't use: kept in the text, can be removed here. */
  const _renderUnused = modal => {
    // without a type (target not found) nothing is marked
    const known = new Set(getEmbedTypeProps(getEmbedType(state.typeId)));
    const unused = state.typeId ? Object.keys(state.props).filter(name => !known.has(name)) : [];
    const box = modal.querySelector('[data-embed-unused]');
    if (!unused.length) {
      box.innerHTML = '';
      return;
    }
    box.innerHTML = `
      <div class="structure-edit__section">${tx('unused')}</div>
      <div class="structure-edit__hint">${tx('unusedHint')}</div>
      <div class="structure-edit__unused">
        ${unused.map(name => {
          const value = state.props[name];
          const text = value === true ? name : `${name}=${value}`;
          return `<div class="structure-edit__unused-row${state.removed.has(name) ? ' structure-edit__unused-row--removed' : ''}" data-unused="${escapeHTML(name)}">
            <code>${escapeHTML(text)}</code>
            <button class="button button--secondary" data-unused-toggle>${state.removed.has(name) ? tx('keep') : tx('remove')}</button>
          </div>`;
        }).join('')}
      </div>`;
    box.querySelectorAll('[data-unused-toggle]').forEach(button => button.addEventListener('click', () => {
      const name = button.closest('[data-unused]').dataset.unused;
      if (state.removed.has(name))
        state.removed.delete(name);
      else
        state.removed.add(name);
      _renderUnused(modal);
    }));
  };

  /** The asset of the target: how it is shown by default, a button to the asset manager. */
  const _renderAssetInfo = (modal, target) => {
    const box = modal.querySelector('[data-embed-asset]');
    const asset = target.kind === 'asset' ? target.asset : null;
    if (!asset) {
      box.innerHTML = '';
      return;
    }
    const type = asset.previewType ?? detectAssetPreviewType(project, asset);
    box.innerHTML = `
      <div class="structure-edit__asset">
        <span class="structure-edit__hint">${tx('assetInfo', { name: asset.name, type: getEmbedTypeLabel(type) })}</span>
        <button class="button button--secondary" data-embed-manage>${tx('manageAsset')}</button>
      </div>`;
    box.querySelector('[data-embed-manage]').addEventListener('click', () => _openAssetManager(modal, asset.id));
  };

  /** Asset manager on top; afterwards the target follows a rename and the type area is rendered again. */
  const _openAssetManager = (modal, assetId) => {
    eventBus.emit('show:modal:assetManager', {
      assetId,
      onClose: ({ leave }) => {
        if (leave) {
          closeModal(modal);
          return;
        }
        // replaced: new id, same name
        const asset = findAsset(project, assetId) ?? _resolve(modal).target.asset;
        const targetInput = modal.querySelector('[data-embed-field="target"]');
        if (asset)
          targetInput.value = getAssetPath(asset);
        _collectTypeFields(modal);
        _renderAsOptions(modal, modal.querySelector('[data-embed-field="as"]').value);
        _renderTypeArea(modal);
      },
    });
  };

  /** Keeps the values of the type fields before they are rendered again. */
  const _collectTypeFields = modal => {
    if (state.typeId === 'image') {
      _setValue(state.props, 'fit', modal.querySelector('[data-embed-field="fit"]')?.value === 'cover' ? 'cover' : '');
      _setValue(state.props, 'clip', state.clipEditor?.getClipText() ?? '');
    } else if (state.typeId === 'text') {
      _setValue(state.props, 'lines', modal.querySelector('[data-embed-field="lines"]')?.value.trim() ?? '');
      _setValue(state.props, 'lang', modal.querySelector('[data-embed-field="lang"]')?.value.trim() ?? '');
    }
  };

  const read = modal => {
    const field = name => modal.querySelector(`[data-embed-field="${name}"]`);
    let valid = true;
    const invalid = input => {
      _markInvalid(input);
      valid = false;
    };

    const targetInput = field('target');
    if (!targetInput.value.trim())
      invalid(targetInput);

    const { raw } = _resolve(modal);
    const target = /\s/.test(raw) && !/^<.*>$/.test(raw) ? `<${raw}>` : raw;
    const alt = field('alt').value.replace(/[[\]\\]/g, '\\$&');
    // a normal link: no properties and no title (a link has none)
    if (!isCheckedBoxActive(modal.querySelector('[data-embed-preview]')))
      return valid ? { text: `[${alt}](${target})` } : null;

    for (const name of ['width', 'height']) {
      const input = field(name);
      const value = input.value.trim();
      if (value && (!LENGTH_REGEX.test(value) || !parseEmbedLength(value)))
        invalid(input);
    }
    const lines = field('lines');
    if (lines && lines.value.trim() && !/^\d+$/.test(lines.value.trim()) && lines.value.trim().toLowerCase() !== EMBED_TEXT_ALL_LINES)
      invalid(lines);
    if (!valid)
      return null;

    _collectTypeFields(modal);
    const props = { ...state.props };
    for (const name of ['width', 'height', 'display', 'align', 'float', 'caption', 'as'])
      _setValue(props, name, field(name).value.trim());
    for (const name of state.removed)
      delete props[name];

    const title = embed.title ? ` "${embed.title}"` : '';
    const ordered = _orderProps(props);
    const list = formatPropertyList(ordered);
    const bare = `![${alt}](${target}${title})`;

    return { text: `${list ? `{${list}}` : ''}${bare}`, props: ordered, bare };
  };

  return { html, bind, read };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Common properties first, in a fixed order, then the others as they were. */
function _orderProps(props) {
  const order = ['as', 'width', 'height', 'display', 'align', 'float', 'fit', 'clip', 'lines', 'lang', 'caption'];
  const sorted = {};
  for (const name of order) {
    if (name in props)
      sorted[name] = props[name];
  }
  for (const [name, value] of Object.entries(props)) {
    if (!(name in sorted))
      sorted[name] = value;
  }
  return sorted;
}

function _setValue(props, name, value) {
  if (value)
    props[name] = value;
  else
    delete props[name];
}

function _lengthField(name, label, value) {
  return `
    <label class="structure-edit__field">
      <span class="structure-edit__label">${label}</span>
      <input class="form-input structure-edit__number" data-embed-field="${name}"
        value="${escapeHTML(typeof value === 'string' ? value : '')}" placeholder="px / %" spellcheck="false" autocomplete="off">
    </label>`;
}

function _selectField(name, label, values, current, emptyLabel) {
  return `
    <label class="structure-edit__field">
      <span class="structure-edit__label">${label}</span>
      <select class="structure-edit__select" data-embed-field="${name}">
        <option value="">${emptyLabel}</option>
        ${values.map(v => `<option value="${v}"${v === current ? ' selected' : ''}>${tx(`values.${v}`)}</option>`).join('')}
      </select>
    </label>`;
}

function _markInvalid(input) {
  input.classList.add('structure-edit__invalid');
  input.addEventListener('input', () => input.classList.remove('structure-edit__invalid'), { once: true });
  input.focus();
}
