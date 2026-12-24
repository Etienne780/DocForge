// Shared runtime of the exported document (DocumentRuntime.js) and the node
// preview (PreviewRuntime.js). Not a module: loaded as text (?raw) and placed
// inside the IIFE of each script, the init functions are called from there.

/**
 * Opens every collapsed section (::: Title) around el, so a link / toc / search
 * target inside it can be scrolled to.
 */
function revealInSections(el) {
  var section = el && el.closest ? el.closest('details.doc-section') : null;
  while (section) {
    section.open = true;
    section = section.parentElement ? section.parentElement.closest('details.doc-section') : null;
  }
}

/** [toc] links (MarkdownParser): scroll to the heading instead of changing the URL hash (page navigation). */
function initTocLinks() {
  document.addEventListener('click', function (e) {
    // [toc] links and footnotes: scroll to the target instead of changing the hash
    var link = e.target.closest('a[data-toc-target]');
    if (!link)
      return;
    e.preventDefault();
    var heading = document.getElementById(link.getAttribute('data-toc-target'));
    if (heading) {
      revealInSections(heading);
      heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
}

/**
 * {copy} button of code blocks. Copies the code without line numbers; diff
 * blocks copy the new version (without removed lines).
 */
function initCodeCopy() {
  function getCodeText(wrapper) {
    var diffLines = wrapper.querySelectorAll('.code-block-diff-line:not(.code-block-diff-removed)');
    if (diffLines.length) {
      return Array.prototype.map.call(diffLines, function (line) { return line.textContent; })
        .join('\n').replace(/^\u00A0$/gm, '');
    }
    var source = wrapper.querySelector('pre');
    return source ? source.textContent.replace(/^\u00A0$/gm, '') : '';
  }
  function copyWithBuffer(text) {
    var buffer = document.createElement('textarea');
    buffer.className = 'code-copy-buffer';
    buffer.value = text;
    buffer.setAttribute('readonly', '');
    document.body.appendChild(buffer);
    buffer.select();
    try { document.execCommand('copy'); } catch (e) {}
    buffer.remove();
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText)
      return navigator.clipboard.writeText(text).catch(function () { copyWithBuffer(text); });
    copyWithBuffer(text);
    return Promise.resolve();
  }
  document.addEventListener('click', function (e) {
    var button = e.target.closest && e.target.closest('.code-copy-btn');
    var wrapper = button && button.closest('.code-block-wrapper');
    if (!wrapper)
      return;
    copyText(getCodeText(wrapper)).then(function () {
      button.textContent = 'Copied';
      clearTimeout(button._copyTimeout);
      button._copyTimeout = setTimeout(function () { button.textContent = 'Copy'; }, 1500);
    });
  });
}

/**
 * Keeps the {copy} button of code blocks visible while the content scrolls
 * through a block (same approach as initStickyTableHead).
 * @param {HTMLElement} scrollEl  The scroll container.
 */
function initStickyCodeCopy(scrollEl) {
  var codeCopyPending = false;
  function updateCodeCopyButtons() {
    codeCopyPending = false;
    var stickTop = scrollEl.getBoundingClientRect().top;
    // not the ones in a closed text dialog
    var copies = Array.prototype.filter.call(scrollEl.querySelectorAll('.code-copy'), function (copy) { return !copy.closest('dialog'); });

    // measure all buttons first, then write (see buildStickyTableHeadJs)
    var offsets = [];
    copies.forEach(function (copy) {
      // the row isn't always at the top of the wrapper (numbered blocks have the tag above)
      var naturalTop = copy.getBoundingClientRect().top - (copy._offset || 0);
      var wrapperBottom = copy.parentElement.getBoundingClientRect().bottom;
      var button = copy.firstElementChild;
      var maxOffset = Math.max(wrapperBottom - naturalTop - (button ? button.offsetHeight : 0) - 16, 0);
      offsets.push(Math.min(Math.max(stickTop - naturalTop, 0), maxOffset));
    });

    copies.forEach(function (copy, i) {
      if ((copy._offset || 0) === offsets[i])
        return;
      copy._offset = offsets[i];
      copy.style.transform = offsets[i] ? 'translateY(' + offsets[i] + 'px)' : '';
    });
  }
  scrollEl.addEventListener('scroll', function () {
    if (codeCopyPending)
      return;
    codeCopyPending = true;
    requestAnimationFrame(updateCodeCopyButtons);
  }, { passive: true });
}

/**
 * Shortened text excerpts (embed--openable): a click opens the whole file in their <dialog>
 * (EmbedTypes renderText). The close button and a click on the backdrop close it, Escape too.
 */
function initEmbedTextDialogs() {
  document.addEventListener('click', function (e) {
    var dialog = e.target.closest('dialog.embed-text__dialog');
    if (dialog) {
      // the dialog itself is only hit on its backdrop (no padding)
      if (e.target === dialog || e.target.closest('.embed-text__dialog-close'))
        dialog.close();
      return;
    }
    var card = e.target.closest('.embed--card.embed--openable');
    if (card) {
      openCardDialog(card);
      return;
    }
    var excerpt = e.target.closest('.embed--text.embed--openable');
    if (!excerpt || e.target.closest('a, .code-copy'))
      return;
    var own = excerpt.querySelector(':scope > dialog.embed-text__dialog');
    if (own && own.showModal && !own.open)
      own.showModal();
  });
  document.addEventListener('keydown', function (e) {
    var card = (e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('.embed--card.embed--openable');
    if (!card)
      return;
    e.preventDefault();
    openCardDialog(card);
  });

  // inline text card: its dialog comes from the <template> and is put after the card on the first click
  function openCardDialog(card) {
    var dialog = card.nextElementSibling;
    if (!dialog || !dialog.matches('dialog.embed-text__dialog')) {
      var template = card.querySelector(':scope > template.embed-text__dialog-tpl');
      dialog = template && template.content.firstElementChild ? template.content.firstElementChild.cloneNode(true) : null;
      if (!dialog)
        return;
      card.after(dialog);
    }
    if (dialog.showModal && !dialog.open)
      dialog.showModal();
  }
}

/**
 * {hover=col} tables: marks every cell of the hovered column with
 * .tbl-hover-col (row and cell hover are plain CSS).
 */
function initTableColumnHover() {
  var hoveredCells = [];
  var hoveredCell = null;
  function clearColumn() {
    hoveredCells.forEach(function (cell) { cell.classList.remove('tbl-hover-col'); });
    hoveredCells = [];
    hoveredCell = null;
  }
  document.addEventListener('mouseover', function (e) {
    var cell = e.target.closest && e.target.closest('table[data-hover~="col"] th, table[data-hover~="col"] td');
    if (cell === hoveredCell)
      return;
    clearColumn();
    if (!cell)
      return;
    hoveredCell = cell;
    cell.closest('table').querySelectorAll('tr').forEach(function (tr) {
      var columnCell = tr.cells[cell.cellIndex];
      if (columnCell) {
        columnCell.classList.add('tbl-hover-col');
        hoveredCells.push(columnCell);
      }
    });
  });
  document.addEventListener('mouseout', function (e) {
    if (!e.relatedTarget)
      clearColumn();
  });
}

/**
 * Diagrams: hovering an element with data-dg-key (a group, a participant, a message) marks
 * every element with the same key, the elements that belong to it (data-dg-of lists the key)
 * and the ones it belongs to (keys in its data-dg-of) with .is-hl; the rest fades (.dg-hl on the svg).
 */
function initDiagramHover() {
  var hovered = null;
  function clear() {
    if (!hovered)
      return;
    hovered.svg.classList.remove('dg-hl');
    hovered.items.forEach(function (el) { el.classList.remove('is-hl'); });
    hovered = null;
  }
  document.addEventListener('mouseover', function (e) {
    var el = e.target.closest && e.target.closest('.diagram__svg [data-dg-key]');
    var key = el && el.getAttribute('data-dg-key');
    var svg = el && el.closest('.diagram__svg');
    if (hovered && hovered.svg === svg && hovered.key === key)
      return;
    clear();
    if (!el)
      return;
    var owners = (el.getAttribute('data-dg-of') || '').split(' ').filter(Boolean);
    var items = Array.prototype.slice.call(svg.querySelectorAll('[data-dg-key], [data-dg-of]')).filter(function (item) {
      var itemKey = item.getAttribute('data-dg-key');
      var itemOf = (item.getAttribute('data-dg-of') || '').split(' ');
      return itemKey === key || itemOf.indexOf(key) !== -1 || (itemKey && owners.indexOf(itemKey) !== -1);
    });
    items.forEach(function (item) { item.classList.add('is-hl'); });
    svg.classList.add('dg-hl');
    hovered = { svg: svg, key: key, items: items };
  });
  document.addEventListener('mouseout', function (e) {
    if (!e.relatedTarget)
      clear();
  });
}

/**
 * Keeps table headers visible while the content scrolls. Tables sit in a
 * horizontally scrolling wrapper, where position: sticky can't follow the
 * page scroll, so the thead is shifted down instead.
 * @param {HTMLElement} scrollEl  The scroll container.
 */
function initStickyTableHead(scrollEl) {
  var tableHeadPending = false;
  function updateTableHeads() {
    tableHeadPending = false;
    var stickTop = scrollEl.getBoundingClientRect().top;
    var heads = scrollEl.querySelectorAll('.table-wrapper thead');

    // measure all tables first, then write: measuring after a write forces a new layout per table
    var transforms = [];
    heads.forEach(function (thead) {
      var tableRect = thead.parentElement.getBoundingClientRect();
      // only a table whose top scrolled above the edge and that is still in view needs a shift
      if (tableRect.top >= stickTop || tableRect.bottom <= stickTop) {
        transforms.push('');
        return;
      }
      var maxOffset = Math.max(tableRect.height - thead.offsetHeight, 0);
      // 1px less: the header also covers the top border line
      var offset = Math.min(stickTop - tableRect.top, maxOffset) - 1;
      transforms.push(offset > 0 ? 'translateY(' + offset + 'px)' : '');
    });

    heads.forEach(function (thead, i) {
      if (thead.style.transform !== transforms[i])
        thead.style.transform = transforms[i];
    });
  }
  scrollEl.addEventListener('scroll', function () {
    if (tableHeadPending)
      return;
    tableHeadPending = true;
    requestAnimationFrame(updateTableHeads);
  }, { passive: true });
}

/**
 * Forwards key events not handled inside the iframe to the parent document,
 * so app shortcuts also work while the preview has focus. Dispatches
 * synchronously (same-origin blob iframe), so a shortcut that prevents the
 * forwarded event also prevents the original one. Presses (pointerdown /
 * mousedown, no click) are dispatched on the iframe element, so the app's
 * outside-press handlers close open menus and popups. A file drag entering the
 * iframe fires `app:file-dragenter` on it (shows the app's file drop overlay).
 * Does nothing when the page is not embedded (exported HTML).
 */
function initKeyForward() {
  if (window.parent === window)
    return;
  function forwardKey(e) {
    if (e.defaultPrevented)
      return;
    try {
      var forwarded = new window.parent.KeyboardEvent(e.type, {
        key: e.key,
        code: e.code,
        location: e.location,
        repeat: e.repeat,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
        bubbles: true,
        cancelable: true
      });
      if (!window.parent.document.dispatchEvent(forwarded))
        e.preventDefault();
    } catch (err) {}
  }
  window.addEventListener('keydown', forwardKey);
  window.addEventListener('keyup', forwardKey);

  function forwardPress(e) {
    var frame = window.frameElement;
    if (!frame)
      return;
    try {
      var rect = frame.getBoundingClientRect();
      var Type = e.type === 'pointerdown' ? window.parent.PointerEvent : window.parent.MouseEvent;
      frame.dispatchEvent(new Type(e.type, {
        button: e.button,
        buttons: e.buttons,
        clientX: e.clientX + rect.left,
        clientY: e.clientY + rect.top,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
        pointerType: e.pointerType,
        bubbles: true,
        cancelable: true
      }));
    } catch (err) {}
  }
  window.addEventListener('pointerdown', forwardPress, true);
  window.addEventListener('mousedown', forwardPress, true);

  window.addEventListener('dragenter', function (e) {
    var frame = window.frameElement;
    if (!frame || !e.dataTransfer || e.dataTransfer.types.indexOf('Files') === -1)
      return;
    try {
      frame.dispatchEvent(new window.parent.CustomEvent('app:file-dragenter', { bubbles: true }));
    } catch (err) {}
  });
}

// -- Embeds not loaded yet ------------------------------------------------
// Images without src (data-asset-pending): the app answers 'assets:pending' with
// an 'asset' message per id once it is loaded (url null: bytes not found).
var ASSET_SOURCE = 'doc-assets';
var assetUrls = {};

function applyAssetTo(el, url) {
  el.removeAttribute('data-asset-pending');
  el.classList.remove('embed--loading');
  if (url) {
    el.alt = el.getAttribute('data-alt') || '';
    el.src = url;
  } else {
    el.classList.add('embed--missing');
  }
}

// root: the shown content; URLs already received are set right away
function requestPendingAssets(root) {
  var ids = [];
  root.querySelectorAll('[data-asset-pending]').forEach(function (el) {
    var id = el.getAttribute('data-asset-id');
    if (Object.prototype.hasOwnProperty.call(assetUrls, id))
      applyAssetTo(el, assetUrls[id]);
    else if (ids.indexOf(id) === -1)
      ids.push(id);
  });
  if (ids.length && window.parent !== window)
    window.parent.postMessage({ source: ASSET_SOURCE, type: 'assets:pending', ids: ids }, '*');
}

function initAssetLoading() {
  window.addEventListener('message', function (e) {
    var msg = e.data;
    if (!msg || msg.source !== ASSET_SOURCE || msg.type !== 'asset')
      return;
    assetUrls[msg.assetId] = msg.url;
    document.querySelectorAll('[data-asset-pending]').forEach(function (el) {
      if (el.getAttribute('data-asset-id') === msg.assetId)
        applyAssetTo(el, msg.url);
    });
  });
}
