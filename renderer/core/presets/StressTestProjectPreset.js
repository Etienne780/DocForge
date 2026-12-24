// ─── StressTestProjectPreset ──────────────────────────────────────────────────
//
// Dev-only project preset: a very large generated project to test the speed of the
// tree, editor, preview, search, save / load and export. Seeded, so every run
// creates the same content. The sizes are set by the constants below.

import { createProject, createTab, createNode } from '@data/ProjectManager.js';
import { NODE_TYPE } from '@data/NodeTypes.js';
import { generateLinkId } from '@data/LinkManager.js';
import { createTag } from '@data/TagManager.js';

export const STRESS_TAB_COUNT = 20;
export const STRESS_NODES_PER_TAB = 100;     // entries per tab
export const STRESS_MAX_DEPTH = 8;           // deepest nesting
export const STRESS_LONG_NODE_EVERY = 10;    // every Nth entry is long
export const STRESS_BLOCKS = [4, 10];        // blocks of a normal entry (min, max)
export const STRESS_LONG_BLOCKS = 60;        // blocks of a long entry
export const STRESS_LINK_COUNT = 400;
export const STRESS_TAG_COUNT = 12;
const STRESS_SEED = 20261225;

const WORDS = ('alpha beta gamma delta sensor buffer packet parser module render export cache queue ' +
  'thread socket stream index token schema layout config driver kernel bridge filter vector matrix ' +
  'signal router widget canvas engine profile session client server worker plugin adapter').split(' ');
const LANGS = ['js', 'cpp', 'python', 'json', 'sql', 'css', 'rust', 'sh'];

export function createStressTestProject() {
  const rand = _random(STRESS_SEED);
  const r = {
    int: (min, max) => min + Math.floor(rand() * (max - min + 1)),
    pick: list => list[Math.floor(rand() * list.length)],
    chance: p => rand() < p,
  };

  const project = createProject('DocForge Stress Test');
  project.tabs = [];
  project.settings.tags = Array.from({ length: STRESS_TAG_COUNT }, (_, i) => createTag(`tag${i + 1}`, { color: i % 3 ? '' : '#4f8fd8' }));
  const tagNames = project.settings.tags.map(tag => tag.name);

  // structure first: the links need the node ids
  const all = [];
  for (let t = 0; t < STRESS_TAB_COUNT; t++) {
    const tab = createTab(`Area ${String(t + 1).padStart(2, '0')}`, project);
    const placed = [];
    for (let i = 0; i < STRESS_NODES_PER_TAB; i++) {
      const index = all.length;
      const node = createNode(`${t + 1}.${i + 1} ${_title(r)}`, '', [], _nodeOptions(r, tagNames, index));
      const parent = _pickParent(r, placed, i);
      (parent ? parent.node.children : tab.nodes).push(node);
      placed.push({ node, depth: parent ? parent.depth + 1 : 1 });
      all.push(node);
    }
  }

  // no folders: their content is not exported, every usage would be an export warning
  const targets = all.filter(node => node.type !== NODE_TYPE.FOLDER);
  project.links = Array.from({ length: STRESS_LINK_COUNT }, (_, i) => ({
    id: generateLinkId(),
    slug: `link-${i + 1}`,
    name: _title(r),
    target: { nodeId: r.pick(targets).id, anchor: null },
    refs: [],
  }));

  const env = { r, tagNames };
  all.forEach((node, i) => {
    const long = (i + 1) % STRESS_LONG_NODE_EVERY === 0;
    const count = long ? STRESS_LONG_BLOCKS : r.int(STRESS_BLOCKS[0], STRESS_BLOCKS[1]);
    const blocks = [`# ${node.name}`, _paragraph(env)];
    if (long)
      blocks.push('[toc]');
    for (let b = 0; b < count; b++)
      blocks.push(r.pick(BLOCKS)(env, b));
    node.content = blocks.join('\n\n') + '\n';
  });

  return project;
}

/** Tab 1 starts with a chain down to STRESS_MAX_DEPTH, the rest is random (often below a recent entry). */
function _pickParent(r, placed, i) {
  if (i < STRESS_MAX_DEPTH)
    return placed[i - 1] ?? null;
  if (r.chance(0.15))
    return null;
  const recent = placed.slice(-8);
  const candidates = (r.chance(0.6) ? recent : placed).filter(p => p.depth < STRESS_MAX_DEPTH);
  return candidates.length ? r.pick(candidates) : null;
}

function _nodeOptions(r, tagNames, index) {
  const options = {};
  if (index % 23 === 7)
    options.type = NODE_TYPE.FOLDER;
  else if (index % 29 === 11)
    options.type = NODE_TYPE.MERGED;
  if (r.chance(0.08))
    options.tagExpression = r.chance(0.5) ? r.pick(tagNames) : `${r.pick(tagNames)} && !${r.pick(tagNames)}`;
  return options;
}

// ─── Blocks ─────────────────────────────────────────────────────────────────

const BLOCKS = [
  _paragraph, _paragraph, _paragraph,
  _heading, _heading,
  _list, _checklist,
  _code, _code,
  _table,
  _memoryDiagram, _sequenceDiagram, _flowDiagram,
  _tree,
  _section,
  _tagRegion,
  _quote,
];

function _paragraph({ r }) {
  const sentences = Array.from({ length: r.int(2, 6) }, () => {
    const words = Array.from({ length: r.int(6, 16) }, () => r.pick(WORDS));
    if (r.chance(0.3))
      words.splice(r.int(1, words.length - 1), 0, `[[link-${r.int(1, STRESS_LINK_COUNT)}]]`);
    if (r.chance(0.2))
      words.splice(r.int(1, words.length - 1), 0, `\`${r.pick(WORDS)}()\``);
    if (r.chance(0.15))
      words.splice(r.int(1, words.length - 1), 0, `**${r.pick(WORDS)}**`);
    return words.join(' ').replace(/^./, c => c.toUpperCase()) + '.';
  });
  return sentences.join(' ');
}

function _heading({ r }, b) {
  const level = r.int(2, 4);
  const anchor = r.chance(0.2) ? ` {#h-${b}-${r.int(1, 999)}}` : '';
  return `${'#'.repeat(level)} ${_title(r)}${anchor}`;
}

function _list({ r }) {
  const lines = [];
  let depth = 0;
  for (let i = r.int(3, 12); i > 0; i--) {
    depth = Math.max(0, Math.min(3, depth + r.int(-1, 1)));
    lines.push(`${'  '.repeat(depth)}- ${_title(r)}`);
  }
  return (r.chance(0.3) ? `{bullet=${r.pick(['dash', 'arrow', 'square', 'disc,dash'])}}\n` : '') + lines.join('\n');
}

function _checklist({ r }) {
  return Array.from({ length: r.int(3, 8) }, () => `- [${r.chance(0.5) ? 'x' : ' '}] ${_title(r)}`).join('\n');
}

function _code({ r }) {
  const lang = r.pick(LANGS);
  const lines = Array.from({ length: r.int(5, 40) }, (_, i) => {
    const indent = '  '.repeat(r.int(0, 3));
    const a = r.pick(WORDS), b = r.pick(WORDS);
    switch (lang) {
      case 'json': return `${indent}"${a}_${i}": "${b}",`;
      case 'sql': return `SELECT ${a}, ${b} FROM ${r.pick(WORDS)} WHERE id = ${i};`;
      case 'css': return `.${a}-${i} { margin: ${i}px; color: var(--${b}); }`;
      case 'python': return `${indent}${a}_${i} = ${b}(${i}, "${r.pick(WORDS)}")  # ${r.pick(WORDS)}`;
      case 'sh': return `${a} --${b} ${i} | grep "${r.pick(WORDS)}"`;
      default: return `${indent}const ${a}${i} = ${b}(${i}, "${r.pick(WORDS)}"); // ${r.pick(WORDS)}`;
    }
  });
  const props = r.chance(0.4) ? `{${r.pick(['copy', 'numbers', 'copy numbers', 'indent=2', 'label="Example"'])}}\n` : '';
  return `${props}\`\`\`${lang}\n${lines.join('\n')}\n\`\`\``;
}

function _table({ r }) {
  const cols = r.int(2, 7);
  const row = cells => `| ${cells.join(' | ')} |`;
  const lines = [
    row(Array.from({ length: cols }, () => r.pick(WORDS))),
    row(Array.from({ length: cols }, () => r.pick(['---', ':---', ':---:', '---:']))),
  ];
  for (let i = r.int(5, 30); i > 0; i--)
    lines.push(row(Array.from({ length: cols }, () => (r.chance(0.5) ? r.int(0, 9999) : r.pick(WORDS)))));
  const props = r.chance(0.5) ? `{${r.pick(['hover=row', 'striped', 'hover=row,col; striped', 'row 1: hl', 'col 0: width=120'])}}\n` : '';
  return props + lines.join('\n');
}

function _memoryDiagram({ r }) {
  const groups = ['head', 'data', 'meta', 'check'];
  const lines = Array.from({ length: r.int(4, 14) }, () => `+${r.int(1, 64)} ${r.pick(groups)} ${_title(r)}`);
  groups.forEach((group, i) => lines.push(`group ${group} color=${i + 1} ${_title(r)}`));
  return `{unit=B}\n\`\`\`diagram:memory\n${lines.join('\n')}\n\`\`\``;
}

function _sequenceDiagram({ r }) {
  const parts = ['client', 'api', 'db', 'cache', 'queue'].slice(0, r.int(2, 5));
  const lines = parts.map(p => `participant ${p} ${p.toUpperCase()}`);
  for (let i = r.int(4, 16); i > 0; i--) {
    const a = r.pick(parts), b = r.pick(parts);
    if (r.chance(0.15)) {
      lines.push(`alt ${r.pick(WORDS)}`, `  ${a} -> ${b}: ${r.pick(WORDS)}`, 'else', `  ${b} --> ${a}: ${r.pick(WORDS)}`, 'end');
      continue;
    }
    lines.push(`${a} ${r.pick(['->', '-->', '->>', '->x'])} ${b}: ${r.pick(WORDS)} ${r.pick(WORDS)}`);
  }
  return `{numbered}\n\`\`\`diagram:sequence\n${lines.join('\n')}\n\`\`\``;
}

function _flowDiagram({ r }) {
  const count = r.int(4, 12);
  const shapes = [t => `[${t}]`, t => `(${t})`, t => `<${t}?>`, t => `[[${t}]]`, t => `[(${t})]`];
  const lines = Array.from({ length: count }, (_, i) => `n${i} ${r.pick(shapes)(r.pick(WORDS))}`);
  for (let i = 1; i < count; i++)
    lines.push(`n${r.int(0, i - 1)} ${r.pick(['->', '-->', '==>', '--'])} n${i}`);
  if (r.chance(0.5))
    lines.push(`group ${_title(r)}: n1, n2`);
  const props = r.chance(0.4) ? `{direction=right edges=${r.pick(['ortho', 'curved', 'straight'])}}\n` : '';
  return `${props}\`\`\`diagram:flow\n${lines.join('\n')}\n\`\`\``;
}

function _tree({ r }) {
  const lines = [];
  let depth = 0;
  for (let i = r.int(4, 20); i > 0; i--) {
    depth = Math.max(0, Math.min(4, depth + r.int(-1, 1)));
    const folder = r.chance(0.3);
    lines.push(`${'  '.repeat(depth)}${r.pick(WORDS)}${folder ? '/' : `.${r.pick(['js', 'md', 'json'])}`}`);
  }
  return `{collapsible}\n\`\`\`tree\n${lines.join('\n')}\n\`\`\``;
}

function _section(env) {
  const { r } = env;
  return `${r.chance(0.3) ? '{open}\n' : ''}::: ${_title(r)}\n${_paragraph(env)}\n\n${_list(env)}\n:::`;
}

function _tagRegion(env) {
  return `<!-- tag: ${env.r.pick(env.tagNames)} -->\n${_paragraph(env)}\n<!-- /tag -->`;
}

function _quote(env) {
  return `> ${_paragraph(env)}`;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function _title(r) {
  return Array.from({ length: r.int(1, 3) }, () => r.pick(WORDS)).join(' ').replace(/^./, c => c.toUpperCase());
}

/** mulberry32: small seeded random generator. */
function _random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
