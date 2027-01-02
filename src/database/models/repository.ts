import type { ReadModelDb } from "@/database/client";
import type { ReadModelInitResult } from "@/database/lifecycle";
import type {
  ReadModelDraftStatus,
  ReadModelLifecycleStatus,
  ReadModelSparklineTrend,
  SparklinePoints,
} from "@/database/models/read-model-types";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowRule,
  CashFlowRuleId,
} from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  InstrumentKind,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { MaturityOutcome } from "@/features/projection-engine/models/maturity";
import type { NativePortfolioProjectionResult } from "@/features/projection-engine/models/portfolio-projection";
import type { CurrencyCode, FxRateTable } from "@/models/currency";

export type PortfolioFilterKey = "all" | "deposits" | "savings" | "planned";

export interface ReadModelMeta {
  readonly engineVersion: number;
  readonly simHash: string;
  readonly maxComputedMonths: number;
  readonly anchorDate: CalendarDate;
  readonly updatedAt: number;
}

export interface DraftMetaReadModel {
  readonly draftRevision: number;
  readonly simHash: string;
  readonly anchorDate: CalendarDate;
  readonly horizonMonths: number;
  readonly isDirty: boolean;
  readonly updatedAt: number;
}

export interface PublishDraftInput {
  readonly draftRevision: number;
  readonly simHash: string;
  readonly anchorDate: CalendarDate;
  readonly horizonMonths: number;
  readonly isDirty: boolean;
  readonly instruments: readonly ProjectionInstrument[];
  readonly cashFlowRules: readonly CashFlowRule[];
  readonly instrumentDraftStatusById: Readonly<
    Record<InstrumentId, ReadModelDraftStatus>
  >;
  readonly cashFlowDraftStatusById: Readonly<
    Record<CashFlowRuleId, ReadModelDraftStatus>
  >;
  readonly updatedAt?: number;
}

export interface UpdateDraftMetaAndStatusesInput {
  readonly draftRevision: number;
  readonly simHash: string;
  readonly anchorDate: CalendarDate;
  readonly horizonMonths: number;
  readonly isDirty: boolean;
  readonly resetAllStatusesToUnchanged?: boolean;
  readonly instrumentDraftStatusById?: Readonly<
    Record<InstrumentId, ReadModelDraftStatus>
  >;
  readonly cashFlowDraftStatusById?: Readonly<
    Record<CashFlowRuleId, ReadModelDraftStatus>
  >;
  readonly updatedAt?: number;
}

export interface UpsertFxRatesInput {
  readonly fxRevision?: number;
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
}

export interface MaterializeProjectionInput {
  readonly engineVersion: number;
  readonly simHash: string;
  readonly instruments: readonly ProjectionInstrument[];
  readonly projection: NativePortfolioProjectionResult;
  readonly updatedAt?: number;
}

export interface PortfolioSummaryPerCurrencyRate {
  readonly currency: CurrencyCode;
  readonly weightedRate: number;
  readonly totalBalanceNative: number;
  readonly activeCapitalShare: number;
}

export interface PortfolioSummaryReadModel {
  readonly displayCurrency: CurrencyCode;
  readonly totalActiveCapital: number;
  readonly monthlyPassiveIncome: number;
  readonly weightedNominalRate: number;
  readonly idleCapital: number;
  readonly perCurrencyRates: readonly PortfolioSummaryPerCurrencyRate[];
}

export interface PortfolioInstrumentsQueryParams {
  readonly filter?: PortfolioFilterKey;
  readonly search?: string;
}

export interface NormalizedPortfolioInstrumentsParams {
  readonly filter: PortfolioFilterKey;
  readonly search: string;
}

export interface PortfolioInstrumentRow {
  readonly instrumentId: InstrumentId;
  readonly name: string;
  readonly kind: InstrumentKind;
  readonly status: ReadModelLifecycleStatus;
  readonly statusRank: number;
  readonly currency: CurrencyCode;
  readonly annualRate: number;
  readonly openingBalanceNative: number;
  readonly openingBalanceDisplay: number;
  readonly monthlyYieldNative: number;
  readonly monthlyYieldDisplay: number;
  readonly toDisplayMultiplier: number;
  readonly sparklinePoints: SparklinePoints;
  readonly sparklineTrend: ReadModelSparklineTrend;
  readonly maturityDate: CalendarDate | null;
  readonly startDate: CalendarDate;
}

export interface PortfolioInstrumentsReadModel {
  readonly displayCurrency: CurrencyCode;
  readonly rows: readonly PortfolioInstrumentRow[];
}

export interface FilterCountsReadModel {
  readonly all: number;
  readonly deposits: number;
  readonly savings: number;
  readonly planned: number;
}

export interface ForecastSeriesRow {
  readonly monthIndex: number;
  readonly monthKey: string;
  readonly activeBalanceDisplay: number;
  readonly idleCapitalDisplay: number;
  readonly totalCapitalDisplay: number;
  readonly investedCapitalDisplay: number;
  readonly netContributionsDisplay: number;
  readonly paidInterestDisplay: number;
  readonly accruedInterestDisplay: number;
  readonly monthlyRunRateDisplay: number;
  readonly weightedRateDisplay: number;
}

export interface ForecastSeriesReadModel {
  readonly displayCurrency: CurrencyCode;
  readonly rows: readonly ForecastSeriesRow[];
}

export interface MaturityEventsQueryParams {
  readonly upToDate?: CalendarDate;
}

export interface MaturityEventRow {
  readonly id: number;
  readonly date: CalendarDate;
  readonly monthIndex: number;
  readonly instrumentId: InstrumentId;
  readonly instrumentName: string;
  readonly currency: CurrencyCode;
  readonly actionKind: MaturityOutcome;
  readonly principalNative: number;
  readonly principalDisplay: number;
  readonly monthlyIncomeDeltaNative: number;
  readonly monthlyIncomeDeltaDisplay: number;
  readonly targetInstrumentId: InstrumentId | null;
}

export interface MaturityEventsReadModel {
  readonly displayCurrency: CurrencyCode;
  readonly rows: readonly MaturityEventRow[];
}

export interface ReadModelRepository {
  readonly init: () => Promise<ReadModelInitResult>;
  readonly recreate: () => Promise<void>;
  readonly getMeta: () => Promise<ReadModelMeta | null>;
  readonly getDraftMeta: () => Promise<DraftMetaReadModel | null>;
  readonly upsertFxRates: (input: UpsertFxRatesInput) => Promise<void>;
  readonly publishDraft: (input: PublishDraftInput) => Promise<void>;
  readonly updateDraftMetaAndStatuses: (
    input: UpdateDraftMetaAndStatusesInput,
  ) => Promise<void>;
  readonly materializeProjection: (
    input: MaterializeProjectionInput,
  ) => Promise<void>;
  readonly withReadTransaction: <T>(
    task: (txDb: ReadModelDb) => Promise<T>,
  ) => Promise<T>;
  readonly queryPortfolioSummary: () => Promise<PortfolioSummaryReadModel>;
  readonly queryPortfolioInstruments: (
    params?: PortfolioInstrumentsQueryParams,
  ) => Promise<PortfolioInstrumentsReadModel>;
  readonly queryFilterCounts: () => Promise<FilterCountsReadModel>;
  readonly queryForecastSeries: (
    months: number,
  ) => Promise<ForecastSeriesReadModel>;
  readonly queryMaturityEvents: (
    params?: MaturityEventsQueryParams,
  ) => Promise<MaturityEventsReadModel>;
  readonly persistSnapshot?: () => Promise<void>;
  readonly clearPersistedSnapshot?: () => Promise<void>;
  readonly close: () => Promise<void>;
}
