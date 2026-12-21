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
} from "@/database/models/sql-executor";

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
const wrapWithMutex = (db: Database): SqlExecutor => {
  const mutex = createPromiseMutex();
  const txnExecutor = createTransactionExecutor(db);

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
        db.run("BEGIN IMMEDIATE;");
        try {
          const result = await task(txnExecutor);
          db.run("COMMIT;");
          return result;
        } catch (error) {
          rollbackSafely(db);
          throw error;
        }
      }),
    close: () =>
      mutex.runExclusive(() => {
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

// open a fresh in-memory sql.js database with foreign keys enabled
export const openSqlJsExecutor = async (): Promise<SqlExecutor> => {
  const sqlJs = await getSqlJs();
  const db = new sqlJs.Database();
  db.run("PRAGMA foreign_keys = ON;");
  return wrapWithMutex(db);
};
