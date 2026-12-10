/**
 * Shape of a tutorial (run by TutorialManager.js). Every tutorial file exports
 * `defineTutorial({ ... })`: in dev builds it warns about unknown, missing or wrong fields.
 */

/**
 * @typedef {Object} TutorialCheck
 * @property {string} label    - text markup like a step text
 * @property {boolean} done
 */

/**
 * @typedef {Object} TutorialGuard - pauses the steps (e.g. the wrong item is open), next is disabled
 * @property {string} text
 * @property {string} actionLabel
 * @property {() => (Promise<void>|void)} action
 */

/**
 * @typedef {Object} TutorialSecondary - extra footer button, after its action the step goes on like next
 * @property {() => string} label
 * @property {(ctx: Object) => (Promise<void>|void)} action
 * @property {(ctx: Object) => boolean} [visible] - false hides the button
 */

/**
 * @typedef {Object} TutorialStep
 * @property {(ctx: Object) => string} title
 * @property {(ctx: Object) => string} text     - markup: `code`, **bold**, blank line = paragraph
 * @property {((ctx: Object) => (Element|string|null))|null} [target] - highlighted element or selector, none = bubble in the middle
 * @property {boolean} [backdrop]               - dims and blocks the app like a modal (e.g. the intro)
 * @property {(ctx: Object) => TutorialCheck[]} [checks] - interactive: goes on by itself once every check is done
 * @property {(ctx: Object) => void} [apply]    - "Do it for me" while the checks are open
 * @property {(ctx: Object) => string} [nextLabel]
 * @property {(ctx: Object) => (Promise<boolean|void>|boolean|void)} [onNext] - false stays on the step
 * @property {TutorialSecondary} [secondary]
 */

/**
 * @typedef {Object} Tutorial
 * @property {string} id
 * @property {string} viewId                    - view it belongs to (auto start, help menu, stops when the view is left)
 * @property {() => string} title
 * @property {() => Object} [createContext]     - data of one run, passed to every step function
 * @property {(ctx: Object) => (TutorialGuard|null)} [guard]
 * @property {TutorialStep[]} steps
 */

// field -> expected type ('function' | 'boolean' | 'string' | 'array' | 'object'), required fields marked with !
const TUTORIAL_FIELDS = {
  id: 'string!', viewId: 'string!', title: 'function!', createContext: 'function', guard: 'function', steps: 'array!',
};
const STEP_FIELDS = {
  title: 'function!', text: 'function!', target: 'function', backdrop: 'boolean', checks: 'function',
  apply: 'function', nextLabel: 'function', onNext: 'function', secondary: 'object',
};
const SECONDARY_FIELDS = { label: 'function!', action: 'function!', visible: 'function' };

/**
 * Marks an object as a tutorial (editor help via the typedef) and checks it in dev builds.
 * @param {Tutorial} tutorial
 * @returns {Tutorial} the same object
 */
export function defineTutorial(tutorial) {
  if (import.meta.env.DEV)
    _validateTutorial(tutorial);
  return tutorial;
}

function _validateTutorial(tutorial) {
  const name = `[Tutorial] ${tutorial?.id ?? '?'}`;
  _checkFields(tutorial, TUTORIAL_FIELDS, name);
  (Array.isArray(tutorial?.steps) ? tutorial.steps : []).forEach((step, index) => {
    const stepName = `${name} step ${index + 1}`;
    _checkFields(step, STEP_FIELDS, stepName);
    if (step?.secondary && typeof step.secondary === 'object')
      _checkFields(step.secondary, SECONDARY_FIELDS, `${stepName} secondary`);
    if (step?.apply && !step.checks)
      console.warn(`${stepName}: "apply" without "checks" is never used`);
  });
}

function _checkFields(object, fields, name) {
  if (!object || typeof object !== 'object') {
    console.warn(`${name}: not an object`);
    return;
  }
  for (const key of Object.keys(object)) {
    if (!(key in fields))
      console.warn(`${name}: unknown field "${key}" (known: ${Object.keys(fields).join(', ')})`);
  }
  for (const [key, spec] of Object.entries(fields)) {
    const type = spec.replace('!', '');
    const value = object[key];
    // null is allowed for optional fields (e.g. target: null of a step without target)
    if (value === undefined || (value === null && !spec.endsWith('!'))) {
      if (spec.endsWith('!'))
        console.warn(`${name}: missing field "${key}"`);
      continue;
    }
    const actual = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
    if (actual !== type)
      console.warn(`${name}: field "${key}" should be a ${type}, is a ${actual}`);
  }
}
