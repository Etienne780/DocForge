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
