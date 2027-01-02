import {
  openDatabaseAsync,
  type SQLiteBindParams,
  type SQLiteBindValue,
  type SQLiteDatabase,
} from "expo-sqlite";

import {
  createPromiseMutex,
  type PromiseMutex,
} from "@/database/executor/promise-mutex";
import type {
  SqlArrayRow,
  SqlExecutor,
  SqlRunResult,
  SqlTransactionExecutor,
} from "@/database/models/sql-executor";

export const DEFAULT_READ_MODEL_DB_NAME = "mitavel-read-model-v2.db";

export interface ExpoSqliteExecutorOptions {
  readonly databaseName?: string;
}

const toBindParams = (params?: readonly unknown[]): SQLiteBindParams =>
  (params ?? []) as SQLiteBindValue[];

const executePrepared = async <T>(
  db: SQLiteDatabase,
  sql: string,
  params: readonly unknown[] | undefined,
  readResult: (
    stmt: Awaited<ReturnType<SQLiteDatabase["prepareAsync"]>>,
    bindParams: SQLiteBindParams,
  ) => Promise<T>,
): Promise<T> => {
  const stmt = await db.prepareAsync(sql);
  try {
    return await readResult(stmt, toBindParams(params));
  } finally {
    await stmt.finalizeAsync();
  }
};

const runStatement = (
  db: SQLiteDatabase,
  sql: string,
  params?: readonly unknown[],
): Promise<SqlRunResult> =>
  executePrepared(db, sql, params, async (stmt, bindParams) => {
    const result = await stmt.executeAsync(bindParams);
    return {
      changes: result.changes,
      lastInsertRowId: result.lastInsertRowId,
    };
  });

const getStatement = (
  db: SQLiteDatabase,
  sql: string,
  params?: readonly unknown[],
): Promise<SqlArrayRow | undefined> =>
  executePrepared(db, sql, params, async (stmt, bindParams) => {
    const result = await stmt.executeForRawResultAsync(bindParams);
    const row: SqlArrayRow | null = await result.getFirstAsync();
    return row ?? undefined;
  });

const allStatement = (
  db: SQLiteDatabase,
  sql: string,
  params?: readonly unknown[],
): Promise<SqlArrayRow[]> =>
  executePrepared(db, sql, params, async (stmt, bindParams) => {
    const result = await stmt.executeForRawResultAsync(bindParams);
    return result.getAllAsync();
  });

const createTransactionExecutor = (
  db: SQLiteDatabase,
): SqlTransactionExecutor => ({
  run: (sql, params) => runStatement(db, sql, params),
  get: (sql, params) => getStatement(db, sql, params),
  all: (sql, params) => allStatement(db, sql, params),
  exec: (sql) => db.execAsync(sql),
});

const createRawExecutor = (db: SQLiteDatabase): SqlExecutor => {
  const txnExecutor = createTransactionExecutor(db);
  return {
    ...txnExecutor,
    withExclusiveTransactionAsync: async <T>(
      task: (txn: SqlTransactionExecutor) => Promise<T>,
    ): Promise<T> => {
      let result!: T;
      await db.withTransactionAsync(async () => {
        result = await task(txnExecutor);
      });
      return result;
    },
    close: () => db.closeAsync(),
  };
};

const wrapWithMutex = (
  inner: SqlExecutor,
  mutex: PromiseMutex,
): SqlExecutor => ({
  run: (sql, params) => mutex.runExclusive(() => inner.run(sql, params)),
  get: (sql, params) => mutex.runExclusive(() => inner.get(sql, params)),
  all: (sql, params) => mutex.runExclusive(() => inner.all(sql, params)),
  exec: (sql) => mutex.runExclusive(() => inner.exec(sql)),
  withExclusiveTransactionAsync: (task) =>
    mutex.runExclusive(() => inner.withExclusiveTransactionAsync(task)),
  close: () => mutex.runExclusive(() => inner.close()),
});

export const openExpoSqliteExecutor = async (
  options?: ExpoSqliteExecutorOptions,
): Promise<SqlExecutor> => {
  const databaseName = options?.databaseName ?? DEFAULT_READ_MODEL_DB_NAME;
  const db = await openDatabaseAsync(databaseName);
  await db.execAsync("PRAGMA foreign_keys = ON;");
  return wrapWithMutex(createRawExecutor(db), createPromiseMutex());
};
