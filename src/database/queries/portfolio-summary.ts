import { eq, sql } from "drizzle-orm";

import { DEFAULT_DISPLAY_CURRENCY } from "@/constants/currencies";
import type { ReadModelDb } from "@/database/client";
import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import { aggregatePortfolioSummary } from "@/database/queries/read-model-mappers";
import { fxMeta, fxRates, rmMonthlySeries } from "@/database/schema/tables";

export const queryPortfolioSummary = async (
  db: ReadModelDb,
): Promise<PortfolioSummaryReadModel> => {
  const rows = await db
    .select({
      displayCurrency: fxMeta.displayCurrency,
      currency: rmMonthlySeries.currency,
      activeBalance: sql<number>`COALESCE(${rmMonthlySeries.activeBalance}, 0)`,
      idleCapital: sql<number>`COALESCE(${rmMonthlySeries.idleCapital}, 0)`,
      monthlyRunRate: sql<number>`COALESCE(${rmMonthlySeries.monthlyRunRate}, 0)`,
      weightedRate: sql<number>`COALESCE(${rmMonthlySeries.weightedRate}, 0)`,
      toDisplayMultiplier: sql<number>`COALESCE(${fxRates.toDisplayMultiplier}, 1)`,
    })
    .from(fxMeta)
    .leftJoin(rmMonthlySeries, eq(rmMonthlySeries.monthIndex, 0))
    .leftJoin(fxRates, eq(fxRates.currency, rmMonthlySeries.currency))
    .where(eq(fxMeta.id, 1));

  if (rows.length === 0) {
    return aggregatePortfolioSummary(DEFAULT_DISPLAY_CURRENCY, []);
  }
  return aggregatePortfolioSummary(rows[0].displayCurrency, rows);
};
