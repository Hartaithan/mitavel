import type {
  ForecastSeriesReadModel,
  ForecastSeriesRow,
  MaturityEventRow,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import { useOverviewForecast } from "@/features/overview/hooks/use-overview-forecast";
import { useOverviewMaturities } from "@/features/overview/hooks/use-overview-maturities";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { InstrumentId } from "@/features/projection-engine/models/instrument";
import { useForecastSeries } from "@/features/read-model/hooks/use-forecast-series";
import { usePortfolioSummary } from "@/features/read-model/hooks/use-portfolio-summary";
import { useReadModelStatus } from "@/features/read-model/hooks/use-read-model-status";
import type { ReadModelStatus } from "@/features/read-model/models/status";
import {
  useCalculationAnchorDate,
  useHorizonMonths,
} from "@/hooks/use-portfolio";
import { renderHook } from "@testing-library/react-native";

jest.mock("@/features/overview/hooks/use-overview-maturities");
jest.mock("@/features/read-model/hooks/use-portfolio-summary");
jest.mock("@/features/read-model/hooks/use-forecast-series");
jest.mock("@/features/read-model/hooks/use-read-model-status");
jest.mock("@/hooks/use-portfolio");

const mockUseOverviewMaturities = jest.mocked(useOverviewMaturities);
const mockUsePortfolioSummary = jest.mocked(usePortfolioSummary);
const mockUseForecastSeries = jest.mocked(useForecastSeries);
const mockUseReadModelStatus = jest.mocked(useReadModelStatus);
const mockUseCalculationAnchorDate = jest.mocked(useCalculationAnchorDate);
const mockUseHorizonMonths = jest.mocked(useHorizonMonths);

interface MockQueryState<T> {
  readonly data: T | undefined;
  readonly isError: boolean;
}

const makeQuery = <T>(
  data: T | undefined,
  isError = false,
): MockQueryState<T> => ({ data, isError });

const SUMMARY_FIXTURE: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 1_000_000,
  monthlyPassiveIncome: 12_500,
  weightedNominalRate: 0.15,
  idleCapital: 0,
  perCurrencyRates: [],
};

const FORECAST_ROWS: readonly ForecastSeriesRow[] = [
  {
    monthIndex: 1,
    monthKey: "2026-03",
    activeBalanceDisplay: 1_012_500,
    idleCapitalDisplay: 0,
    totalCapitalDisplay: 1_012_500,
    investedCapitalDisplay: 1_000_000,
    netContributionsDisplay: 0,
    paidInterestDisplay: 0,
    accruedInterestDisplay: 12_500,
    monthlyRunRateDisplay: 12_500,
    weightedRateDisplay: 0.15,
  },
  {
    monthIndex: 2,
    monthKey: "2026-04",
    activeBalanceDisplay: 1_025_000,
    idleCapitalDisplay: 0,
    totalCapitalDisplay: 1_025_000,
    investedCapitalDisplay: 1_000_000,
    netContributionsDisplay: 0,
    paidInterestDisplay: 25_000,
    accruedInterestDisplay: 12_500,
    monthlyRunRateDisplay: 12_500,
    weightedRateDisplay: 0.15,
  },
];

const FORECAST_FIXTURE: ForecastSeriesReadModel = {
  displayCurrency: "RUB",
  rows: FORECAST_ROWS,
};

const MATURITY_EVENT: MaturityEventRow = {
  id: 1,
  date: "2026-03-15" as CalendarDate,
  monthIndex: 1,
  instrumentId: "inst-1" as InstrumentId,
  instrumentName: "Bank A Deposit",
  currency: "RUB",
  actionKind: "withdraw",
  principalNative: 500_000,
  principalDisplay: 500_000,
  monthlyIncomeDeltaNative: -6_250,
  monthlyIncomeDeltaDisplay: -6_250,
  targetInstrumentId: null,
};

const setupMocks = (options?: {
  readonly status?: ReadModelStatus;
  readonly horizonMonths?: number;
  readonly summary?: MockQueryState<PortfolioSummaryReadModel>;
  readonly forecast?: MockQueryState<ForecastSeriesReadModel>;
  readonly hasUrgentMaturity?: boolean;
}): void => {
  mockUseCalculationAnchorDate.mockReturnValue("2026-02-01" as CalendarDate);
  mockUseHorizonMonths.mockReturnValue(options?.horizonMonths ?? 2);
  mockUseReadModelStatus.mockReturnValue(options?.status ?? "ready");
  mockUsePortfolioSummary.mockReturnValue(
    (options?.summary ?? makeQuery(SUMMARY_FIXTURE)) as never,
  );
  mockUseForecastSeries.mockReturnValue(
    (options?.forecast ?? makeQuery(FORECAST_FIXTURE)) as never,
  );
  mockUseOverviewMaturities.mockReturnValue({
    byMonth: new Map([[1, [MATURITY_EVENT]]]),
    hasUrgentMaturity: options?.hasUrgentMaturity ?? true,
  });
};

describe("useOverviewForecast", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns aligned forecast rows, maturity map, horizon summary, and urgent maturity flag", async () => {
    setupMocks();

    const { result } = await renderHook(() => useOverviewForecast());
    expect(result.current.kind).toBe("ready");
    if (result.current.kind !== "ready") return;
    expect(result.current.hasUrgentMaturity).toBe(true);
    expect(result.current.forecastRows).toBe(FORECAST_ROWS);
    expect(result.current.maturityEventsByMonth.get(1)).toEqual([
      MATURITY_EVENT,
    ]);
    expect(result.current.horizonSummary.endMonthKey).toBe("2026-04");
    expect(result.current.horizonSummary.earnedInterestDisplay).toBe(25_000);
    expect(result.current.isStaleError).toBe(false);
    expect(mockUseOverviewMaturities).toHaveBeenCalledWith(SUMMARY_FIXTURE, 2);
  });

  it("passes placeholder forecast row count as chartHorizonMonths when horizon shrinks", async () => {
    const summaryWithIdle = { ...SUMMARY_FIXTURE, idleCapital: 50_000 };
    setupMocks({
      horizonMonths: 1,
      summary: makeQuery(summaryWithIdle),
      forecast: makeQuery(FORECAST_FIXTURE),
    });

    const { result } = await renderHook(() => useOverviewForecast());

    expect(result.current.kind).toBe("ready");
    expect(mockUseOverviewMaturities).toHaveBeenCalledWith(summaryWithIdle, 2);
  });

  it("returns loading when summary and forecast display currencies temporarily mismatch", async () => {
    setupMocks({
      summary: makeQuery({ ...SUMMARY_FIXTURE, displayCurrency: "USD" }),
      forecast: makeQuery({ ...FORECAST_FIXTURE, displayCurrency: "RUB" }),
      hasUrgentMaturity: true,
    });

    const { result } = await renderHook(() => useOverviewForecast());

    expect(result.current).toEqual({
      kind: "loading",
      hasUrgentMaturity: true,
    });
  });

  it("returns error immediately when readModelStatus is error while preserving hasUrgentMaturity", async () => {
    setupMocks({ status: "error", hasUrgentMaturity: true });

    const { result } = await renderHook(() => useOverviewForecast());

    expect(result.current).toEqual({
      kind: "error",
      hasUrgentMaturity: true,
    });
  });

  it("returns loading while initial core queries are pending without data and preserves hasUrgentMaturity", async () => {
    setupMocks({
      summary: makeQuery<PortfolioSummaryReadModel>(undefined),
      forecast: makeQuery<ForecastSeriesReadModel>(undefined),
      hasUrgentMaturity: false,
    });

    const { result } = await renderHook(() => useOverviewForecast());

    expect(result.current).toEqual({
      kind: "loading",
      hasUrgentMaturity: false,
    });
    expect(mockUseOverviewMaturities).toHaveBeenCalledWith(undefined, 2);
  });

  it("returns error when core queries fail without cached data or forecast rows are empty", async () => {
    setupMocks({
      summary: makeQuery<PortfolioSummaryReadModel>(undefined, true),
      hasUrgentMaturity: false,
    });
    const failed = await renderHook(() => useOverviewForecast());
    expect(failed.result.current).toEqual({
      kind: "error",
      hasUrgentMaturity: false,
    });

    setupMocks({
      forecast: makeQuery<ForecastSeriesReadModel>({
        displayCurrency: "RUB",
        rows: [],
      }),
      hasUrgentMaturity: true,
    });
    const empty = await renderHook(() => useOverviewForecast());
    expect(empty.result.current).toEqual({
      kind: "error",
      hasUrgentMaturity: true,
    });
  });

  it("keeps ready state with isStaleError true during refetch errors with cached data", async () => {
    setupMocks({
      forecast: makeQuery(FORECAST_FIXTURE, true),
      hasUrgentMaturity: false,
    });

    const { result } = await renderHook(() => useOverviewForecast());

    expect(result.current.kind).toBe("ready");
    if (result.current.kind !== "ready") return;
    expect(result.current.isStaleError).toBe(true);
    expect(result.current.hasUrgentMaturity).toBe(false);
  });
});
