import { READ_MODEL_SCHEMA_VERSION } from "@/database/lifecycle";
import type { WebSnapshotCache } from "@/database/models/sql-executor";

export const WEB_SNAPSHOT_DB_NAME = "mitavel-read-model-cache";
export const WEB_SNAPSHOT_STORE_NAME = "snapshots";
export const WEB_SNAPSHOT_DB_VERSION = 1;
export const WEB_SNAPSHOT_KEY = `read-model-v${READ_MODEL_SCHEMA_VERSION}`;

interface IndexedDbSnapshotCacheOptions {
  readonly indexedDb?: IDBFactory | null;
  readonly dbName?: string;
  readonly storeName?: string;
  readonly key?: string;
}

const getDefaultIndexedDb = (): IDBFactory | null => {
  if (typeof globalThis === "undefined" || !("indexedDB" in globalThis)) {
    return null;
  }
  return globalThis.indexedDB ?? null;
};

const resolveIndexedDb = (
  options: IndexedDbSnapshotCacheOptions | undefined,
): IDBFactory | null => {
  if (options && "indexedDb" in options) {
    return options.indexedDb ?? null;
  }
  return getDefaultIndexedDb();
};

const openSnapshotDb = (
  indexedDb: IDBFactory,
  dbName: string,
  storeName: string,
): Promise<IDBDatabase | null> =>
  new Promise((resolve) => {
    let settled = false;
    const finish = (db: IDBDatabase | null): void => {
      if (settled) return;
      settled = true;
      resolve(db);
    };

    try {
      const request = indexedDb.open(dbName, WEB_SNAPSHOT_DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName);
        }
      };
      request.onblocked = () => finish(null);
      request.onerror = () => finish(null);
      request.onsuccess = () => finish(request.result);
    } catch {
      finish(null);
    }
  });

const closeDbSafely = (db: IDBDatabase): void => {
  try {
    db.close();
  } catch {
    return;
  }
};

const toValidBytes = (value: unknown): Uint8Array | null => {
  if (value instanceof Uint8Array && value.byteLength > 0) {
    return value;
  }
  if (value instanceof ArrayBuffer && value.byteLength > 0) {
    return new Uint8Array(value);
  }
  return null;
};

// create a best-effort IndexedDB binary snapshot adapter that never throws on storage failures
export const createIndexedDbSnapshotCache = (
  options?: IndexedDbSnapshotCacheOptions,
): WebSnapshotCache => {
  const indexedDb = resolveIndexedDb(options);
  const dbName = options?.dbName ?? WEB_SNAPSHOT_DB_NAME;
  const storeName = options?.storeName ?? WEB_SNAPSHOT_STORE_NAME;
  const key = options?.key ?? WEB_SNAPSHOT_KEY;

  const load = async (): Promise<Uint8Array | null> => {
    if (indexedDb === null) return null;
    const db = await openSnapshotDb(indexedDb, dbName, storeName);
    if (db === null) return null;

    try {
      return await new Promise<Uint8Array | null>((resolve) => {
        let settled = false;
        const finish = (bytes: Uint8Array | null): void => {
          if (settled) return;
          settled = true;
          resolve(bytes);
        };
        try {
          const tx = db.transaction(storeName, "readonly");
          const request = tx.objectStore(storeName).get(key);
          request.onsuccess = () => finish(toValidBytes(request.result));
          request.onerror = () => finish(null);
          tx.onabort = () => finish(null);
          tx.onerror = () => finish(null);
        } catch {
          finish(null);
        }
      });
    } finally {
      closeDbSafely(db);
    }
  };

  const save = async (bytes: Uint8Array): Promise<boolean> => {
    if (indexedDb === null || bytes.byteLength === 0) return false;
    const db = await openSnapshotDb(indexedDb, dbName, storeName);
    if (db === null) return false;

    try {
      return await new Promise<boolean>((resolve) => {
        let settled = false;
        const finish = (ok: boolean): void => {
          if (settled) return;
          settled = true;
          resolve(ok);
        };
        try {
          const tx = db.transaction(storeName, "readwrite");
          tx.objectStore(storeName).put(bytes, key);
          tx.oncomplete = () => finish(true);
          tx.onabort = () => finish(false);
          tx.onerror = () => finish(false);
        } catch {
          finish(false);
        }
      });
    } finally {
      closeDbSafely(db);
    }
  };

  const clear = async (): Promise<void> => {
    if (indexedDb === null) return;
    const db = await openSnapshotDb(indexedDb, dbName, storeName);
    if (db === null) return;

    try {
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = (): void => {
          if (settled) return;
          settled = true;
          resolve();
        };
        try {
          const tx = db.transaction(storeName, "readwrite");
          tx.objectStore(storeName).delete(key);
          tx.oncomplete = () => finish();
          tx.onabort = () => finish();
          tx.onerror = () => finish();
        } catch {
          finish();
        }
      });
    } finally {
      closeDbSafely(db);
    }
  };

  return { load, save, clear };
};
