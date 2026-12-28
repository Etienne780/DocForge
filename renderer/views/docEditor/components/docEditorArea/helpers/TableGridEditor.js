import { escapeHTML } from '@common/Common.js';
import { addDragEscape } from '@common/DragDropHelper.js';
import { getGripIcon, getTrashIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';

const ALIGN_CYCLE = [null, 'left', 'center', 'right'];
const ALIGN_LABEL = { left: 'L', center: 'C', right: 'R' };
const ARROW_STEPS = {
  ArrowUp:    { row: -1, col: 0 },
  ArrowDown:  { row: 1,  col: 0 },
  ArrowLeft:  { row: 0,  col: -1 },
  ArrowRight: { row: 0,  col: 1 },
};
const AUTO_SCROLL_EDGE = 32; // px from the edge of the grid where a drag scrolls it
const AUTO_SCROLL_STEP = 12;

/** Index map of moving one item from `from` to `to` (0-based). */
const moveMap = (from, to) => index => index === from ? to
  : from < to ? (index > from && index <= to ? index - 1 : index)
  : (index >= to && index < from ? index + 1 : index);

/**
 * TableGridEditor - edits a Markdown table as a grid of inputs (inside the table property modal).
 *
 * Body rows can be dragged, inserted and deleted, columns dragged, inserted, deleted and aligned.
 * A drag starts at the grip in the row / column head, Escape cancels it.
 * The grid scrolls inside its own box; after a change the scroll position stays and the
 * affected row / column is scrolled into view.
 *
 * Every change of the structure calls onReorder({ row, col }) with index maps of the property
 * indices (row 0 = header, body row b = b + 1; null = deleted), so row / col / cell targets can follow.
 */
export class TableGridEditor {
  /**
   * @param {HTMLElement} container
   * @param {import('./EditorStructures.js').MarkdownTable} table
   * @param {{ onReorder?: (maps: { row: (index: number) => number|null, col: (index: number) => number|null }) => void }} [options]
   */
  constructor(container, table, { onReorder = () => {} } = {}) {
    this._container = container;
    this._onReorder = onReorder;
    this._header = [...table.header];
    this._aligns = [...table.aligns];
    this._rows = table.rows.map(row => [...row]);
    this._changed = false;

    container.innerHTML = `
      <div class="table-grid__scroll" data-grid-scroll></div>
      <div class="table-grid__toolbar">
        <button class="button button--secondary" data-grid-action="row-append">+ Row</button>
        <button class="button button--secondary" data-grid-action="col-append">+ Column</button>
        <span class="table-grid__size" data-grid-size></span>
      </div>`;
    this._scroll = container.querySelector('[data-grid-scroll]');

    container.addEventListener('click', event => {
      const button = event.target.closest('[data-grid-action]');
      if (button)
        this._handleAction(button.dataset.gridAction, Number(button.dataset.row), Number(button.dataset.col));
    });

    container.addEventListener('pointerdown', event => {
      const grip = event.target.closest('[data-grid-drag]');
      if (grip && event.button === 0)
        this._startDrag(event, grip.dataset.gridDrag, Number(grip.dataset.index));
    });

    container.addEventListener('input', event => {
      const cell = event.target.closest('[data-cell]');
      if (!cell)
        return;
      const row = Number(cell.dataset.row);
      const col = Number(cell.dataset.col);
      if (row < 0)
        this._header[col] = cell.value;
      else
        this._rows[row][col] = cell.value;
      this._changed = true;
    });

    // Alt + arrow keys: move to the neighbouring cell (header row = -1)
    container.addEventListener('keydown', event => {
      const cell = event.target.closest('[data-cell]');
      const step = ARROW_STEPS[event.key];
      if (!cell || !step || !event.altKey || event.ctrlKey || event.shiftKey || event.metaKey)
        return;
      event.preventDefault();
      event.stopPropagation();

      const row = Number(cell.dataset.row) + step.row;
      const col = Number(cell.dataset.col) + step.col;
      const target = this._scroll.querySelector(`[data-cell][data-row="${row}"][data-col="${col}"]`);
      if (!target)
        return;
      target.focus({ preventScroll: true });
      target.setSelectionRange(target.value.length, target.value.length);
      this._scrollCellIntoView(target.closest('td'));
    });

    this._render();
  }

  /** @returns {import('./EditorStructures.js').MarkdownTable} */
  getTable() {
    return { header: [...this._header], aligns: [...this._aligns], rows: this._rows.map(row => [...row]) };
  }

  /** @returns {boolean} true if anything in the grid was changed */
  isChanged() {
    return this._changed;
  }

  // ─── Actions ───────────────────────────────────────────────────────────────

  _handleAction(action, row, col) {
    const columns = this._header.length;
    const identity = index => index;
    let rowMap = identity;
    let colMap = identity;
    let focus = null;

    switch (action) {
      case 'row-insert':
      case 'row-append': {
        const at = action === 'row-append' ? this._rows.length : row + 1;
        this._rows.splice(at, 0, Array(columns).fill(''));
        rowMap = index => index >= at + 1 ? index + 1 : index;
        focus = { row: at, col: 0 };
        break;
      }
      case 'row-delete':
        this._rows.splice(row, 1);
        rowMap = index => index === row + 1 ? null : index > row + 1 ? index - 1 : index;
        focus = this._rows.length ? { row: Math.min(row, this._rows.length - 1), col: 0 } : null;
        break;

      case 'col-insert':
      case 'col-append': {
        const at = action === 'col-append' ? columns : col + 1;
        this._header.splice(at, 0, '');
        this._aligns.splice(at, 0, null);
        this._rows.forEach(cells => cells.splice(at, 0, ''));
        colMap = index => index >= at ? index + 1 : index;
        focus = { row: -1, col: at };
        break;
      }
      case 'col-delete':
        if (columns <= 1)
          return;
        for (const cells of [this._header, this._aligns, ...this._rows])
          cells.splice(col, 1);
        colMap = index => index === col ? null : index > col ? index - 1 : index;
        focus = { row: -1, col: Math.min(col, columns - 2) };
        break;

      case 'col-align':
        this._aligns[col] = ALIGN_CYCLE[(ALIGN_CYCLE.indexOf(this._aligns[col]) + 1) % ALIGN_CYCLE.length];
        focus = { row: -1, col };
        break;

      default:
        return;
    }

    this._apply(focus, rowMap !== identity || colMap !== identity ? { row: rowMap, col: colMap } : null);
  }

  /** After a change: renders, focuses and tells the targets how the indices moved. */
  _apply(focus, maps) {
    this._changed = true;
    this._render(focus);
    if (maps)
      this._onReorder(maps);
  }

  /** Moves body row / column `from` to the gap `slot` (0 = before the first). */
  _move(kind, from, slot) {
    const to = slot > from ? slot - 1 : slot;
    if (to === from)
      return;
    const move = cells => cells.splice(to, 0, cells.splice(from, 1)[0]);
    const map = moveMap(from, to);
    if (kind === 'row') {
      move(this._rows);
      // property rows are body index + 1
      this._apply({ row: to, col: 0 }, { row: index => index === 0 ? 0 : map(index - 1) + 1, col: index => index });
    } else {
      [this._header, this._aligns, ...this._rows].forEach(move);
      this._apply({ row: -1, col: to }, { row: index => index, col: map });
    }
  }

  // ─── Drag ──────────────────────────────────────────────────────────────────

  /** Drags a body row or a column by its grip: a line shows the gap, Escape or a cancelled pointer restores. */
  _startDrag(event, kind, from) {
    const scroll = this._scroll;
    const items = kind === 'row'
      ? [...scroll.querySelectorAll('tr[data-grid-row]')]
      : [...scroll.querySelectorAll('th[data-grid-col]')];
    if (items.length < 2)
      return;
    event.preventDefault();

    const cellsOf = index => kind === 'row' ? [items[index]] : [...scroll.querySelectorAll(`[data-grid-col="${index}"]`)];
    const dropClasses = [`table-grid__${kind}--drop-before`, `table-grid__${kind}--drop-after`];
    const clearDrop = () => scroll.querySelectorAll(dropClasses.map(c => `.${c}`).join(',')).forEach(el => el.classList.remove(...dropClasses));
    let slot = null;

    cellsOf(from).forEach(el => el.classList.add('table-grid__dragging'));
    scroll.classList.add('table-grid__scroll--dragging');

    const onMove = moveEvent => {
      const pos = kind === 'row' ? moveEvent.clientY : moveEvent.clientX;
      const box = scroll.getBoundingClientRect();
      const [start, end] = kind === 'row' ? [box.top, box.bottom] : [box.left, box.right];
      const step = pos < start + AUTO_SCROLL_EDGE ? -AUTO_SCROLL_STEP : pos > end - AUTO_SCROLL_EDGE ? AUTO_SCROLL_STEP : 0;
      if (step)
        scroll[kind === 'row' ? 'scrollTop' : 'scrollLeft'] += step;

      const index = items.findIndex(item => {
        const rect = item.getBoundingClientRect();
        return pos < (kind === 'row' ? rect.top + rect.height / 2 : rect.left + rect.width / 2);
      });
      slot = index < 0 ? items.length : index;
      clearDrop();
      if (slot === from || slot === from + 1)
        return;
      const after = slot === items.length;
      cellsOf(after ? slot - 1 : slot).forEach(el => el.classList.add(dropClasses[after ? 1 : 0]));
    };

    const finish = commit => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      removeEscape();
      clearDrop();
      cellsOf(from).forEach(el => el.classList.remove('table-grid__dragging'));
      scroll.classList.remove('table-grid__scroll--dragging');
      if (commit && slot !== null)
        this._move(kind, from, slot);
    };
    const onUp = () => finish(true);
    const onCancel = () => finish(false);
    const removeEscape = addDragEscape(onCancel);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  // ─── Rendering ─────────────────────────────────────────────────────────────

  /** Renders the grid, keeps the scroll position and scrolls `focus` into view. */
  _render(focus = null) {
    const { scrollTop, scrollLeft } = this._scroll;
    const columns = this._header.length;
    // title: key of structure.grid.*, or [key, vars]
    const button = (action, label, title, data) => {
      const text = escapeHTML(Array.isArray(title) ? t(`structure.grid.${title[0]}`, title[1]) : t(`structure.grid.${title}`));
      return `<button class="table-grid__button" data-grid-action="${action}" ${data} title="${text}" aria-label="${text}">${label}</button>`;
    };
    const grip = (kind, index) => {
      const text = escapeHTML(t(`structure.grid.${kind === 'row' ? 'dragRow' : 'dragCol'}`));
      return `<span class="table-grid__grip table-grid__grip--${kind}" data-grid-drag="${kind}" data-index="${index}" title="${text}">${getGripIcon()}</span>`;
    };

    const columnHeads = this._header.map((_, col) => {
      const data = `data-col="${col}"`;
      const align = this._aligns[col];
      return `
        <th class="table-grid__col-head" data-grid-col="${col}">
          ${columns > 1 ? grip('col', col) : ''}
          ${button('col-align', ALIGN_LABEL[align] ?? '–', ['alignment', { align: align ? t(`structure.table.aligns.${align}`) : t('structure.grid.alignDefault') }], data)}
          ${button('col-insert', '+', 'insertCol', data)}
          ${columns > 1 ? button('col-delete', getTrashIcon(), 'deleteCol', data) : ''}
        </th>`;
    }).join('');

    const cells = (values, row) => values.map((value, col) => `
      <td data-grid-col="${col}"><input class="table-grid__cell${row < 0 ? ' table-grid__cell--header' : ''} table-grid__cell--${this._aligns[col] ?? 'default'}"
        data-cell data-row="${row}" data-col="${col}" value="${escapeHTML(value)}" spellcheck="false"></td>`).join('');

    const bodyRows = this._rows.map((values, row) => {
      const data = `data-row="${row}"`;
      return `
        <tr data-grid-row="${row}">
          <td class="table-grid__row-head">
            ${this._rows.length > 1 ? grip('row', row) : ''}
            ${button('row-insert', '+', 'insertRow', data)}
            ${button('row-delete', getTrashIcon(), 'deleteRow', data)}
          </td>
          ${cells(values, row)}
        </tr>`;
    }).join('');

    this._scroll.innerHTML = `
      <table class="table-grid">
        <thead><tr><th class="table-grid__corner"></th>${columnHeads}</tr></thead>
        <tbody>
          <tr class="table-grid__header-row">
            <td class="table-grid__row-head">${button('row-insert', '+', 'insertRowHeader', 'data-row="-1"')}</td>
            ${cells(this._header, -1)}
          </tr>
          ${bodyRows}
        </tbody>
      </table>`;

    this._scroll.scrollTop = scrollTop;
    this._scroll.scrollLeft = scrollLeft;
    this._container.querySelector('[data-grid-size]').textContent =
      t('structure.grid.size', { rows: t('structure.grid.rows', { count: this._rows.length }), columns: t('structure.grid.columns', { count: columns }) });

    if (focus) {
      const input = this._scroll.querySelector(`[data-cell][data-row="${focus.row}"][data-col="${focus.col}"]`);
      if (input) {
        this._scrollCellIntoView(input.closest('td'));
        input.focus({ preventScroll: true });
      }
    }
  }

  /**
   * Scrolls a cell fully into view, not behind the sticky control row,
   * header row and control column.
   * @param {HTMLTableCellElement} td
   */
  _scrollCellIntoView(td) {
    const scroll = this._scroll;
    const table = td.closest('table');
    const isHeaderRow = td.parentElement.classList.contains('table-grid__header-row');

    // natural sizes: offsetTop of sticky cells moves with the scroll position
    const theadHeight = table.tHead?.offsetHeight ?? 0;
    const headerRowHeight = table.querySelector('.table-grid__header-row')?.offsetHeight ?? 0;
    const stickyTop = theadHeight + (isHeaderRow ? 0 : headerRowHeight);
    const stickyLeft = td.parentElement.querySelector('.table-grid__row-head')?.offsetWidth ?? 0;

    const left = td.offsetLeft;
    const right = left + td.offsetWidth;
    if (left < scroll.scrollLeft + stickyLeft)
      scroll.scrollLeft = left - stickyLeft;
    else if (right > scroll.scrollLeft + scroll.clientWidth)
      scroll.scrollLeft = right - scroll.clientWidth;

    // the header row is sticky itself and always visible
    if (isHeaderRow)
      return;
    const top = td.offsetTop;
    const bottom = top + td.offsetHeight;
    if (top < scroll.scrollTop + stickyTop)
      scroll.scrollTop = top - stickyTop;
    else if (bottom > scroll.scrollTop + scroll.clientHeight)
      scroll.scrollTop = bottom - scroll.clientHeight;
  }
}
