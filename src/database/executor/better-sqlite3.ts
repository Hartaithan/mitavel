import Database from "better-sqlite3";

import { createPromiseMutex } from "@/database/executor/promise-mutex";
import type {
  SqlArrayRow,
  SqlExecutor,
  SqlRunResult,
  SqlTransactionExecutor,
} from "@/database/models/sql-executor";

const runSync = (
  db: Database.Database,
  sql: string,
  params?: readonly unknown[],
): SqlRunResult => {
  const info = db.prepare(sql).run(...(params ?? []));
  return {
    changes: info.changes,
    lastInsertRowId: Number(info.lastInsertRowid),
  };
};

const getSync = (
  db: Database.Database,
  sql: string,
  params?: readonly unknown[],
): SqlArrayRow | undefined =>
  db
    .prepare(sql)
    .raw(true)
    .get(...(params ?? [])) as SqlArrayRow | undefined;

const allSync = (
  db: Database.Database,
  sql: string,
  params?: readonly unknown[],
): SqlArrayRow[] =>
  db
    .prepare(sql)
    .raw(true)
    .all(...(params ?? [])) as SqlArrayRow[];

const createTransactionExecutor = (
  db: Database.Database,
): SqlTransactionExecutor => ({
  run: (sql, params) => Promise.resolve(runSync(db, sql, params)),
  get: (sql, params) => Promise.resolve(getSync(db, sql, params)),
  all: (sql, params) => Promise.resolve(allSync(db, sql, params)),
  exec: (sql) => {
    db.exec(sql);
    return Promise.resolve();
  },
});

const rollbackSafely = (db: Database.Database): void => {
  try {
    if (db.inTransaction) {
      db.exec("ROLLBACK;");
    }
  } catch {
    // preserve the original transaction error
  }
};

export const createBetterSqlite3Executor = (
  filename = ":memory:",
): SqlExecutor => {
  const db = new Database(filename);
  db.pragma("foreign_keys = ON");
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
        db.exec("BEGIN IMMEDIATE;");
        try {
          const result = await task(txnExecutor);
          db.exec("COMMIT;");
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
