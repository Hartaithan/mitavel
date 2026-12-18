import { asc, eq, lte } from "drizzle-orm";

import type { ReadModelDb } from "@/database/client";
import type {
  MaturityEventsQueryParams,
  MaturityEventsReadModel,
} from "@/database/models/repository";
import { queryDisplayCurrency } from "@/database/queries/meta";
import { buildMaturityEventRow } from "@/database/queries/read-model-mappers";
import { fxMeta, fxRates, rmMaturityEvents } from "@/database/schema/tables";

export const queryMaturityEvents = async (
  db: ReadModelDb,
  params?: MaturityEventsQueryParams,
): Promise<MaturityEventsReadModel> => {
  const whereCondition =
    params?.upToDate !== undefined
      ? lte(rmMaturityEvents.date, params.upToDate)
      : undefined;

  const rows = await db
    .select({
      displayCurrency: fxMeta.displayCurrency,
      id: rmMaturityEvents.id,
      date: rmMaturityEvents.date,
      monthIndex: rmMaturityEvents.monthIndex,
      instrumentId: rmMaturityEvents.instrumentId,
      instrumentName: rmMaturityEvents.instrumentName,
      currency: rmMaturityEvents.currency,
      actionKind: rmMaturityEvents.actionKind,
      principalNative: rmMaturityEvents.principalNative,
      monthlyIncomeDeltaNative: rmMaturityEvents.monthlyIncomeDeltaNative,
      targetInstrumentId: rmMaturityEvents.targetInstrumentId,
      toDisplayMultiplier: fxRates.toDisplayMultiplier,
    })
    .from(rmMaturityEvents)
    .innerJoin(fxRates, eq(fxRates.currency, rmMaturityEvents.currency))
    .innerJoin(fxMeta, eq(fxMeta.id, 1))
    .where(whereCondition)
    .orderBy(asc(rmMaturityEvents.date), asc(rmMaturityEvents.id));

  if (rows.length === 0) {
    return { displayCurrency: await queryDisplayCurrency(db), rows: [] };
  }
  const displayCurrency = rows[0].displayCurrency;
  return {
    displayCurrency,
    rows: rows.map((row) => buildMaturityEventRow(displayCurrency, row)),
  };
};
