import { sql } from "drizzle-orm";

import type { ReadModelDb } from "@/database/client";
import type { FilterCountsReadModel } from "@/database/models/repository";
import { rmInstrumentMetrics } from "@/database/schema/tables";

export const queryFilterCounts = async (
  db: ReadModelDb,
): Promise<FilterCountsReadModel> => {
  const rows = await db
    .select({
      all: sql<number>`COUNT(*)`,
      deposits: sql<number>`COALESCE(SUM(CASE WHEN ${rmInstrumentMetrics.kind} = 'term_deposit' AND ${rmInstrumentMetrics.status} != 'planned' THEN 1 ELSE 0 END), 0)`,
      savings: sql<number>`COALESCE(SUM(CASE WHEN ${rmInstrumentMetrics.kind} = 'savings_account' AND ${rmInstrumentMetrics.status} != 'planned' THEN 1 ELSE 0 END), 0)`,
      planned: sql<number>`COALESCE(SUM(CASE WHEN ${rmInstrumentMetrics.status} = 'planned' THEN 1 ELSE 0 END), 0)`,
    })
    .from(rmInstrumentMetrics);

  const row = rows[0];
  if (row === undefined) {
    return { all: 0, deposits: 0, savings: 0, planned: 0 };
  }
  return {
    all: Number(row.all),
    deposits: Number(row.deposits),
    savings: Number(row.savings),
    planned: Number(row.planned),
  };
};
