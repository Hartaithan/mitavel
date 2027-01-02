import { openSqlJsExecutor } from "@/database/executor/sql-js.web";
import {
  createIndexedDbSnapshotCache,
  WEB_SNAPSHOT_KEY,
} from "@/database/executor/web-snapshot-cache.web";
import { READ_MODEL_SCHEMA_VERSION } from "@/database/lifecycle";
import type {
  SqlExecutor,
  WebSnapshotCache,
} from "@/database/models/sql-executor";
import { createSqliteReadModelRepository } from "@/database/repository";
import { runNativePortfolioProjection } from "@/features/projection-engine/engine/portfolio-projection";
import { createProjectionCoordinator } from "@/features/read-model/coordinator/projection-coordinator";
import { createAppQueryClient } from "@/features/read-model/coordinator/query-client";
import { createReadModelStatusStore } from "@/features/read-model/store/status-store";
import { createPortfolioStore } from "@/store/portfolio";
import { createSettingsStore } from "@/store/settings";
import { createMemoryStorage } from "@/store/storage/sync-storage-core";
import { createTermDeposit } from "../../../tests/fixtures/instruments";

interface MemorySnapshotCacheControl {
  readonly cache: WebSnapshotCache;
  readonly getBytes: () => Uint8Array | null;
  readonly setBytes: (bytes: Uint8Array | null) => void;
  readonly saveSpy: jest.Mock;
  readonly loadSpy: jest.Mock;
  readonly clearSpy: jest.Mock;
}

const createMemorySnapshotCache = (): MemorySnapshotCacheControl => {
  let stored: Uint8Array | null = null;
  const loadSpy = jest.fn(async () => stored);
  const saveSpy = jest.fn(async (bytes: Uint8Array) => {
    stored = new Uint8Array(bytes);
    return true;
  });
  const clearSpy = jest.fn(async () => {
    stored = null;
  });
  return {
    cache: {
      load: loadSpy,
      save: saveSpy,
      clear: clearSpy,
    },
    getBytes: () => stored,
    setBytes: (bytes) => {
      stored = bytes;
    },
    saveSpy,
    loadSpy,
    clearSpy,
  };
};

const createFakeIndexedDbFactory = (
  mode: "ok" | "open_error" | "blocked" | "quota_abort",
): IDBFactory => {
  const store = new Map<string, unknown>();
  return {
    open: () => {
      const request = {} as IDBOpenDBRequest;
      queueMicrotask(() => {
        if (mode === "open_error") {
          request.onerror?.(new Event("error"));
          return;
        }
        if (mode === "blocked") {
          request.onblocked?.(new Event("blocked") as IDBVersionChangeEvent);
          return;
        }
        const fakeDb = {
          objectStoreNames: { contains: () => true },
          createObjectStore: jest.fn(),
          close: jest.fn(),
          transaction: (_storeName: string, txMode: IDBTransactionMode) => {
            const tx = {
              oncomplete: null as ((ev: Event) => void) | null,
              onabort: null as ((ev: Event) => void) | null,
              onerror: null as ((ev: Event) => void) | null,
              objectStore: () => ({
                get: (key: string) => {
                  const req = {} as IDBRequest;
                  queueMicrotask(() => {
                    Object.defineProperty(req, "result", {
                      value: store.get(key),
                      configurable: true,
                    });
                    req.onsuccess?.(new Event("success"));
                  });
                  return req;
                },
                put: (val: unknown, key: string) => {
                  queueMicrotask(() => {
                    if (mode === "quota_abort" && txMode === "readwrite") {
                      tx.onabort?.(new Event("abort"));
                      return;
                    }
                    store.set(key, val);
                    tx.oncomplete?.(new Event("complete"));
                  });
                  return {} as IDBRequest;
                },
                delete: (key: string) => {
                  queueMicrotask(() => {
                    store.delete(key);
                    tx.oncomplete?.(new Event("complete"));
                  });
                  return {} as IDBRequest;
                },
              }),
            };
            return tx as unknown as IDBTransaction;
          },
        } as unknown as IDBDatabase;
        Object.defineProperty(request, "result", {
          value: fakeDb,
          configurable: true,
        });
        request.onsuccess?.(new Event("success"));
      });
      return request;
    },
  } as unknown as IDBFactory;
};

describe("Web IndexedDB snapshot cache adapter", () => {
  it("uses schema-versioned key and round-trips Uint8Array bytes", async () => {
    expect(WEB_SNAPSHOT_KEY).toBe(`read-model-v${READ_MODEL_SCHEMA_VERSION}`);
    const cache = createIndexedDbSnapshotCache({
      indexedDb: createFakeIndexedDbFactory("ok"),
    });

    expect(await cache.load()).toBeNull();
    const payload = new Uint8Array([1, 2, 3, 4]);
    expect(await cache.save(payload)).toBe(true);
    expect(await cache.load()).toEqual(payload);
    await cache.clear();
    expect(await cache.load()).toBeNull();
  });

  it("degrades safely on missing IndexedDB, open failure, blocked upgrade, and quota abort", async () => {
    const payload = new Uint8Array([7, 8, 9]);

    const missingCache = createIndexedDbSnapshotCache({ indexedDb: null });
    expect(await missingCache.load()).toBeNull();
    expect(await missingCache.save(payload)).toBe(false);
    await expect(missingCache.clear()).resolves.toBeUndefined();

    const openErrCache = createIndexedDbSnapshotCache({
      indexedDb: createFakeIndexedDbFactory("open_error"),
    });
    expect(await openErrCache.load()).toBeNull();
    expect(await openErrCache.save(payload)).toBe(false);

    const blockedCache = createIndexedDbSnapshotCache({
      indexedDb: createFakeIndexedDbFactory("blocked"),
    });
    expect(await blockedCache.load()).toBeNull();
    expect(await blockedCache.save(payload)).toBe(false);

    const quotaCache = createIndexedDbSnapshotCache({
      indexedDb: createFakeIndexedDbFactory("quota_abort"),
    });
    expect(await quotaCache.save(payload)).toBe(false);
  });
});

describe("sql.js Web executor snapshot persistence and coordinator integration", () => {
  const executors: SqlExecutor[] = [];

  afterEach(async () => {
    while (executors.length > 0) {
      const executor = executors.pop();
      if (executor) await executor.close();
    }
  });

  it("exports outside SQLite lock, avoids resurrecting reset state, and rejects corrupted bytes safely", async () => {
    let releaseSave!: () => void;
    const saveStarted = new Promise<void>((resolve) => {
      releaseSave = resolve;
    });
    let continueSave!: () => void;
    const saveGate = new Promise<void>((resolve) => {
      continueSave = resolve;
    });

    const control = createMemorySnapshotCache();
    const slowCache: WebSnapshotCache = {
      load: control.cache.load,
      clear: control.cache.clear,
      save: async (bytes) => {
        releaseSave();
        await saveGate;
        return control.cache.save(bytes);
      },
    };

    const executor = await openSqlJsExecutor({ snapshotCache: slowCache });
    executors.push(executor);

    const persistPromise = executor.persistSnapshot?.();
    await saveStarted;

    // SQLite lock is free while IndexedDB save is still in flight
    const row = await executor.get("SELECT 42");
    expect(row).toEqual([42]);

    // clearing while a save is in flight prevents stale bytes from resurrecting state
    const clearPromise = executor.clearPersistedSnapshot?.();
    continueSave();
    await Promise.all([persistPromise, clearPromise]);
    expect(control.getBytes()).toBeNull();

    // corrupted snapshot bytes are discarded and fall back to fresh DB
    control.setBytes(new Uint8Array([0, 1, 2, 3, 255, 254]));
    const recovered = await openSqlJsExecutor({ snapshotCache: control.cache });
    executors.push(recovered);
    expect(await recovered.get("SELECT 1")).toEqual([1]);
    expect(control.clearSpy).toHaveBeenCalled();
  });

  it("reuses Web snapshot across reload with zero simulations/exports on cache hit and reconciles FX/status/horizon", async () => {
    const control = createMemorySnapshotCache();
    const portfolioStore = createPortfolioStore({
      storage: createMemoryStorage(),
      now: () => "2026-10-01",
    });
    const settingsStore = createSettingsStore({
      storage: createMemoryStorage(),
    });
    portfolioStore
      .getState()
      .addInstrument(createTermDeposit({ id: "dep-web", balance: 120_000 }));

    // Session 1: cold start materializes projection and exports snapshot once
    const exec1 = await openSqlJsExecutor({ snapshotCache: control.cache });
    executors.push(exec1);
    const repo1 = createSqliteReadModelRepository(exec1);
    const queryClient1 = createAppQueryClient();
    const status1 = createReadModelStatusStore();
    const simSpy1 = jest.fn(runNativePortfolioProjection);
    const coord1 = createProjectionCoordinator({
      repository: repo1,
      queryClient: queryClient1,
      portfolioStore,
      settingsStore,
      statusStore: status1,
      runProjection: simSpy1,
    });

    await coord1.start();
    expect(simSpy1).toHaveBeenCalledTimes(1);
    expect(control.saveSpy).toHaveBeenCalledTimes(1);
    expect(control.getBytes()).toBeInstanceOf(Uint8Array);
    coord1.stop();
    queryClient1.clear();
    await repo1.close();

    // Session 2: reload with unchanged inputs -> cache hit, 0 simulations, 0 new exports
    control.saveSpy.mockClear();
    const exec2 = await openSqlJsExecutor({ snapshotCache: control.cache });
    executors.push(exec2);
    const repo2 = createSqliteReadModelRepository(exec2);
    const queryClient2 = createAppQueryClient();
    const status2 = createReadModelStatusStore();
    const simSpy2 = jest.fn(runNativePortfolioProjection);
    const coord2 = createProjectionCoordinator({
      repository: repo2,
      queryClient: queryClient2,
      portfolioStore,
      settingsStore,
      statusStore: status2,
      runProjection: simSpy2,
    });

    await coord2.start();
    expect(simSpy2).not.toHaveBeenCalled();
    expect(control.saveSpy).not.toHaveBeenCalled();
    expect(status2.getState().metrics.cacheHitCount).toBe(1);
    coord2.stop();
    queryClient2.clear();
    await repo2.close();

    // Session 3: FX + horizon + baseline save changed before reload -> reconciled with 0 simulations and 0 exports
    portfolioStore.getState().setHorizonMonths(36);
    portfolioStore.getState().saveDraftAsBaseline();
    settingsStore.getState().setDisplayCurrency("USD");

    const exec3 = await openSqlJsExecutor({ snapshotCache: control.cache });
    executors.push(exec3);
    const repo3 = createSqliteReadModelRepository(exec3);
    const queryClient3 = createAppQueryClient();
    const status3 = createReadModelStatusStore();
    const simSpy3 = jest.fn(runNativePortfolioProjection);
    const coord3 = createProjectionCoordinator({
      repository: repo3,
      queryClient: queryClient3,
      portfolioStore,
      settingsStore,
      statusStore: status3,
      runProjection: simSpy3,
    });

    await coord3.start();
    expect(simSpy3).not.toHaveBeenCalled();
    expect(control.saveSpy).not.toHaveBeenCalled();
    const draftMeta3 = await repo3.getDraftMeta();
    expect(draftMeta3?.horizonMonths).toBe(36);
    expect(draftMeta3?.isDirty).toBe(false);
    const summary3 = await repo3.queryPortfolioSummary();
    expect(summary3.displayCurrency).toBe("USD");

    // Resetting portfolio clears cached snapshot so next reload never resurrects old instruments
    portfolioStore.getState().resetPortfolio();
    await coord3.waitForIdle();
    expect(control.clearSpy).toHaveBeenCalled();
    coord3.stop();
    queryClient3.clear();
    await repo3.close();
  });
});
