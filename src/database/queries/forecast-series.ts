import { and, asc, eq, gte, lte, sql } from "drizzle-orm";

import type { ReadModelDb } from "@/database/client";
import type { ForecastSeriesReadModel } from "@/database/models/repository";
import { queryDisplayCurrency } from "@/database/queries/meta";
import { mapForecastSeriesRow } from "@/database/queries/read-model-mappers";
import { fxMeta, fxRates, rmMonthlySeries } from "@/database/schema/tables";

export const queryForecastSeries = async (
  db: ReadModelDb,
  months: number,
): Promise<ForecastSeriesReadModel> => {
  if (!Number.isFinite(months) || months < 1) {
    return { displayCurrency: await queryDisplayCurrency(db), rows: [] };
  }

  const maxMonth = Math.floor(months);
  const rows = await db
    .select({
      displayCurrency: fxMeta.displayCurrency,
      monthIndex: rmMonthlySeries.monthIndex,
      monthKey: rmMonthlySeries.monthKey,
      rawActiveBalance: sql<number>`SUM(${rmMonthlySeries.activeBalance} * ${fxRates.toDisplayMultiplier})`,
      rawIdleCapital: sql<number>`SUM(${rmMonthlySeries.idleCapital} * ${fxRates.toDisplayMultiplier})`,
      rawInvestedCapital: sql<number>`SUM(${rmMonthlySeries.investedCapital} * ${fxRates.toDisplayMultiplier})`,
      rawNetContributions: sql<number>`SUM(${rmMonthlySeries.netContributions} * ${fxRates.toDisplayMultiplier})`,
      rawPaidInterest: sql<number>`SUM(${rmMonthlySeries.paidInterest} * ${fxRates.toDisplayMultiplier})`,
      rawAccruedInterest: sql<number>`SUM(${rmMonthlySeries.accruedInterest} * ${fxRates.toDisplayMultiplier})`,
      rawMonthlyRunRate: sql<number>`SUM(${rmMonthlySeries.monthlyRunRate} * ${fxRates.toDisplayMultiplier})`,
      rawWeightedNumerator: sql<number>`SUM(${rmMonthlySeries.activeBalance} * ${fxRates.toDisplayMultiplier} * ${rmMonthlySeries.weightedRate})`,
    })
    .from(rmMonthlySeries)
    .innerJoin(fxRates, eq(fxRates.currency, rmMonthlySeries.currency))
    .innerJoin(fxMeta, eq(fxMeta.id, 1))
    .where(
      and(
        gte(rmMonthlySeries.monthIndex, 1),
        lte(rmMonthlySeries.monthIndex, maxMonth),
      ),
    )
    .groupBy(
      rmMonthlySeries.monthIndex,
      rmMonthlySeries.monthKey,
      fxMeta.displayCurrency,
    )
    .orderBy(asc(rmMonthlySeries.monthIndex));

  if (rows.length === 0) {
    return { displayCurrency: await queryDisplayCurrency(db), rows: [] };
  }
  const displayCurrency = rows[0].displayCurrency;
  return {
    displayCurrency,
    rows: rows.map((row) => mapForecastSeriesRow(displayCurrency, row)),
  };
};
