import type {
  FilterCountsReadModel,
  ForecastSeriesReadModel,
  MaturityEventsReadModel,
  PortfolioInstrumentsReadModel,
  PortfolioSummaryReadModel,
  ReadModelRepository,
} from "@/database/models/repository";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import { useFilterCounts } from "@/features/read-model/hooks/use-filter-counts";
import { useForecastSeries } from "@/features/read-model/hooks/use-forecast-series";
import { useMaturityEvents } from "@/features/read-model/hooks/use-maturity-events";
import { usePortfolioInstruments } from "@/features/read-model/hooks/use-portfolio-instruments";
import { usePortfolioSummary } from "@/features/read-model/hooks/use-portfolio-summary";
import { ReadModelContext } from "@/features/read-model/hooks/use-read-model-context";
import {
  useReadModelError,
  useReadModelMetrics,
  useReadModelStatus,
} from "@/features/read-model/hooks/use-read-model-status";
import { useReadModelStatusStore } from "@/features/read-model/store/status-store";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  renderHook,
  waitFor,
} from "@testing-library/react-native";
import { createElement, type ReactNode } from "react";

const mockUseIsFocused = jest.fn<boolean, []>(() => true);

jest.mock("expo-router", () => ({
  useIsFocused: () => mockUseIsFocused(),
}));

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
}

const createDeferred = <T>(): Deferred<T> => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

const createTestQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: {
        gcTime: Infinity,
        staleTime: Infinity,
        retry: false,
        networkMode: "always",
      },
    },
  });

const SUMMARY_FIXTURE: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 1_000_000,
  monthlyPassiveIncome: 12_500,
  weightedNominalRate: 0.15,
  idleCapital: 50_000,
  perCurrencyRates: [],
};

const INSTRUMENTS_FIXTURE: PortfolioInstrumentsReadModel = {
  displayCurrency: "RUB",
  rows: [],
};

const FILTER_COUNTS_FIXTURE: FilterCountsReadModel = {
  all: 3,
  deposits: 2,
  savings: 1,
  planned: 0,
};

const FORECAST_FIXTURE: ForecastSeriesReadModel = {
  displayCurrency: "RUB",
  rows: [
    {
      monthIndex: 0,
      monthKey: "2026-01",
      activeBalanceDisplay: 1_000_000,
      idleCapitalDisplay: 0,
      totalCapitalDisplay: 1_000_000,
      investedCapitalDisplay: 1_000_000,
      netContributionsDisplay: 0,
      paidInterestDisplay: 0,
      accruedInterestDisplay: 0,
      monthlyRunRateDisplay: 12_500,
      weightedRateDisplay: 0.15,
    },
  ],
};

const MATURITY_EVENTS_FIXTURE: MaturityEventsReadModel = {
  displayCurrency: "RUB",
  rows: [],
};

const createMockRepository = (): jest.Mocked<ReadModelRepository> => ({
  init: jest.fn(async () => ({ needsRebuild: false })),
  recreate: jest.fn(async () => undefined),
  getMeta: jest.fn(async () => null),
  upsertFxRates: jest.fn(async (_input) => undefined),
  materializeProjection: jest.fn(async (_input) => undefined),
  queryPortfolioSummary: jest.fn(async () => SUMMARY_FIXTURE),
  queryPortfolioInstruments: jest.fn(async (_params) => INSTRUMENTS_FIXTURE),
  queryFilterCounts: jest.fn(async () => FILTER_COUNTS_FIXTURE),
  queryForecastSeries: jest.fn(async (_months) => FORECAST_FIXTURE),
  queryMaturityEvents: jest.fn(async (_params) => MATURITY_EVENTS_FIXTURE),
  close: jest.fn(async () => undefined),
});

interface WrapperProps {
  readonly children: ReactNode;
}

const createWrapper = (
  queryClient: QueryClient,
  getRepository: () => ReadModelRepository | null,
) => {
  const ReadModelTestWrapper = ({ children }: WrapperProps) =>
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(
        ReadModelContext.Provider,
        { value: { repository: getRepository(), coordinator: null } },
        children,
      ),
    );
  return ReadModelTestWrapper;
};

describe("read-model hooks", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    mockUseIsFocused.mockReturnValue(true);
    useReadModelStatusStore.getState().reset();
  });

  afterEach(async () => {
    await cleanup();
    queryClient.clear();
    useReadModelStatusStore.getState().reset();
  });

  it("reflects status, error, and metrics updates from the status store", async () => {
    const statusHook = await renderHook(() => useReadModelStatus());
    const errorHook = await renderHook(() => useReadModelError());
    const metricsHook = await renderHook(() => useReadModelMetrics());

    expect(statusHook.result.current).toBe("hydrating");
    expect(errorHook.result.current).toBeNull();
    expect(metricsHook.result.current.simRunCount).toBe(0);

    await act(() => {
      useReadModelStatusStore.getState().recordSimRun(12, 5);
      useReadModelStatusStore.getState().recordFxSync(3);
      useReadModelStatusStore.getState().recordCacheHit();
      useReadModelStatusStore.getState().recordRecovery();
      useReadModelStatusStore.getState().setReady();
    });

    expect(statusHook.result.current).toBe("ready");
    expect(errorHook.result.current).toBeNull();
    expect(metricsHook.result.current).toEqual({
      lastSimDurationMs: 12,
      lastMaterializeDurationMs: 5,
      lastFxSyncDurationMs: 3,
      simRunCount: 1,
      fxSyncCount: 1,
      cacheHitCount: 1,
      recoveryCount: 1,
    });

    const failure = new Error("sqlite failure");
    await act(() => {
      useReadModelStatusStore.getState().setError(failure);
    });

    expect(statusHook.result.current).toBe("error");
    expect(errorHook.result.current).toBe(failure);
  });

  it("gates queries while status is not ready or repository is null, then fires when ready", async () => {
    const repository = createMockRepository();
    let currentRepository: ReadModelRepository | null = null;

    const hook = await renderHook(() => usePortfolioSummary(), {
      wrapper: createWrapper(queryClient, () => currentRepository),
    });

    expect(repository.queryPortfolioSummary).not.toHaveBeenCalled();
    expect(hook.result.current.fetchStatus).toBe("idle");

    currentRepository = repository;
    await hook.rerender({});

    expect(repository.queryPortfolioSummary).not.toHaveBeenCalled();
    expect(hook.result.current.fetchStatus).toBe("idle");

    await act(() => {
      useReadModelStatusStore.getState().setReady();
    });

    await waitFor(() => {
      expect(hook.result.current.isSuccess).toBe(true);
    });

    expect(repository.queryPortfolioSummary).toHaveBeenCalledTimes(1);
    expect(hook.result.current.data).toEqual(SUMMARY_FIXTURE);
  });

  it("calls all five repository query methods and normalizes portfolio instrument params", async () => {
    const repository = createMockRepository();
    useReadModelStatusStore.getState().setReady();
    const wrapper = createWrapper(queryClient, () => repository);

    const summaryHook = await renderHook(() => usePortfolioSummary(), {
      wrapper,
    });
    const instrumentsHook = await renderHook(
      () =>
        usePortfolioInstruments({
          filter: "deposits",
          search: "  AlFa  ",
        }),
      { wrapper },
    );
    const countsHook = await renderHook(() => useFilterCounts(), { wrapper });
    const forecastHook = await renderHook(() => useForecastSeries(24), {
      wrapper,
    });
    const maturityHook = await renderHook(
      () => useMaturityEvents({ upToDate: "2027-06-30" }),
      { wrapper },
    );

    await waitFor(() => {
      expect(summaryHook.result.current.isSuccess).toBe(true);
      expect(instrumentsHook.result.current.isSuccess).toBe(true);
      expect(countsHook.result.current.isSuccess).toBe(true);
      expect(forecastHook.result.current.isSuccess).toBe(true);
      expect(maturityHook.result.current.isSuccess).toBe(true);
    });

    expect(summaryHook.result.current.data).toEqual(SUMMARY_FIXTURE);
    expect(repository.queryPortfolioSummary).toHaveBeenCalledTimes(1);

    expect(instrumentsHook.result.current.data).toEqual(INSTRUMENTS_FIXTURE);
    expect(repository.queryPortfolioInstruments).toHaveBeenCalledWith({
      filter: "deposits",
      search: "alfa",
    });

    expect(countsHook.result.current.data).toEqual(FILTER_COUNTS_FIXTURE);
    expect(repository.queryFilterCounts).toHaveBeenCalledTimes(1);

    expect(forecastHook.result.current.data).toEqual(FORECAST_FIXTURE);
    expect(repository.queryForecastSeries).toHaveBeenCalledWith(24);

    expect(maturityHook.result.current.data).toEqual(MATURITY_EVENTS_FIXTURE);
    expect(repository.queryMaturityEvents).toHaveBeenCalledWith({
      upToDate: "2027-06-30",
    });
  });

  it("pauses cache subscription updates while unfocused and resumes on focus", async () => {
    const repository = createMockRepository();
    useReadModelStatusStore.getState().setReady();
    const wrapper = createWrapper(queryClient, () => repository);

    let renderCount = 0;
    const hook = await renderHook(
      () => {
        renderCount += 1;
        return usePortfolioSummary();
      },
      { wrapper },
    );

    await waitFor(() => {
      expect(hook.result.current.isSuccess).toBe(true);
    });

    mockUseIsFocused.mockReturnValue(false);
    await hook.rerender({});
    const blurredRenderCount = renderCount;

    const updatedSummary: PortfolioSummaryReadModel = {
      ...SUMMARY_FIXTURE,
      totalActiveCapital: 2_500_000,
    };

    await act(() => {
      queryClient.setQueryData(rmKeys.fx.portfolioSummary(), updatedSummary);
    });

    expect(renderCount).toBe(blurredRenderCount);
    expect(hook.result.current.data).toEqual(SUMMARY_FIXTURE);

    mockUseIsFocused.mockReturnValue(true);
    await hook.rerender({});

    await waitFor(() => {
      expect(hook.result.current.data).toEqual(updatedSummary);
    });
  });

  it("retains previous data as placeholderData when query parameters change", async () => {
    const repository = createMockRepository();
    const deferred24 = createDeferred<ForecastSeriesReadModel>();
    const forecast24: ForecastSeriesReadModel = {
      displayCurrency: "RUB",
      rows: [
        ...FORECAST_FIXTURE.rows,
        {
          monthIndex: 1,
          monthKey: "2026-02",
          activeBalanceDisplay: 1_012_500,
          idleCapitalDisplay: 0,
          totalCapitalDisplay: 1_012_500,
          investedCapitalDisplay: 1_000_000,
          netContributionsDisplay: 0,
          paidInterestDisplay: 12_500,
          accruedInterestDisplay: 12_500,
          monthlyRunRateDisplay: 12_656.25,
          weightedRateDisplay: 0.15,
        },
      ],
    };

    repository.queryForecastSeries.mockImplementation(async (months) => {
      if (months === 24) return deferred24.promise;
      return FORECAST_FIXTURE;
    });

    useReadModelStatusStore.getState().setReady();
    const wrapper = createWrapper(queryClient, () => repository);

    const hook = await renderHook(
      ({ months }: { readonly months: number }) => useForecastSeries(months),
      {
        initialProps: { months: 12 },
        wrapper,
      },
    );

    await waitFor(() => {
      expect(hook.result.current.isSuccess).toBe(true);
    });
    expect(hook.result.current.data).toEqual(FORECAST_FIXTURE);

    await hook.rerender({ months: 24 });

    expect(hook.result.current.data).toEqual(FORECAST_FIXTURE);
    expect(hook.result.current.isPlaceholderData).toBe(true);

    await act(async () => {
      deferred24.resolve(forecast24);
      await deferred24.promise;
    });

    await waitFor(() => {
      expect(hook.result.current.isPlaceholderData).toBe(false);
    });
    expect(hook.result.current.data).toEqual(forecast24);
  });
});
