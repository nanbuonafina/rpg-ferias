// Wrapper mínimo sobre IndexedDB (sem dependências). Ver IMPLEMENTATION_PLAN.md §4.

export const DB_NAME = 'rpg-ferias';
export const DB_VERSION = 1;

export type StoreName = 'kv' | 'progress' | 'events' | 'extras';

export function openDb(name = DB_NAME, factory: IDBFactory = indexedDB): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = factory.open(name, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('progress')) db.createObjectStore('progress', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('events')) {
        const events = db.createObjectStore('events', { keyPath: 'id', autoIncrement: true });
        events.createIndex('date', 'date');
      }
      if (!db.objectStoreNames.contains('extras')) db.createObjectStore('extras', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function promisify<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transação abortada'));
  });
}

export async function get<T>(db: IDBDatabase, store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  return promisify(db.transaction(store).objectStore(store).get(key)) as Promise<T | undefined>;
}

export async function getAll<T>(db: IDBDatabase, store: StoreName): Promise<T[]> {
  return promisify(db.transaction(store).objectStore(store).getAll()) as Promise<T[]>;
}

/** Grava um valor. Para stores com keyPath, `key` deve ser omitida. Retorna a chave gravada. */
export async function put(db: IDBDatabase, store: StoreName, value: unknown, key?: IDBValidKey): Promise<IDBValidKey> {
  const tx = db.transaction(store, 'readwrite');
  const result = promisify(tx.objectStore(store).put(value, key));
  await done(tx);
  return result;
}

export async function del(db: IDBDatabase, store: StoreName, key: IDBValidKey): Promise<void> {
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(key);
  await done(tx);
}

/** Substitui o conteúdo de várias stores numa única transação (usado na restauração de backup). */
export async function replaceAll(
  db: IDBDatabase,
  data: { kv?: Record<string, unknown>; progress?: unknown[]; events?: unknown[]; extras?: unknown[] },
): Promise<void> {
  const stores: StoreName[] = ['kv', 'progress', 'events', 'extras'];
  const tx = db.transaction(stores, 'readwrite');
  for (const s of stores) tx.objectStore(s).clear();
  for (const [k, v] of Object.entries(data.kv ?? {})) tx.objectStore('kv').put(v, k);
  for (const v of data.progress ?? []) tx.objectStore('progress').put(v);
  for (const v of data.events ?? []) tx.objectStore('events').put(v);
  for (const v of data.extras ?? []) tx.objectStore('extras').put(v);
  await done(tx);
}
