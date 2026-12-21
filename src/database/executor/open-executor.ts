import { openExpoSqliteExecutor } from "@/database/executor/expo-sqlite";
import type { SqlExecutor } from "@/database/models/sql-executor";

// open the native read-model executor backed by expo-sqlite
export const openReadModelExecutor = (): Promise<SqlExecutor> =>
  openExpoSqliteExecutor();
