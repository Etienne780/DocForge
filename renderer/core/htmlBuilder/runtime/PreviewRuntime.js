// Runtime of the node preview iframe. Not a module: loaded as text (?raw) and
// wrapped by createNodePreviewScript() into an IIFE together with SharedRuntime.js.
// Injected by createNodePreviewScript(): scrollEl (.preview-root, always set).

var SOURCE = 'doc-preview';
var pending = false;

function getScrollPayload() {
  var scrollTop = scrollEl.scrollTop;
  var scrollHeight = scrollEl.scrollHeight;
  var clientHeight = scrollEl.clientHeight;
  var maxScroll = scrollHeight - clientHeight;
  return {
    scrollTop: scrollTop,
    scrollHeight: scrollHeight,
    clientHeight: clientHeight,
    ratio: maxScroll > 0 ? scrollTop / maxScroll : 0
  };
}

function postScroll() {
  try {
    window.parent.postMessage({ source: SOURCE, type: 'scroll', payload: getScrollPayload() }, '*');
  } catch (e) {}
}

function applyScroll(value) {
  if (value == null) 
    return;
  var top;
  if (typeof value === 'object' && value.ratio != null) {
    top = value.ratio * (scrollEl.scrollHeight - scrollEl.clientHeight);
  } else if (typeof value === 'number') {
    top = value;
  } else {
    return;
  }
  scrollEl.scrollTop = top;
}

// scrolls by text lines (Ctrl+Up / Down in preview only mode): line height of the body text of the doc theme
function scrollByLines(count) {
  var text = scrollEl.querySelector('p') || scrollEl;
  var style = getComputedStyle(text);
  var lineHeight = parseFloat(style.lineHeight) || (parseFloat(style.fontSize) || 16) * 1.5;
  scrollEl.scrollTop += count * lineHeight;
}

// blocks with their source line (data-line from the parser), top relative to the scroll content
function getLineAnchors() {
  var baseTop = scrollEl.getBoundingClientRect().top - scrollEl.scrollTop;
  var visible = Array.prototype.filter.call(scrollEl.querySelectorAll('[data-line]'), function (el) {
    return el.getClientRects().length > 0;
  });
  return visible.map(function (el) {
    return {
      line: Number(el.getAttribute('data-line')),
      top: el.getBoundingClientRect().top - baseTop
    };
  });
}

scrollEl.addEventListener('scroll', () => {
  if (pending)
    return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    postScroll();
  });
}, { passive: true });

initStickyTableHead(scrollEl);
initStickyCodeCopy(scrollEl);
initTableColumnHover();
initDiagramHover();
initCodeCopy();
initTocLinks();
initEmbedTextDialogs();
initKeyForward();

function scrollToAnchor(id) {
  var el = id ? document.getElementById(id) : null;
  if (el) {
    revealInSections(el);
    el.scrollIntoView({ block: 'start' });
  }
}

// ─── Diagram download ─────────────────────────────────────────────────────────
// The svg of a diagram as a file of its own: the computed styles (theme colors, fonts) become presentation
// attributes, the background a rect. The doc editor shows the app menu at the button and saves it (DiagramDownload.js).

// inherited in svg: compared with the parent; the others with their initial value
var DG_INHERITED = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap',
  'stroke-linejoin', 'paint-order', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'visibility'];
var DG_OWN = { 'opacity': '1', 'dominant-baseline': 'auto', 'text-decoration-line': 'none' };

function copyDiagramStyles(from, to, parentStyle) {
  var style = getComputedStyle(from);
  DG_INHERITED.forEach(function (name) {
    var value = style.getPropertyValue(name);
    if (!parentStyle || value !== parentStyle.getPropertyValue(name))
      to.setAttribute(name, value);
  });
  Object.keys(DG_OWN).forEach(function (name) {
    var value = style.getPropertyValue(name);
    if (value && value !== DG_OWN[name])
      to.setAttribute(name === 'text-decoration-line' ? 'text-decoration' : name, value);
  });
  if (style.display === 'none')
    to.setAttribute('display', 'none');
  to.removeAttribute('class');
  Array.prototype.slice.call(to.attributes).forEach(function (attr) {
    if (attr.name.indexOf('data-') === 0)
      to.removeAttribute(attr.name);
  });
  // hover columns are not part of the file
  if (from.classList.contains('dg-curve-hover'))
    to.setAttribute('data-dg-drop', '');
  var fromChildren = from.children;
  var toChildren = to.children;
  for (var i = 0; i < fromChildren.length; i++)
    copyDiagramStyles(fromChildren[i], toChildren[i], style);
}

/** First background color that isn't transparent, from el upwards. */
function diagramBackground(el) {
  for (var node = el; node && node.nodeType === 1; node = node.parentNode) {
    var color = getComputedStyle(node).backgroundColor;
    if (color && color !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(color))
      return color;
  }
  return '#ffffff';
}

function standaloneDiagram(svg) {
  var clone = svg.cloneNode(true);
  copyDiagramStyles(svg, clone, null);
  clone.querySelectorAll('[data-dg-drop]').forEach(function (el) { el.remove(); });
  var box = svg.viewBox.baseVal;
  var background = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  background.setAttribute('x', box.x);
  background.setAttribute('y', box.y);
  background.setAttribute('width', box.width);
  background.setAttribute('height', box.height);
  background.setAttribute('fill', diagramBackground(svg));
  clone.insertBefore(background, clone.firstChild);
  return new XMLSerializer().serializeToString(clone);
}

function openDiagramMenu(button) {
  var figure = button.closest('.diagram');
  var svg = figure && figure.querySelector('.diagram__svg');
  if (!svg)
    return;
  var type = (figure.className.match(/\bdiagram--(?!align-)([\w-]+)/) || [])[1] || '';
  var caption = figure.querySelector('.diagram__caption');
  var rect = button.getBoundingClientRect();
  window.parent.postMessage({
    source: SOURCE,
    type: 'diagram:menu',
    id: Array.prototype.indexOf.call(document.querySelectorAll('.diagram'), figure),
    rect: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom },
    svg: standaloneDiagram(svg),
    width: Number(svg.getAttribute('width')),
    height: Number(svg.getAttribute('height')),
    name: caption ? caption.textContent.trim() : 'diagram-' + type
  }, '*');
}

// the app menu doesn't see input in the preview: close it here (not when its own button is pressed: that toggles)
function closeAppMenu() {
  window.parent.postMessage({ source: SOURCE, type: 'menu:close' }, '*');
}
document.addEventListener('pointerdown', function (e) {
  if (!e.target.closest('[data-diagram-download]'))
    closeAppMenu();
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape')
    closeAppMenu();
});
scrollEl.addEventListener('scroll', closeAppMenu, { passive: true });

// Reference links are handled by the editor (select the target entry)
document.addEventListener('click', e => {
  // [text](assets/name): the editor opens the asset
  var assetLink = e.target.closest('a[data-asset-link]');
  if (assetLink) {
    e.preventDefault();
    window.parent.postMessage({ source: SOURCE, type: 'asset:link', assetId: assetLink.getAttribute('data-asset-link') }, '*');
    return;
  }

  // download of a diagram: the editor shows the formats
  var download = e.target.closest('[data-diagram-download]');
  if (download) {
    openDiagramMenu(download);
    return;
  }

  // mark of a diagram with problems: the editor opens the console
  if (e.target.closest('[data-diagram-problems]')) {
    window.parent.postMessage({ source: SOURCE, type: 'problems' }, '*');
    return;
  }

  var ref = e.target.closest('.doc-ref[data-ref-node]');
  if (!ref)
    return;
  e.preventDefault();
  window.parent.postMessage({
    source: SOURCE,
    type: 'ref',
    nodeId: ref.getAttribute('data-ref-node'),
    anchor: ref.getAttribute('data-ref-anchor'),
  }, '*');
});

window.addEventListener('message', e => {
  var msg = e.data;
  if (!msg || msg.source !== SOURCE)
    return;
  if (msg.type === 'scroll:set') {
    applyScroll(msg.value);
  } else if (msg.type === 'scroll:get') {
    postScroll();
  } else if (msg.type === 'scroll:anchor') {
    scrollToAnchor(msg.anchor);
  }
});

// Direkter Zugriff, falls contentWindow verfügbar ist (same-origin, kein sandbox)
window.docPreview = {
  setScrollPosition: applyScroll,
  getScrollPosition: getScrollPayload,
  getLineAnchors: getLineAnchors,
  scrollToAnchor: scrollToAnchor,
  scrollByLines: scrollByLines
};

initAssetLoading();
requestPendingAssets(document);
window.parent.postMessage({ source: SOURCE, type: 'ready' }, '*');
