import { buildDoneModal, openModal } from '@core/ModalBuilder.js';
import { session } from '@core/SessionState.js';
import { TagSelection } from '@common/TagSelection.js';
import { escapeHTML } from '@common/Common.js';
import { ItemMenu } from '@common/ItemMenu.js';
import { getExportProfiles, findExportProfile } from '@data/ExportProfileManager.js';
import { t } from '@core/i18n/I18n.js';

/** Active tags of the preview filter, null: unfiltered. */
export function getPreviewActiveTags() {
  return session.get('previewTagFilter')?.tags ?? null;
}

/** Tag filter of the preview (session.previewTagFilter), applies live. Export profiles give their tags. */
export class PreviewFilterModal {
  /** @param {string} id @param {{ getProject: () => Object|null }} options */
  constructor(id, { getProject }) {
    this._getProject = getProject;
    this._modal = buildDoneModal(id, {
      title: t('tags.preview.title'),
      bodyHTML: '',
      wide: 's',
    });
    const body = this._modal.querySelector('.modal__body');

    this._profileRow = document.createElement('div');
    this._profileRow.className = 'preview-filter_profiles';
    this._profileRow.innerHTML = `
      <span class="tag-select_hint">${escapeHTML(t('tags.preview.profile'))}</span>
      <div class="preview-filter_profile-menu"></div>`;
    this._profileMenu = new ItemMenu(this._profileRow.querySelector('.preview-filter_profile-menu'), {
      emptyLabel: t('tags.preview.profileNone'),
      getItems: () => getExportProfiles(getProject()),
      getCurrentId: () => this._findMatchingProfile(getPreviewActiveTags())?.id ?? null,
      onSelect: id => {
        const profile = findExportProfile(getProject(), id);
        if (!profile)
          return;
        this._selection.setValue(profile.tags);
        this._setTags(profile.tags);
      },
    });
    body.append(this._profileRow);

    this._selection = new TagSelection(body, {
      getProject,
      everythingHint: t('tags.preview.everythingDescription'),
      selectedHint: t('tags.preview.selectedDescription'),
      onChange: tags => this._setTags(tags),
    });
  }

  open() {
    this._selection.setValue(getPreviewActiveTags());
    this._renderProfiles();
    openModal(this._modal);
  }

  destroy() {
    this._selection.destroy();
    this._profileMenu.destroy();
    this._modal?.remove();
  }

  _setTags(tags) {
    session.set('previewTagFilter', tags ? { tags } : null);
    this._profileMenu.render();
  }

  _renderProfiles() {
    const profiles = getExportProfiles(this._getProject());
    this._profileRow.classList.toggle('hidden', !profiles.length);
    this._profileMenu.render();
  }

  /** First profile with exactly these tags (null = unfiltered). */
  _findMatchingProfile(tags) {
    const key = JSON.stringify(tags ? [...tags].sort() : null);
    return getExportProfiles(this._getProject()).find(profile => JSON.stringify(profile.tags) === key) ?? null;
  }
}
