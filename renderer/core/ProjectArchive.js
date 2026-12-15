// .dfproj file format: a ZIP with the stored project and its assets.
//
//   project.json        <- PROJECT_ARCHIVE_FILE, wrapStoredProject(...) as JSON
//   assets/<name>       <- PROJECT_ASSETS_DIR, one file per project.assets[] entry
//
// Files before 3.0.0 are the plain project JSON; readProjectArchive() reads both.

import { zip, unzip, strToU8, strFromU8 } from 'fflate';
import { PROJECT_ARCHIVE_FILE, PROJECT_ASSETS_DIR } from '@core/AppMeta.js';
import { IMAGE_MIME_TYPES } from '@core/MimeTypes.js';

const ASSET_PREFIX = `${PROJECT_ASSETS_DIR}/`;

/**
 * @param {Uint8Array} bytes
 * @returns {boolean} true if the bytes start like a ZIP file ("PK\x03\x04")
 */
export function isZipData(bytes) {
  return bytes?.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

/**
 * @param {Object} storedProject - wrapStoredProject(...)
 * @param {{ name: string, mime: string, blob: Blob }[]} assetFiles
 * @returns {Promise<Uint8Array>}
 */
export async function writeProjectArchive(storedProject, assetFiles = []) {
  const entries = {
    [PROJECT_ARCHIVE_FILE]: strToU8(JSON.stringify(storedProject, null, 2)),
  };

  for (const { name, mime, blob } of assetFiles) {
    const data = new Uint8Array(await blob.arrayBuffer());
    // images are compressed already
    entries[ASSET_PREFIX + name] = IMAGE_MIME_TYPES.includes(mime) ? [data, { level: 0 }] : data;
  }

  return new Promise((resolve, reject) => {
    zip(entries, (error, data) => error ? reject(error) : resolve(data));
  });
}

/**
 * @param {Uint8Array} bytes - a .dfproj file, ZIP or plain JSON
 * @returns {Promise<{ project: Object, assetFiles: Map<string, Uint8Array> }>}
 *   project: the parsed JSON (still an envelope), assetFiles: name -> bytes
 * @throws {SyntaxError} if the project JSON is invalid, an error if the ZIP is broken or has no project
 */
export async function readProjectArchive(bytes) {
  if (!isZipData(bytes))
    return { project: JSON.parse(strFromU8(bytes)), assetFiles: new Map() };

  const files = await new Promise((resolve, reject) => {
    unzip(bytes, (error, data) => error ? reject(error) : resolve(data));
  });

  const projectBytes = files[PROJECT_ARCHIVE_FILE];
  if (!projectBytes)
    throw new Error(`${PROJECT_ARCHIVE_FILE} is missing`);

  const assetFiles = new Map();
  for (const [path, data] of Object.entries(files)) {
    if (!path.startsWith(ASSET_PREFIX) || path.endsWith('/'))
      continue;
    assetFiles.set(path.slice(ASSET_PREFIX.length), data);
  }

  return { project: JSON.parse(strFromU8(projectBytes)), assetFiles };
}
