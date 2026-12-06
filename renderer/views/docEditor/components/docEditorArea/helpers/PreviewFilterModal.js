import { buildDoneModal, openModal } from '@core/ModalBuilder.js';
import { session } from '@core/SessionState.js';
import { TagSelection } from '@common/TagSelection.js';
import { t } from '@core/i18n/I18n.js';

/** Active tags of the preview filter, null: unfiltered. */
export function getPreviewActiveTags() {
  return session.get('previewTagFilter')?.tags ?? null;
}

/** Tag filter of the preview (session.previewTagFilter), applies live. */
export class PreviewFilterModal {
  /** @param {string} id @param {{ getProject: () => Object|null }} options */
  constructor(id, { getProject }) {
    this._modal = buildDoneModal(id, {
      title: t('tags.preview.title'),
      bodyHTML: '',
      wide: 's',
    });

    this._selection = new TagSelection(this._modal.querySelector('.modal__body'), {
      getProject,
      everythingHint: t('tags.preview.everythingDescription'),
      selectedHint: t('tags.preview.selectedDescription'),
      onChange: tags => session.set('previewTagFilter', tags ? { tags } : null),
    });
  }

  open() {
    this._selection.setValue(getPreviewActiveTags());
    openModal(this._modal);
  }

  destroy() {
    this._selection.destroy();
    this._modal?.remove();
  }
}
