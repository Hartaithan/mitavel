import {
  type ExpoSqliteExecutorOptions,
  openExpoSqliteExecutor,
} from "@/database/executor/expo-sqlite";
import type { ReadModelRepository } from "@/database/models/repository";
import { createSqliteReadModelRepository } from "@/database/repository";

export const openReadModelRepository = async (
  options?: ExpoSqliteExecutorOptions,
): Promise<ReadModelRepository> => {
  const executor = await openExpoSqliteExecutor(options);
  return createSqliteReadModelRepository(executor);
};
