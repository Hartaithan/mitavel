import { openDatabaseAsync } from "expo-sqlite";

import {
  DEFAULT_READ_MODEL_DB_NAME,
  openExpoSqliteExecutor,
} from "@/database/executor/expo-sqlite";

jest.mock("expo-sqlite", () => ({
  openDatabaseAsync: jest.fn(),
}));

interface MockStatement {
  readonly executeAsync: jest.Mock;
  readonly executeForRawResultAsync: jest.Mock;
  readonly finalizeAsync: jest.Mock;
}

interface MockDatabase {
  readonly execAsync: jest.Mock;
  readonly prepareAsync: jest.Mock;
  readonly withTransactionAsync: jest.Mock;
  readonly withExclusiveTransactionAsync: jest.Mock;
  readonly closeAsync: jest.Mock;
}

const createDeferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const createMockStatement = (): MockStatement => ({
  executeAsync: jest.fn(async () => ({ changes: 1, lastInsertRowId: 1 })),
  executeForRawResultAsync: jest.fn(async () => ({
    getFirstAsync: async () => null,
    getAllAsync: async () => [],
  })),
  finalizeAsync: jest.fn(async () => undefined),
});

const createMockDatabase = (): MockDatabase => ({
  execAsync: jest.fn(async () => undefined),
  prepareAsync: jest.fn(async () => createMockStatement()),
  withTransactionAsync: jest.fn(async (task: () => Promise<void>) => {
    await task();
  }),
  withExclusiveTransactionAsync: jest.fn(),
  closeAsync: jest.fn(async () => undefined),
});

describe("openExpoSqliteExecutor", () => {
  const mockedOpenDatabaseAsync = openDatabaseAsync as jest.Mock;

  it("opens the versioned v2 database isolated from v1 and executes PRAGMA foreign_keys = ON", async () => {
    const mockDb = createMockDatabase();
    mockedOpenDatabaseAsync.mockResolvedValueOnce(mockDb);

    await openExpoSqliteExecutor();

    expect(DEFAULT_READ_MODEL_DB_NAME).toBe("mitavel-read-model-v2.db");
    expect(DEFAULT_READ_MODEL_DB_NAME).not.toBe("mitavel-read-model.db");
    expect(mockedOpenDatabaseAsync).toHaveBeenCalledWith(
      "mitavel-read-model-v2.db",
    );
    expect(mockDb.execAsync).toHaveBeenCalledWith("PRAGMA foreign_keys = ON;");
  });

  it("finalizes prepared statement even when executeForRawResultAsync throws", async () => {
    const mockDb = createMockDatabase();
    const failingStmt = createMockStatement();
    failingStmt.executeForRawResultAsync.mockRejectedValueOnce(
      new Error("raw query failed"),
    );
    mockDb.prepareAsync.mockResolvedValueOnce(failingStmt);
    mockedOpenDatabaseAsync.mockResolvedValueOnce(mockDb);

    const executor = await openExpoSqliteExecutor({ databaseName: "test.db" });

    await expect(executor.all("SELECT 1")).rejects.toThrow("raw query failed");
    expect(failingStmt.finalizeAsync).toHaveBeenCalledTimes(1);

    const failingGetStmt = createMockStatement();
    failingGetStmt.executeForRawResultAsync.mockRejectedValueOnce(
      new Error("get query failed"),
    );
    mockDb.prepareAsync.mockResolvedValueOnce(failingGetStmt);

    await expect(executor.get("SELECT 1")).rejects.toThrow("get query failed");
    expect(failingGetStmt.finalizeAsync).toHaveBeenCalledTimes(1);
  });

  it("serializes concurrent operations via PromiseMutex and uses db.withTransactionAsync", async () => {
    const mockDb = createMockDatabase();
    const events: string[] = [];
    const firstGate = createDeferred<void>();

    mockDb.withTransactionAsync.mockImplementationOnce(
      async (task: () => Promise<void>) => {
        events.push("txn:start");
        await firstGate.promise;
        await task();
        events.push("txn:end");
      },
    );
    mockDb.execAsync.mockImplementation(async (sql: string) => {
      if (sql !== "PRAGMA foreign_keys = ON;") {
        events.push(`exec:${sql}`);
      }
    });
    mockedOpenDatabaseAsync.mockResolvedValueOnce(mockDb);

    const executor = await openExpoSqliteExecutor();

    const txnPromise = executor.withExclusiveTransactionAsync(async (txn) => {
      await txn.exec("inside");
      return "done";
    });
    const concurrentExecPromise = executor.exec("outside");

    await Promise.resolve();
    expect(events).toEqual(["txn:start"]);

    firstGate.resolve();
    const txnResult = await txnPromise;
    await concurrentExecPromise;

    expect(txnResult).toBe("done");
    expect(events).toEqual([
      "txn:start",
      "exec:inside",
      "txn:end",
      "exec:outside",
    ]);
    expect(mockDb.withExclusiveTransactionAsync).not.toHaveBeenCalled();
  });

  it("passes a transaction-scoped executor without close or nested transaction support", async () => {
    const mockDb = createMockDatabase();
    mockedOpenDatabaseAsync.mockResolvedValueOnce(mockDb);

    const executor = await openExpoSqliteExecutor();

    await executor.withExclusiveTransactionAsync(async (txn) => {
      expect(typeof txn.run).toBe("function");
      expect(typeof txn.get).toBe("function");
      expect(typeof txn.all).toBe("function");
      expect(typeof txn.exec).toBe("function");
      expect("close" in txn).toBe(false);
      expect("withExclusiveTransactionAsync" in txn).toBe(false);
    });
  });
});
