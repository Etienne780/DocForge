import { APP_VERSION, CLIPBOARD_SCHEMA_VERSION } from '@core/AppMeta.js';
import { wrapEntity, isEnvelope, findNewerEnvelope } from '@core/Envelope.js';
import { eventBus } from '@core/EventBus.js';
import { isPlatformWeb } from '@core/Platform.js';
import { generateId } from '@common/Common.js';
import { MIME_TYPE } from '@core/MimeTypes.js';
import { t } from '@core/i18n/I18n.js';

/**
 * System clipboard for DocForge items (entries, language states / rules, theme values).
 * Writes two formats at once: `text/plain` for other programs and the item itself in
 * DATA_TYPE, inside a 'clipboard' envelope (+ appVersion) whose payload carries its own
 * nested envelope (see @data/ClipboardData.js).
 *
 * Cut works like a file explorer: the item is only marked (clipboard:cut:change) and
 * moved on paste; until then nothing is removed.
 */

const DATA_TYPE = `web ${MIME_TYPE.docforge}`;

export const CLIPBOARD_TYPE = {
  NODES:        'nodes',
  SYNTAX_RULE:  'syntaxRule',
  SYNTAX_STATE: 'syntaxState',
  THEME_VALUE:  'themeValue',
};

// what was written last: read back when the custom format can't be read (browsers without it)
let lastWritten = null;  // { text, json }
// the cut item: { type, ids, scope, token }; scope says where a paste moves instead of copies
let cutMark = null;

/**
 * @param {string} type - CLIPBOARD_TYPE
 * @param {Object} payload
 * @param {string} text - plain text for other programs
 * @param {object} [options]
 * @param {{ ids: string[], scope: string }|null} [options.cut]
 * @returns {Promise<boolean>} false if nothing could be written
 */
export async function writeClipboard(type, payload, text, { cut = null } = {}) {
  const token = generateId();
  const json = JSON.stringify({
    ...wrapEntity('clipboard', CLIPBOARD_SCHEMA_VERSION, { type, token, payload }),
    appVersion: APP_VERSION,
  });

  let written = false;
  try {
    await navigator.clipboard.write([new ClipboardItem({
      [MIME_TYPE.text]: new Blob([text], { type: MIME_TYPE.text }),
      [DATA_TYPE]: new Blob([json], { type: DATA_TYPE }),
    })]);
    written = true;
  } catch {
    try {
      await navigator.clipboard.writeText(text);
      written = true;
    } catch { /* no clipboard access */ }
  }
  if (!written)
    return false;

  lastWritten = { text, json };
  _setCut(cut ? { type, ids: cut.ids, scope: cut.scope, token } : null);
  return true;
}

/**
 * Copies plain text and shows a toast, also when it failed.
 * @param {string} text
 * @param {string} message - toast after copying
 */
export async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    eventBus.emit('toast:show', { message, type: 'success' });
  } catch {
    eventBus.emit('toast:show', { message: t('common.clipboard.failed'), type: 'error' });
  }
}

/**
 * @returns {Promise<{ type: string, payload: Object, cut: Object|null }
 *   | { newer: true, appVersion: string|null } | { text: string } | null>}
 *   cut: the cut mark if this is the cut item; newer: written by a newer app version
 */
export async function readClipboard() {
  let json = null;
  let text = null;
  try {
    for (const item of await navigator.clipboard.read()) {
      if (!json && item.types.includes(DATA_TYPE))
        json = await (await item.getType(DATA_TYPE)).text();
      if (text === null && item.types.includes(MIME_TYPE.text))
        text = await (await item.getType(MIME_TYPE.text)).text();
    }
  } catch {
    try {
      text = await navigator.clipboard.readText();
    } catch {
      return null;
    }
  }

  if (!json && lastWritten && text === lastWritten.text)
    json = lastWritten.json;

  const item = json ? _parse(json) : null;
  if (item)
    return item;
  return text ? { text } : null;
}

/**
 * The clipboard for enabling "Paste" in a menu. In the web version reading may ask
 * for permission, so it is not read there: undefined (= unknown, keep it enabled).
 * @returns {Promise<Object|null|undefined>}
 */
export async function peekClipboard() {
  if (isPlatformWeb())
    return undefined;
  try {
    return await readClipboard();
  } catch {
    return undefined;
  }
}

/** @returns {{ type, ids, scope, token }|null} the cut item of this type */
export function getCutMark(type) {
  return cutMark?.type === type ? cutMark : null;
}

/** Ends the cut (after the item was moved). */
export function clearCutMark() {
  _setCut(null);
}

function _setCut(next) {
  if (!cutMark && !next)
    return;
  cutMark = next;
  eventBus.emit('clipboard:cut:change', { cut: cutMark });
}

function _parse(json) {
  let raw;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isEnvelope(raw) || raw.kind !== 'clipboard')
    return null;
  if (findNewerEnvelope(raw))
    return { newer: true, appVersion: typeof raw.appVersion === 'string' ? raw.appVersion : null };

  const { type, token, payload } = raw.data ?? {};
  if (!Object.values(CLIPBOARD_TYPE).includes(type) || !payload)
    return null;
  return { type, payload, cut: cutMark && cutMark.token === token ? cutMark : null };
}
