// IndexedDB の簡単なラッパー
//   entries     : Train Thinking の記録
//   reflections : Daily Reflection の記録
const DB = (() => {
  const DB_NAME = 'thinking-training';
  const VERSION = 2; // v2 で reflections を追加（既存データはそのまま残る）
  const STORES = ['entries', 'reflections'];
  let dbPromise;

  function open() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          STORES.forEach((name) => {
            if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
          });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }

  async function run(storeName, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const result = fn(tx.objectStore(storeName));
      tx.oncomplete = () => resolve(result && 'result' in result ? result.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  return {
    getAll: (store) => run(store, 'readonly', (s) => s.getAll()),
    put: (store, item) => run(store, 'readwrite', (s) => s.put(item)),
    remove: (store, id) => run(store, 'readwrite', (s) => s.delete(id)),
    putMany: (store, items) => run(store, 'readwrite', (s) => { items.forEach((i) => s.put(i)); }),
  };
})();
