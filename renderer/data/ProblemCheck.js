import { eventBus } from '@core/EventBus.js';
import { getOpenProject } from '@data/ProjectManager.js';
import { findDiagramProblems } from '@core/markdownParser/diagrams/DiagramCheck.js';

// Looks for problems in every entry of the open project and sends them to the console
// (console:problems). Runs while the doc editor is shown, after a pause in typing.

/** Pause after the last change: a line that is just being typed is not a problem yet. */
const CHECK_DELAY = 800;
/** A large project is checked in parts, the app stays usable in between. */
const CHECK_SLICE_MS = 12;

/**
 * Checks of a single entry by source: (content) -> problems. The result is kept until the content changes.
 * @type {Object<string, (content: string) => import('@data/ConsoleManager.js').ConsoleProblem[]>}
 */
const CHECKS = {
  diagram: findDiagramProblems,
};

/**
 * Starts checking the open project.
 * @returns {() => void} stops it
 */
export function startProblemChecks() {
  /** @type {Map<string, string>} nodeId -> checked content */
  let checked = new Map();
  let project = null;
  let timer = null;
  let runId = 0;

  const run = async () => {
    const id = ++runId;
    if (getOpenProject() !== project) {
      project = getOpenProject();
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
      _send(node.id, check => check(content));

      if (performance.now() - sliceStart > CHECK_SLICE_MS) {
        await new Promise(resolve => setTimeout(resolve));
        // a newer run goes on with the entries that are left
        if (id !== runId)
          return;
        sliceStart = performance.now();
      }
    }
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

function _allNodes(project) {
  const result = [];
  const walk = nodes => nodes?.forEach(node => {
    result.push(node);
    walk(node.children);
  });
  project?.tabs?.forEach(tab => walk(tab.nodes));
  return result;
}
