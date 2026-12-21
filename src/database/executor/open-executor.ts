import {
  type ExpoSqliteExecutorOptions,
  openExpoSqliteExecutor,
} from "@/database/executor/expo-sqlite";
import type { SqlExecutor } from "@/database/models/sql-executor";

export const openReadModelExecutor = (
  options?: ExpoSqliteExecutorOptions,
): Promise<SqlExecutor> => openExpoSqliteExecutor(options);
