import { eventBus } from '@core/EventBus.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { scanEntry, findProjectProblems } from '@data/ProjectCheck.js';
import { findDiagramProblems } from '@core/markdownParser/diagrams/DiagramCheck.js';
import { findPropertyProblems } from '@core/markdownParser/PropertyCheck.js';

// Looks for problems in every entry of the open project and sends them to the console
// (console:problems). Runs while the doc editor is shown, after a pause in typing.

/** Pause after the last change: a line that is just being typed is not a problem yet. */
const CHECK_DELAY = 800;
/** A large project is checked in parts, the app stays usable in between. */
const CHECK_SLICE_MS = 12;

/**
 * Checks of a single entry by source: (content, project) -> problems. The result is kept until the content
 * or the assets (they decide the preview type of embeds) change.
 * @type {Object<string, (content: string, project: Object) => import('@data/ConsoleManager.js').ConsoleProblem[]>}
 */
const CHECKS = {
  diagram: findDiagramProblems,
  properties: findPropertyProblems,
};

/**
 * Starts checking the open project.
 * @returns {() => void} stops it
 */
export function startProblemChecks() {
  /** @type {Map<string, string>} nodeId -> checked content */
  let checked = new Map();
  /** @type {Map<string, string>} nodeId -> sent project problems (JSON) */
  let sentProjectProblems = new Map();
  let project = null;
  let assets = '';
  let timer = null;
  let runId = 0;

  const run = async () => {
    const id = ++runId;
    // another project starts with an empty console
    if (getOpenProject() !== project)
      sentProjectProblems = new Map();
    if (getOpenProject() !== project || _assetsKey(getOpenProject()) !== assets) {
      project = getOpenProject();
      assets = _assetsKey(project);
      checked = new Map();
    }

    const nodes = _allNodes(project);
    const existing = new Set(nodes.map(node => node.id));
    for (const nodeId of [...checked.keys()]) {
      if (existing.has(nodeId))
        continue;
      checked.delete(nodeId);
      _send(nodeId, () => []);
    }

    let sliceStart = performance.now();
    for (const node of nodes) {
      const content = node.content ?? '';
      if (checked.get(node.id) === content)
        continue;
      checked.set(node.id, content);
      _send(node.id, check => check(content, project));
      scanEntry(node);

      if (performance.now() - sliceStart > CHECK_SLICE_MS) {
        await new Promise(resolve => setTimeout(resolve));
        // a newer run goes on with the entries that are left
        if (id !== runId)
          return;
        sliceStart = performance.now();
      }
    }
    sentProjectProblems = _sendProjectProblems(project, nodes, sentProjectProblems);
  };

  const schedule = delay => {
    clearTimeout(timer);
    timer = setTimeout(run, delay);
  };

  const unsubscribe = eventBus.on('session:change', ({ key }) => {
    if (key === 'openProject')
      schedule(CHECK_DELAY);
  });
  schedule(0);

  return () => {
    unsubscribe();
    clearTimeout(timer);
    runId++;
  };
}

function _send(nodeId, getItems) {
  for (const [source, check] of Object.entries(CHECKS)) {
    let items = [];
    try {
      items = getItems(check);
    } catch (error) {
      console.error(`[ProblemCheck] ${source} failed:`, error);
    }
    eventBus.emit('console:problems', { source, nodeId, items });
  }
}

/**
 * Problems that depend on other entries, links or files: checked for every entry, sent only where they changed.
 * @returns {Map<string, string>} nodeId -> sent problems (JSON)
 */
function _sendProjectProblems(project, nodes, previous) {
  let problems = new Map();
  try {
    if (project)
      problems = findProjectProblems(project, nodes);
  } catch (error) {
    console.error('[ProblemCheck] project failed:', error);
  }

  const next = new Map();
  for (const [nodeId, items] of problems) {
    const key = JSON.stringify(items);
    next.set(nodeId, key);
    if (previous.get(nodeId) !== key)
      eventBus.emit('console:problems', { source: 'project', nodeId, items });
  }
  for (const nodeId of previous.keys()) {
    if (!next.has(nodeId))
      eventBus.emit('console:problems', { source: 'project', nodeId, items: [] });
  }
  return next;
}

/** Changes when an asset is added, removed, renamed or gets another type. */
function _assetsKey(project) {
  return (project?.assets ?? []).map(asset => `${asset.id}\0${asset.name}\0${asset.mime}\0${asset.previewType ?? ''}`).join('\n');
}

function _allNodes(project) {
  const result = [];
  const walk = nodes => nodes?.forEach(node => {
    result.push(node);
    walk(node.children);
  });
  project?.tabs?.forEach(tab => walk(tab.nodes));
  return result;
}
