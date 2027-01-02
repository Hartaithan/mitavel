import type {
  BindParams,
  Database,
  InitSqlJsStatic,
  SqlJsStatic,
  SqlValue,
} from "sql.js";

import { createPromiseMutex } from "@/database/executor/promise-mutex";
import type {
  SqlArrayRow,
  SqlExecutor,
  SqlRunResult,
  SqlTransactionExecutor,
  WebSnapshotCache,
} from "@/database/models/sql-executor";

interface SqlJsExecutorOptions {
  readonly initialBytes?: Uint8Array | null;
  readonly snapshotCache?: WebSnapshotCache | null;
}

const isBrowserEnvironment = (): boolean =>
  typeof window !== "undefined" && typeof document !== "undefined";

// resolve the bundled sql-wasm.wasm asset url for browser loads
const resolveBrowserWasmUrl = (file: string): string => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const asset: unknown = require("sql.js/dist/sql-wasm.wasm");
    if (typeof asset === "string") return asset;
    if (
      typeof asset === "object" &&
      asset !== null &&
      "uri" in asset &&
      typeof asset.uri === "string"
    ) {
      return asset.uri;
    }
  } catch {
    return file;
  }
  return file;
};

// normalize undefined and boolean values into sqlite bind primitives
const toBindValue = (value: unknown): SqlValue => {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  return value as SqlValue;
};

const toBindParams = (params?: readonly unknown[]): BindParams | undefined => {
  if (params === undefined || params.length === 0) return undefined;
  return params.map(toBindValue);
};

const getSync = (
  db: Database,
  sql: string,
  params?: readonly unknown[],
): SqlArrayRow | undefined => {
  const bindParams = toBindParams(params);
  const stmt = db.prepare(sql);
  try {
    if (bindParams !== undefined) stmt.bind(bindParams);
    return stmt.step() ? stmt.get() : undefined;
  } finally {
    stmt.free();
  }
};

const allSync = (
  db: Database,
  sql: string,
  params?: readonly unknown[],
): SqlArrayRow[] => {
  const bindParams = toBindParams(params);
  const stmt = db.prepare(sql);
  try {
    if (bindParams !== undefined) stmt.bind(bindParams);
    const rows: SqlArrayRow[] = [];
    while (stmt.step()) {
      rows.push(stmt.get());
    }
    return rows;
  } finally {
    stmt.free();
  }
};

const readLastInsertRowId = (db: Database): number => {
  const row = getSync(db, "SELECT last_insert_rowid();");
  return typeof row?.[0] === "number" ? row[0] : 0;
};

const runSync = (
  db: Database,
  sql: string,
  params?: readonly unknown[],
): SqlRunResult => {
  const bindParams = toBindParams(params);
  db.run(sql, bindParams);
  return {
    changes: db.getRowsModified(),
    lastInsertRowId: readLastInsertRowId(db),
  };
};

const createTransactionExecutor = (db: Database): SqlTransactionExecutor => ({
  run: (sql, params) => Promise.resolve(runSync(db, sql, params)),
  get: (sql, params) => Promise.resolve(getSync(db, sql, params)),
  all: (sql, params) => Promise.resolve(allSync(db, sql, params)),
  exec: (sql) => {
    db.exec(sql);
    return Promise.resolve();
  },
});

const rollbackSafely = (db: Database): void => {
  try {
    db.run("ROLLBACK;");
  } catch {
    return;
  }
};

// serialize all database statements and transactions through a single promise mutex
const wrapWithMutex = (
  db: Database,
  snapshotCache: WebSnapshotCache | null,
): SqlExecutor => {
  const mutex = createPromiseMutex();
  const persistMutex = createPromiseMutex();
  const txnExecutor = createTransactionExecutor(db);
  let closed = false;
  let inTransaction = false;
  let resetEpoch = 0;
  let pendingPersist = false;
  let activePersistPromise: Promise<void> | null = null;

  const exportSnapshot = (): Promise<Uint8Array | null> =>
    mutex.runExclusive(() => {
      if (closed || inTransaction) return Promise.resolve(null);
      return Promise.resolve(db.export());
    });

  // coalesce rapid snapshot writes and execute IndexedDB persistence outside the sqlite lock
  const drainPersist = async (): Promise<void> => {
    while (pendingPersist && !closed) {
      pendingPersist = false;
      const epochAtStart = resetEpoch;
      const bytes = await exportSnapshot();
      if (bytes === null || closed || resetEpoch !== epochAtStart) {
        continue;
      }
      if (snapshotCache !== null) {
        await persistMutex.runExclusive(async () => {
          if (closed || resetEpoch !== epochAtStart) return;
          await snapshotCache.save(bytes);
        });
      }
    }
  };

  const persistSnapshot = async (): Promise<void> => {
    if (closed || snapshotCache === null) return;
    pendingPersist = true;
    if (activePersistPromise !== null) {
      await activePersistPromise;
      return;
    }
    const promise = drainPersist().finally(() => {
      if (activePersistPromise === promise) {
        activePersistPromise = null;
      }
    });
    activePersistPromise = promise;
    await promise;
  };

  const clearPersistedSnapshot = async (): Promise<void> => {
    resetEpoch += 1;
    pendingPersist = false;
    if (snapshotCache === null) return;
    await persistMutex.runExclusive(async () => {
      await snapshotCache.clear();
    });
  };

  return {
    run: (sql, params) =>
      mutex.runExclusive(() => txnExecutor.run(sql, params)),
    get: (sql, params) =>
      mutex.runExclusive(() => txnExecutor.get(sql, params)),
    all: (sql, params) =>
      mutex.runExclusive(() => txnExecutor.all(sql, params)),
    exec: (sql) => mutex.runExclusive(() => txnExecutor.exec(sql)),
    withExclusiveTransactionAsync: (task) =>
      mutex.runExclusive(async () => {
        inTransaction = true;
        db.run("BEGIN IMMEDIATE;");
        try {
          const result = await task(txnExecutor);
          db.run("COMMIT;");
          return result;
        } catch (error) {
          rollbackSafely(db);
          throw error;
        } finally {
          inTransaction = false;
        }
      }),
    exportSnapshot,
    persistSnapshot,
    clearPersistedSnapshot,
    close: () =>
      mutex.runExclusive(() => {
        closed = true;
        pendingPersist = false;
        db.close();
        return Promise.resolve();
      }),
  };
};

interface SqlJsDefaultExport {
  readonly default: InitSqlJsStatic;
}

const unwrapInitSqlJs = (mod: unknown): InitSqlJsStatic => {
  if (typeof mod === "function") return mod as InitSqlJsStatic;
  return (mod as SqlJsDefaultExport).default;
};

// load sql.js via dynamic import with a commonjs fallback in node
const loadInitSqlJs = async (): Promise<InitSqlJsStatic> => {
  try {
    return unwrapInitSqlJs(await import("sql.js"));
  } catch (error) {
    if (!isBrowserEnvironment()) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      return unwrapInitSqlJs(require("sql.js"));
    }
    throw error;
  }
};

let cachedSqlJsPromise: Promise<SqlJsStatic> | null = null;

// initialize the sql.js wasm runtime and reset the cached promise on failure
const initSqlJsRuntime = async (): Promise<SqlJsStatic> => {
  try {
    const initSqlJs = await loadInitSqlJs();
    const config = isBrowserEnvironment()
      ? { locateFile: resolveBrowserWasmUrl }
      : undefined;
    return await initSqlJs(config);
  } catch (error) {
    cachedSqlJsPromise = null;
    throw error;
  }
};

// reuse a single sql.js wasm runtime instance across open calls
const getSqlJs = (): Promise<SqlJsStatic> => {
  cachedSqlJsPromise ??= initSqlJsRuntime();
  return cachedSqlJsPromise;
};

const tryOpenFromSnapshotBytes = (
  sqlJs: SqlJsStatic,
  bytes: Uint8Array,
): Database | null => {
  try {
    const candidate = new sqlJs.Database(bytes);
    // verify the loaded bytes form a readable sqlite database before exposing it
    candidate.exec("SELECT name FROM sqlite_master LIMIT 1;");
    return candidate;
  } catch {
    return null;
  }
};

const resolveCandidateBytes = async (
  options: SqlJsExecutorOptions | undefined,
  snapshotCache: WebSnapshotCache | null,
): Promise<Uint8Array | null> => {
  if (options?.initialBytes !== undefined) return options.initialBytes;
  if (snapshotCache === null) return null;
  return snapshotCache.load();
};

// open an in-memory sql.js database, optionally restoring from cached snapshot bytes
export const openSqlJsExecutor = async (
  options?: SqlJsExecutorOptions,
): Promise<SqlExecutor> => {
  const sqlJs = await getSqlJs();
  const snapshotCache = options?.snapshotCache ?? null;
  const candidateBytes = await resolveCandidateBytes(options, snapshotCache);

  let db: Database | null = null;
  if (candidateBytes !== null && candidateBytes.byteLength > 0) {
    db = tryOpenFromSnapshotBytes(sqlJs, candidateBytes);
    if (db === null && snapshotCache !== null) {
      await snapshotCache.clear();
    }
  }
  db ??= new sqlJs.Database();
  db.run("PRAGMA foreign_keys = ON;");
  return wrapWithMutex(db, snapshotCache);
};
