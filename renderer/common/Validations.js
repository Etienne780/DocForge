import { t } from '@core/i18n/I18n.js';

// Validation of names across the app: one call checks a name and gives the message.
//
//   const error = validateName(VALIDATION_TYPE.ASSET, name, { isTaken: n => ... });
//   if (error) show(error.message);   // error.code: 'empty' | 'tooShort' | 'invalid' | 'taken'
//
// The rules of a type are data (RULES): minLength, test (allowed form), fileName (safe as a
// file name), messages (own text per code, else the common one).

/** Kinds of names. */
export const VALIDATION_TYPE = Object.freeze({
  PROJECT: 'PROJECT',
  TAB: 'TAB',
  THEME: 'THEME',
  LANGUAGE: 'LANGUAGE',
  LANGUAGE_STYLE: 'LANGUAGE_STYLE',
  ASSET: 'ASSET',
  TAG: 'TAG',
  LINK: 'LINK',
  LINK_ANCHOR: 'LINK_ANCHOR',
  LINK_NAME: 'LINK_NAME',
  TOKEN_TYPE: 'TOKEN_TYPE',
  SYNTAX_NAME: 'SYNTAX_NAME',
});

/** Codes of validateName() errors. */
export const VALIDATION_CODE = Object.freeze({
  EMPTY: 'empty',
  TOO_SHORT: 'tooShort',
  INVALID: 'invalid',
  TAKEN: 'taken',
});

// characters no file name may have (Windows is the strictest)
const FILE_NAME_INVALID_REGEX = /[\\/:*?"<>|\x00-\x1f]/;

// forms of names, also used by their modules (TagExpression, LinkManager, SyntaxDefinitionManager)
export const TAG_NAME_REGEX = /^[A-Za-z][A-Za-z0-9_-]*$/;
export const LINK_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const TOKEN_TYPE_NAME_REGEX = /^[a-z][a-z0-9-]*$/;

/**
 * @typedef {Object} ValidationRule
 * @property {number} [minLength]
 * @property {(name: string) => boolean} [test] - allowed form (checked after the length)
 * @property {boolean} [fileName] - must be usable as a file name
 * @property {Object<string, string>} [messages] - i18n key per code, instead of common.validation.<code>;
 *   vars: {min}, {value} (the name), {other} (what isTaken returned, if a string)
 */

/** @type {Object<string, ValidationRule>} */
const RULES = {
  PROJECT: { minLength: 3, fileName: true, messages: { invalid: 'common.validation.invalidFileName' } }, // also the file / folder name
  TAB: {},
  THEME: { minLength: 3 },
  LANGUAGE: { minLength: 2 },
  LANGUAGE_STYLE: { minLength: 2 },
  ASSET: {
    fileName: true,
    messages: { invalid: 'common.validation.invalidFileName', taken: 'common.validation.assetTaken' },
  },
  TAG: {
    test: name => TAG_NAME_REGEX.test(name),
    messages: { invalid: 'tags.settings.invalidName', taken: 'tags.settings.duplicateName' },
  },
  LINK: {
    test: name => LINK_SLUG_REGEX.test(name),
    messages: { empty: 'links.modal.slugInvalid', invalid: 'links.modal.slugInvalid', taken: 'links.modal.slugUsed' },
  },
  LINK_ANCHOR: {
    test: name => LINK_SLUG_REGEX.test(name),
    messages: { empty: 'links.modal.anchorInvalid', invalid: 'links.modal.anchorInvalid' },
  },
  LINK_NAME: {},
  TOKEN_TYPE: { test: name => TOKEN_TYPE_NAME_REGEX.test(name), messages: { invalid: 'languageEditor.tokenTypes.invalid' } },
  SYNTAX_NAME: { messages: { taken: 'languageEditor.props.nameTaken' } },
};

/** @returns {boolean} the name can be a file or folder name on every system */
export function isFileNameSafe(name) {
  return !FILE_NAME_INVALID_REGEX.test(name) && name === name.trim() && !/\.$/.test(name) && name !== '.' && name !== '..';
}

/**
 * The name with every character a file name can't have replaced by `_`, without spaces / dots at the end.
 * @param {string} name
 * @param {string} [fallback] - if nothing is left
 * @returns {string} passes isFileNameSafe()
 */
export function toFileNameSafe(name, fallback = 'file') {
  const safe = String(name ?? '').replace(new RegExp(FILE_NAME_INVALID_REGEX.source, 'g'), '_').trim().replace(/[. ]+$/, '');
  return safe || fallback;
}

/**
 * Checks a name against the rules of its type.
 * @param {string} type - VALIDATION_TYPE
 * @param {string} name - as entered (not trimmed here)
 * @param {{ isTaken?: (name: string) => boolean|string }} [options] - isTaken: another item already has
 *   the name; a string (e.g. the other item's name) is {other} in the message
 * @returns {{ code: string, message: string }|null} null: valid
 */
export function validateName(type, name, { isTaken = null } = {}) {
  const rule = _rule(type);
  const value = typeof name === 'string' ? name : '';
  const error = (code, other = '') => ({ code, message: getValidationMessage(type, code, { value, other }) });

  if (!value.trim())
    return error(VALIDATION_CODE.EMPTY);
  if (rule.minLength && value.trim().length < rule.minLength)
    return error(VALIDATION_CODE.TOO_SHORT);
  if ((rule.fileName && !isFileNameSafe(value)) || (rule.test && !rule.test(value)))
    return error(VALIDATION_CODE.INVALID);
  const taken = isTaken?.(value);
  if (taken)
    return error(VALIDATION_CODE.TAKEN, typeof taken === 'string' ? taken : '');
  return null;
}

/**
 * Message of an error code for a type (e.g. a hint before anything is entered).
 * @param {string} type - VALIDATION_TYPE
 * @param {string} code - VALIDATION_CODE
 * @param {{ value?: string, other?: string }} [vars]
 * @returns {string}
 */
export function getValidationMessage(type, code, { value = '', other = '' } = {}) {
  const rule = _rule(type);
  return t(rule.messages?.[code] ?? `common.validation.${code}`, { min: rule.minLength ?? 0, value, other });
}

function _rule(type) {
  const rule = RULES[type];
  if (!rule)
    throw new Error(`[Validations] Unknown type '${type}'`);
  return rule;
}
