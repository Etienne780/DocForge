import { escapeHTML, clamp } from '@common/Common.js';
import { parseEmbedClip } from '@core/markdownParser/MarkdownParser.js';
import { t } from '@core/i18n/I18n.js';
import { addDragEscape } from '@common/DragDropHelper.js';

const tx = key => escapeHTML(t(`structure.embed.clip.${key}`));

const MIN_SIZE = 0.01;
const HANDLES = ['nw', 'ne', 'sw', 'se'];
const FIELDS = ['x', 'y', 'w', 'h'];

/**
 * ClipEditor - picks the part of an image an embed shows (`clip=x,y,w,h`).
 *
 * x / y / w / h inputs above the whole image; on the image the clip is drawn
 * (drag on the image), moved (drag inside it) and resized (corners). Inputs and
 * rect stay in sync, the unit (px of the original / %) can be switched, the area
 * outside the clip is darkened. Internally the clip is kept as fractions (0..1).
 */
export class ClipEditor {
  /**
   * @param {HTMLElement} container
   * @param {object} options
   * @param {string|null} options.src - image URL, null while it is loading (setSource)
   * @param {{ width: number, height: number }|null} options.size - original size if known
   * @param {string|null} options.clip - current `clip` value
   * @param {() => void} [options.onChange]
   */
  constructor(container, { src, size, clip, onChange = () => {} }) {
    this._size = size;
    this._initialText = typeof clip === 'string' ? clip : null;
    this._clip = size ? parseEmbedClip(this._initialText, size) : null;
    this._unit = this._initialText && !this._initialText.includes('%') ? 'px' : '%';
    this._onChange = onChange;
    this._drag = null;

    container.innerHTML = `
      <div class="clip-editor">
        <div class="clip-editor__fields">
          ${FIELDS.map(f => `<label class="clip-editor__field"><span>${f}</span>
            <input class="form-input" data-clip-field="${f}" inputmode="decimal" autocomplete="off" spellcheck="false"></label>`).join('')}
          <select class="structure-edit__select" data-clip-unit aria-label="${tx('unit')}">
            <option value="px"${this._unit === 'px' ? ' selected' : ''}>px</option>
            <option value="%"${this._unit === '%' ? ' selected' : ''}>%</option>
          </select>
          <button class="button button--secondary" data-clip-clear>${tx('clear')}</button>
        </div>
        <div class="clip-editor__stage" data-clip-stage>
          <img class="clip-editor__img" data-clip-img alt="" draggable="false">
          <div class="clip-editor__rect hidden" data-clip-rect>
            ${HANDLES.map(h => `<span class="clip-editor__handle clip-editor__handle--${h}" data-handle="${h}"></span>`).join('')}
          </div>
        </div>
        <div class="structure-edit__hint">${tx('hint')}</div>
      </div>`;

    this._img = container.querySelector('[data-clip-img]');
    this._stage = container.querySelector('[data-clip-stage]');
    this._rect = container.querySelector('[data-clip-rect]');
    this._inputs = Object.fromEntries(FIELDS.map(f => [f, container.querySelector(`[data-clip-field="${f}"]`)]));
    this._unitSelect = container.querySelector('[data-clip-unit]');

    this._img.addEventListener('load', () => this._onImageLoad());
    if (src)
      this.setSource(src);

    for (const input of Object.values(this._inputs))
      input.addEventListener('input', () => this._onInput());
    this._unitSelect.addEventListener('change', () => {
      this._unit = this._unitSelect.value;
      this._renderInputs();
      this._onChange();
    });
    container.querySelector('[data-clip-clear]').addEventListener('click', () => {
      this._clip = null;
      this._render();
      this._onChange();
    });

    this._stage.addEventListener('pointerdown', e => this._onPointerDown(e));
    this._stage.addEventListener('pointermove', e => this._onPointerMove(e));
    this._stage.addEventListener('pointerup', e => this._onPointerUp(e));
    this._stage.addEventListener('pointercancel', e => this._onPointerUp(e));

    this._render();
  }

  /** @param {string} src - image URL */
  setSource(src) {
    this._img.src = src;
  }

  /**
   * @returns {string|null} the `clip` value, null without a clip. px needs the
   *   original size, without it the values are written in %.
   */
  getClipText() {
    if (!this._clip)
      return null;
    const usePx = this._unit === 'px' && this._size;
    return FIELDS.map(f => {
      const full = f === 'x' || f === 'w' ? this._size?.width : this._size?.height;
      return usePx ? String(Math.round(this._clip[f] * full)) : `${_round1(this._clip[f] * 100)}%`;
    }).join(',');
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  _onImageLoad() {
    if (!this._size && this._img.naturalWidth > 0) {
      this._size = { width: this._img.naturalWidth, height: this._img.naturalHeight };
      // px values could only be read with the size
      if (!this._clip)
        this._clip = parseEmbedClip(this._initialText, this._size);
    }
    this._render();
  }

  _render() {
    this._renderRect();
    this._renderInputs();
  }

  _renderRect() {
    const clip = this._clip;
    this._rect.classList.toggle('hidden', !clip);
    this._stage.classList.toggle('clip-editor__stage--clipped', !!clip);
    if (!clip)
      return;
    this._rect.style.left = `${clip.x * 100}%`;
    this._rect.style.top = `${clip.y * 100}%`;
    this._rect.style.width = `${clip.w * 100}%`;
    this._rect.style.height = `${clip.h * 100}%`;
  }

  _renderInputs() {
    const usePx = this._unit === 'px' && this._size;
    for (const f of FIELDS) {
      const full = f === 'x' || f === 'w' ? this._size?.width : this._size?.height;
      this._inputs[f].value = !this._clip ? '' : usePx
        ? String(Math.round(this._clip[f] * full))
        : String(_round1(this._clip[f] * 100));
    }
  }

  _onInput() {
    const values = FIELDS.map(f => this._inputs[f].value.trim());
    if (values.every(v => v === '')) {
      this._clip = null;
    } else {
      const unit = this._unit === 'px' && this._size ? '' : '%';
      const parsed = parseEmbedClip(values.map(v => `${v}${unit}`).join(','), this._size);
      if (!parsed)
        return;
      this._clip = parsed;
    }
    this._renderRect();
    this._onChange();
  }

  /** Pointer position as fractions of the image (clamped). */
  _point(e) {
    const box = this._img.getBoundingClientRect();
    return {
      x: clamp((e.clientX - box.left) / box.width, 0, 1),
      y: clamp((e.clientY - box.top) / box.height, 0, 1),
    };
  }

  _onPointerDown(e) {
    if (e.button !== 0 || !this._img.naturalWidth)
      return;
    const point = this._point(e);
    const handle = e.target.closest('[data-handle]')?.dataset.handle;
    const start = this._clip ? { ...this._clip } : null;
    if (handle)
      this._drag = { type: 'resize', handle, start };
    else if (start && e.target.closest('[data-clip-rect]'))
      this._drag = { type: 'move', origin: point, start };
    else
      this._drag = { type: 'draw', origin: point, start };
    this._stage.setPointerCapture(e.pointerId);
    e.preventDefault();
    // Escape: the clip from before the drag
    this._drag.stopEscape = addDragEscape(() => {
      const drag = this._drag;
      this._drag = null;
      if (this._stage.hasPointerCapture(e.pointerId))
        this._stage.releasePointerCapture(e.pointerId);
      this._clip = drag?.start ?? null;
      this._render();
    });
  }

  _onPointerMove(e) {
    const drag = this._drag;
    if (!drag)
      return;
    const p = this._point(e);

    if (drag.type === 'draw') {
      this._clip = {
        x: Math.min(drag.origin.x, p.x), y: Math.min(drag.origin.y, p.y),
        w: Math.abs(p.x - drag.origin.x), h: Math.abs(p.y - drag.origin.y),
      };
    } else if (drag.type === 'move') {
      const { start } = drag;
      this._clip = {
        ...start,
        x: clamp(start.x + p.x - drag.origin.x, 0, 1 - start.w),
        y: clamp(start.y + p.y - drag.origin.y, 0, 1 - start.h),
      };
    } else {
      const { start, handle } = drag;
      let left = start.x, top = start.y, right = start.x + start.w, bottom = start.y + start.h;
      if (handle.includes('w'))
        left = Math.min(p.x, right - MIN_SIZE);
      if (handle.includes('e'))
        right = Math.max(p.x, left + MIN_SIZE);
      if (handle.includes('n'))
        top = Math.min(p.y, bottom - MIN_SIZE);
      if (handle.includes('s'))
        bottom = Math.max(p.y, top + MIN_SIZE);
      this._clip = { x: left, y: top, w: right - left, h: bottom - top };
    }
    this._render();
  }

  _onPointerUp(e) {
    const drag = this._drag;
    if (!drag)
      return;
    this._drag = null;
    drag.stopEscape?.();
    if (this._stage.hasPointerCapture(e.pointerId))
      this._stage.releasePointerCapture(e.pointerId);
    // a click without dragging keeps the clip
    if (drag.type === 'draw' && (!this._clip || this._clip.w < MIN_SIZE || this._clip.h < MIN_SIZE))
      this._clip = drag.start;
    this._render();
    this._onChange();
  }
}

const _round1 = value => Math.round(value * 10) / 10;
