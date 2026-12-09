/*
 * App settings (@core/Settings.js): { values: { key: value }, shortcuts?: <shortcuts envelope> }
 * and the user keys of the shortcuts: { "<context>:<name>": combo | '' }.
 * Values are checked by Settings.js after the migration.
 */

const settingsSteps = {

};

const shortcutSteps = {
  // 3.0.0: keys of removed shortcuts are dropped, the entry / tab search key of a view
  // moves to the global shortcut (the one of the doc editor first)
  1: raw => {
    const removed = ['docEditor:PreviewExport'];
    const quickOpenSearch = ['Navigate:quickOpen', 'Navigate:quickOpenTabs', 'Navigate:quickOpenEntries'];
    const projectViews = ['docEditor', 'appearanceManager', 'themeEditor', 'languageEditor', 'languageStyleEditor'];
    const next = { ...raw };
    
    for (const key of removed)
      delete next[key];
    for (const name of quickOpenSearch) {
      for (const context of projectViews) {
        const key = `${context}:${name}`;
        if (!(key in next))
          continue;
        if (!(`global:${name}` in next))
          next[`global:${name}`] = next[key];
        delete next[key];
      }
    }
    return next;
  },
};

function _runSteps(steps, raw, storedVersion) {
  let data = raw;
  for (const v of Object.keys(steps).map(Number).sort((a, b) => a - b)) {
    if (storedVersion < v)
      data = steps[v](data);
  }
  return data;
}

/**
 * @param {Object} raw
 * @param {number} [storedVersion]
 * @returns {{ values: Object, shortcuts: * }}
 */
export function migrateSettings(raw, storedVersion = 0) {
  const data = _runSteps(settingsSteps, raw && typeof raw === 'object' ? raw : {}, storedVersion);
  return {
    values: data.values && typeof data.values === 'object' ? data.values : {},
    shortcuts: data.shortcuts ?? null,
  };
}

/**
 * Keeps only "context:name" keys with a string combo.
 * @param {Object} raw
 * @param {number} [storedVersion] - 0: the plain object of the app state before 3.0.0
 * @returns {Object<string, string>}
 */
export function migrateShortcuts(raw, storedVersion = 0) {
  const data = _runSteps(shortcutSteps, raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, storedVersion);
  return Object.fromEntries(Object.entries(data).filter(([key, combo]) => key.includes(':') && typeof combo === 'string'));
}
