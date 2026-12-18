import {
  type ExpoSqliteExecutorOptions,
  openExpoSqliteExecutor,
} from "@/database/executor/expo-sqlite";
import type { ReadModelRepository } from "@/database/models/repository";
import { createSqliteReadModelRepository } from "@/database/repository";

export const openReadModelRepository = async (
  options?: ExpoSqliteExecutorOptions,
): Promise<ReadModelRepository> => {
  try {
    const executor = await openExpoSqliteExecutor(options);
    return createSqliteReadModelRepository(executor);
  } catch (error) {
    console.warn(
      "expo-sqlite unavailable on web, falling back to sql.js WASM executor.",
      error,
    );
    const { openSqlJsExecutor } =
      await import("@/database/executor/sql-js.web");
    return createSqliteReadModelRepository(await openSqlJsExecutor());
  }
};
