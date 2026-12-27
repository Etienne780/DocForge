import { buildDoneModal, openModal } from '@core/ModalBuilder.js';
import { eventBus } from '@core/EventBus.js';
import { APP_VERSION } from '@core/AppMeta.js';
import { escapeHTML } from '@common/Common.js';
import { state } from '@core/State.js';
import { t } from '@core/i18n/I18n.js';

const tx = key => escapeHTML(t(`appModals.info.${key}`));

export function buildInfoModal() {
    
  const infoModal = buildDoneModal('application-info-modal', {
    title: t('appModals.info.title'),
    bodyHTML: `
<div class="form-group">

  <div class="form-tabel">

   <div class="row">
      <span class="form-label form--accent">${tx('version')} </span>
      <span class="info-modal__version" data-info-version></span>
    </div>

    <div class="row">
      <span class="form-label form--accent">${tx('sourceCode')} </span>
      <p class="form-label">
        <a href="https://github.com/Etienne780/DocForge" target="_blank">
          https://github.com/Etienne780/DocForge
        </a>
      </p>
    </div>

    <div class="row">
      <span class="form-label form--accent">${tx('author')} </span>
      <span class="form-tag">Brot780</span>
    </div>

  </div>

  <div class="section-label form-section-label">${tx('license')}</div>
  <p class="form-label">
    ${tx('licenseText')}
  </p>

</div>`,
    doneLabel: t('common.done'),
    wide: 'm',
  });

  // latestVersion: instead of the stored one (dev menu preview)
  eventBus.on('show:modal:info', ({ latestVersion } = {}) => {
    _renderVersion(infoModal.querySelector('[data-info-version]'), latestVersion ?? state.get('latestKnownVersion'));
    openModal(infoModal);
  });

  return infoModal;
}

/** Current version, plus the newer one if the auto-updater reported it: "2.5.0  New version available: 2.6.0". */
function _renderVersion(el, latest) {
  if (!el)
    return;

  const current = `<span class="form-tag">${escapeHTML(APP_VERSION)}</span>`;
  if (!latest || _compareVersions(latest, APP_VERSION) <= 0) {
    el.innerHTML = current;
    return;
  }

  el.innerHTML = `${current}<span class="text-muted">${tx('newVersion')}</span>`
    + `<span class="form-tag form-tag--new">${escapeHTML(latest)}</span>`;
}

function _compareVersions(a, b) {
  const pa = String(a).split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0)
      return diff;
  }
  return 0;
}