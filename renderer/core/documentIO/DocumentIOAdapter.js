// core/documentIO/DocumentIOAdapter.js
export class DocumentIOAdapter {
  /** true if this platform can "save writes back to the same source" */
  supportsLiveSave() {
    return false;
  }
  /** true if folder-based projects are supported at all */
  supportsFolders() {
    return false;
  }

  /**
   * Opens a picker dialog, reads the source, returns { ref, kind, data } or null (canceled).
   * data: file -> Uint8Array (.dfproj, see @core/ProjectArchive.js), folder -> JSON string
   */
  async open(kind /* 'file' | 'folder' | 'both' */) { 
    throw new Error('not implemented');
  }

  /**
   * Reads again from an already known ref (e.g. reloading the last open project on app start), data like open()
   * @param {string} ref
   * @param {'file'|'folder'} kind
   * @param {Object} [options]
   * @param {Object[]} [options.knownTabs] - folder: tabs to use if the config is missing or broken (no error then, `project` is null)
   */
  async read(ref, kind, options = {}) { 
    throw new Error('not implemented');
  }

  /**
   * Writes to the existing ref. Should never be called if !supportsLiveSave().
   * @param {string} ref
   * @param {'file'|'folder'} kind
   * @param {Uint8Array|string} data - file: the .dfproj bytes, folder: JSON string (serializeProject)
   * @param {Object} [options]
   * @param {{ name: string, blob: Blob }[]} [options.assetFiles] - folder: asset files to write
   */
  async write(ref, kind, data, options = {}) { 
    throw new Error('not implemented');
  }

  /**
   * Bytes of an asset of a folder project (`<folder>/assets/<name>`).
   * @param {string} folderPath
   * @param {string} name
   * @returns {Promise<Blob|null>}
   */
  async readAsset(folderPath, name) {
    return null;
  }

  /** "Save as" – prompts for a new location/name, returns the new ref (or null) */
  async pickSaveTarget(kind, suggestedName) {
    throw new Error('not implemented');
  }
}