import { createSyntaxDefinition, createSyntaxExample, toLanguageName, toLanguageAliases } from '@data/SyntaxDefinitionManager.js';

// Name of the example made from the old `exampleCode`.
const MIGRATED_EXAMPLE_NAME = 'Example';

const migrationSteps = {
  // the example code is a list (`examples: [{ id, name, code }]`) plus `previewExampleId`;
  // a non-empty `exampleCode` becomes the first example.
  // (The `styles` of an exported .dflang got their own envelope with this version too,
  // that is handled when the file is read, see parseImportLanguageEntity.)
  2: ({ exampleCode, ...def }) => ({
    ...def,
    examples: Array.isArray(def.examples)
      ? def.examples
      : (typeof exampleCode === 'string' && exampleCode.length ? [createSyntaxExample(MIGRATED_EXAMPLE_NAME, exampleCode)] : []),
    previewExampleId: def.previewExampleId ?? null,
  }),
};

export function migrateSyntaxDefinition(raw, storedVersion = 0) {
  let def = raw ?? {};

  for (const v of Object.keys(migrationSteps).map(Number).sort((a,b) => a - b)) {
    if (storedVersion < v) {
      def = migrationSteps[v](def);
    }
  }

  const defaultDef = createSyntaxDefinition('unknown');
  const examples = _normalizeExamples(def.examples);
  return {
    ...defaultDef,
    ...def,
    // repair on every load: names / aliases are code block tags, whitespace becomes '-'
    name: toLanguageName(def.name ?? defaultDef.name) || defaultDef.name,
    aliases: toLanguageAliases(def.aliases),
    states: Array.isArray(def.states) ? def.states : defaultDef.states,
    examples,
    previewExampleId: examples.some(example => example.id === def.previewExampleId) ? def.previewExampleId : null,
  };
}

function _normalizeExamples(examples) {
  if (!Array.isArray(examples))
    return [];

  return examples
    .filter(example => example && typeof example === 'object')
    .map(example => {
      const fallback = createSyntaxExample(MIGRATED_EXAMPLE_NAME);
      return {
        id:   typeof example.id === 'string' && example.id ? example.id : fallback.id,
        name: typeof example.name === 'string' ? example.name : fallback.name,
        code: typeof example.code === 'string' ? example.code : '',
      };
    });
}
