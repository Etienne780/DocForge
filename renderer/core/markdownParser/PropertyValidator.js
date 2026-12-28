import { hasString } from '@core/i18n/I18n.js';
import { buildFormatGuide } from '@common/FormatGuideBuilder.js';
import { getPropertyFieldType, getPropertyValues } from './PropertyDefs.js';
import { ELEMENT_PROPERTIES } from './PropertyElements.js';
import { EMBED_COMMON_PROPERTIES, getEmbedTypeIds, getEmbedType } from './EmbedTypes.js';
import { DIAGRAM_COMMON_PROPERTIES, getDiagramTypes, diagramPropertyTextKey } from './diagrams/Diagrams.js';

/**
 * Dev-only check of all property definitions (PropertyDefs.js), run by AppLoaderView on start, so a new
 * property can't be added half. Writes every problem to the console:
 *
 *   error   a definition has an unknown key, a wrong type or a name twice in the same element
 *   error   the text of its completion is missing (editorTools.completions.<element>.<name>)
 *   error   diagrams: the label of its field / of a select value / of a range is missing (diagramEditor.*;
 *           per type with diagramPropertyTextKey: the type's own text or the common one)
 *   warning the format guide (FormatGuideBuilder.js) doesn't mention it
 */

const DEF_KEYS = new Set(['name', 'values', 'hasValue', 'list', 'valid', 'flag', 'when', 'form']);
const FORM_KEYS = new Set(['grow', 'range']);
const NAME_REGEX = /^[a-z][\w-]*$/i;
// inline code: {lang=} completes the languages, no texts per property
const NO_COMPLETION_TEXTS = new Set(['inlineCode']);

/**
 * Checks all definitions and logs the result.
 * @returns {{ errors: number, warnings: number }}
 */
export function validateProperties() {
  const result = { errors: 0, warnings: 0 };
  const log = {
    error: message => { result.errors++; console.error(`[props] ${message}`); },
    warn: message => { result.warnings++; console.warn(`[props] ${message}`); },
  };

  const groups = [];
  for (const [element, defs] of Object.entries(ELEMENT_PROPERTIES))
    groups.push({ label: element, completions: NO_COMPLETION_TEXTS.has(element) ? null : element, defs });
  groups.push({ label: 'embed', completions: 'embed', defs: EMBED_COMMON_PROPERTIES });
  for (const id of getEmbedTypeIds())
    groups.push({ label: `embed ${id}`, completions: 'embed', defs: [...EMBED_COMMON_PROPERTIES, ...(getEmbedType(id).properties ?? [])] });
  for (const type of getDiagramTypes())
    groups.push({ label: `diagram:${type.id}`, diagram: type.id, defs: [...DIAGRAM_COMMON_PROPERTIES, ...type.properties] });

  let guide = '';
  try {
    guide = buildFormatGuide({ name: '', settings: {}, tabs: [], themes: [], languages: [], assets: [] });
  } catch (error) {
    log.error(`format guide could not be built to check it (${error.message})`);
  }

  for (const group of groups)
    _validateGroup(group, guide, log);

  const style = result.errors ? 'color: #e85b5b; font-weight: bold;' : result.warnings ? 'color: #e8b45b; font-weight: bold;' : 'color: #70e85b; font-weight: bold;';
  console.info(`%c[props] properties checked: ${result.errors} errors, ${result.warnings} warnings`, style);
  return result;
}

function _validateGroup({ label, completions, diagram, defs }, guide, log) {
  const names = new Set();
  for (const def of defs) {
    const at = `${label}: ${def?.name}`;
    if (!_validateShape(def, at, log))
      continue;
    if (names.has(def.name))
      log.error(`${at}: name exists twice`);
    names.add(def.name);

    if (completions && !hasString(`editorTools.completions.${completions}.${def.name}`))
      log.error(`${at}: text editorTools.completions.${completions}.${def.name} is missing`);
    if (diagram)
      _validateDiagramTexts(def, diagram, at, log);
    if (guide && !new RegExp(`\`${def.name.replace(/[-]/g, '\\-')}(?=[=\`\\s|])`).test(guide))
      log.warn(`${at}: not mentioned in the format guide (FormatGuideBuilder.js)`);
  }
}

function _validateShape(def, at, log) {
  if (!def || typeof def !== 'object' || typeof def.name !== 'string' || !NAME_REGEX.test(def.name)) {
    log.error(`${at}: no definition with a valid name`);
    return false;
  }
  for (const key of Object.keys(def)) {
    if (!DEF_KEYS.has(key))
      log.error(`${at}: unknown key "${key}"`);
  }
  for (const key of ['valid', 'when']) {
    if (def[key] !== undefined && typeof def[key] !== 'function')
      log.error(`${at}: ${key} is not a function`);
  }
  for (const key of ['hasValue', 'list', 'flag']) {
    if (def[key] !== undefined && typeof def[key] !== 'boolean')
      log.error(`${at}: ${key} is not a boolean`);
  }
  const values = typeof def.values === 'function' ? def.values() : def.values;
  if (values !== undefined && !(Array.isArray(values) && values.every(value => typeof value === 'string')))
    log.error(`${at}: values is not a list of strings (or a function that returns one)`);
  if (def.list && !values)
    log.error(`${at}: list without values`);
  if (def.flag && getPropertyFieldType(def) === 'check')
    log.warn(`${at}: flag is set but it takes no value anyway`);
  if (def.form !== undefined) {
    for (const key of Object.keys(def.form ?? {})) {
      if (!FORM_KEYS.has(key))
        log.error(`${at}: unknown form key "${key}"`);
    }
  }
  return true;
}

/** Completion and labels of the diagram editor field. */
function _validateDiagramTexts(def, typeId, at, log) {
  const check = key => {
    if (!hasString(key))
      log.error(`${at}: text ${key} is missing`);
  };
  check(diagramPropertyTextKey(typeId, 'completion', def.name));
  check(diagramPropertyTextKey(typeId, 'label', def.name));
  if (getPropertyFieldType(def) === 'select') {
    for (const value of getPropertyValues(def))
      check(diagramPropertyTextKey(typeId, 'value', def.name, value));
  }
  if (def.form?.range && !hasString(`diagramEditor.ranges.${def.form.range}`))
    log.error(`${at}: text diagramEditor.ranges.${def.form.range} is missing`);
}
