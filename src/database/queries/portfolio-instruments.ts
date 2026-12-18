import { and, asc, desc, eq, ne, sql, type SQL } from "drizzle-orm";

import type { ReadModelDb } from "@/database/client";
import type {
  PortfolioFilterKey,
  PortfolioInstrumentsQueryParams,
  PortfolioInstrumentsReadModel,
} from "@/database/models/repository";
import { queryDisplayCurrency } from "@/database/queries/meta";
import { buildPortfolioInstrumentRow } from "@/database/queries/read-model-mappers";
import { fxMeta, fxRates, rmInstrumentMetrics } from "@/database/schema/tables";

const buildFilterCondition = (filter?: PortfolioFilterKey): SQL | undefined => {
  if (filter === "deposits") {
    return and(
      eq(rmInstrumentMetrics.kind, "term_deposit"),
      ne(rmInstrumentMetrics.status, "planned"),
    );
  }
  if (filter === "savings") {
    return and(
      eq(rmInstrumentMetrics.kind, "savings_account"),
      ne(rmInstrumentMetrics.status, "planned"),
    );
  }
  if (filter === "planned") {
    return eq(rmInstrumentMetrics.status, "planned");
  }
  return undefined;
};

const buildWhereCondition = (
  params?: PortfolioInstrumentsQueryParams,
): SQL | undefined => {
  const conditions: SQL[] = [];
  const filterCondition = buildFilterCondition(params?.filter);
  if (filterCondition !== undefined) conditions.push(filterCondition);

  const searchLower = params?.search?.toLowerCase().trim() ?? "";
  if (searchLower !== "") {
    conditions.push(
      sql`INSTR(${rmInstrumentMetrics.searchTextLower}, ${searchLower}) > 0`,
    );
  }
  return conditions.length > 0 ? and(...conditions) : undefined;
};

export const queryPortfolioInstruments = async (
  db: ReadModelDb,
  params?: PortfolioInstrumentsQueryParams,
): Promise<PortfolioInstrumentsReadModel> => {
  const rows = await db
    .select({
      displayCurrency: fxMeta.displayCurrency,
      instrumentId: rmInstrumentMetrics.instrumentId,
      name: rmInstrumentMetrics.name,
      kind: rmInstrumentMetrics.kind,
      status: rmInstrumentMetrics.status,
      statusRank: rmInstrumentMetrics.statusRank,
      currency: rmInstrumentMetrics.currency,
      annualRate: rmInstrumentMetrics.annualRate,
      openingBalanceNative: rmInstrumentMetrics.openingBalanceNative,
      monthlyYieldNative: rmInstrumentMetrics.monthlyYieldNative,
      sparklinePoints: rmInstrumentMetrics.sparklinePointsJson,
      sparklineTrend: rmInstrumentMetrics.sparklineTrend,
      maturityDate: rmInstrumentMetrics.maturityDate,
      startDate: rmInstrumentMetrics.startDate,
      toDisplayMultiplier: fxRates.toDisplayMultiplier,
    })
    .from(rmInstrumentMetrics)
    .innerJoin(fxRates, eq(fxRates.currency, rmInstrumentMetrics.currency))
    .innerJoin(fxMeta, eq(fxMeta.id, 1))
    .where(buildWhereCondition(params))
    .orderBy(
      asc(rmInstrumentMetrics.statusRank),
      desc(
        sql`${rmInstrumentMetrics.openingBalanceNative} * ${fxRates.toDisplayMultiplier}`,
      ),
      asc(rmInstrumentMetrics.nameLower),
      asc(rmInstrumentMetrics.instrumentId),
    );

  if (rows.length === 0) {
    return { displayCurrency: await queryDisplayCurrency(db), rows: [] };
  }
  const displayCurrency = rows[0].displayCurrency;
  return {
    displayCurrency,
    rows: rows.map((row) => buildPortfolioInstrumentRow(displayCurrency, row)),
  };
};
