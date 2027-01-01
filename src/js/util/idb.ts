// Key-value store in IndexedDB. Keeps the arcdps folder handle between visits.

let opened: Promise<IDBDatabase> | null = null;

const database = () =>
  (opened ??= new Promise((resolve, reject) => {
    const r = indexedDB.open('gw2replay', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }));

async function run<T>(mode: IDBTransactionMode, ask: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const t = db.transaction('kv', mode);
    const q = ask(t.objectStore('kv'));
    t.oncomplete = () => resolve(q.result);
    t.onerror = () => reject(t.error);
  });
}

export const idb = {
  get: <T>(key: string) => run<T | undefined>('readonly', s => s.get(key)),
  set: (key: string, value: unknown) => run('readwrite', s => s.put(value, key)),
};
