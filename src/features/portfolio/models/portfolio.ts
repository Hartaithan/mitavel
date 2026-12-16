import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { CurrencyCode } from "@/models/currency";

export type PortfolioFilterKey = "all" | "deposits" | "savings" | "planned";

export type InstrumentLifecycleStatus = "active" | "planned" | "matured";

export type SparklineTrend = "positive" | "nominal" | "negative";

export interface CurrencyWeightedRate {
  readonly currency: CurrencyCode;
  readonly weightedRate: number;
  readonly totalBalanceNative: number;
}

export interface InstrumentMetricSummary {
  readonly instrumentId: InstrumentId;
  readonly lifecycle: InstrumentLifecycleStatus;
  readonly openingBalanceNative: number;
  readonly openingBalanceDisplay: number;
  readonly monthlyYieldNative: number;
  readonly monthlyYieldDisplay: number;
  readonly sparklinePoints: readonly number[];
  readonly sparklineTrend: SparklineTrend;
}

export interface PortfolioSummaryMetrics {
  readonly displayCurrency: CurrencyCode;
  readonly calculationAnchorDate: CalendarDate;
  readonly totalActiveCapital: number;
  readonly monthlyPassiveIncome: number;
  readonly weightedNominalRate: number;
  readonly perCurrencyRates: readonly CurrencyWeightedRate[];
  readonly idleCapital: number;
}

export interface PortfolioLifecycleCounts {
  readonly active: number;
  readonly planned: number;
  readonly matured: number;
}

export interface PortfolioMetricsResult {
  readonly summary: PortfolioSummaryMetrics;
  readonly counts: PortfolioLifecycleCounts;
  readonly byInstrumentId: ReadonlyMap<InstrumentId, InstrumentMetricSummary>;
}

export interface InstrumentFilterCounts {
  readonly all: number;
  readonly deposits: number;
  readonly savings: number;
  readonly planned: number;
}

export interface HasInstrument {
  readonly instrument: ProjectionInstrument;
}

export interface SearchableInstrumentItem extends HasInstrument {
  readonly displayName: string;
  readonly typeLabel: string;
  readonly routingLabel: string;
}
