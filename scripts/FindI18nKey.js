// FindI18nKey - prints the file and line where an i18n key is defined.
//
//   npm run find:i18n data.editors.comingSoon [more keys ...]
//
// The first part of the key, capitalized, is the file in renderer/core/i18n/strings/ (see strings/index.js),
// the rest is the path through the nested objects of its `export default { ... }`.
// Strings, template literals and comments are skipped, so braces inside texts don't count.
// Exit code 1 if a key is not found.

import { readFileSync, existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const STRINGS_DIR = join(ROOT, 'renderer', 'core', 'i18n', 'strings');
const IDENT_REGEX = /[A-Za-z_$][\w$]*/y;

/**
 * Line of the key `path` inside the first object literal of `text`.
 * @param {string} text - source of a strings file
 * @param {string[]} path - key parts without the file name
 * @returns {number|null}
 */
function findKeyLine(text, path) {
  const stack = [];    // keys of the open objects, the outermost (export default) is null
  let pendingKey = null; // key read, waiting for its ':'
  let objectKey = null;  // key after ':', waiting for a '{'
  let line = 1;
  let pos = 0;

  const skipSpaces = (from) => {
    while (from < text.length && (text[from] === ' ' || text[from] === '\t'))
      from++;
    return from;
  };

  while (pos < text.length) {
    const char = text[pos];

    if (char === '\n') {
      line++;
      pos++;
      continue;
    }

    if (text.startsWith('//', pos)) {
      const end = text.indexOf('\n', pos);
      pos = end < 0 ? text.length : end;
      continue;
    }

    if (text.startsWith('/*', pos)) {
      const end = text.indexOf('*/', pos + 2);
      const next = end < 0 ? text.length : end + 2;
      line += text.slice(pos, next).split('\n').length - 1;
      pos = next;
      continue;
    }

    if (char === '"' || char === "'" || char === '`') {
      let end = pos + 1;
      while (end < text.length && text[end] !== char)
        end += text[end] === '\\' ? 2 : 1;

      if (char !== '`' && text[skipSpaces(end + 1)] === ':')
        pendingKey = { name: text.slice(pos + 1, end), line };

      line += text.slice(pos, end).split('\n').length - 1;
      pos = end + 1;
      continue;
    }

    if (char === ':' && pendingKey) {
      const depth = stack.length - 1;
      if (depth === path.length - 1 && pendingKey.name === path[depth]
          && stack.slice(1).every((key, i) => key === path[i]))
        return pendingKey.line;

      objectKey = pendingKey.name;
      pendingKey = null;
      pos++;
      continue;
    }

    if (char === '{') {
      stack.push(objectKey);
      objectKey = null;
      pos++;
      continue;
    }

    if (char === '}') {
      stack.pop();
      pos++;
      continue;
    }

    if (char === ',') {
      pendingKey = null;
      objectKey = null;
      pos++;
      continue;
    }

    IDENT_REGEX.lastIndex = pos;
    const match = IDENT_REGEX.exec(text);
    if (match) {
      const end = pos + match[0].length;
      if (text[skipSpaces(end)] === ':')
        pendingKey = { name: match[0], line };
      pos = end;
      continue;
    }

    pos++;
  }

  return null;
}

/** @returns {boolean} found */
function printKey(key) {
  const [fileName, ...path] = key.split('.');
  const file = join(STRINGS_DIR, `${fileName.charAt(0).toUpperCase()}${fileName.slice(1)}.js`);
  const name = relative(ROOT, file).replaceAll('\\', '/');

  if (!existsSync(file)) {
    console.error(`[find:i18n] ${key}: no file ${name}`);
    return false;
  }

  const line = path.length ? findKeyLine(readFileSync(file, 'utf8'), path) : 1;
  if (line === null) {
    console.error(`[find:i18n] ${key}: not found in ${name}`);
    return false;
  }

  console.log(`${name}:${line}`);
  return true;
}

// ─── Run ──────────────────────────────────────────────────────────────────────

const keys = process.argv.slice(2);
if (!keys.length) {
  console.log('usage: npm run find:i18n <key> [more keys ...]   e.g. data.editors.comingSoon');
  process.exit(1);
}

const results = keys.map(printKey);
process.exit(results.every(Boolean) ? 0 : 1);
