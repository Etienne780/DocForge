// Runtime of a single exported page (no navigation). Not a module: loaded as text (?raw) and
// wrapped by createPageScript() into an IIFE together with SharedRuntime.js.
// Injected by createPageScript(): scrollEl (.preview-root, always set; same markup as the node preview).

// Reference links ([[slug]]) point into this page: scroll to the anchor or the section
document.addEventListener('click', e => {
  var ref = e.target.closest('.doc-ref[data-ref-node]');
  if (!ref)
    return;
  var anchor = ref.getAttribute('data-ref-anchor');
  var target = (anchor && document.getElementById(anchor)) || document.getElementById(ref.getAttribute('data-ref-node'));
  e.preventDefault();
  if (!target)
    return;
  revealInSections(target);
  target.scrollIntoView({ block: 'start' });
});

// #<anchor or section id> (links from other files)
function revealHash() {
  var target = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
  if (!target)
    return;
  revealInSections(target);
  target.scrollIntoView({ block: 'start' });
}
window.addEventListener('hashchange', revealHash);
revealHash();

initStickyTableHead(scrollEl);
initStickyCodeCopy(scrollEl);
initTableColumnHover();
initDiagramHover();
initCodeCopy();
initTocLinks();
initEmbedTextDialogs();
initKeyForward();
