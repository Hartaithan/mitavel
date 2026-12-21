import { openSqlJsExecutor } from "@/database/executor/sql-js.web";
import type { SqlExecutor } from "@/database/models/sql-executor";

// open the web read-model executor backed by in-memory sql.js wasm
export const openReadModelExecutor = (): Promise<SqlExecutor> =>
  openSqlJsExecutor();
