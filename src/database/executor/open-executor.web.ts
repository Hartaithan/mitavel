import { openSqlJsExecutor } from "@/database/executor/sql-js.web";
import { createIndexedDbSnapshotCache } from "@/database/executor/web-snapshot-cache.web";
import type { SqlExecutor } from "@/database/models/sql-executor";

// open the web read-model executor backed by in-memory sql.js wasm with IndexedDB snapshot cache
export const openReadModelExecutor = (): Promise<SqlExecutor> => {
  const cache = createIndexedDbSnapshotCache();
  return openSqlJsExecutor({ snapshotCache: cache });
};
