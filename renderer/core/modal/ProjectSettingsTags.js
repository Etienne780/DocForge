import { t } from '@core/i18n/I18n.js';
import { escapeHTML } from '@common/Common.js';
import { openMenu } from '@common/MenuManager.js';
import { askChoiceWithChecks } from '@common/BaseModals.js';
import { startInlineRename } from '@common/InlineRename.js';
import { bindColorSwatch, setSwatchColor, closeColorPicker } from '@common/ColorPicker.js';
import { getMoreIcon, getEditIcon, getTrashIcon } from '@ui/Icon.js';
import { isValidTagName, normalizeTagName } from '@core/tags/TagExpression.js';
import { createTag, getProjectTags, normalizeTagColor, collectUsedTagNames } from '@data/TagManager.js';

const tx = (key, vars) => escapeHTML(t(`tags.settings.${key}`, vars));

/**
 * Tag list of the project settings. Works on a copy, applied on save (setProjectTags).
 * Rename / delete of a used tag asks whether to change the project too.
 */
export class ProjectSettingsTags {
  constructor(container) {
    this._container = container;
    this._project = null;
    /** @type {Array<{ id: string, name: string, color: string, description: string }>} */
    this._tags = [];
    /** @type {Array<{ type: 'rename', oldName: string, newName: string } | { type: 'remove', name: string }>} */
    this._operations = [];
    this._initial = '';

    container.classList.add('project-tags');
    container.innerHTML = `
      <div class="project-tags__list" data-tag-list></div>
      <div class="form-row project-tags__add">
        <input type="text" class="form-input project-tags__new" data-tag-new placeholder="${tx('namePlaceholder')}" spellcheck="false" autocomplete="off">
        <button type="button" class="button button--secondary" data-tag-add>${tx('add')}</button>
      </div>
      <span class="body-label text-error invisible" data-tag-error>&nbsp;</span>`;

    this._list = container.querySelector('[data-tag-list]');
    this._newInput = container.querySelector('[data-tag-new]');
    this._error = container.querySelector('[data-tag-error]');
    this._cleanups = [];

    container.querySelector('[data-tag-add]').addEventListener('click', () => this._add());
    this._newInput.addEventListener('keydown', event => {
      if (event.key !== 'Enter')
        return;
      event.preventDefault();
      event.stopPropagation();
      this._add();
    });
    this._newInput.addEventListener('input', () => this._showError(''));

    // Escape: undo the field and leave it, the modal stays open
    container.addEventListener('focusin', event => {
      const input = event.target.closest('[data-tag-new], [data-tag-description]');
      if (input)
        input.dataset.focusValue = input.value;
    });
    container.addEventListener('keydown', event => {
      const input = event.target.closest('[data-tag-new], [data-tag-description]');
      if (!input || event.key !== 'Escape')
        return;
      event.preventDefault();
      event.stopPropagation();
      if (input.value !== input.dataset.focusValue) {
        input.value = input.dataset.focusValue ?? '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      input.blur();
    });

    this._list.addEventListener('click', event => this._onClick(event));
    // F2 renames the focused row (the global F2 is off in modals)
    this._list.addEventListener('keydown', event => {
      const row = event.target.closest('[data-tag-id]');
      const tag = row && this._findTag(row.dataset.tagId);
      if (event.key !== 'F2' || !tag || row.classList.contains('is-renaming'))
        return;
      event.preventDefault();
      event.stopPropagation();
      this._rename(tag, row);
    });
    this._list.addEventListener('input', event => {
      const input = event.target.closest('[data-tag-description]');
      const tag = input && this._findTag(input.closest('[data-tag-id]')?.dataset.tagId);
      if (tag)
        tag.description = input.value;
    });

    // Shift: quick actions instead of "⋯", not while typing
    const onShift = event => {
      if (event.key !== 'Shift')
        return;
      const typing = event.target instanceof Element && event.target.closest('input, textarea, [contenteditable="true"]');
      container.classList.toggle('project-tags--shift', event.type === 'keydown' && !typing);
    };
    document.addEventListener('keydown', onShift);
    document.addEventListener('keyup', onShift);
    window.addEventListener('blur', () => container.classList.remove('project-tags--shift'));
  }

  /** Shows the tags of a project, drops earlier changes. */
  load(project) {
    this._project = project;
    this._tags = structuredClone(getProjectTags(project));
    this._operations = [];
    this._initial = JSON.stringify(this._tags);
    this._newInput.value = '';
    this._showError('');
    this._render();
  }

  /** @returns {{ tags: Array, operations: Array, changed: boolean }} */
  getResult() {
    const changed = this._operations.length > 0 || JSON.stringify(this._tags) !== this._initial;
    return { tags: structuredClone(this._tags), operations: [...this._operations], changed };
  }

  /** On modal close. */
  close() {
    closeColorPicker();
  }

  _findTag(id) {
    return this._tags.find(tag => tag.id === id) ?? null;
  }

  /** @returns {string|null} error message */
  _nameError(name, exceptId = null) {
    if (!isValidTagName(name))
      return t('tags.settings.invalidName');
    const key = normalizeTagName(name);
    if (this._tags.some(tag => tag.id !== exceptId && normalizeTagName(tag.name) === key))
      return t('tags.settings.duplicateName');
    return null;
  }

  _showError(message) {
    this._error.textContent = message || ' ';
    this._error.classList.toggle('invisible', !message);
  }

  _add() {
    const name = this._newInput.value.trim();
    const error = this._nameError(name);
    if (error) {
      this._showError(error);
      return;
    }
    this._tags.push(createTag(name));
    this._newInput.value = '';
    this._showError('');
    this._render();
    this._newInput.focus();
  }

  _render() {
    this._cleanups.forEach(cleanup => cleanup());
    this._cleanups = [];
    closeColorPicker();

    if (!this._tags.length) {
      this._list.innerHTML = `<span class="body-label text-muted project-tags__empty">${tx('empty')}</span>`;
      return;
    }

    this._list.innerHTML = this._tags.map(tag => `
      <div class="project-tags__row" data-tag-id="${escapeHTML(tag.id)}" tabindex="0">
        <button type="button" class="color-swatch" data-tag-color title="${tx('color')}" aria-label="${tx('color')}"></button>
        <span class="project-tags__name" data-tag-name>${escapeHTML(tag.name)}</span>
        <input type="text" class="form-input project-tags__description" data-tag-description
          value="${escapeHTML(tag.description)}" placeholder="${tx('descriptionPlaceholder')}">
        <div class="project-tags__actions">
          <button type="button" class="icon-button icon-button--small project-tags__more" data-action="menu" title="${tx('moreShift')}" aria-label="${escapeHTML(t('common.moreActions'))}">${getMoreIcon()}</button>
          <button type="button" class="icon-button icon-button--small project-tags__quick-action" data-action="rename" title="${tx('rename')}" aria-label="${tx('rename')}">${getEditIcon()}</button>
          <button type="button" class="icon-button icon-button--small icon-button--danger project-tags__quick-action" data-action="delete" title="${tx('delete')}" aria-label="${tx('delete')}">${getTrashIcon()}</button>
        </div>
      </div>`).join('');

    const defaultColor = getComputedStyle(document.documentElement).getPropertyValue('--editor-color-tag').trim();
    for (const row of this._list.querySelectorAll('[data-tag-id]')) {
      const tag = this._findTag(row.dataset.tagId);
      const swatch = row.querySelector('[data-tag-color]');
      setSwatchColor(swatch, tag.color || defaultColor);
      this._cleanups.push(bindColorSwatch(swatch, {
        onInput: value => {
          tag.color = normalizeTagColor(value);
        },
      }));
    }
  }

  _onClick(event) {
    const button = event.target.closest('[data-action]');
    const row = event.target.closest('[data-tag-id]');
    const tag = row && this._findTag(row.dataset.tagId);
    if (!button || !tag)
      return;

    switch (button.dataset.action) {
      case 'menu':
        openMenu([
          { name: t('tags.settings.rename'), action: () => this._rename(tag, row) },
          { name: t('tags.settings.defaultColor'), disabled: !tag.color, action: () => {
            tag.color = '';
            this._render();
          } },
          { divider: true },
          { name: t('tags.settings.delete'), danger: true, action: () => this._delete(tag) },
        ], { anchor: button, align: 'end' }, { trigger: button });
        return;
      case 'rename':
        this._rename(tag, row);
        return;
      case 'delete':
        this._delete(tag);
        return;
    }
  }

  /** Inline rename, asks about the project if the tag is used. */
  _rename(tag, row) {
    const nameEl = row.querySelector('[data-tag-name]');
    startInlineRename(nameEl, {
      row,
      value: tag.name,
      ariaLabel: t('tags.settings.rename'),
      isValid: name => !this._nameError(name, tag.id),
      invalidMessage: t('tags.settings.invalidName'),
      onSave: async name => {
        const oldName = tag.name;
        let inProject = false;

        if (normalizeTagName(oldName) !== normalizeTagName(name) && this._isUsed(oldName)) {
          const { choice, checked } = await askChoiceWithChecks({
            title: t('tags.settings.renameTitle'),
            message: `${oldName} → ${name}`,
            checks: [{ id: 'project', label: t('tags.settings.renameInProject'), checked: true }],
            choices: [
              { id: 'cancel', label: t('common.cancel') },
              { id: 'rename', label: t('tags.settings.rename'), style: 'primary' },
            ],
          });
          if (choice !== 'rename')
            return;
          inProject = checked.includes('project');
        }

        tag.name = name;
        nameEl.textContent = name;
        if (inProject)
          this._operations.push({ type: 'rename', oldName, newName: name });
      },
      // no render: a click that ended the rename would hit a replaced row
      onEnd: () => setTimeout(() => {
        if (row.isConnected && (!document.activeElement || document.activeElement === document.body))
          row.focus();
      }),
    });
  }

  async _delete(tag) {
    const used = this._isUsed(tag.name);
    const { choice, checked } = await askChoiceWithChecks({
      title: t('tags.settings.deleteTitle'),
      message: t('tags.settings.deleteMessage', { name: tag.name }),
      checks: used ? [{ id: 'project', label: t('tags.settings.deleteInProject'), checked: true }] : [],
      choices: [
        { id: 'cancel', label: t('common.cancel') },
        { id: 'delete', label: t('tags.settings.delete'), style: 'danger' },
      ],
    });
    if (choice !== 'delete')
      return;

    this._tags = this._tags.filter(other => other !== tag);
    if (checked.includes('project'))
      this._operations.push({ type: 'remove', name: tag.name });
    this._render();
  }

  /** Used in the project, after the collected operations. */
  _isUsed(name) {
    const key = normalizeTagName(name);
    const used = new Set(collectUsedTagNames(this._project));
    for (const operation of this._operations) {
      if (operation.type === 'rename' && used.delete(normalizeTagName(operation.oldName)))
        used.add(normalizeTagName(operation.newName));
      else if (operation.type === 'remove')
        used.delete(normalizeTagName(operation.name));
    }
    return used.has(key);
  }
}
