import { buildStandardModal, openModal, closeModal } from '@core/ModalBuilder.js';
import { addModalEnterAction } from '@common/BaseModals.js';
import { escapeHTML, setHTML } from '@common/Common.js';
import { getInfoIcon } from '@ui/Icon.js';
import { EntryPicker } from '@common/EntryPicker.js';
import { TagExpressionInput, checkTagExpression } from '@common/TagExpressionInput.js';
import { isCheckedBoxActive, setCheckBox } from '@common/UIUtils.js';
import { normalizeNodeTagFields } from '@data/TagManager.js';
import { t } from '@core/i18n/I18n.js';

const tx = key => escapeHTML(t(`sidebar.nodeType.${key}`));
const checkboxRow = (role, label) => `
  <div class="node-type-modal_check" data-check-row>
    <button type="button" class="checkbox-element checked" data-checkbox="true" data-role="${role}"></button>
    <span>${escapeHTML(label)}</span>
  </div>`;
import {
  NODE_TYPE,
  NODE_TYPE_INFO,
  NODE_MERGE_MODE_INFO,
  MAX_SECTION_HEADING_LEVEL,
  getNodeType,
  getNodeMergeMode,
  resolveExportTree,
} from '@data/NodeTypes.js';

const PREVIEW_MAX_NAV_ITEMS = 20;
const PREVIEW_MAX_PAGES = 6;
const PREVIEW_MAX_SECTIONS = 12;

// shown in the preview when the entry has no children (yet)
const getSampleChildren = () => [
  {
    id: '__sample_a', name: t('sidebar.nodeType.sampleChildA'), type: NODE_TYPE.PAGE,
    children: [{ id: '__sample_a1', name: t('sidebar.nodeType.sampleGrandchild'), type: NODE_TYPE.PAGE, children: [] }],
  },
  { id: '__sample_b', name: t('sidebar.nodeType.sampleChildB'), type: NODE_TYPE.PAGE, children: [] },
];

/**
 * Settings of an entry: name and location (create only), type, tag condition.
 * The info button next to "Type" shows the navigation and pages the export would get.
 */
export class NodeSettingsModal {

  /**
   * @param {(localName: string) => string} elementId - instance-prefixed id builder of the owning component
   * @param {Object} [options]
   * @param {() => Object} [options.getProject] - for the location picker (create)
   */
  constructor(elementId, { getProject = () => null } = {}) {
    const nameId = elementId('node-type-name');
    const mergeId = elementId('node-type-merge');
    const locationId = elementId('node-type-location');
    const tagsId = elementId('node-type-tags');

    this._modal = buildStandardModal(elementId('node-type-modal'), {
      title: t('sidebar.nodeType.title'),
      bodyHTML: `
        <div class="form-group" data-role="name-group">
          <label class="form-label" for="${nameId}">${escapeHTML(t('common.name'))}</label>
          <input type="text" class="form-input" id="${nameId}" autocomplete="off" placeholder="${tx('namePlaceholder')}">
        </div>
        <div class="form-group form-group--spaced" data-role="location-group">
          <label class="form-label" for="${locationId}">${tx('location')}</label>
          <div data-role="location-picker"></div>
          <span class="node-type-modal_hint">${tx('locationHint')}</span>
        </div>
        <div class="form-group form-group--spaced">
          <div class="node-type-modal_label-row">
            <span class="form-label">${tx('type')}</span>
            <button type="button" class="icon-button icon-button--small node-type-modal_info" data-role="preview-info"
              title="${tx('previewTitle')}" aria-label="${tx('previewLabel')}" aria-expanded="false">
              ${getInfoIcon()}
            </button>
          </div>
          <div class="node-type-modal_preview hidden" data-role="preview"></div>
          <div class="node-type-modal_options">
            ${Object.entries(NODE_TYPE_INFO).map(([type, info]) => `
              <button type="button" class="node-type-modal_option" data-type="${type}">
                <span class="node-type-modal_option-title">${escapeHTML(info.label)}</span>
                <span class="node-type-modal_option-description">${escapeHTML(info.description)}</span>
              </button>`).join('')}
          </div>
        </div>
        <div class="form-group form-group--spaced" data-role="merge-group">
          <label class="form-label" for="${mergeId}">${tx('childrenOfChildren')}</label>
          <select id="${mergeId}">
            ${Object.entries(NODE_MERGE_MODE_INFO).map(([mode, info]) =>
              `<option value="${mode}">${escapeHTML(info.label)}</option>`).join('')}
          </select>
          <span class="node-type-modal_hint" data-role="merge-description"></span>
        </div>
        <div class="form-group form-group--spaced">
          <label class="form-label" for="${tagsId}">${tx('tags')}</label>
          <input type="text" class="form-input" id="${tagsId}" autocomplete="off" spellcheck="false" placeholder="${tx('tagsPlaceholder')}">
          <span class="node-type-modal_hint" data-role="tags-message">${tx('tagsHint')}</span>
          ${checkboxRow('inherit-tags', t('sidebar.nodeType.inheritTags'))}
          ${checkboxRow('propagate-tags', t('sidebar.nodeType.propagateTags'))}
        </div>`,
      primaryLabel: t('common.save'),
      wide: 'm',
      zIndex: '1001',
      onPrimary: () => this._submit(),
    });

    this._nameInput = this._modal.querySelector(`[id="${nameId}"]`);
    this._mergeSelect = this._modal.querySelector(`[id="${mergeId}"]`);
    this._previewInfo = this._modal.querySelector('[data-role="preview-info"]');
    this._nameGroup = this._modal.querySelector('[data-role="name-group"]');
    this._mergeGroup = this._modal.querySelector('[data-role="merge-group"]');
    this._mergeDescription = this._modal.querySelector('[data-role="merge-description"]');
    this._preview = this._modal.querySelector('[data-role="preview"]');
    this._locationGroup = this._modal.querySelector('[data-role="location-group"]');
    this._tagsInput = this._modal.querySelector(`[id="${tagsId}"]`);
    this._tagsMessage = this._modal.querySelector('[data-role="tags-message"]');
    this._inheritBox = this._modal.querySelector('[data-role="inherit-tags"]');
    this._propagateBox = this._modal.querySelector('[data-role="propagate-tags"]');
    this._getProject = getProject;
    this._tagsCompletion = new TagExpressionInput(this._tagsInput, { getProject });
    this._locationPicker = new EntryPicker(this._modal.querySelector('[data-role="location-picker"]'), {
      getProject,
      selectTabs: true,
      id: locationId,
    });

    this._modal.querySelectorAll('.node-type-modal_option').forEach(option => {
      option.addEventListener('click', () => {
        this._type = option.dataset.type;
        this._render();
      });
    });
    this._mergeSelect.addEventListener('change', () => {
      this._mergeDescendants = this._mergeSelect.value;
      this._render();
    });
    this._nameInput.addEventListener('input', () => this._renderPreview());
    this._tagsInput.addEventListener('input', () => this._renderTagsMessage());
    // the label toggles too
    this._modal.querySelectorAll('[data-check-row] span').forEach(label => {
      label.addEventListener('click', () => label.previousElementSibling?.click());
    });
    this._previewInfo.addEventListener('click', () => {
      this._previewVisible = !this._previewVisible;
      this._render();
    });
    addModalEnterAction(this._modal, { targetId: nameId });
    addModalEnterAction(this._modal, { targetId: tagsId });
  }

  destroy() {
    this._locationPicker?.destroy();
    this._tagsCompletion?.destroy();
    this._modal?.remove();
  }

  /**
   * @param {Object} options
   * @param {string} options.title
   * @param {string} options.primaryLabel
   * @param {boolean} options.showName - show the name input (create)
   * @param {string} [options.name]
   * @param {Object|null} [options.node] - existing node (its type, merge mode, tag fields and children are used)
   * @param {{ tabId: string, nodeId: string|null }|null} [options.location] - shows the location picker (create)
   * @param {(result: { name: string, type: string, mergeDescendants: string, location: Object|null,
   *   tagExpression: string, inheritTags: boolean, propagateTags: boolean }) => void} options.onSubmit
   */
  open({ title, primaryLabel, showName, name = '', node = null, location = null, onSubmit }) {
    this._node = node;
    this._showName = showName;
    this._onSubmit = onSubmit;
    this._type = getNodeType(node);
    this._mergeDescendants = getNodeMergeMode(node);
    this._previewVisible = false;

    this._modal.querySelector('.modal__title').textContent = title;
    this._modal.querySelector('[data-modal-primary]').textContent = primaryLabel;
    this._nameGroup.classList.toggle('hidden', !showName);
    this._showLocation = Boolean(location);
    this._locationGroup.classList.toggle('hidden', !location);
    this._locationPicker.setValue(location);
    this._nameInput.value = name;
    this._mergeSelect.value = this._mergeDescendants;

    const tagFields = normalizeNodeTagFields(node);
    this._tagsInput.value = tagFields.tagExpression;
    setCheckBox(this._inheritBox, tagFields.inheritTags);
    setCheckBox(this._propagateBox, tagFields.propagateTags);
    this._renderTagsMessage();

    this._render();
    openModal(this._modal);

    if (showName) {
      setTimeout(() => {
        this._nameInput.focus();
        this._nameInput.select();
      }, 80);
    }
  }

  _submit() {
    const name = this._nameInput.value.trim();
    if (this._showName && !name)
      return;

    const location = this._showLocation ? this._locationPicker.getValue() : null;
    if (this._showLocation && !location)
      return;

    const tagExpression = this._tagsInput.value.trim();
    if (checkTagExpression(tagExpression, this._getProject()).error) {
      this._tagsInput.focus();
      return;
    }

    closeModal(this._modal);
    this._onSubmit?.({
      name,
      type: this._type,
      mergeDescendants: this._mergeDescendants,
      location,
      tagExpression,
      inheritTags: isCheckedBoxActive(this._inheritBox),
      propagateTags: isCheckedBoxActive(this._propagateBox),
    });
    this._onSubmit = null;
  }

  _render() {
    this._modal.querySelectorAll('.node-type-modal_option').forEach(option => {
      option.classList.toggle('is-active', option.dataset.type === this._type);
    });

    this._mergeGroup.classList.toggle('hidden', this._type !== NODE_TYPE.MERGED);
    this._mergeDescription.textContent = NODE_MERGE_MODE_INFO[this._mergeDescendants]?.description ?? '';

    this._preview.classList.toggle('hidden', !this._previewVisible);
    this._previewInfo.classList.toggle('is-active', this._previewVisible);
    this._previewInfo.setAttribute('aria-expanded', String(this._previewVisible));
    this._renderPreview();
  }

  /** Error or unknown tags of the expression, else the hint. */
  _renderTagsMessage() {
    const { error, unknown } = checkTagExpression(this._tagsInput.value, this._getProject());
    const message = error
      ? t('sidebar.nodeType.tagsInvalid', { reason: error })
      : unknown.length ? unknown.map(name => t('tags.unknownTag', { name })).join(' ') : t('sidebar.nodeType.tagsHint');
    this._tagsMessage.textContent = message;
    this._tagsMessage.classList.toggle('text-error', Boolean(error));
    this._tagsMessage.classList.toggle('text-warning', !error && unknown.length > 0);
    this._tagsInput.classList.toggle('is-invalid', Boolean(error));
  }

  // ─── Preview ──────────────────────────────────────────────────────────────

  _renderPreview() {
    if (!this._previewVisible)
      return;

    const hasChildren = this._node?.children?.length > 0;
    const previewNode = {
      id: '__preview',
      name: (this._showName ? this._nameInput.value.trim() : this._node?.name) || t('sidebar.nodeType.entryFallback'),
      type: this._type,
      mergeDescendants: this._mergeDescendants,
      children: hasChildren ? this._node.children : getSampleChildren(),
    };
    const tree = resolveExportTree([previewNode]);

    const navCounter = { count: 0 };
    const navHTML = this._renderNav(tree.nav, previewNode.id, navCounter);
    const pagesHTML = tree.pages.length
      ? tree.pages.slice(0, PREVIEW_MAX_PAGES).map(page => this._renderPage(page, previewNode.id)).join('')
        + (tree.pages.length > PREVIEW_MAX_PAGES ? '<div class="node-type-preview_more">…</div>' : '')
      : `<div class="list-message">${tx('noPages')}</div>`;

    setHTML(this._preview, `
      ${hasChildren ? '' : `<div class="node-type-preview_note">${tx('exampleNote')}</div>`}
      <div class="node-type-preview_columns">
        <div class="node-type-preview_column">
          <div class="section-label form-section-label">${tx('navigation')}</div>
          <ul class="node-type-preview_nav">${navHTML}</ul>
        </div>
        <div class="node-type-preview_column">
          <div class="section-label form-section-label">${tx('pages')}</div>
          ${pagesHTML}
        </div>
      </div>`);
  }

  _renderNav(items, rootId, counter) {
    return items.map(item => {
      if (counter.count >= PREVIEW_MAX_NAV_ITEMS)
        return '';
      counter.count++;

      const classes = ['node-type-preview_nav-item'];
      if (item.kind === 'folder')
        classes.push('node-type-preview_nav-item--folder');
      if (item.node.id === rootId)
        classes.push('node-type-preview_nav-item--current');

      const suffix = item.kind === 'folder' ? ` <span class="node-type-preview_tag">${tx('folderTag')}</span>` : '';
      const children = item.children.length
        ? `<ul class="node-type-preview_nav">${this._renderNav(item.children, rootId, counter)}</ul>`
        : '';
      return `<li class="${classes.join(' ')}">${escapeHTML(item.node.name)}${suffix}${children}</li>`;
    }).join('');
  }

  _renderPage(page, rootId) {
    const sections = page.sections.slice(0, PREVIEW_MAX_SECTIONS).map(section => {
      const level = Math.min(1 + section.depth, MAX_SECTION_HEADING_LEVEL);
      const note = section.showContent ? '' : ` <span class="node-type-preview_tag">${tx('headingOnly')}</span>`;
      return `
        <li class="node-type-preview_section node-type-preview_section--depth-${Math.min(section.depth, 4)}">
          <span class="node-type-preview_tag">H${level}</span> ${escapeHTML(section.node.name)}${note}
        </li>`;
    }).join('');
    const more = page.sections.length > PREVIEW_MAX_SECTIONS ? '<li class="node-type-preview_more">…</li>' : '';
    const currentClass = page.node.id === rootId ? ' node-type-preview_page--current' : '';

    return `
      <div class="node-type-preview_page${currentClass}">
        <ul class="node-type-preview_sections">${sections}${more}</ul>
      </div>`;
  }
}
