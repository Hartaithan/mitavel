import { eq } from "drizzle-orm";

import { createDrizzleDb } from "@/database/client";
import { createBetterSqlite3Executor } from "@/database/executor/better-sqlite3";
import {
  ensureReadModelSchema,
  READ_MODEL_SCHEMA_VERSION,
} from "@/database/lifecycle";
import type { SqlExecutor } from "@/database/models/sql-executor";
import {
  fxMeta,
  fxRates,
  rmInstrumentMetrics,
  rmMaturityEvents,
  rmMeta,
  rmMonthlySeries,
} from "@/database/schema/tables";

describe("read model SQLite lifecycle", () => {
  const executors: SqlExecutor[] = [];

  const openMemoryExecutor = (): SqlExecutor => {
    const executor = createBetterSqlite3Executor(":memory:");
    executors.push(executor);
    return executor;
  };

  afterEach(async () => {
    while (executors.length > 0) {
      const executor = executors.pop();
      if (executor) await executor.close();
    }
  });

  it("enables PRAGMA foreign_keys on open", async () => {
    const executor = openMemoryExecutor();
    const row = await executor.get("PRAGMA foreign_keys");
    expect(row).toEqual([1]);
  });

  it("creates all 6 tables on fresh DB and skips rebuild when version matches", async () => {
    const executor = openMemoryExecutor();

    const firstInit = await ensureReadModelSchema(executor);
    expect(firstInit).toEqual({ needsRebuild: true });

    const versionRow = await executor.get("PRAGMA user_version");
    expect(versionRow).toEqual([READ_MODEL_SCHEMA_VERSION]);

    const tableRows = await executor.all(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
    );
    expect(tableRows.map((row) => row[0])).toEqual([
      "fx_meta",
      "fx_rates",
      "rm_instrument_metrics",
      "rm_maturity_events",
      "rm_meta",
      "rm_monthly_series",
    ]);

    const db = createDrizzleDb(executor);
    await db.insert(fxRates).values({
      currency: "USD",
      toDisplayMultiplier: 1,
    });
    await db.insert(fxMeta).values({
      id: 1,
      displayCurrency: "USD",
    });

    const secondInit = await ensureReadModelSchema(executor);
    expect(secondInit).toEqual({ needsRebuild: false });

    const savedMeta = await db.select().from(fxMeta);
    expect(savedMeta).toEqual([{ id: 1, displayCurrency: "USD" }]);
  });

  it("drops FK-linked tables cleanly on schema version mismatch and rebuilds", async () => {
    const executor = openMemoryExecutor();
    await ensureReadModelSchema(executor);

    const db = createDrizzleDb(executor);
    await db.insert(fxRates).values({
      currency: "USD",
      toDisplayMultiplier: 1,
    });
    await db.insert(fxMeta).values({
      id: 1,
      displayCurrency: "USD",
    });
    await db.insert(rmMeta).values({
      id: 1,
      engineVersion: 1,
      simHash: "abc123",
      maxComputedMonths: 120,
      anchorDate: "2026-10-01",
      updatedAt: 1_700_000_000_000,
    });
    await db.insert(rmInstrumentMetrics).values({
      instrumentId: "inst-1",
      name: "USD Deposit",
      nameLower: "usd deposit",
      searchTextLower: "usd deposit usd",
      kind: "term_deposit",
      status: "active",
      statusRank: 0,
      currency: "USD",
      annualRate: 0.05,
      openingBalanceNative: 1000,
      monthlyYieldNative: 4.17,
      sparklinePointsJson: [1000, 1004.17, 1008.35],
      sparklineTrend: "positive",
      maturityDate: "2027-10-01",
      startDate: "2026-10-01",
    });
    await db.insert(rmMonthlySeries).values({
      monthIndex: 0,
      monthKey: "2026-10",
      currency: "USD",
      activeBalance: 1000,
      idleCapital: 0,
      investedCapital: 1000,
      netContributions: 1000,
      paidInterest: 0,
      accruedInterest: 0,
      monthlyRunRate: 4.17,
      weightedRate: 0.05,
    });
    await db.insert(rmMaturityEvents).values({
      id: 1,
      date: "2027-10-01",
      monthIndex: 12,
      instrumentId: "inst-1",
      instrumentName: "USD Deposit",
      currency: "USD",
      actionKind: "withdraw",
      principalNative: 1000,
      monthlyIncomeDeltaNative: -4.17,
      targetInstrumentId: null,
    });

    await executor.exec("PRAGMA user_version = 999;");

    const rebuildInit = await ensureReadModelSchema(executor);
    expect(rebuildInit).toEqual({ needsRebuild: true });

    const versionRow = await executor.get("PRAGMA user_version");
    expect(versionRow).toEqual([READ_MODEL_SCHEMA_VERSION]);

    expect(await db.select().from(fxRates)).toEqual([]);
    expect(await db.select().from(rmInstrumentMetrics)).toEqual([]);
    expect(await db.select().from(rmMonthlySeries)).toEqual([]);
    expect(await db.select().from(rmMaturityEvents)).toEqual([]);
  });

  it("enforces foreign key constraint on rm_instrument_metrics", async () => {
    const executor = openMemoryExecutor();
    await ensureReadModelSchema(executor);

    const db = createDrizzleDb(executor);
    let caughtError: unknown;
    try {
      await db.insert(rmInstrumentMetrics).values({
        instrumentId: "inst-missing-fx",
        name: "RUB Deposit",
        nameLower: "rub deposit",
        searchTextLower: "rub deposit rub",
        kind: "term_deposit",
        status: "active",
        statusRank: 0,
        currency: "RUB",
        annualRate: 0.14,
        openingBalanceNative: 500,
        monthlyYieldNative: 5.83,
        sparklinePointsJson: [500],
        sparklineTrend: "nominal",
        maturityDate: "2027-10-01",
        startDate: "2026-10-01",
      });
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(Error);
    interface ErrorWithCause {
      readonly cause?: Error;
    }
    expect((caughtError as ErrorWithCause).cause?.message).toMatch(
      /FOREIGN KEY constraint failed/i,
    );
  });

  it("round-trips JSON columns via Drizzle and rolls back failed transactions", async () => {
    const executor = openMemoryExecutor();
    await ensureReadModelSchema(executor);

    const db = createDrizzleDb(executor);
    await db.insert(fxRates).values({
      currency: "USD",
      toDisplayMultiplier: 1,
    });

    const points = [100, 105.5, 111.25];
    await db.insert(rmInstrumentMetrics).values({
      instrumentId: "inst-json",
      name: "Savings",
      nameLower: "savings",
      searchTextLower: "savings usd",
      kind: "savings_account",
      status: "active",
      statusRank: 0,
      currency: "USD",
      annualRate: 0.04,
      openingBalanceNative: 100,
      monthlyYieldNative: 0.33,
      sparklinePointsJson: points,
      sparklineTrend: "positive",
      maturityDate: null,
      startDate: "2026-01-01",
    });

    const rows = await db
      .select()
      .from(rmInstrumentMetrics)
      .where(eq(rmInstrumentMetrics.instrumentId, "inst-json"));
    expect(rows).toHaveLength(1);
    expect(rows[0].sparklinePointsJson).toEqual(points);
    expect(rows[0].maturityDate).toBeNull();

    await expect(
      executor.withExclusiveTransactionAsync(async (txn) => {
        const txDb = createDrizzleDb(txn);
        await txDb.insert(fxRates).values({
          currency: "RUB",
          toDisplayMultiplier: 0.011,
        });
        throw new Error("abort transaction");
      }),
    ).rejects.toThrow("abort transaction");

    const ratesAfterRollback = await db.select().from(fxRates);
    expect(ratesAfterRollback).toEqual([
      { currency: "USD", toDisplayMultiplier: 1 },
    ]);
  });
});
