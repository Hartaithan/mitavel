import type {
  ForecastSeriesRow,
  MaturityEventRow,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { StaticTranslationKey } from "@/i18n/models/translation";

export type ProjectionMetric = "capital" | "monthly";

export type MonthlyBasis = "accrued" | "paid";

export type HorizonPresetMonths = 12 | 18 | 36 | 60;

export interface HorizonPreset {
  readonly months: HorizonPresetMonths;
  readonly labelKey: StaticTranslationKey;
}

export type ProjectionPulseKind = "none" | "planned" | "urgent";

export interface ProjectionChartPoint {
  readonly index: number;
  readonly monthIndex: number;
  readonly monthKey: string;
  readonly primaryValue: number;
  readonly comparisonValue: number;
  readonly earnedInterest: number;
  readonly pulse: number;
  readonly pulseKind: ProjectionPulseKind;
  readonly maturityEvents: readonly MaturityEventRow[];
}

export interface MaturityEventsSplit {
  readonly forChart: readonly MaturityEventRow[];
  readonly byMonth: ReadonlyMap<number, readonly MaturityEventRow[]>;
  readonly forBell: readonly MaturityEventRow[];
}

export interface ProjectionHorizonSummaryData {
  readonly horizonMonths: number;
  readonly endMonthKey: string;
  readonly openingCapitalDisplay: number;
  readonly endingCapitalDisplay: number;
  readonly investedCapitalDisplay: number;
  readonly netContributionsDisplay: number;
  readonly earnedInterestDisplay: number;
  readonly earnedPctOnInvested: number | null;
  readonly endingIdleCapitalDisplay: number;
  readonly hasIdleCapitalWarning: boolean;
}

export interface ProjectionChartCoordinate {
  readonly x: number;
  readonly y: number;
}

export interface ProjectionChartTick {
  readonly value: number;
  readonly y: number;
  readonly label: string;
  readonly hiddenOnNarrow: boolean;
}

export interface ProjectionChartXLabel {
  readonly index: number;
  readonly monthKey: string;
  readonly x: number;
  readonly hiddenOnCompact: boolean;
  readonly isFirst: boolean;
  readonly isLast: boolean;
}

export interface ProjectionChartPulseBar {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly highlighted: boolean;
}

export interface ProjectionChartGeometry {
  readonly svgWidth: number;
  readonly plotWidth: number;
  readonly plotHeight: number;
  readonly bleed: number;
  readonly inset: number;
  readonly minValue: number;
  readonly maxValue: number;
  readonly primaryCoords: readonly ProjectionChartCoordinate[];
  readonly comparisonCoords: readonly ProjectionChartCoordinate[];
  readonly primaryLinePath: string;
  readonly primaryAreaPath: string;
  readonly comparisonLinePath: string;
  readonly yTicks: readonly ProjectionChartTick[];
  readonly xLabels: readonly ProjectionChartXLabel[];
  readonly pulseBars: readonly ProjectionChartPulseBar[];
}

export interface ProjectionChartGeometryInput {
  readonly points: readonly ProjectionChartPoint[];
  readonly plotWidth: number;
  readonly bleed: number;
  readonly formatTickLabel: (
    value: number,
    maximumFractionDigits: number,
  ) => string;
}

export interface ProjectionBubblePosition {
  readonly left: number;
  readonly anchorX: number;
}

export type ScrubberStepDirection = "increment" | "decrement";

export interface ProjectionChartScrubberProps {
  readonly pointCount: number;
  readonly activeIndex: number;
  readonly plotWidth: number;
  readonly inset: number;
  readonly onIndexChange: (index: number) => void;
  readonly accessibilityLabel: string;
  readonly valueText: string;
  readonly describedById?: string;
}

export interface OverviewMaturitiesState {
  readonly byMonth: ReadonlyMap<number, readonly MaturityEventRow[]>;
  readonly hasUrgentMaturity: boolean;
}

export interface OverviewForecastLoadingState {
  readonly kind: "loading";
  readonly hasUrgentMaturity: boolean;
}

export interface OverviewForecastErrorState {
  readonly kind: "error";
  readonly hasUrgentMaturity: boolean;
}

export interface OverviewForecastReadyState {
  readonly kind: "ready";
  readonly hasUrgentMaturity: boolean;
  readonly anchorDate: CalendarDate;
  readonly horizonMonths: number;
  readonly summary: PortfolioSummaryReadModel;
  readonly forecastRows: readonly ForecastSeriesRow[];
  readonly maturityEventsByMonth: ReadonlyMap<
    number,
    readonly MaturityEventRow[]
  >;
  readonly horizonSummary: ProjectionHorizonSummaryData;
  readonly isStaleError: boolean;
}

export type OverviewForecastState =
  | OverviewForecastLoadingState
  | OverviewForecastErrorState
  | OverviewForecastReadyState;
