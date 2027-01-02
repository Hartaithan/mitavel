import { createDrizzleDb } from "@/database/client";
import { openReadModelExecutor } from "@/database/executor/open-executor";
import {
  ensureReadModelSchema,
  recreateReadModelSchema,
} from "@/database/lifecycle";
import type { ReadModelRepository } from "@/database/models/repository";
import type { SqlExecutor } from "@/database/models/sql-executor";
import { queryDraftMeta } from "@/database/queries/draft-meta";
import { queryFilterCounts } from "@/database/queries/filter-counts";
import { queryForecastSeries } from "@/database/queries/forecast-series";
import { queryMaturityEvents } from "@/database/queries/maturity-events";
import { queryReadModelMeta } from "@/database/queries/meta";
import { queryPortfolioInstruments } from "@/database/queries/portfolio-instruments";
import { queryPortfolioSummary } from "@/database/queries/portfolio-summary";
import { materializeProjection } from "@/database/writers/materialize-projection";
import {
  publishDraft,
  updateDraftMetaAndStatuses,
} from "@/database/writers/publish-draft";
import { upsertFxRates } from "@/database/writers/upsert-fx-rates";

// bind drizzle queries and transactional writers to a sql executor
export const createSqliteReadModelRepository = (
  executor: SqlExecutor,
): ReadModelRepository => {
  const db = createDrizzleDb(executor);
  return {
    init: () => ensureReadModelSchema(executor),
    recreate: () => recreateReadModelSchema(executor),
    getMeta: () => queryReadModelMeta(db),
    getDraftMeta: () => queryDraftMeta(db),
    upsertFxRates: (input) => upsertFxRates(executor, input),
    publishDraft: (input) => publishDraft(executor, input),
    updateDraftMetaAndStatuses: (input) =>
      updateDraftMetaAndStatuses(executor, input),
    materializeProjection: (input) => materializeProjection(executor, input),
    withReadTransaction: (task) =>
      executor.withExclusiveTransactionAsync((txn) =>
        task(createDrizzleDb(txn)),
      ),
    queryPortfolioSummary: () => queryPortfolioSummary(db),
    queryPortfolioInstruments: (params) =>
      queryPortfolioInstruments(db, params),
    queryFilterCounts: () => queryFilterCounts(db),
    queryForecastSeries: (months) => queryForecastSeries(db, months),
    queryMaturityEvents: (params) => queryMaturityEvents(db, params),
    persistSnapshot: executor.persistSnapshot,
    clearPersistedSnapshot: executor.clearPersistedSnapshot,
    close: () => executor.close(),
  };
};

// open the platform read-model executor and wrap it in the repository facade
export const openReadModelRepository =
  async (): Promise<ReadModelRepository> => {
    const executor = await openReadModelExecutor();
    return createSqliteReadModelRepository(executor);
  };
