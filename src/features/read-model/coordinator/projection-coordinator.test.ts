import { createBetterSqlite3Executor } from "@/database/executor/better-sqlite3";
import type { ReadModelRepository } from "@/database/models/repository";
import type { SqlExecutor } from "@/database/models/sql-executor";
import { createSqliteReadModelRepository } from "@/database/repository";
import {
  PROJECTION_ENGINE_VERSION,
  runNativePortfolioProjection,
} from "@/features/projection-engine/engine/portfolio-projection";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import { createProjectionCoordinator } from "@/features/read-model/coordinator/projection-coordinator";
import type { ProjectionCoordinator } from "@/features/read-model/models/coordinator";
import { createReadModelStatusStore } from "@/features/read-model/store/status-store";
import { createPortfolioStore } from "@/store/portfolio";
import { createSettingsStore } from "@/store/settings";
import { createMemoryStorage } from "@/store/storage/sync-storage-core";
import { QueryClient } from "@tanstack/react-query";
import { createTermDeposit } from "../../../../tests/fixtures/instruments";

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
  readonly reject: (reason?: unknown) => void;
}

const createDeferred = <T>(): Deferred<T> => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const createTestQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: {
        gcTime: 0,
        retry: false,
        networkMode: "always",
      },
    },
  });

interface TestHarness {
  readonly executor: SqlExecutor;
  readonly repository: ReadModelRepository;
  readonly queryClient: QueryClient;
  readonly portfolioStore: ReturnType<typeof createPortfolioStore>;
  readonly settingsStore: ReturnType<typeof createSettingsStore>;
  readonly statusStore: ReturnType<typeof createReadModelStatusStore>;
  readonly runProjectionSpy: jest.Mock<
    ReturnType<typeof runNativePortfolioProjection>,
    Parameters<typeof runNativePortfolioProjection>
  >;
  readonly createCoordinator: (engineVersion?: number) => ProjectionCoordinator;
}

describe("ProjectionCoordinator", () => {
  const cleanups: (() => Promise<void>)[] = [];

  const setupHarness = (): TestHarness => {
    const executor = createBetterSqlite3Executor(":memory:");
    const repository = createSqliteReadModelRepository(executor);
    const queryClient = createTestQueryClient();
    const portfolioStore = createPortfolioStore({
      storage: createMemoryStorage(),
      persistenceDebounceMs: 0,
    });
    const settingsStore = createSettingsStore({
      storage: createMemoryStorage(),
    });
    const statusStore = createReadModelStatusStore();
    const runProjectionSpy = jest.fn(runNativePortfolioProjection);
    const coordinators: ProjectionCoordinator[] = [];

    cleanups.push(async () => {
      for (const coordinator of coordinators) coordinator.stop();
      queryClient.clear();
      await repository.close();
    });

    const createCoordinator = (
      engineVersion = PROJECTION_ENGINE_VERSION,
    ): ProjectionCoordinator => {
      const coordinator = createProjectionCoordinator({
        repository,
        queryClient,
        portfolioStore,
        settingsStore,
        statusStore,
        runProjection: runProjectionSpy,
        engineVersion,
      });
      coordinators.push(coordinator);
      return coordinator;
    };

    return {
      executor,
      repository,
      queryClient,
      portfolioStore,
      settingsStore,
      statusStore,
      runProjectionSpy,
      createCoordinator,
    };
  };

  afterEach(async () => {
    while (cleanups.length > 0) {
      const cleanup = cleanups.pop();
      if (cleanup !== undefined) await cleanup();
    }
  });

  it("hits cache on cold start when simHash and engineVersion match, while syncing fx_rates", async () => {
    const harness = setupHarness();
    harness.portfolioStore.getState().addInstrument(createTermDeposit());

    const coordinator1 = harness.createCoordinator();
    await coordinator1.start();
    expect(harness.runProjectionSpy).toHaveBeenCalledTimes(1);
    expect(harness.statusStore.getState().status).toBe("ready");
    coordinator1.stop();

    harness.runProjectionSpy.mockClear();
    harness.statusStore.getState().reset();
    harness.settingsStore.getState().setDisplayCurrency("USD");

    const coordinator2 = harness.createCoordinator();
    await coordinator2.start();

    expect(harness.runProjectionSpy).not.toHaveBeenCalled();
    expect(harness.statusStore.getState().status).toBe("ready");
    expect(harness.statusStore.getState().metrics.cacheHitCount).toBe(1);

    const summary = await harness.repository.queryPortfolioSummary();
    expect(summary.displayCurrency).toBe("USD");
  });

  it("rebuilds on cold start when engineVersion or simHash mismatches", async () => {
    const harness = setupHarness();
    harness.portfolioStore.getState().addInstrument(createTermDeposit());

    const coordinator1 = harness.createCoordinator(1);
    await coordinator1.start();
    expect(harness.runProjectionSpy).toHaveBeenCalledTimes(1);
    coordinator1.stop();

    harness.runProjectionSpy.mockClear();
    const coordinator2 = harness.createCoordinator(2);
    await coordinator2.start();
    expect(harness.runProjectionSpy).toHaveBeenCalledTimes(1);
    expect((await harness.repository.getMeta())?.engineVersion).toBe(2);
    coordinator2.stop();

    harness.runProjectionSpy.mockClear();
    harness.portfolioStore
      .getState()
      .updateInstrument(createTermDeposit({ balance: 250_000 }));
    const coordinator3 = harness.createCoordinator(2);
    await coordinator3.start();
    expect(harness.runProjectionSpy).toHaveBeenCalledTimes(1);
    const instruments = await harness.repository.queryPortfolioInstruments();
    expect(instruments.rows[0]?.openingBalanceNative).toBe(250_000);
  });

  it("ignores horizonMonths changes without running projection or invalidating queries", async () => {
    const harness = setupHarness();
    harness.portfolioStore.getState().addInstrument(createTermDeposit());
    const coordinator = harness.createCoordinator();
    await coordinator.start();

    harness.runProjectionSpy.mockClear();
    const invalidateSpy = jest.spyOn(harness.queryClient, "invalidateQueries");

    harness.portfolioStore.getState().setHorizonMonths(12);
    await coordinator.waitForIdle();

    expect(harness.runProjectionSpy).not.toHaveBeenCalled();
    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it("invalidates only rmKeys.fx on FX-only changes without re-running projection or invalidating sim queries", async () => {
    const harness = setupHarness();
    harness.portfolioStore.getState().addInstrument(createTermDeposit());
    const coordinator = harness.createCoordinator();
    await coordinator.start();

    await harness.queryClient.fetchQuery({
      queryKey: rmKeys.sim.filterCounts(),
      queryFn: () => harness.repository.queryFilterCounts(),
    });
    await harness.queryClient.fetchQuery({
      queryKey: rmKeys.fx.portfolioSummary(),
      queryFn: () => harness.repository.queryPortfolioSummary(),
    });

    harness.runProjectionSpy.mockClear();
    const invalidateSpy = jest.spyOn(harness.queryClient, "invalidateQueries");

    harness.settingsStore.getState().setDisplayCurrency("USD");
    await coordinator.waitForIdle();

    expect(harness.runProjectionSpy).not.toHaveBeenCalled();
    expect(invalidateSpy).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: rmKeys.fx.all });
    expect(
      harness.queryClient.getQueryState(rmKeys.sim.filterCounts())
        ?.isInvalidated,
    ).toBe(false);
    expect(
      harness.queryClient.getQueryState(rmKeys.fx.portfolioSummary())
        ?.isInvalidated,
    ).toBe(true);

    invalidateSpy.mockClear();
    harness.settingsStore.getState().setFxRate("USD", "RUB", 95);
    await coordinator.waitForIdle();

    expect(harness.runProjectionSpy).not.toHaveBeenCalled();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: rmKeys.fx.all });
    const summary = await harness.repository.queryPortfolioSummary();
    expect(summary.displayCurrency).toBe("USD");
    expect(summary.totalActiveCapital).toBeCloseTo(100_000 / 95, 2);
  });

  it("serializes writes and coalesces rapid mutations with latest-wins semantics", async () => {
    const harness = setupHarness();
    harness.portfolioStore
      .getState()
      .addInstrument(createTermDeposit({ balance: 100_000 }));
    const coordinator = harness.createCoordinator();
    await coordinator.start();
    harness.runProjectionSpy.mockClear();

    const originalMaterialize = harness.repository.materializeProjection;
    const writeStarted = createDeferred<void>();
    const releaseFirstWrite = createDeferred<void>();
    let activeWrites = 0;
    let maxConcurrentWrites = 0;
    let writeCount = 0;

    jest
      .spyOn(harness.repository, "materializeProjection")
      .mockImplementation(async (input) => {
        activeWrites += 1;
        maxConcurrentWrites = Math.max(maxConcurrentWrites, activeWrites);
        writeCount += 1;
        const currentWrite = writeCount;
        try {
          if (currentWrite === 1) {
            writeStarted.resolve();
            await releaseFirstWrite.promise;
          }
          await originalMaterialize(input);
        } finally {
          activeWrites -= 1;
        }
      });

    harness.portfolioStore
      .getState()
      .updateInstrument(createTermDeposit({ balance: 200_000 }));
    await writeStarted.promise;

    harness.portfolioStore
      .getState()
      .updateInstrument(createTermDeposit({ balance: 300_000 }));
    harness.portfolioStore
      .getState()
      .updateInstrument(createTermDeposit({ balance: 400_000 }));

    expect(writeCount).toBe(1);
    expect(activeWrites).toBe(1);

    releaseFirstWrite.resolve();
    await coordinator.waitForIdle();

    expect(maxConcurrentWrites).toBe(1);
    expect(writeCount).toBe(2);
    expect(harness.runProjectionSpy).toHaveBeenCalledTimes(2);
    expect(
      harness.runProjectionSpy.mock.calls[0]?.[0].instruments[0]?.balance,
    ).toBe(200_000);
    expect(
      harness.runProjectionSpy.mock.calls[1]?.[0].instruments[0]?.balance,
    ).toBe(400_000);

    const instruments = await harness.repository.queryPortfolioInstruments();
    expect(instruments.rows[0]?.openingBalanceNative).toBe(400_000);
  });

  it("performs 1-shot corruption recovery, coalesces concurrent calls, and resets after notifyQuerySuccess", async () => {
    const harness = setupHarness();
    harness.portfolioStore.getState().addInstrument(createTermDeposit());
    const coordinator = harness.createCoordinator();
    await coordinator.start();

    const recreateSpy = jest.spyOn(harness.repository, "recreate");
    const upsertFxSpy = jest.spyOn(harness.repository, "upsertFxRates");
    const materializeSpy = jest.spyOn(
      harness.repository,
      "materializeProjection",
    );
    const invalidateSpy = jest.spyOn(harness.queryClient, "invalidateQueries");

    await harness.executor.run("DROP TABLE rm_monthly_series");
    await expect(harness.repository.queryForecastSeries(12)).rejects.toThrow();

    await Promise.all([
      coordinator.recoverFromCorruption(),
      coordinator.recoverFromCorruption(),
    ]);

    expect(recreateSpy).toHaveBeenCalledTimes(1);
    expect(upsertFxSpy).toHaveBeenCalledTimes(1);
    expect(materializeSpy).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: rmKeys.all });
    expect(harness.statusStore.getState().status).toBe("ready");
    expect(harness.statusStore.getState().metrics.recoveryCount).toBe(1);
    const series = await harness.repository.queryForecastSeries(12);
    expect(series.rows.length).toBe(12);

    await coordinator.recoverFromCorruption();
    expect(recreateSpy).toHaveBeenCalledTimes(1);
    expect(harness.statusStore.getState().status).toBe("error");
    expect(harness.statusStore.getState().error).toBeInstanceOf(Error);

    coordinator.notifyQuerySuccess();
    await coordinator.recoverFromCorruption();
    expect(recreateSpy).toHaveBeenCalledTimes(2);
    expect(harness.statusStore.getState().status).toBe("ready");
    expect(harness.statusStore.getState().metrics.recoveryCount).toBe(2);
  });

  it("transitions to error when materializeProjection fails and recovers on subsequent store edit", async () => {
    const harness = setupHarness();
    harness.portfolioStore.getState().addInstrument(createTermDeposit());
    const coordinator = harness.createCoordinator();
    await coordinator.start();
    expect(harness.statusStore.getState().status).toBe("ready");

    const materializeSpy = jest
      .spyOn(harness.repository, "materializeProjection")
      .mockRejectedValueOnce(new Error("materialize failed"));

    harness.portfolioStore
      .getState()
      .updateInstrument(createTermDeposit({ balance: 200_000 }));
    await coordinator.waitForIdle();

    expect(harness.statusStore.getState().status).toBe("error");
    expect(harness.statusStore.getState().error?.message).toBe(
      "materialize failed",
    );

    materializeSpy.mockRestore();
    harness.portfolioStore
      .getState()
      .updateInstrument(createTermDeposit({ balance: 300_000 }));
    await coordinator.waitForIdle();

    expect(harness.statusStore.getState().status).toBe("ready");
    expect(harness.statusStore.getState().error).toBeNull();
    const instruments = await harness.repository.queryPortfolioInstruments();
    expect(instruments.rows[0]?.openingBalanceNative).toBe(300_000);
  });

  it("transitions to error when upsertFxRates fails and recovers via recoverFromCorruption", async () => {
    const harness = setupHarness();
    harness.portfolioStore.getState().addInstrument(createTermDeposit());
    const coordinator = harness.createCoordinator();
    await coordinator.start();

    const upsertFxSpy = jest
      .spyOn(harness.repository, "upsertFxRates")
      .mockRejectedValueOnce(new Error("fx write failed"));

    harness.settingsStore.getState().setDisplayCurrency("USD");
    await coordinator.waitForIdle();

    expect(harness.statusStore.getState().status).toBe("error");
    expect(harness.statusStore.getState().error?.message).toBe(
      "fx write failed",
    );

    upsertFxSpy.mockRestore();
    await coordinator.recoverFromCorruption();

    expect(harness.statusStore.getState().status).toBe("ready");
    expect(harness.statusStore.getState().error).toBeNull();
    expect(harness.statusStore.getState().metrics.recoveryCount).toBe(1);
    const summary = await harness.repository.queryPortfolioSummary();
    expect(summary.displayCurrency).toBe("USD");
  });

  it("transitions to error when cold-start init fails and recovers when start() is retried", async () => {
    const harness = setupHarness();
    harness.portfolioStore.getState().addInstrument(createTermDeposit());
    const coordinator = harness.createCoordinator();

    const initSpy = jest
      .spyOn(harness.repository, "init")
      .mockRejectedValueOnce(new Error("init failed"));

    await coordinator.start();
    expect(harness.statusStore.getState().status).toBe("error");
    expect(harness.statusStore.getState().error?.message).toBe("init failed");
    expect(initSpy).toHaveBeenCalledTimes(1);

    await coordinator.start();
    expect(initSpy).toHaveBeenCalledTimes(2);
    expect(harness.statusStore.getState().status).toBe("ready");
    expect(harness.statusStore.getState().error).toBeNull();

    harness.runProjectionSpy.mockClear();
    harness.portfolioStore
      .getState()
      .updateInstrument(createTermDeposit({ balance: 500_000 }));
    await coordinator.waitForIdle();
    expect(harness.runProjectionSpy).toHaveBeenCalledTimes(1);
  });

  it("skips simulation on saveDraftAsBaseline and reruns on revertDraftToBaseline only when simulation inputs changed", async () => {
    const harness = setupHarness();
    const baselineDeposit = createTermDeposit({ balance: 100_000 });
    harness.portfolioStore.getState().replacePortfolio(
      {
        instruments: [baselineDeposit],
        cashFlowRules: [],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 12,
      },
      { commitAsBaseline: true },
    );

    const coordinator = harness.createCoordinator();
    await coordinator.start();
    harness.runProjectionSpy.mockClear();

    const invalidateSpy = jest.spyOn(harness.queryClient, "invalidateQueries");

    // edit simulation input, then save baseline -> save must not rerun projection
    harness.portfolioStore
      .getState()
      .updateInstrument({ ...baselineDeposit, balance: 250_000 });
    await coordinator.waitForIdle();
    expect(harness.runProjectionSpy).toHaveBeenCalledTimes(1);

    harness.runProjectionSpy.mockClear();
    invalidateSpy.mockClear();
    harness.portfolioStore.getState().saveDraftAsBaseline();
    await coordinator.waitForIdle();

    expect(harness.runProjectionSpy).not.toHaveBeenCalled();
    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(
      (await harness.repository.queryPortfolioInstruments()).rows[0]
        ?.openingBalanceNative,
    ).toBe(250_000);

    // edit horizonMonths only, then revert -> no simulation rerun
    harness.portfolioStore.getState().setHorizonMonths(36);
    await coordinator.waitForIdle();
    harness.portfolioStore.getState().revertDraftToBaseline();
    await coordinator.waitForIdle();

    expect(harness.runProjectionSpy).not.toHaveBeenCalled();
    expect(invalidateSpy).not.toHaveBeenCalled();

    // edit simulation input, then revert -> reruns projection and restores baseline
    harness.portfolioStore
      .getState()
      .updateInstrument({ ...baselineDeposit, balance: 400_000 });
    await coordinator.waitForIdle();
    expect(harness.runProjectionSpy).toHaveBeenCalledTimes(1);

    harness.runProjectionSpy.mockClear();
    invalidateSpy.mockClear();
    harness.portfolioStore.getState().revertDraftToBaseline();
    await coordinator.waitForIdle();

    expect(harness.runProjectionSpy).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: rmKeys.all });
    expect(
      (await harness.repository.queryPortfolioInstruments()).rows[0]
        ?.openingBalanceNative,
    ).toBe(250_000);
  });
});
