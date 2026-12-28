// Small promise wrapper around IndexedDB, used by WebStorageAdapter.
// One database, `data` holds JSON strings of large storage slots, `blobs` holds Blobs.

const DB_NAME = 'docforge';
const DB_VERSION = 1;

export const IDB_STORES = Object.freeze({
  data: 'data',
  blobs: 'blobs',
});

let _dbPromise = null;

export function isIndexedDbAvailable() {
  return typeof indexedDB !== 'undefined';
}

function openDb() {
  if (_dbPromise)
    return _dbPromise;

  _dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of Object.values(IDB_STORES)) {
        if (!db.objectStoreNames.contains(name))
          db.createObjectStore(name);
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      // another tab opens a newer version: let it upgrade, reopen on the next call
      db.onversionchange = () => {
        db.close();
        _dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('IndexedDB open blocked by another tab'));
  });

  // allow a retry after a failed open
  _dbPromise.catch(() => { _dbPromise = null; });
  return _dbPromise;
}

/**
 * Runs one request in its own transaction, resolves with its result once the
 * transaction is committed.
 * @param {string} storeName
 * @param {IDBTransactionMode} mode
 * @param {(store: IDBObjectStore) => IDBRequest} makeRequest
 */
async function run(storeName, mode, makeRequest) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const request = makeRequest(tx.objectStore(storeName));
    let result;
    request.onsuccess = () => { result = request.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/** Key range of all keys starting with prefix. */
function prefixRange(prefix) {
  return IDBKeyRange.bound(prefix, prefix + '￿');
}

/** @returns {Promise<any>} the value, or undefined if missing */
export function idbGet(storeName, key) {
  return run(storeName, 'readonly', store => store.get(key));
}

export function idbPut(storeName, key, value) {
  return run(storeName, 'readwrite', store => store.put(value, key));
}

export function idbDelete(storeName, key) {
  return run(storeName, 'readwrite', store => store.delete(key));
}

export function idbDeleteByPrefix(storeName, prefix) {
  return run(storeName, 'readwrite', store => store.delete(prefixRange(prefix)));
}
