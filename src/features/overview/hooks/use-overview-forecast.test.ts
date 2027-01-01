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
  readonly summary?: MockQueryState<PortfolioSummaryReadModel>;
  readonly forecast?: MockQueryState<ForecastSeriesReadModel>;
}): void => {
  mockUseCalculationAnchorDate.mockReturnValue("2026-02-01" as CalendarDate);
  mockUseHorizonMonths.mockReturnValue(2);
  mockUseReadModelStatus.mockReturnValue(options?.status ?? "ready");
  mockUsePortfolioSummary.mockReturnValue(
    (options?.summary ?? makeQuery(SUMMARY_FIXTURE)) as never,
  );
  mockUseForecastSeries.mockReturnValue(
    (options?.forecast ?? makeQuery(FORECAST_FIXTURE)) as never,
  );
  mockUseOverviewMaturities.mockReturnValue({
    byMonth: new Map([[1, [MATURITY_EVENT]]]),
    hasUrgentMaturity: true,
  });
};

describe("useOverviewForecast", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("builds only the requested series (capital vs monthly accrued/paid) and attaches maturity events", async () => {
    setupMocks();

    const capital = await renderHook(() =>
      useOverviewForecast("capital", "accrued"),
    );
    expect(capital.result.current.kind).toBe("ready");
    if (capital.result.current.kind !== "ready") return;
    expect(capital.result.current.points).toHaveLength(3);
    expect(capital.result.current.points[1].maturityEvents).toEqual([
      MATURITY_EVENT,
    ]);
    expect(capital.result.current.endMonthKey).toBe("2026-04");
    expect(capital.result.current.horizonSummary.earnedInterestDisplay).toBe(
      25_000,
    );
    expect(capital.result.current.isStaleError).toBe(false);

    const monthlyPaid = await renderHook(() =>
      useOverviewForecast("monthly", "paid"),
    );
    expect(monthlyPaid.result.current.kind).toBe("ready");
    if (monthlyPaid.result.current.kind !== "ready") return;
    expect(monthlyPaid.result.current.points).toHaveLength(2);
    expect(monthlyPaid.result.current.points[0].primaryValue).toBe(0);
    expect(monthlyPaid.result.current.points[0].comparisonValue).toBe(12_500);
    expect(monthlyPaid.result.current.points[1].primaryValue).toBe(25_000);
  });

  it("returns error immediately when readModelStatus is error", async () => {
    setupMocks({ status: "error" });

    const { result } = await renderHook(() =>
      useOverviewForecast("capital", "accrued"),
    );

    expect(result.current).toEqual({ kind: "error" });
  });

  it("returns loading while initial core queries are pending without data", async () => {
    setupMocks({
      summary: makeQuery<PortfolioSummaryReadModel>(undefined),
      forecast: makeQuery<ForecastSeriesReadModel>(undefined),
    });

    const { result } = await renderHook(() =>
      useOverviewForecast("capital", "accrued"),
    );

    expect(result.current).toEqual({ kind: "loading" });
  });

  it("returns error when core queries fail without cached data or forecast rows are empty", async () => {
    setupMocks({
      summary: makeQuery<PortfolioSummaryReadModel>(undefined, true),
    });
    const failed = await renderHook(() =>
      useOverviewForecast("capital", "accrued"),
    );
    expect(failed.result.current).toEqual({ kind: "error" });

    setupMocks({
      forecast: makeQuery<ForecastSeriesReadModel>({
        displayCurrency: "RUB",
        rows: [],
      }),
    });
    const empty = await renderHook(() =>
      useOverviewForecast("capital", "accrued"),
    );
    expect(empty.result.current).toEqual({ kind: "error" });
  });

  it("keeps ready state with isStaleError true during refetch errors with cached data", async () => {
    setupMocks({
      forecast: makeQuery(FORECAST_FIXTURE, true),
    });

    const { result } = await renderHook(() =>
      useOverviewForecast("capital", "accrued"),
    );

    expect(result.current.kind).toBe("ready");
    if (result.current.kind !== "ready") return;
    expect(result.current.isStaleError).toBe(true);
  });
});
