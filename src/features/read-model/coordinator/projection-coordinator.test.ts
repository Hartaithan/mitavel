import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { createBetterSqlite3Executor } from "@/database/executor/better-sqlite3";
import { READ_MODEL_SCHEMA_VERSION } from "@/database/lifecycle";
import type { ReadModelRepository } from "@/database/models/repository";
import type { SqlExecutor } from "@/database/models/sql-executor";
import { createSqliteReadModelRepository } from "@/database/repository";
import {
  PROJECTION_ENGINE_VERSION,
  runNativePortfolioProjection,
} from "@/features/projection-engine/engine/portfolio-projection";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import {
  createProjectionCoordinator,
  READ_MODEL_HORIZON_MONTHS,
} from "@/features/read-model/coordinator/projection-coordinator";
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

  const createTestPortfolioStore = () => {
    const store = createPortfolioStore({
      storage: createMemoryStorage(),
      persistenceDebounceMs: 0,
    });
    store.getState().setCalculationAnchorDate("2026-10-01");
    return store;
  };

  const setupHarness = (): TestHarness => {
    const executor = createBetterSqlite3Executor(":memory:");
    const repository = createSqliteReadModelRepository(executor);
    const queryClient = createTestQueryClient();
    const portfolioStore = createTestPortfolioStore();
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

  it("publishes horizonMonths changes to draft meta without running projection or invalidating portfolio summary", async () => {
    const harness = setupHarness();
    harness.portfolioStore.getState().addInstrument(createTermDeposit());
    const coordinator = harness.createCoordinator();
    await coordinator.start();

    await harness.queryClient.fetchQuery({
      queryKey: rmKeys.fx.portfolioSummary(0),
      queryFn: () => harness.repository.queryPortfolioSummary(),
    });
    await harness.queryClient.fetchQuery({
      queryKey: rmKeys.fx.forecastSeries(18, 0),
      queryFn: () => harness.repository.queryForecastSeries(18),
    });

    harness.runProjectionSpy.mockClear();

    harness.portfolioStore.getState().setHorizonMonths(12);
    await coordinator.waitForIdle();

    expect(harness.runProjectionSpy).not.toHaveBeenCalled();
    expect((await harness.repository.getDraftMeta())?.horizonMonths).toBe(12);
    expect(
      harness.queryClient.getQueryState(rmKeys.fx.portfolioSummary(0))
        ?.isInvalidated,
    ).toBe(false);
    expect(
      harness.queryClient.getQueryState(rmKeys.fx.forecastSeries(18, 0))
        ?.isInvalidated,
    ).toBe(true);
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
    // pre-COMMIT mark stale (refetchType: "none") + post-COMMIT active invalidation
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: rmKeys.fx.all,
      refetchType: "none",
    });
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
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: rmKeys.draft.all });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: rmKeys.fx.portfolioInstrumentsPrefix(0),
    });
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
    expect((await harness.repository.getDraftMeta())?.isDirty).toBe(false);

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
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: rmKeys.draft.all });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: rmKeys.sim.all });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: rmKeys.fx.all });
    expect(
      (await harness.repository.queryPortfolioInstruments()).rows[0]
        ?.openingBalanceNative,
    ).toBe(250_000);
  });

  describe("file-backed SQLite reopen semantics", () => {
    const tempDirs: string[] = [];

    const createTempDbPath = (): string => {
      const dir = mkdtempSync(
        path.join(os.tmpdir(), "mitavel-coordinator-reopen-"),
      );
      tempDirs.push(dir);
      return path.join(dir, "read-model.db");
    };

    const openFileSession = (
      dbPath: string,
      portfolioStore: ReturnType<typeof createPortfolioStore>,
      settingsStore: ReturnType<typeof createSettingsStore>,
      engineVersion = PROJECTION_ENGINE_VERSION,
    ) => {
      const executor = createBetterSqlite3Executor(dbPath);
      const repository = createSqliteReadModelRepository(executor);
      const queryClient = createTestQueryClient();
      const statusStore = createReadModelStatusStore();
      const runProjectionSpy = jest.fn(runNativePortfolioProjection);
      const coordinator = createProjectionCoordinator({
        repository,
        queryClient,
        portfolioStore,
        settingsStore,
        statusStore,
        runProjection: runProjectionSpy,
        engineVersion,
      });

      const closeSession = async (): Promise<void> => {
        coordinator.stop();
        queryClient.clear();
        await repository.close();
      };

      return {
        executor,
        repository,
        queryClient,
        statusStore,
        runProjectionSpy,
        coordinator,
        closeSession,
      };
    };

    afterEach(() => {
      while (tempDirs.length > 0) {
        const dir = tempDirs.pop();
        if (dir !== undefined) {
          rmSync(dir, { recursive: true, force: true });
        }
      }
    });

    it("reuses persisted projection with zero simulations when schema, simHash, engine version, and horizon window match", async () => {
      const dbPath = createTempDbPath();
      const portfolioStore = createTestPortfolioStore();
      const settingsStore = createSettingsStore({
        storage: createMemoryStorage(),
      });
      portfolioStore
        .getState()
        .addInstrument(
          createTermDeposit({ id: "dep-reopen", balance: 150_000 }),
        );

      const session1 = openFileSession(dbPath, portfolioStore, settingsStore);
      await session1.coordinator.start();
      expect(session1.runProjectionSpy).toHaveBeenCalledTimes(1);
      const summaryBefore = await session1.repository.queryPortfolioSummary();
      const instrumentsBefore =
        await session1.repository.queryPortfolioInstruments();
      const seriesBefore = await session1.repository.queryForecastSeries(18);
      await session1.closeSession();

      const session2 = openFileSession(dbPath, portfolioStore, settingsStore);
      try {
        await session2.coordinator.start();
        expect(session2.runProjectionSpy).not.toHaveBeenCalled();
        expect(session2.statusStore.getState().status).toBe("ready");
        expect(session2.statusStore.getState().metrics.cacheHitCount).toBe(1);

        expect(await session2.repository.queryPortfolioSummary()).toEqual(
          summaryBefore,
        );
        expect(await session2.repository.queryPortfolioInstruments()).toEqual(
          instrumentsBefore,
        );
        expect(await session2.repository.queryForecastSeries(18)).toEqual(
          seriesBefore,
        );
      } finally {
        await session2.closeSession();
      }
    });

    it("handles FX-only and horizon-only changes across file reopen without re-running simulation", async () => {
      const dbPath = createTempDbPath();
      const portfolioStore = createTestPortfolioStore();
      const settingsStore = createSettingsStore({
        storage: createMemoryStorage(),
      });
      portfolioStore
        .getState()
        .addInstrument(createTermDeposit({ id: "dep-fx", balance: 180_000 }));

      const session1 = openFileSession(dbPath, portfolioStore, settingsStore);
      await session1.coordinator.start();
      expect(session1.runProjectionSpy).toHaveBeenCalledTimes(1);
      await session1.closeSession();

      // change display currency, FX rate, and horizon while closed
      settingsStore.getState().setDisplayCurrency("USD");
      settingsStore.getState().setFxRate("USD", "RUB", 100);
      portfolioStore.getState().setHorizonMonths(36);

      const session2 = openFileSession(dbPath, portfolioStore, settingsStore);
      try {
        await session2.coordinator.start();
        expect(session2.runProjectionSpy).not.toHaveBeenCalled();
        expect(session2.statusStore.getState().metrics.cacheHitCount).toBe(1);

        const summary = await session2.repository.queryPortfolioSummary();
        expect(summary.displayCurrency).toBe("USD");
        expect(summary.totalActiveCapital).toBeCloseTo(180_000 / 100, 2);

        const series = await session2.repository.queryForecastSeries(36);
        expect(series.rows.length).toBe(36);
      } finally {
        await session2.closeSession();
      }
    });

    it("rebuilds on reopen when schema user_version or computed horizon window mismatches", async () => {
      const dbPath = createTempDbPath();
      const portfolioStore = createTestPortfolioStore();
      const settingsStore = createSettingsStore({
        storage: createMemoryStorage(),
      });
      portfolioStore
        .getState()
        .addInstrument(
          createTermDeposit({ id: "dep-schema", balance: 120_000 }),
        );

      // initial run populates file
      const session1 = openFileSession(dbPath, portfolioStore, settingsStore);
      await session1.coordinator.start();
      await session1.executor.exec("PRAGMA user_version = 999;");
      await session1.closeSession();

      // schema version mismatch -> rebuilds and simulates once
      const session2 = openFileSession(dbPath, portfolioStore, settingsStore);
      await session2.coordinator.start();
      expect(session2.runProjectionSpy).toHaveBeenCalledTimes(1);
      expect((await session2.executor.get("PRAGMA user_version"))?.[0]).toBe(
        READ_MODEL_SCHEMA_VERSION,
      );

      // tamper with persisted max_computed_months before closing
      await session2.executor.run(
        "UPDATE rm_meta SET max_computed_months = ? WHERE id = 1",
        [60],
      );
      await session2.closeSession();

      // horizon window mismatch -> rejects cache and simulates once
      const session3 = openFileSession(dbPath, portfolioStore, settingsStore);
      try {
        await session3.coordinator.start();
        expect(session3.runProjectionSpy).toHaveBeenCalledTimes(1);
        expect((await session3.repository.getMeta())?.maxComputedMonths).toBe(
          READ_MODEL_HORIZON_MONTHS,
        );
      } finally {
        await session3.closeSession();
      }
    });

    it("recomputes on reopen when simulation inputs change", async () => {
      const dbPath = createTempDbPath();
      const portfolioStore = createTestPortfolioStore();
      const settingsStore = createSettingsStore({
        storage: createMemoryStorage(),
      });
      portfolioStore
        .getState()
        .addInstrument(createTermDeposit({ id: "dep-sim", balance: 100_000 }));

      const session1 = openFileSession(dbPath, portfolioStore, settingsStore);
      await session1.coordinator.start();
      expect(session1.runProjectionSpy).toHaveBeenCalledTimes(1);
      await session1.closeSession();

      // mutate instrument balance while closed
      portfolioStore
        .getState()
        .updateInstrument(
          createTermDeposit({ id: "dep-sim", balance: 325_000 }),
        );

      const session2 = openFileSession(dbPath, portfolioStore, settingsStore);
      try {
        await session2.coordinator.start();
        expect(session2.runProjectionSpy).toHaveBeenCalledTimes(1);
        expect(session2.statusStore.getState().metrics.cacheHitCount).toBe(0);

        const instruments =
          await session2.repository.queryPortfolioInstruments();
        expect(instruments.rows[0]?.openingBalanceNative).toBe(325_000);
      } finally {
        await session2.closeSession();
      }
    });
  });

  describe("scoped readiness, draft publication, and targeted invalidation", () => {
    it("publishes draft revision and clears statuses on baseline save without re-running simulation or invalidating summary/overview", async () => {
      const harness = setupHarness();
      const coordinator = harness.createCoordinator();
      harness.portfolioStore
        .getState()
        .addInstrument(createTermDeposit({ id: "dep-1", balance: 100_000 }));
      await coordinator.start();

      expect(harness.runProjectionSpy).toHaveBeenCalledTimes(1);
      expect(harness.statusStore.getState().gates).toEqual({
        draft: { kind: "ready", error: null },
        fx: { kind: "ready", error: null },
        forecast: { kind: "ready", error: null },
      });

      const beforeMeta = await harness.repository.getDraftMeta();
      expect(beforeMeta?.isDirty).toBe(true);
      expect(beforeMeta?.draftRevision).toBe(
        harness.portfolioStore.getState().draftRevision,
      );

      // prime cached queries to verify targeted invalidation
      await harness.queryClient.fetchQuery({
        queryKey: rmKeys.draft.meta(0),
        queryFn: () => harness.repository.getDraftMeta(),
      });
      await harness.queryClient.fetchQuery({
        queryKey: rmKeys.fx.portfolioSummary(0),
        queryFn: () => harness.repository.queryPortfolioSummary(),
      });
      await harness.queryClient.fetchQuery({
        queryKey: rmKeys.fx.portfolioInstruments(undefined, 0),
        queryFn: () => harness.repository.queryPortfolioInstruments(),
      });
      await harness.queryClient.fetchQuery({
        queryKey: rmKeys.fx.overview("en", 0),
        queryFn: () => harness.repository.queryForecastSeries(18),
      });

      harness.portfolioStore.getState().saveDraftAsBaseline();
      await coordinator.waitForIdle();

      expect(harness.runProjectionSpy).toHaveBeenCalledTimes(1);
      const afterMeta = await harness.repository.getDraftMeta();
      expect(afterMeta?.isDirty).toBe(false);
      expect(afterMeta?.simHash).toBe(beforeMeta?.simHash);
      expect(afterMeta?.draftRevision).toBe(
        harness.portfolioStore.getState().draftRevision,
      );

      expect(
        harness.queryClient.getQueryState(rmKeys.draft.meta(0))?.isInvalidated,
      ).toBe(true);
      expect(
        harness.queryClient.getQueryState(
          rmKeys.fx.portfolioInstruments(undefined, 0),
        )?.isInvalidated,
      ).toBe(true);
      expect(
        harness.queryClient.getQueryState(rmKeys.fx.portfolioSummary(0))
          ?.isInvalidated,
      ).toBe(false);
      expect(
        harness.queryClient.getQueryState(rmKeys.fx.overview("en", 0))
          ?.isInvalidated,
      ).toBe(false);
    });

    it("keeps draft and fx scopes ready when forecast materialization fails and recovers via retryScope", async () => {
      const harness = setupHarness();
      const coordinator = harness.createCoordinator();
      let shouldFailForecast = true;
      harness.runProjectionSpy.mockImplementation((input) => {
        if (shouldFailForecast) {
          throw new Error("forecast boom");
        }
        return runNativePortfolioProjection(input);
      });

      harness.portfolioStore
        .getState()
        .addInstrument(createTermDeposit({ id: "dep-err", balance: 50_000 }));
      await coordinator.start();

      expect(harness.statusStore.getState().gates.draft.kind).toBe("ready");
      expect(harness.statusStore.getState().gates.fx.kind).toBe("ready");
      expect(harness.statusStore.getState().gates.forecast.kind).toBe("error");
      expect(harness.statusStore.getState().gates.forecast.error?.message).toBe(
        "forecast boom",
      );

      // draft and fx remain writable/readable independently of forecast failure
      harness.portfolioStore.getState().setHorizonMonths(36);
      await coordinator.waitForIdle();
      expect((await harness.repository.getDraftMeta())?.horizonMonths).toBe(36);
      expect(harness.statusStore.getState().gates.draft.kind).toBe("ready");
      expect(harness.statusStore.getState().gates.forecast.kind).toBe("error");

      shouldFailForecast = false;
      await coordinator.retryScope("forecast");
      await coordinator.waitForIdle();

      expect(harness.statusStore.getState().gates.forecast.kind).toBe("ready");
      expect(harness.statusStore.getState().status).toBe("ready");
    });

    it("ignores non-recoverable cancellation and RangeError in recoverFromCorruption", async () => {
      const harness = setupHarness();
      const coordinator = harness.createCoordinator();
      await coordinator.start();
      const recreateSpy = jest.spyOn(harness.repository, "recreate");

      await coordinator.recoverFromCorruption(
        new RangeError("invalid query parameter"),
      );
      const abortErr = new Error("Aborted");
      abortErr.name = "AbortError";
      await coordinator.recoverFromCorruption(abortErr);

      expect(recreateSpy).not.toHaveBeenCalled();
      expect(harness.statusStore.getState().metrics.recoveryCount).toBe(0);
    });
  });
});
