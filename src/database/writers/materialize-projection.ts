import { getTableColumns, sql } from "drizzle-orm";

import { createDrizzleDb, type ReadModelDb } from "@/database/client";
import type { ReadModelLifecycleStatus } from "@/database/models/read-model-types";
import type { MaterializeProjectionInput } from "@/database/models/repository";
import type { SqlExecutor } from "@/database/models/sql-executor";
import {
  rmInstrumentMetrics,
  rmMaturityEvents,
  rmMeta,
  rmMonthlySeries,
} from "@/database/schema/tables";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { MaturityEvent } from "@/features/projection-engine/models/maturity";
import type { NativePortfolioProjectionResult } from "@/features/projection-engine/models/portfolio-projection";
import type {
  InstrumentLifecycleStatus,
  InstrumentSnapshot,
} from "@/features/projection-engine/models/simulation";
import type { CurrencyCode } from "@/models/currency";
import { indexById } from "@/utils/collection";
import { roundToCurrencyMinorUnits } from "@/utils/currency";

export const SPARKLINE_HORIZON_MONTHS = 18;

const MAX_INSERT_CHUNK_SIZE = 50;
const SQLITE_VARIABLE_BUDGET = 900;
const TREND_EPSILON = 1e-9;

export type MaterializedMetaRow = typeof rmMeta.$inferInsert;
export type MaterializedInstrumentRow = typeof rmInstrumentMetrics.$inferInsert;
export type MaterializedMonthlySeriesRow = typeof rmMonthlySeries.$inferInsert;
export type MaterializedMaturityEventRow = typeof rmMaturityEvents.$inferInsert;

export interface MaterializedRows {
  readonly metaRow: MaterializedMetaRow;
  readonly instrumentRows: readonly MaterializedInstrumentRow[];
  readonly monthlySeriesRows: readonly MaterializedMonthlySeriesRow[];
  readonly maturityEventRows: readonly MaterializedMaturityEventRow[];
}

interface LifecycleRank {
  readonly status: ReadModelLifecycleStatus;
  readonly statusRank: number;
}

interface SparklineEntry {
  readonly status: InstrumentLifecycleStatus;
  readonly balance: number;
}

interface MutableCashFlowTotals {
  contributions: number;
  withdrawals: number;
}

const LIFECYCLE_BY_ENGINE_STATUS: Readonly<
  Record<InstrumentLifecycleStatus, LifecycleRank>
> = {
  active: { status: "active", statusRank: 0 },
  dormant: { status: "planned", statusRank: 1 },
  matured: { status: "matured", statusRank: 2 },
};

export const getInsertChunkSize = (columnCount: number): number =>
  Math.max(
    1,
    Math.min(
      MAX_INSERT_CHUNK_SIZE,
      Math.floor(SQLITE_VARIABLE_BUDGET / columnCount),
    ),
  );

const toMonthKey = (date: CalendarDate): string => date.slice(0, 7);

const resolveLifecycle = (
  snapshot: InstrumentSnapshot | undefined,
): LifecycleRank => LIFECYCLE_BY_ENGINE_STATUS[snapshot?.status ?? "dormant"];

const buildSparklineTrajectories = (
  projection: NativePortfolioProjectionResult,
): ReadonlyMap<InstrumentId, readonly SparklineEntry[]> => {
  const trajectories = new Map<InstrumentId, SparklineEntry[]>();
  const snapshots = [
    projection.openingSnapshot,
    ...projection.monthlySnapshots.slice(0, SPARKLINE_HORIZON_MONTHS),
  ];
  for (const snapshot of snapshots) {
    for (const item of snapshot.instruments) {
      const entry: SparklineEntry = {
        status: item.status,
        balance: item.balance,
      };
      const existing = trajectories.get(item.id);
      if (existing === undefined) {
        trajectories.set(item.id, [entry]);
      } else {
        existing.push(entry);
      }
    }
  }
  return trajectories;
};

const classifySparklineTrend = (
  trajectory: readonly SparklineEntry[],
): MaterializedInstrumentRow["sparklineTrend"] => {
  if (trajectory.length < 2) return "nominal";
  const activeBalances = trajectory
    .filter((entry) => entry.status === "active")
    .map((entry) => entry.balance);
  if (activeBalances.length < 2) return "nominal";
  const first = activeBalances[0];
  const last = activeBalances[activeBalances.length - 1];
  if (last - first > TREND_EPSILON) return "positive";
  if (first - last > TREND_EPSILON) return "negative";
  return "nominal";
};

const buildInstrumentRows = (
  instruments: readonly ProjectionInstrument[],
  projection: NativePortfolioProjectionResult,
): readonly MaterializedInstrumentRow[] => {
  const openingById: ReadonlyMap<InstrumentId, InstrumentSnapshot> = indexById(
    projection.openingSnapshot.instruments,
  );
  const trajectoriesById = buildSparklineTrajectories(projection);

  return instruments.map((instrument) => {
    const openingSnapshot = openingById.get(instrument.id);
    const { status, statusRank } = resolveLifecycle(openingSnapshot);
    const openingBalanceNative = openingSnapshot?.balance ?? instrument.balance;
    const monthlyYieldNative =
      status === "active"
        ? roundToCurrencyMinorUnits(
            (openingBalanceNative * instrument.annualRate) / 12,
            instrument.currency,
          )
        : 0;
    const trajectory = trajectoriesById.get(instrument.id) ?? [];
    const name = instrument.name ?? "";
    return {
      instrumentId: instrument.id,
      name,
      nameLower: name.toLowerCase().trim(),
      searchTextLower: `${name.trim()} ${instrument.currency}`
        .toLowerCase()
        .trim(),
      kind: instrument.kind,
      status,
      statusRank,
      currency: instrument.currency,
      annualRate: instrument.annualRate,
      openingBalanceNative,
      monthlyYieldNative,
      sparklinePointsJson: trajectory.map((entry) => entry.balance),
      sparklineTrend: classifySparklineTrend(trajectory),
      maturityDate:
        instrument.kind === "term_deposit" ? instrument.maturityDate : null,
      startDate: instrument.startDate,
    };
  });
};

const groupCashFlowsByMonthAndCurrency = (
  projection: NativePortfolioProjectionResult,
): ReadonlyMap<string, ReadonlyMap<CurrencyCode, MutableCashFlowTotals>> => {
  const byMonth = new Map<string, Map<CurrencyCode, MutableCashFlowTotals>>();
  for (const event of projection.events.cashFlows) {
    const monthKey = toMonthKey(event.date);
    let byCurrency = byMonth.get(monthKey);
    if (byCurrency === undefined) {
      byCurrency = new Map<CurrencyCode, MutableCashFlowTotals>();
      byMonth.set(monthKey, byCurrency);
    }
    let totals = byCurrency.get(event.currency);
    if (totals === undefined) {
      totals = { contributions: 0, withdrawals: 0 };
      byCurrency.set(event.currency, totals);
    }
    if (event.direction === "contribution") {
      totals.contributions += event.appliedAmount;
    } else {
      totals.withdrawals += event.appliedAmount;
    }
  }
  return byMonth;
};

const buildOpeningSeriesRows = (
  projection: NativePortfolioProjectionResult,
): readonly MaterializedMonthlySeriesRow[] => {
  const openingMonthKey = toMonthKey(projection.openingSnapshot.date);
  return projection.currencies.map((currency) => {
    const m = projection.openingSnapshot.metricsByCurrency[currency];
    const openingCapital = m?.totalCapital ?? 0;
    return {
      monthIndex: 0,
      monthKey: openingMonthKey,
      currency,
      activeBalance: m?.activeBalance ?? 0,
      idleCapital: m?.cumulativeIdleCapital ?? 0,
      investedCapital: openingCapital,
      netContributions: 0,
      paidInterest: 0,
      accruedInterest: 0,
      monthlyRunRate: m?.monthlyRunRate ?? 0,
      weightedRate: m?.weightedAverageRate ?? 0,
    };
  });
};

interface BuildMonthCurrencySeriesRowParams {
  readonly monthIndex: number;
  readonly monthKey: string;
  readonly currency: CurrencyCode;
  readonly metrics: NativePortfolioProjectionResult["monthlySnapshots"][number]["metricsByCurrency"][CurrencyCode];
  readonly netContributions: number;
  readonly cumulativeNet: number;
  readonly openingCapital: number;
}

const buildMonthCurrencySeriesRow = (
  params: BuildMonthCurrencySeriesRowParams,
): MaterializedMonthlySeriesRow => ({
  monthIndex: params.monthIndex,
  monthKey: params.monthKey,
  currency: params.currency,
  activeBalance: params.metrics?.activeBalance ?? 0,
  idleCapital: params.metrics?.cumulativeIdleCapital ?? 0,
  investedCapital: roundToCurrencyMinorUnits(
    params.openingCapital + params.cumulativeNet,
    params.currency,
  ),
  netContributions: params.netContributions,
  paidInterest: params.metrics?.monthlyPaidInterest ?? 0,
  accruedInterest: params.metrics?.monthlyAccruedInterest ?? 0,
  monthlyRunRate: params.metrics?.monthlyRunRate ?? 0,
  weightedRate: params.metrics?.weightedAverageRate ?? 0,
});

const buildMonthlySeriesRows = (
  projection: NativePortfolioProjectionResult,
): readonly MaterializedMonthlySeriesRow[] => {
  const rows: MaterializedMonthlySeriesRow[] = [
    ...buildOpeningSeriesRows(projection),
  ];
  const cashFlowsByMonth = groupCashFlowsByMonthAndCurrency(projection);
  const openingCapitalByCurrency = new Map<CurrencyCode, number>();
  const cumulativeNetByCurrency = new Map<CurrencyCode, number>();

  for (const currency of projection.currencies) {
    openingCapitalByCurrency.set(
      currency,
      projection.openingSnapshot.metricsByCurrency[currency]?.totalCapital ?? 0,
    );
    cumulativeNetByCurrency.set(currency, 0);
  }

  for (let i = 0; i < projection.monthlySnapshots.length; i += 1) {
    const snapshot = projection.monthlySnapshots[i];
    const monthCashFlows = cashFlowsByMonth.get(snapshot.monthKey);
    for (const currency of projection.currencies) {
      const prevCumulativeNet = cumulativeNetByCurrency.get(currency);
      if (prevCumulativeNet === undefined) continue;
      const delta = monthCashFlows?.get(currency);
      const netDelta = (delta?.contributions ?? 0) - (delta?.withdrawals ?? 0);
      const nextCumulativeNet = prevCumulativeNet + netDelta;
      cumulativeNetByCurrency.set(currency, nextCumulativeNet);
      rows.push(
        buildMonthCurrencySeriesRow({
          monthIndex: i + 1,
          monthKey: snapshot.monthKey,
          currency,
          metrics: snapshot.metricsByCurrency[currency],
          netContributions: roundToCurrencyMinorUnits(netDelta, currency),
          cumulativeNet: roundToCurrencyMinorUnits(nextCumulativeNet, currency),
          openingCapital: openingCapitalByCurrency.get(currency) ?? 0,
        }),
      );
    }
  }
  return rows;
};

const computeMonthlyIncomeDeltaNative = (
  event: MaturityEvent,
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): number => {
  const sourceRate =
    instrumentsById.get(event.sourceInstrumentId)?.annualRate ?? 0;
  const oldYield = (event.totalPrincipal * sourceRate) / 12;
  const targetInstrument =
    event.targetInstrumentId !== undefined
      ? instrumentsById.get(event.targetInstrumentId)
      : undefined;

  if (
    event.outcome === "withdraw" ||
    event.outcome === "withdraw_fallback" ||
    event.movedAmount <= 0 ||
    targetInstrument === undefined
  ) {
    return roundToCurrencyMinorUnits(-oldYield, event.currency);
  }
  const targetYield = (event.movedAmount * targetInstrument.annualRate) / 12;
  return roundToCurrencyMinorUnits(targetYield - oldYield, event.currency);
};

const buildMaturityEventRows = (
  instruments: readonly ProjectionInstrument[],
  projection: NativePortfolioProjectionResult,
): readonly MaterializedMaturityEventRow[] => {
  const instrumentsById = indexById(instruments);
  const monthIndexByKey = new Map<string, number>();
  for (let i = 0; i < projection.monthlySnapshots.length; i += 1) {
    monthIndexByKey.set(projection.monthlySnapshots[i].monthKey, i + 1);
  }

  return projection.events.maturities.map((event, index) => ({
    id: index + 1,
    date: event.date,
    monthIndex: monthIndexByKey.get(toMonthKey(event.date)) ?? 0,
    instrumentId: event.sourceInstrumentId,
    instrumentName: instrumentsById.get(event.sourceInstrumentId)?.name ?? "",
    currency: event.currency,
    actionKind: event.outcome,
    principalNative: event.totalPrincipal,
    monthlyIncomeDeltaNative: computeMonthlyIncomeDeltaNative(
      event,
      instrumentsById,
    ),
    targetInstrumentId: event.targetInstrumentId ?? null,
  }));
};

export const buildMaterializedRows = (
  input: MaterializeProjectionInput,
): MaterializedRows => ({
  metaRow: {
    id: 1,
    engineVersion: input.engineVersion,
    simHash: input.simHash,
    maxComputedMonths: input.projection.horizonMonths,
    anchorDate: input.projection.calculationAnchorDate,
    updatedAt: input.updatedAt ?? Date.now(),
  },
  instrumentRows: buildInstrumentRows(input.instruments, input.projection),
  monthlySeriesRows: buildMonthlySeriesRows(input.projection),
  maturityEventRows: buildMaturityEventRows(
    input.instruments,
    input.projection,
  ),
});

const insertInChunks = async <TRow>(
  rows: readonly TRow[],
  columnCount: number,
  insertChunk: (chunk: TRow[]) => Promise<void>,
): Promise<void> => {
  const chunkSize = getInsertChunkSize(columnCount);
  for (let i = 0; i < rows.length; i += chunkSize) {
    await insertChunk(rows.slice(i, i + chunkSize));
  }
};

const upsertMetaRow = async (
  txDb: ReadModelDb,
  metaRow: MaterializedMetaRow,
): Promise<void> => {
  await txDb
    .insert(rmMeta)
    .values(metaRow)
    .onConflictDoUpdate({
      target: rmMeta.id,
      set: {
        engineVersion: sql`excluded.engine_version`,
        simHash: sql`excluded.sim_hash`,
        maxComputedMonths: sql`excluded.max_computed_months`,
        anchorDate: sql`excluded.anchor_date`,
        updatedAt: sql`excluded.updated_at`,
      },
    });
};

export const materializeProjection = async (
  executor: SqlExecutor,
  input: MaterializeProjectionInput,
): Promise<void> => {
  const { metaRow, instrumentRows, monthlySeriesRows, maturityEventRows } =
    buildMaterializedRows(input);

  await executor.withExclusiveTransactionAsync(async (txn) => {
    const txDb = createDrizzleDb(txn);
    await txDb.delete(rmMaturityEvents);
    await txDb.delete(rmMonthlySeries);
    await txDb.delete(rmInstrumentMetrics);

    await insertInChunks(
      instrumentRows,
      Object.keys(getTableColumns(rmInstrumentMetrics)).length,
      async (chunk) => {
        await txDb.insert(rmInstrumentMetrics).values(chunk);
      },
    );
    await insertInChunks(
      monthlySeriesRows,
      Object.keys(getTableColumns(rmMonthlySeries)).length,
      async (chunk) => {
        await txDb.insert(rmMonthlySeries).values(chunk);
      },
    );
    await insertInChunks(
      maturityEventRows,
      Object.keys(getTableColumns(rmMaturityEvents)).length,
      async (chunk) => {
        await txDb.insert(rmMaturityEvents).values(chunk);
      },
    );
    await upsertMetaRow(txDb, metaRow);
  });
};
