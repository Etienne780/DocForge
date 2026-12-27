import { exportWithSaveDialog, pickSaveTarget } from '@core/PlatformFiles.js';
import { toFileNameSafe } from '@common/Validations.js';
import { openMenu, closeMenu } from '@common/MenuManager.js';
import { t } from '@core/i18n/I18n.js';

// PNG pixels per svg pixel
const PNG_SCALE = 2;

let openId = null; // diagram whose menu is open: its button toggles

/**
 * Download button of a diagram pressed in the preview ('diagram:menu'): the formats in the app menu at the button.
 * @param {HTMLIFrameElement} preview
 * @param {{ id: number, rect: object, svg: string, width: number, height: number, name: string }} data - svg with its styles inlined
 */
export function openDiagramDownloadMenu(preview, data) {
  if (openId === data.id) {
    closeMenu();
    return;
  }
  const frame = preview.getBoundingClientRect();
  const rect = { left: frame.left + data.rect.left, right: frame.left + data.rect.right, top: frame.top + data.rect.top, bottom: frame.top + data.rect.bottom };
  const item = format => ({ name: t(`diagrams.download${format === 'svg' ? 'Svg' : 'Png'}`), action: () => _saveDiagramFile(format, data) });
  openMenu([item('svg'), item('png')], { rect, align: 'end' }, { className: 'dropdown--compact', onClose: () => { openId = null; } });
  openId = data.id;
}

async function _saveDiagramFile(format, { svg, width, height, name }) {
  const fileName = toFileNameSafe(name, 'diagram');
  if (format === 'svg')
    return exportWithSaveDialog(svg, fileName, '.svg', 'image/svg+xml');

  // ask first: the dialog needs the click, the rendering comes after
  const target = await pickSaveTarget(fileName, '.png', 'image/png');
  if (!target)
    return false;
  const blob = await _renderPng(svg, width, height);
  return blob ? target.write(blob) : false;
}

async function _renderPng(svg, width, height) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((width || image.naturalWidth) * PNG_SCALE);
    canvas.height = Math.ceil((height || image.naturalHeight) * PNG_SCALE);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  } catch (error) {
    console.warn('[DiagramDownload] PNG failed:', error);
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
