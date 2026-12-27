import { countWords } from '@common/StringUtils.js';

/**
 * @typedef {Object} EntryStatistics
 * @property {string} id
 * @property {string} name
 * @property {number} depth          - 0: top level of its tab
 * @property {number} words          - without its child entries
 * @property {number|null} updatedAt - null: unknown
 */

/**
 * Words and last change per entry and tab.
 * @param {Object} project
 * @returns {{ words: number, entryCount: number, updatedAt: number|null,
 *             tabs: { id: string, name: string, words: number, updatedAt: number|null, entries: EntryStatistics[] }[] }}
 *          entries in tree order; updatedAt of tab / project: newest known one of its entries
 */
export function getProjectStatistics(project) {
  const tabs = (project?.tabs ?? []).map(tab => {
    const entries = _collectEntries(tab.nodes);
    return { id: tab.id, name: tab.name, words: _sumWords(entries), updatedAt: _newest(entries), entries };
  });

  return {
    words: _sumWords(tabs),
    entryCount: tabs.reduce((sum, tab) => sum + tab.entries.length, 0),
    updatedAt: _newest(tabs),
    tabs,
  };
}

function _collectEntries(nodes, depth = 0) {
  return (nodes ?? []).flatMap(node => [
    { id: node.id, name: node.name, depth, words: countWords(node.content), updatedAt: node.updatedAt ?? null },
    ..._collectEntries(node.children, depth + 1),
  ]);
}

const _sumWords = items => items.reduce((sum, item) => sum + item.words, 0);

const _newest = items => items.reduce((newest, { updatedAt }) => Math.max(newest, updatedAt ?? 0), 0) || null;
