export type SqlArrayRow = unknown[];

export interface SqlRunResult {
  readonly changes: number;
  readonly lastInsertRowId: number;
}

export type SqlQueryExecutor = Pick<SqlExecutor, "run" | "get" | "all">;

export type SqlTransactionExecutor = Pick<
  SqlExecutor,
  "run" | "get" | "all" | "exec"
>;

export interface WebSnapshotCache {
  readonly load: () => Promise<Uint8Array | null>;
  readonly save: (bytes: Uint8Array) => Promise<boolean>;
  readonly clear: () => Promise<void>;
}

export interface SqlExecutor {
  readonly run: (
    sql: string,
    params?: readonly unknown[],
  ) => Promise<SqlRunResult>;
  readonly get: (
    sql: string,
    params?: readonly unknown[],
  ) => Promise<SqlArrayRow | undefined>;
  readonly all: (
    sql: string,
    params?: readonly unknown[],
  ) => Promise<SqlArrayRow[]>;
  readonly exec: (sql: string) => Promise<void>;
  readonly withExclusiveTransactionAsync: <T>(
    task: (txn: SqlTransactionExecutor) => Promise<T>,
  ) => Promise<T>;
  readonly exportSnapshot?: () => Promise<Uint8Array | null>;
  readonly persistSnapshot?: () => Promise<void>;
  readonly clearPersistedSnapshot?: () => Promise<void>;
  readonly close: () => Promise<void>;
}
