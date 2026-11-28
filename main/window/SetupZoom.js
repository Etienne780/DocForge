const MIN_ZOOM = 0.7;
const MAX_ZOOM = 1.4;
const ZOOM_STEP = 0.1;

/**
 * Zooms the page one step in (1) or out (-1), 0 resets it to 100 %.
 * Called by the renderer (window:zoom), the keys are renderer shortcuts (zoomIn / zoomOut / zoomReset).
 * Sends zoom:changed with the new factor.
 * @param {Electron.WebContents} webContents
 * @param {-1|0|1} step
 * @returns {number} the new zoom factor
 */
export function stepZoom(webContents, step) {
  const current = webContents.getZoomFactor();
  const next = step === 0
    ? 1
    : Math.min(Math.max(Math.round((current + step * ZOOM_STEP) * 10) / 10, MIN_ZOOM), MAX_ZOOM);

  webContents.setZoomFactor(next);
  webContents.send('zoom:changed', next);
  return next;
}
