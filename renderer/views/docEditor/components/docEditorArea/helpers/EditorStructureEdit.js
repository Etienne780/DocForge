import { eventBus } from '@core/EventBus.js';
import { getLanguages, getPresetLanguages } from '@data/SyntaxDefinitionManager.js';
import { getEditIcon } from '@ui/Icon.js';
import { t } from '@core/i18n/I18n.js';
import {
  findStructureAt,
  findEmbedPropertyBlock,
  findLineBelowPropertyBlock,
  readStructureProperties,
  formatStructureProperties,
  buildStructureHead,
  parseMarkdownTable,
  formatMarkdownTable,
} from './EditorStructures.js';
import { openStructureEditModal } from './StructureEditModal.js';
import { findEmbedsInLine } from '@core/markdownParser/MarkdownParser.js';
import { getDiagramTypeId, DIAGRAM_PREFIX } from '@core/markdownParser/diagrams/Diagrams.js';

/**
 * EditorStructureEdit - edit button at the left edge of the doc editor.
 *
 * While the cursor is in a table or code block (or the property block above it), or in an embed
 * (`{props}![alt](target)`, inline: it wins over the block around it; alone on its line also with the
 * property block above it), a button sits next to its first line. It (or the Edit:structure shortcut -> open()) opens the modal (properties,
 * for tables also a grid of the content); the result replaces the property block and the opening
 * fence (or the whole table) in one undo step.
 */
export class EditorStructureEdit {
  /**
   * @param {HTMLTextAreaElement} textarea
   * @param {import('./EditorHighlighter.js').EditorHighlighter} highlighter
   * @param {HTMLElement} container - positioned parent of the textarea, gets the button
   * @param {{ getProject: () => Object, closeAutocomplete?: () => void }} options
   */
  constructor(textarea, highlighter, container, { getProject, closeAutocomplete = () => {} }) {
    this._textarea = textarea;
    this._highlighter = highlighter;
    this._getProject = getProject;
    this._closeAutocomplete = closeAutocomplete;
    this._structure = null;

    this._button = document.createElement('button');
    this._button.className = 'editor-structure-edit hidden';
    this._button.innerHTML = getEditIcon();
    this._button.dataset.shortcutLabel = 'Edit:structure';
    this._button.dataset.shortcutContext = 'docEditor';
    this._button.dataset.shortcutTarget = 'title';
    this._button.dataset.shortcutTitle = t('editorTools.editProperties');
    this._button.setAttribute('aria-label', t('editorTools.editProperties'));
    container.append(this._button);

    // keep the cursor in the textarea
    this._button.addEventListener('mousedown', event => event.preventDefault());
    this._button.addEventListener('click', () => this.open());

    this._onChange = () => this.update();
    this._onScroll = () => this._place();
    this._onSelectionChange = () => {
      if (document.activeElement === textarea)
        this.update();
    };
    textarea.addEventListener('input', this._onChange);
    textarea.addEventListener('focus', this._onChange);
    textarea.addEventListener('scroll', this._onScroll);
    document.addEventListener('selectionchange', this._onSelectionChange);
  }

  /** Shows the button for the structure at the cursor. */
  update() {
    this._structure = this._textarea.disabled ? null : this._findAtCursor();
    this._button.classList.toggle('hidden', !this._structure);
    this._button.classList.toggle('editor-structure-edit--code', ['code', 'tree', 'diagram'].includes(this._structure?.type));
    this._place();
  }

  /** Opens the property modal for the structure at the cursor. */
  open() {
    const structure = this._findAtCursor();
    if (!structure) {
      eventBus.emit('toast:show', { message: t('editorTools.placeCursor'), type: 'info' });
      return;
    }

    const lines = this._textarea.value.split('\n');
    if (structure.type === 'embed') {
      openStructureEditModal({
        type: 'embed',
        embed: structure.embed,
        project: this._getProject(),
        languages: this._languageNames(),
        onApply: result => this._keepScroll(() => this._applyEmbed(structure, lines, result)),
      });
      return;
    }

    if (structure.type === 'diagram') {
      openStructureEditModal({
        type: 'diagram',
        properties: readStructureProperties(lines, structure),
        diagram: { typeId: getDiagramTypeId(structure.fence.lang), code: this._fenceContent(structure, lines) },
        project: this._getProject(),
        onApply: result => this._keepScroll(() => this._applyDiagram(structure, lines, result)),
      });
      return;
    }

    openStructureEditModal({
      type: structure.type,
      properties: readStructureProperties(lines, structure),
      lang: structure.fence?.lang ?? '',
      title: structure.section?.title ?? '',
      languages: this._languageNames(),
      table: structure.type === 'table'
        ? parseMarkdownTable(lines.slice(structure.elementStart, structure.elementEnd + 1))
        : null,
      onApply: result => this._keepScroll(() => this._apply(structure, lines, result)),
    });
  }

  /** Opens the diagram editor for a new diagram; applying inserts it at the cursor (on its own lines). */
  openNewDiagram() {
    const textarea = this._textarea;
    const position = textarea.selectionStart;
    const value = textarea.value;
    openStructureEditModal({
      type: 'diagram',
      properties: { props: {}, targets: [] },
      diagram: { typeId: 'flow', code: null },
      project: this._getProject(),
      onApply: ({ typeId, code, props }) => {
        if (textarea.value !== value)
          return eventBus.emit('toast:show', { message: t('editorTools.entryChanged'), type: 'warning' });
        const before = value.slice(0, position);
        const lead = before === '' || before.endsWith('\n') ? '' : '\n';
        const text = `${lead}${this._diagramText('', '```', typeId, code, props, '')}\n`;
        this._replaceText(position, position, text);
        this._closeAutocomplete();
        this.update();
      },
    });
  }

  /** Runs `apply` and keeps the scroll position: inserting and placing the cursor would scroll to it. */
  _keepScroll(apply) {
    const textarea = this._textarea;
    const { scrollTop, scrollLeft } = textarea;
    const restore = () => {
      textarea.scrollTop = scrollTop;
      textarea.scrollLeft = scrollLeft;
    };
    apply();
    restore();
    // the highlighter renders after the input and may scroll again
    requestAnimationFrame(restore);
  }

  /** Replaces start..end with `text` as one undo step. */
  _replaceText(start, end, text) {
    const textarea = this._textarea;
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(start, end);
    if (!document.execCommand('insertText', false, text)) {
      textarea.setRangeText(text, start, end, 'end');
      textarea.dispatchEvent(new Event('input'));
    }
  }

  destroy() {
    this._textarea.removeEventListener('input', this._onChange);
    this._textarea.removeEventListener('focus', this._onChange);
    this._textarea.removeEventListener('scroll', this._onScroll);
    document.removeEventListener('selectionchange', this._onSelectionChange);
    this._button.remove();
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  _findAtCursor() {
    const { value, selectionStart } = this._textarea;
    const before = value.slice(0, selectionStart);
    const lineIndex = before.split('\n').length - 1;
    const lines = value.split('\n');
    const getLineState = i => this._highlighter.getLineStartState(i);

    // an embed at the cursor (not in fenced code / comments)
    const state = getLineState(lineIndex);
    if (!state?.fence && !state?.comment) {
      const column = selectionStart - (before.lastIndexOf('\n') + 1);
      const embeds = findEmbedsInLine(lines[lineIndex], { links: true });
      const index = embeds.findIndex(e => column >= e.start && column <= e.end);
      if (index >= 0)
        return this._embedStructure(lines, lineIndex, embeds, index);
    }

    // in a property block above an embed alone on its line
    const below = findLineBelowPropertyBlock(lines, lineIndex, getLineState);
    if (below !== null && !getLineState(below)?.fence && !getLineState(below)?.comment) {
      const embeds = findEmbedsInLine(lines[below], { links: true });
      const structure = embeds.length === 1 ? this._embedStructure(lines, below, embeds, 0) : null;
      if (structure?.block)
        return structure;
    }

    return findStructureAt(lines, lineIndex, getLineState);
  }

  /**
   * Embed structure; block: the property block above when the embed is alone on its line, its
   * props are merged under the ones in front (like the parser).
   */
  _embedStructure(lines, line, embeds, index) {
    const embed = embeds[index];
    const block = findEmbedPropertyBlock(lines, line, embed, i => this._highlighter.getLineStartState(i));
    const props = block ? { ...readStructureProperties(lines, { props: block }).props, ...embed.props } : embed.props;
    return { type: 'embed', firstLine: block?.start ?? line, line, embed: { ...embed, props }, index, block };
  }

  _place() {
    if (!this._structure)
      return;

    const box = this._highlighter.getLineBox(this._structure.firstLine);
    const visible = box && box.top + box.height > 0 && box.top < this._textarea.clientHeight;
    this._button.classList.toggle('hidden', !visible);
    if (!visible)
      return;

    this._button.style.top = `${box.top}px`;
    this._button.style.height = `${box.height}px`;
  }

  /**
   * Replaces the property block and the first element line, or with a changed table grid
   * the property block and the whole table, in one undo step.
   */
  _apply(structure, lines, { properties, lang, title = null, table }) {
    const textarea = this._textarea;
    // the text may have changed while the modal was open
    if (textarea.value !== lines.join('\n'))
      return eventBus.emit('toast:show', { message: t('editorTools.entryChanged'), type: 'warning' });

    const indent = lines[structure.elementStart].match(/^[ \t]*/)[0];
    const propertiesText = formatStructureProperties(properties, indent);
    const lastLine = table ? structure.elementEnd : structure.elementStart;
    let text = table
      ? [propertiesText, formatMarkdownTable(table, indent)].filter(Boolean).join('\n')
      : buildStructureHead(structure, lines, propertiesText, lang, title);

    // code / tree block: the cursor goes into its first line, an empty block gets one
    const isFence = Boolean(structure.fence) && !table;
    const emptyFence = isFence && !this._hasFenceContent(structure, lines);
    if (emptyFence)
      text += `\n${indent}`;

    const start = lines.slice(0, structure.firstLine).reduce((sum, line) => sum + line.length + 1, 0);
    const end = lines.slice(0, lastLine + 1).reduce((sum, line) => sum + line.length + 1, 0) - 1;

    textarea.focus({ preventScroll: true });
    if (textarea.value.slice(start, end) !== text)
      this._replaceText(start, end, text);

    if (isFence) {
      // empty block: the cursor already is in the added line; otherwise the line after the fence
      const position = emptyFence ? start + text.length : start + text.length + 1;
      textarea.setSelectionRange(position, position);
      // the input above opened the suggestions for the fence line
      this._closeAutocomplete();
      this.update();
    }
  }

  /**
   * Replaces the embed in its line (one undo step). With a property block above, the properties go
   * into that block (removed when none are left) and the embed line keeps none in front.
   */
  _applyEmbed(structure, lines, { text, props, bare }) {
    const textarea = this._textarea;
    const current = textarea.value.split('\n');
    let { embed, block } = structure;
    // changed meanwhile (e.g. an asset renamed in the asset manager): the embed is found again by its index
    if (textarea.value !== lines.join('\n')) {
      const before = findEmbedsInLine(lines[structure.line], { links: true });
      const after = current.length === lines.length ? findEmbedsInLine(current[structure.line], { links: true }) : [];
      const found = after.length === before.length && after[structure.index]
        ? this._embedStructure(current, structure.line, after, structure.index)
        : null;
      if (!found || Boolean(found.block) !== Boolean(block))
        return eventBus.emit('toast:show', { message: t('editorTools.entryChanged'), type: 'warning' });
      ({ embed, block } = found);
    }

    const lineStart = current.slice(0, structure.line).reduce((sum, line) => sum + line.length + 1, 0);
    let start = lineStart + embed.start;
    const end = lineStart + embed.end;
    if (block) {
      const indent = current[structure.line].match(/^[ \t]*/)[0];
      const propertiesText = formatStructureProperties({ props: props ?? {}, targets: [] }, indent);
      start = current.slice(0, block.start).reduce((sum, line) => sum + line.length + 1, 0);
      text = [propertiesText, `${indent}${bare ?? text}`].filter(Boolean).join('\n');
    }
    if (textarea.value.slice(start, end) === text)
      return;

    this._replaceText(start, end, text);
    this._closeAutocomplete();
    this.update();
  }

  /** Lines between the fences of a code block (an unclosed one: up to its last line), without the block's indent. */
  _fenceContent(structure, lines) {
    const { elementStart, elementEnd, fence } = structure;
    const last = this._isFenceClosed(structure, lines) ? elementEnd - 1 : elementEnd;
    return lines.slice(elementStart + 1, last + 1)
      .map(line => (line.startsWith(fence.indent) ? line.slice(fence.indent.length) : line))
      .join('\n');
  }

  /** The code block ends with a closing fence. */
  _isFenceClosed({ elementStart, elementEnd, fence }, lines) {
    const closing = new RegExp(`^[ \\t]*\`{${fence.ticks.length},}[ \\t]*$`);
    return elementEnd > elementStart && closing.test(lines[elementEnd]);
  }

  /** Property block, fences and text of a diagram block, every line with `indent`. */
  _diagramText(indent, ticks, typeId, code, props, rest) {
    const propertiesText = formatStructureProperties({ props, targets: [] }, indent);
    const content = code ? code.split('\n').map(line => (line ? indent + line : line)) : [];
    return [propertiesText, `${indent}${ticks}${DIAGRAM_PREFIX}${typeId}${rest}`, ...content, `${indent}${ticks}`]
      .filter((line, i) => i > 0 || line).join('\n');
  }

  /** Writes the whole diagram block again (property block up to the closing fence), one undo step. */
  _applyDiagram(structure, lines, { typeId, code, props }) {
    const textarea = this._textarea;
    if (textarea.value !== lines.join('\n'))
      return eventBus.emit('toast:show', { message: t('editorTools.entryChanged'), type: 'warning' });

    const { indent, ticks, rest } = structure.fence;
    const text = this._diagramText(indent, ticks, typeId, code, props, rest);
    const start = lines.slice(0, structure.firstLine).reduce((sum, line) => sum + line.length + 1, 0);
    const end = lines.slice(0, structure.elementEnd + 1).reduce((sum, line) => sum + line.length + 1, 0) - 1;
    if (textarea.value.slice(start, end) === text)
      return;

    this._replaceText(start, end, text);
    textarea.setSelectionRange(start, start);
    this._closeAutocomplete();
    this.update();
  }

  /**
   * @returns {boolean} the code block has at least one line between its fences
   * (an unclosed block: after its opening fence)
   */
  _hasFenceContent(structure, lines) {
    const { elementStart, elementEnd } = structure;
    return (this._isFenceClosed(structure, lines) ? elementEnd - 1 : elementEnd) > elementStart;
  }

  _languageNames() {
    const names = new Set();
    for (const language of [...getLanguages(this._getProject()), ...getPresetLanguages()]) {
      for (const name of [...(language.aliases ?? []), language.name]) {
        if (name && /^[\w#+.-]+$/.test(name))
          names.add(name);
      }
    }
    return [...names];
  }
}
