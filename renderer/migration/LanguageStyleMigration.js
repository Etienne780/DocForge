import { SYNTAX_DEFINITION_SCHEMA_VERSION } from '@core/AppMeta.js';
import { unwrapEntity } from '@core/Envelope.js';
import { createHighlightStyle } from '@data/SyntaxDefinitionManager.js';
import { migrateSyntaxDefinition } from './SyntaxDefinitionMigration.js';

// Steps of a single highlight style (project.languagesStyles, `style` of a package).
const styleMigrationSteps = {
  // own patterns of the style (StyleCustomRule)
  2: style => ({ ...style, customRules: [] }),
};

// Steps of the exported package around it ({ style, refs, language }).
const migrationSteps = {

};

/**
 * Migrates a single highlight style to the current schema.
 * Both share LANGUAGE_STYLE_SCHEMA_VERSION: a style in a project is stored as
 * wrapEntity('highlightStyle', ...), a package as wrapEntity('languageStyle', ...).
 * @param {Object} raw
 * @param {number} storedVersion
 * @returns {Object}
 */
export function migrateHighlightStyle(raw, storedVersion = 0) {
  let style = raw ?? {};

  for (const v of Object.keys(styleMigrationSteps).map(Number).sort((a,b) => a - b)) {
    if (storedVersion < v) {
      style = styleMigrationSteps[v](style);
    }
  }

  const defaultStyle = createHighlightStyle(null, 'unknown');
  return {
    ...defaultStyle,
    ...style,
    tokenStyles:      Array.isArray(style.tokenStyles) ? style.tokenStyles : [],
    stateTokenStyles: Array.isArray(style.stateTokenStyles) ? style.stateTokenStyles : [],
    overrides:        Array.isArray(style.overrides) ? style.overrides : [],
    customRules:      Array.isArray(style.customRules) ? style.customRules : [],
  };
}

/**
 * Migrates an exported language style package
 * ({ style, refs, language }) to the current schema.
 */
export function migrateLanguageStyle(raw, storedVersion = 0) {
  let pkg = raw ?? {};

  for (const v of Object.keys(migrationSteps).map(Number).sort((a,b) => a - b)) {
    if (storedVersion < v) {
      pkg = migrationSteps[v](pkg);
    }
  }

  return {
    style: migrateHighlightStyle(pkg.style, storedVersion),
    refs: {
      langName: pkg.refs?.langName ?? null,
      states:   pkg.refs?.states ?? {},
      rules:    pkg.refs?.rules ?? {},
    },
    language: pkg.language
      ? unwrapEntity(pkg.language, migrateSyntaxDefinition, SYNTAX_DEFINITION_SCHEMA_VERSION)
      : null,
  };
}
