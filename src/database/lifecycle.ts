import { getTableName } from "drizzle-orm";

import type { SqlExecutor } from "@/database/models/sql-executor";
import { READ_MODEL_SCHEMA_SQL } from "@/database/schema/generated-ddl";
import {
  fxMeta,
  fxRates,
  rmCashFlowRules,
  rmDraftInstruments,
  rmDraftMeta,
  rmInstrumentMetrics,
  rmMaturityEvents,
  rmMeta,
  rmMonthlySeries,
} from "@/database/schema/tables";

export const READ_MODEL_SCHEMA_VERSION = 2;

export interface ReadModelInitResult {
  readonly needsRebuild: boolean;
}

const DROP_TABLES_REVERSE_FK_SQL = [
  rmMaturityEvents,
  rmMonthlySeries,
  rmInstrumentMetrics,
  rmMeta,
  rmCashFlowRules,
  rmDraftInstruments,
  rmDraftMeta,
  fxMeta,
  fxRates,
]
  .map((t) => `DROP TABLE IF EXISTS "${getTableName(t)}";`)
  .join("\n");

export const recreateReadModelSchema = async (
  executor: SqlExecutor,
): Promise<void> => {
  await executor.withExclusiveTransactionAsync(async (txn) => {
    await txn.exec(DROP_TABLES_REVERSE_FK_SQL);
    await txn.exec(READ_MODEL_SCHEMA_SQL);
    await txn.exec(`PRAGMA user_version = ${READ_MODEL_SCHEMA_VERSION};`);
  });
};

export const ensureReadModelSchema = async (
  executor: SqlExecutor,
): Promise<ReadModelInitResult> => {
  const row = await executor.get("PRAGMA user_version");
  const version = typeof row?.[0] === "number" ? row[0] : 0;
  if (version === READ_MODEL_SCHEMA_VERSION) {
    return { needsRebuild: false };
  }
  await recreateReadModelSchema(executor);
  return { needsRebuild: true };
};
