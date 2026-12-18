import { refineSqliteCodecs } from "drizzle-orm/sqlite-core";
import {
  drizzle,
  type SqliteProxyExecutors,
  type SqliteRemoteDatabase,
} from "drizzle-orm/sqlite-proxy";

import type {
  SqlQueryExecutor,
  SqlRunResult,
} from "@/database/models/sql-executor";

export type ReadModelDb = SqliteRemoteDatabase<SqlRunResult>;

const READ_MODEL_CODECS = refineSqliteCodecs({
  integer: { normalize: Number },
  real: { normalize: Number },
  "text:json": { normalize: JSON.parse },
});

export const createDrizzleDb = (executor: SqlQueryExecutor): ReadModelDb =>
  drizzle<Record<string, never>, SqlRunResult>(
    {
      get: ((sql, params) =>
        executor.get(sql, params)) as SqliteProxyExecutors<SqlRunResult>["get"],
      all: ((sql, params) =>
        executor.all(sql, params)) as SqliteProxyExecutors<SqlRunResult>["all"],
      run: (sql, params) => executor.run(sql, params),
    },
    { codecs: READ_MODEL_CODECS },
  );
