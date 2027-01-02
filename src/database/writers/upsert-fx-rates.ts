import { sql } from "drizzle-orm";

import { CURRENCY_CODES } from "@/constants/currencies";
import { createDrizzleDb } from "@/database/client";
import type { UpsertFxRatesInput } from "@/database/models/repository";
import type { SqlExecutor } from "@/database/models/sql-executor";
import { fxMeta, fxRates } from "@/database/schema/tables";
import { assertCurrencyCode } from "@/utils/currency";
import { createCurrencyConverter } from "@/utils/currency-converter";

export type FxRateInsertRow = typeof fxRates.$inferInsert;

export const buildFxRateRows = (
  input: UpsertFxRatesInput,
): readonly FxRateInsertRow[] => {
  const displayCurrency = assertCurrencyCode(
    input.displayCurrency,
    "displayCurrency",
  );
  const converter = createCurrencyConverter(input.fxRates);
  return CURRENCY_CODES.map((currency) => ({
    currency,
    sourceRate: input.fxRates.rates[currency],
    toDisplayMultiplier:
      currency === displayCurrency
        ? 1
        : converter.getRate(currency, displayCurrency),
  }));
};

export const upsertFxRates = async (
  executor: SqlExecutor,
  input: UpsertFxRatesInput,
): Promise<void> => {
  const displayCurrency = assertCurrencyCode(
    input.displayCurrency,
    "displayCurrency",
  );
  const baseCurrency = assertCurrencyCode(
    input.fxRates.baseCurrency,
    "fxRates.baseCurrency",
  );
  const fxRevision = input.fxRevision ?? 1;
  const rows = buildFxRateRows(input);

  await executor.withExclusiveTransactionAsync(async (txn) => {
    const txDb = createDrizzleDb(txn);
    await txDb
      .insert(fxRates)
      .values([...rows])
      .onConflictDoUpdate({
        target: fxRates.currency,
        set: {
          sourceRate: sql`excluded.source_rate`,
          toDisplayMultiplier: sql`excluded.to_display_multiplier`,
        },
      });
    await txDb
      .insert(fxMeta)
      .values({ id: 1, fxRevision, baseCurrency, displayCurrency })
      .onConflictDoUpdate({
        target: fxMeta.id,
        set: {
          fxRevision: sql`excluded.fx_revision`,
          baseCurrency: sql`excluded.base_currency`,
          displayCurrency: sql`excluded.display_currency`,
        },
      });
  });
};
