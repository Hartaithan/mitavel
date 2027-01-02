import { eq } from "drizzle-orm";

import { DEFAULT_FX_RATES } from "@/constants/currencies";
import { createBetterSqlite3Executor } from "@/database/executor/better-sqlite3";
import { ensureReadModelSchema } from "@/database/lifecycle";
import type { SqlExecutor } from "@/database/models/sql-executor";
import { createSqliteReadModelRepository } from "@/database/repository";
import { fxMeta, fxRates } from "@/database/schema/tables";

const createDeferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

describe("single-transaction composite reads", () => {
  const executors: SqlExecutor[] = [];

  const setupRepository = async () => {
    const executor = createBetterSqlite3Executor(":memory:");
    executors.push(executor);
    await ensureReadModelSchema(executor);
    const repository = createSqliteReadModelRepository(executor);
    await repository.upsertFxRates({
      fxRevision: 1,
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });
    return { executor, repository };
  };

  afterEach(async () => {
    while (executors.length > 0) {
      const executor = executors.pop();
      if (executor) await executor.close();
    }
  });

  it("maintains snapshot consistency across interleaved FX rate changes with unchanged displayCurrency", async () => {
    const { repository } = await setupRepository();
    const readStarted = createDeferred<void>();
    const releaseRead = createDeferred<void>();

    const compositeReadPromise = repository.withReadTransaction(
      async (txDb) => {
        const [meta] = await txDb.select().from(fxMeta).where(eq(fxMeta.id, 1));
        readStarted.resolve();
        await releaseRead.promise;
        const [usdRow] = await txDb
          .select()
          .from(fxRates)
          .where(eq(fxRates.currency, "USD"));
        return {
          fxRevision: meta.fxRevision,
          displayCurrency: meta.displayCurrency,
          usdMultiplier: usdRow.toDisplayMultiplier,
        };
      },
    );

    await readStarted.promise;

    // enqueue FX write with unchanged displayCurrency ("RUB") but updated rate (90 -> 105)
    const writePromise = repository.upsertFxRates({
      fxRevision: 2,
      displayCurrency: "RUB",
      fxRates: {
        baseCurrency: "USD",
        rates: { USD: 1, RUB: 105 },
      },
    });

    releaseRead.resolve();

    const beforeCommitSnapshot = await compositeReadPromise;
    await writePromise;

    const afterCommitSnapshot = await repository.withReadTransaction(
      async (txDb) => {
        const [meta] = await txDb.select().from(fxMeta).where(eq(fxMeta.id, 1));
        const [usdRow] = await txDb
          .select()
          .from(fxRates)
          .where(eq(fxRates.currency, "USD"));
        return {
          fxRevision: meta.fxRevision,
          displayCurrency: meta.displayCurrency,
          usdMultiplier: usdRow.toDisplayMultiplier,
        };
      },
    );

    // first read saw consistent rev 1 (90); second read saw consistent rev 2 (105); never mixed
    expect(beforeCommitSnapshot).toEqual({
      fxRevision: 1,
      displayCurrency: "RUB",
      usdMultiplier: 90,
    });
    expect(afterCommitSnapshot).toEqual({
      fxRevision: 2,
      displayCurrency: "RUB",
      usdMultiplier: 105,
    });
  });

  it("rejects nested transactions inside an active transaction", async () => {
    const { executor } = await setupRepository();

    await expect(
      executor.withExclusiveTransactionAsync(async (txn) => {
        expect("withExclusiveTransactionAsync" in txn).toBe(false);
        await txn.exec("BEGIN IMMEDIATE;");
      }),
    ).rejects.toThrow();

    // executor remains healthy after rejected nested transaction
    const row = await executor.get("SELECT 1");
    expect(row).toEqual([1]);
  });

  it("handles caller cancellation cleanly without breaking subsequent reads or writes", async () => {
    const { repository } = await setupRepository();
    const controller = new AbortController();

    const cancelledRead = repository.withReadTransaction(async (txDb) => {
      await txDb.select().from(fxMeta);
      controller.abort();
      if (controller.signal.aborted) {
        throw new Error("AbortError");
      }
      return true;
    });

    await expect(cancelledRead).rejects.toThrow("AbortError");

    // subsequent composite read succeeds normally
    const meta = await repository.withReadTransaction(async (txDb) => {
      const rows = await txDb.select().from(fxMeta);
      return rows[0];
    });
    expect(meta?.fxRevision).toBe(1);
  });
});
