// MIME types used by the app and supported for project assets.

export const MIME_TYPE = Object.freeze({
  // files the app writes / reads
  json:       'application/json',
  zip:        'application/zip',
  pdf:        'application/pdf',
  html:       'text/html',
  css:        'text/css',
  javascript: 'text/javascript',
  markdown:   'text/markdown',
  text:       'text/plain',
  /** own clipboard format, see Clipboard.js */
  docforge:   'application/x-docforge+json',

  // images
  png:  'image/png',
  jpeg: 'image/jpeg',
  gif:  'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  svg:  'image/svg+xml',
  bmp:  'image/bmp',
  ico:  'image/x-icon',

  // text / code
  csv:  'text/csv',
  xml:  'application/xml',
  yaml: 'application/yaml',
});

/** Assets shown with the image preview. */
export const IMAGE_MIME_TYPES = Object.freeze([
  MIME_TYPE.png,
  MIME_TYPE.jpeg,
  MIME_TYPE.gif,
  MIME_TYPE.webp,
  MIME_TYPE.avif,
  MIME_TYPE.svg,
  MIME_TYPE.bmp,
  MIME_TYPE.ico,
]);

/**
 * Assets shown with the text preview. Most code files (.cpp, .py, ...) have no
 * registered MIME type (the browser reports ''), they are detected by extension.
 */
export const TEXT_MIME_TYPES = Object.freeze([
  MIME_TYPE.text,
  MIME_TYPE.markdown,
  MIME_TYPE.csv,
  MIME_TYPE.html,
  MIME_TYPE.css,
  MIME_TYPE.javascript,
  MIME_TYPE.json,
  MIME_TYPE.xml,
  MIME_TYPE.yaml,
]);

/** File extension (lower case, without dot) -> MIME type, for files without a known type. */
const MIME_TYPE_BY_EXTENSION = Object.freeze({
  json: MIME_TYPE.json,
  zip:  MIME_TYPE.zip,
  pdf:  MIME_TYPE.pdf,
  html: MIME_TYPE.html,
  htm:  MIME_TYPE.html,
  css:  MIME_TYPE.css,
  js:   MIME_TYPE.javascript,
  mjs:  MIME_TYPE.javascript,
  md:   MIME_TYPE.markdown,
  txt:  MIME_TYPE.text,
  png:  MIME_TYPE.png,
  jpg:  MIME_TYPE.jpeg,
  jpeg: MIME_TYPE.jpeg,
  gif:  MIME_TYPE.gif,
  webp: MIME_TYPE.webp,
  avif: MIME_TYPE.avif,
  svg:  MIME_TYPE.svg,
  bmp:  MIME_TYPE.bmp,
  ico:  MIME_TYPE.ico,
  csv:  MIME_TYPE.csv,
  xml:  MIME_TYPE.xml,
  yaml: MIME_TYPE.yaml,
  yml:  MIME_TYPE.yaml,
});

/**
 * @param {string} fileName
 * @returns {string} the MIME type of its extension, '' if unknown
 */
export function getMimeTypeByFileName(fileName) {
  const index = (fileName ?? '').lastIndexOf('.');
  const extension = index === -1 ? '' : fileName.slice(index + 1).toLowerCase();
  return MIME_TYPE_BY_EXTENSION[extension] ?? '';
}

/**
 * @param {string} mime
 * @returns {string} file extension (without dot) of the type, e.g. 'svg' for image/svg+xml; '' if unknown
 */
export function getExtensionByMimeType(mime) {
  const type = (mime ?? '').toLowerCase().split(';')[0].trim();
  const known = Object.keys(MIME_TYPE_BY_EXTENSION).find(extension => MIME_TYPE_BY_EXTENSION[extension] === type);
  if (known)
    return known;
  // image/x-foo, image/foo+xml -> foo
  const subtype = type.split('/')[1]?.replace(/^x-/, '').split('+')[0] ?? '';
  return /^[a-z0-9]+$/.test(subtype) ? subtype : '';
}
