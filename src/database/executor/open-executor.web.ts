import {
  type ExpoSqliteExecutorOptions,
  openExpoSqliteExecutor,
} from "@/database/executor/expo-sqlite";
import type { SqlExecutor } from "@/database/models/sql-executor";

export const openReadModelExecutor = async (
  options?: ExpoSqliteExecutorOptions,
): Promise<SqlExecutor> => {
  try {
    return await openExpoSqliteExecutor(options);
  } catch (error) {
    console.warn(
      "expo-sqlite unavailable on web, falling back to sql.js WASM executor.",
      error,
    );
    const { openSqlJsExecutor } =
      await import("@/database/executor/sql-js.web");
    return openSqlJsExecutor();
  }
};
