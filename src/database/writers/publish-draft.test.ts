import { asc } from "drizzle-orm";

import { DEFAULT_FX_RATES } from "@/constants/currencies";
import { createDrizzleDb } from "@/database/client";
import { createBetterSqlite3Executor } from "@/database/executor/better-sqlite3";
import { ensureReadModelSchema } from "@/database/lifecycle";
import type { SqlExecutor } from "@/database/models/sql-executor";
import { createSqliteReadModelRepository } from "@/database/repository";
import {
  rmCashFlowRules,
  rmDraftInstruments,
  rmDraftMeta,
} from "@/database/schema/tables";
import { getInsertChunkSize } from "@/database/writers/chunk-insert";
import {
  buildDraftRows,
  publishDraft,
  updateDraftMetaAndStatuses,
} from "@/database/writers/publish-draft";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../tests/fixtures/instruments";

describe("publishDraft and updateDraftMetaAndStatuses", () => {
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
    return { executor, repository, db: createDrizzleDb(executor) };
  };

  afterEach(async () => {
    while (executors.length > 0) {
      const executor = executors.pop();
      if (executor) await executor.close();
    }
  });

  it("publishes draft meta, preserves source order, draft statuses, rollover_source_id (last wins), and orphaned rules", async () => {
    const { repository, db } = await setupRepository();

    const sourceA = createTermDeposit({
      id: "dep-src-a",
      name: "Source A",
      currency: "RUB",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-12-01",
      maturityAction: {
        kind: "rollover",
        targetInstrumentId: "dep-planned",
      },
    });
    const sourceB = createTermDeposit({
      id: "dep-src-b",
      name: "Source B",
      currency: "RUB",
      startDate: "2026-02-01",
      balanceAnchorDate: "2026-02-01",
      maturityDate: "2026-12-01",
      maturityAction: {
        kind: "rollover",
        targetInstrumentId: "dep-planned",
      },
    });
    const sourceCurrencyMismatch = createTermDeposit({
      id: "dep-src-usd",
      name: "Source USD",
      currency: "USD",
      startDate: "2026-02-01",
      balanceAnchorDate: "2026-02-01",
      maturityDate: "2026-12-01",
      maturityAction: {
        kind: "rollover",
        targetInstrumentId: "dep-planned",
      },
    });
    const plannedTarget = createTermDeposit({
      id: "dep-planned",
      name: "Planned Rollover",
      currency: "RUB",
      startDate: "2026-12-01",
      balanceAnchorDate: "2026-12-01",
      maturityDate: "2027-12-01",
      capabilities: {
        replenishable: false,
        partialWithdrawalAllowed: false,
      },
    });
    const maturedDeposit = createTermDeposit({
      id: "dep-matured",
      name: "Already Matured",
      currency: "RUB",
      startDate: "2025-01-01",
      balanceAnchorDate: "2025-01-01",
      maturityDate: "2026-05-01",
      capabilities: {
        replenishable: true,
        partialWithdrawalAllowed: true,
      },
    });
    const savings = createSavingsAccount({
      id: "sav-1",
      name: "Main Savings",
      currency: "RUB",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
    });

    const instruments: readonly ProjectionInstrument[] = [
      sourceA,
      sourceB,
      sourceCurrencyMismatch,
      plannedTarget,
      maturedDeposit,
      savings,
    ];

    const rules: readonly CashFlowRule[] = [
      {
        id: "cf-valid",
        name: "Monthly top-up",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 5000,
        schedule: {
          kind: "recurring",
          cadence: "monthly",
          startDate: "2026-10-01",
          dayOfMonth: 15,
        },
      },
      {
        id: "cf-missing",
        name: "Orphaned",
        direction: "contribution",
        targetInstrumentId: "deleted-inst",
        amount: 1000,
        schedule: { kind: "one_off", date: "2026-11-01" },
      },
      {
        id: "cf-no-replenish",
        name: "Blocked contrib",
        direction: "contribution",
        targetInstrumentId: "dep-planned",
        amount: 1000,
        schedule: { kind: "one_off", date: "2026-12-05" },
      },
      {
        id: "cf-no-withdraw",
        name: "Blocked withdraw",
        direction: "withdrawal",
        targetInstrumentId: "dep-planned",
        amount: 500,
        schedule: { kind: "one_off", date: "2026-12-10" },
      },
      {
        id: "cf-matured",
        name: "Matured target",
        direction: "contribution",
        targetInstrumentId: "dep-matured",
        amount: 500,
        schedule: { kind: "one_off", date: "2026-10-15" },
      },
    ];

    await repository.publishDraft({
      draftRevision: 3,
      simHash: "sim-hash-v3",
      anchorDate: "2026-10-01",
      horizonMonths: 24,
      isDirty: true,
      instruments,
      cashFlowRules: rules,
      instrumentDraftStatusById: {
        "dep-src-a": "edited",
        "dep-planned": "new",
      },
      cashFlowDraftStatusById: {
        "cf-valid": "new",
        "cf-missing": "edited",
      },
      updatedAt: 1_700_000_000_000,
    });

    const meta = await repository.getDraftMeta();
    expect(meta).toEqual({
      draftRevision: 3,
      simHash: "sim-hash-v3",
      anchorDate: "2026-10-01",
      horizonMonths: 24,
      isDirty: true,
      updatedAt: 1_700_000_000_000,
    });

    const instRows = await db
      .select()
      .from(rmDraftInstruments)
      .orderBy(asc(rmDraftInstruments.sourceOrdinal));
    expect(instRows.map((row) => row.id)).toEqual(instruments.map((i) => i.id));
    expect(instRows.map((row) => row.sourceOrdinal)).toEqual([
      0, 1, 2, 3, 4, 5,
    ]);

    const plannedRow = instRows.find((row) => row.id === "dep-planned");
    // sourceB appears after sourceA and matches currency+date; sourceCurrencyMismatch is ignored
    expect(plannedRow?.rolloverSourceId).toBe("dep-src-b");
    expect(plannedRow?.draftStatus).toBe("new");

    const sourceARow = instRows.find((row) => row.id === "dep-src-a");
    expect(sourceARow?.draftStatus).toBe("edited");
    expect(sourceARow?.maturityTargetId).toBe("dep-planned");
    expect(sourceARow?.seedPayloadJson).toEqual(sourceA);

    const savingsRow = instRows.find((row) => row.id === "sav-1");
    expect(savingsRow?.draftStatus).toBe("unchanged");

    const ruleRows = await db
      .select()
      .from(rmCashFlowRules)
      .orderBy(asc(rmCashFlowRules.sourceOrdinal));
    expect(
      ruleRows.map((row) => [row.id, row.targetIssueCode, row.draftStatus]),
    ).toEqual([
      ["cf-valid", null, "new"],
      ["cf-missing", "missing_target", "edited"],
      ["cf-no-replenish", "target_not_replenishable", "unchanged"],
      ["cf-no-withdraw", "withdrawal_not_allowed", "unchanged"],
      ["cf-matured", "target_matured", "unchanged"],
    ]);
  });

  it("handles large portfolios exceeding SQLite single-insert chunk limits", async () => {
    const { repository, db } = await setupRepository();
    const count = 120;
    const instruments: ProjectionInstrument[] = Array.from(
      { length: count },
      (_, idx) =>
        createSavingsAccount({
          id: `sav-${idx}`,
          name: `Savings ${idx}`,
          currency: "RUB",
        }),
    );

    expect(getInsertChunkSize(17)).toBeLessThanOrEqual(50);

    await repository.publishDraft({
      draftRevision: 2,
      simHash: "large-hash",
      anchorDate: "2026-10-01",
      horizonMonths: 18,
      isDirty: true,
      instruments,
      cashFlowRules: [],
      instrumentDraftStatusById: {},
      cashFlowDraftStatusById: {},
    });

    const rows = await db
      .select()
      .from(rmDraftInstruments)
      .orderBy(asc(rmDraftInstruments.sourceOrdinal));
    expect(rows).toHaveLength(count);
    expect(rows[0].id).toBe("sav-0");
    expect(rows[count - 1].id).toBe(`sav-${count - 1}`);
  });

  it("rolls back atomically when draft publication fails mid-transaction", async () => {
    const { executor, repository, db } = await setupRepository();
    const initialInst = createSavingsAccount({
      id: "sav-initial",
      currency: "RUB",
    });

    await repository.publishDraft({
      draftRevision: 1,
      simHash: "hash-1",
      anchorDate: "2026-10-01",
      horizonMonths: 18,
      isDirty: false,
      instruments: [initialInst],
      cashFlowRules: [],
      instrumentDraftStatusById: {},
      cashFlowDraftStatusById: {},
    });

    // force FK failure with an unregistered currency to verify rollback
    const invalidInst = createSavingsAccount({
      id: "sav-bad",
      currency: "EUR" as unknown as "RUB",
    });
    await expect(
      publishDraft(executor, {
        draftRevision: 2,
        simHash: "hash-2",
        anchorDate: "2026-10-01",
        horizonMonths: 36,
        isDirty: true,
        instruments: [invalidInst],
        cashFlowRules: [],
        instrumentDraftStatusById: {},
        cashFlowDraftStatusById: {},
      }),
    ).rejects.toThrow();

    const meta = await db.select().from(rmDraftMeta);
    expect(meta[0]?.draftRevision).toBe(1);
    const instruments = await db.select().from(rmDraftInstruments);
    expect(instruments.map((row) => row.id)).toEqual(["sav-initial"]);
  });

  it("updates draft meta and resets statuses on baseline save without touching entities", async () => {
    const { executor, repository, db } = await setupRepository();
    const savings = createSavingsAccount({ id: "sav-1", currency: "RUB" });
    const rule: CashFlowRule = {
      id: "cf-1",
      name: "Top up",
      direction: "contribution",
      targetInstrumentId: "sav-1",
      amount: 1000,
      schedule: { kind: "one_off", date: "2026-11-01" },
    };

    await repository.publishDraft({
      draftRevision: 2,
      simHash: "hash-same",
      anchorDate: "2026-10-01",
      horizonMonths: 18,
      isDirty: true,
      instruments: [savings],
      cashFlowRules: [rule],
      instrumentDraftStatusById: { "sav-1": "new" },
      cashFlowDraftStatusById: { "cf-1": "edited" },
    });

    await updateDraftMetaAndStatuses(executor, {
      draftRevision: 3,
      simHash: "hash-same",
      anchorDate: "2026-10-01",
      horizonMonths: 18,
      isDirty: false,
      resetAllStatusesToUnchanged: true,
    });

    const meta = await repository.getDraftMeta();
    expect(meta?.draftRevision).toBe(3);
    expect(meta?.isDirty).toBe(false);

    const instRows = await db.select().from(rmDraftInstruments);
    expect(instRows[0]?.draftStatus).toBe("unchanged");
    const ruleRows = await db.select().from(rmCashFlowRules);
    expect(ruleRows[0]?.draftStatus).toBe("unchanged");
  });

  it("buildDraftRows produces plain rows with zero store imports", () => {
    const rows = buildDraftRows({
      draftRevision: 1,
      simHash: "h1",
      anchorDate: "2026-10-01",
      horizonMonths: 18,
      isDirty: false,
      instruments: [],
      cashFlowRules: [],
      instrumentDraftStatusById: {},
      cashFlowDraftStatusById: {},
      updatedAt: 100,
    });
    expect(rows.metaRow.draftRevision).toBe(1);
    expect(rows.instrumentRows).toEqual([]);
    expect(rows.cashFlowRuleRows).toEqual([]);
  });
});
