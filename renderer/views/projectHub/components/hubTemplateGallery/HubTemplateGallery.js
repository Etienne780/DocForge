// renderer/views/projectHub/components/hubTemplateGallery/HubTemplateGallery.js
import { Component } from '@core/Component.js';
import { session } from '@core/SessionState.js';
import { eventBus } from '@core/EventBus.js';
import { openModal, closeModal } from '@core/ModalBuilder.js';
import {
  getAllProjectPresets,
  projectPresetMatchesSearch,
  renameProjectPreset,
  removeProjectPreset,
} from '@data/ProjectManager.js';
import { escapeHTML } from '@common/Common.js';
import { buildNoMatchHTML } from '@common/SearchField.js';
import { buildConfirmationDeleteModal } from '@common/BaseModals.js';
import { startInlineRename } from '@common/InlineRename.js';
import { validateName, VALIDATION_TYPE } from '@common/Validations.js';
import { createActionMenu } from '@common/UIUtils.js';
import { addContextMenu } from '@common/MenuManager.js';
import { t } from '@core/i18n/I18n.js';

export default class HubTemplateGallery extends Component {

  async onLoad() {
    this._buildModals();
    this._renderPresets();

    const refresh = () => {
      this._renderPresets();
    };

    this.subscribe('state:change:projectPresets', refresh);
    this.subscribe('session:change:projectHubSearchQuery', refresh);
  }

  onDestroy() {
    this._deleteModal?.remove();
  }

  _buildModals() {
    this._deleteModal = buildConfirmationDeleteModal(this.elementId('delete-modal'), {
      title: t('hub.templates.deleteTitle'),
      onConfirm: () => {
        closeModal(this._deleteModal);
        removeProjectPreset(this._activePresetId);
        eventBus.emit('toast:show', { message: t('hub.templates.deleted'), type: 'success' });
      },
    });
  }

  _renderPresets() {
    // the inline rename input would be lost: its end renders
    if (this._renaming)
      return;

    const container = this.element('gallery-container');

    const presets = getAllProjectPresets();
    if (!presets || presets.length === 0) {
      container.innerHTML = `<div class="list-message list-message--center">${escapeHTML(t('hub.templates.empty'))}</div>`;
      return;
    }

    const searchQuery = session.get('projectHubSearchQuery');
    // built-in presets keep their order from PROJECT_PRESETS (names are translated, so sorting them would change it per language)
    const sorted = [...presets].sort((a, b) => {
      if (a.builtIn && b.builtIn)
        return presets.indexOf(a) - presets.indexOf(b);
      if (a.builtIn !== b.builtIn)
        return a.builtIn ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    let cardsHTML = '';
    sorted.forEach(preset => {
      if(searchQuery) {
        if(!projectPresetMatchesSearch(preset, searchQuery.toLowerCase()))
          return;
      }

      cardsHTML += this._createPresetCardHTML(preset);
    });

    container.innerHTML = cardsHTML || buildNoMatchHTML();
    this._bindCardEvents(container, sorted);
  }

  _createPresetCardHTML(preset) {
    const safeName = escapeHTML(preset.name);
    const safeDesc = escapeHTML(preset.description || '');

    const badgeHTML = preset.builtIn
      ? `<span class="form-tag">${escapeHTML(t('hub.templates.builtIn'))}</span>`
      : '<div class="template-card__actions"></div>';

    return `
      <div class="template-card" data-preset-id="${preset.id}">
        <div class="template-card__header">
          <span class="template-card__name">${safeName}</span>
          ${badgeHTML}
        </div>
        <span class="template-card__desc">${safeDesc}</span>
      </div>
    `;
  }

  _bindCardEvents(container, presets) {
    const cards = container.querySelectorAll('.template-card');
    cards.forEach(card => {
      const presetId = card.dataset.presetId;
      const preset = presets.find(p => p.id === presetId);

      const actionsContainer = card.querySelector('.template-card__actions');
      if (actionsContainer) {
        const actions = [
          { name: t('hub.templates.rename'), action: () => this._startRename(preset) },
          { name: t('hub.templates.delete'), danger: true, action: () => this._openDeleteModal(preset) },
        ];
        actionsContainer.append(createActionMenu(actions));
        addContextMenu(card, actions, 'dropdown--compact');
      }

      card.addEventListener('click', (event) => {
        if (event.target.closest('.menu-item'))
          return;

        if (preset) {
          eventBus.emit('show:modal:createProject', { preset });
        } else {
          console.warn(`[HubTemplateGallery] Preset with ID "${presetId}" not found`);
        }
      });
    });
  }

  /** Renames a template right in its card (Enter / blur saves, Escape cancels). */
  _startRename(preset) {
    const card = preset && this.element('gallery-container')
      ?.querySelector(`.template-card[data-preset-id="${CSS.escape(preset.id)}"]`);
    const nameEl = card?.querySelector('.template-card__name');
    if (!nameEl)
      return;

    this._renaming?.finish(false);
    this._renaming = startInlineRename(nameEl, {
      row: card,
      value: preset.name,
      ariaLabel: t('hub.templates.renameTitle'),
      validate: name => validateName(VALIDATION_TYPE.PROJECT, name),
      onSave: name => renameProjectPreset(preset.id, name),
      onEnd: () => {
        this._renaming = null;
        this._renderPresets();
      },
    });
  }

  _openDeleteModal(preset) {
    if (!preset)
      return;

    this._activePresetId = preset.id;
    const messageEl = this._deleteModal.querySelector('.modal__confirm-message');
    if (messageEl)
      messageEl.textContent = t('hub.templates.deleteMessage', { name: preset.name });
    openModal(this._deleteModal);
  }
}
