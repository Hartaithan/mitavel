import { eq, getTableColumns, sql } from "drizzle-orm";

import { createDrizzleDb, type ReadModelDb } from "@/database/client";
import type {
  ReadModelCashFlowTargetIssue,
  ReadModelDraftStatus,
} from "@/database/models/read-model-types";
import type {
  PublishDraftInput,
  UpdateDraftMetaAndStatusesInput,
} from "@/database/models/repository";
import type { SqlExecutor } from "@/database/models/sql-executor";
import {
  rmCashFlowRules,
  rmDraftInstruments,
  rmDraftMeta,
} from "@/database/schema/tables";
import { insertInChunks } from "@/database/writers/chunk-insert";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowCadence,
  CashFlowRule,
  CashFlowRuleId,
  CashFlowSchedule,
} from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import { indexById } from "@/utils/collection";

type DraftMetaInsertRow = typeof rmDraftMeta.$inferInsert;
type DraftInstrumentInsertRow = typeof rmDraftInstruments.$inferInsert;
type CashFlowRuleInsertRow = typeof rmCashFlowRules.$inferInsert;

interface PreparedDraftRows {
  readonly metaRow: DraftMetaInsertRow;
  readonly instrumentRows: readonly DraftInstrumentInsertRow[];
  readonly cashFlowRuleRows: readonly CashFlowRuleInsertRow[];
}

interface ExtractedScheduleColumns {
  readonly scheduleKind: CashFlowSchedule["kind"];
  readonly cadence: CashFlowCadence | null;
  readonly scheduleDate: CalendarDate;
  readonly endDate: CalendarDate | null;
  readonly dayOfMonth: number | null;
}

const extractScheduleColumns = (
  schedule: CashFlowSchedule,
): ExtractedScheduleColumns => {
  if (schedule.kind === "one_off") {
    return {
      scheduleKind: "one_off",
      cadence: null,
      scheduleDate: schedule.date,
      endDate: null,
      dayOfMonth: null,
    };
  }
  return {
    scheduleKind: "recurring",
    cadence: schedule.cadence,
    scheduleDate: schedule.startDate,
    endDate: schedule.endDate ?? null,
    dayOfMonth: schedule.dayOfMonth ?? null,
  };
};

const resolveRoutingTargetId = (
  instrument: ProjectionInstrument,
): InstrumentId | null =>
  instrument.interestRouting.kind === "transfer"
    ? instrument.interestRouting.targetInstrumentId
    : null;

const resolveMaturityTargetId = (
  instrument: ProjectionInstrument,
): InstrumentId | null => {
  if (
    instrument.kind !== "term_deposit" ||
    instrument.maturityAction === undefined ||
    instrument.maturityAction.kind === "withdraw"
  ) {
    return null;
  }
  return instrument.maturityAction.targetInstrumentId;
};

// match indexRolloverSourcesByTargetId semantics in one pass: same currency, maturityDate === target.startDate, last source wins
const buildRolloverSourceByTargetId = (
  instruments: readonly ProjectionInstrument[],
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): ReadonlyMap<InstrumentId, InstrumentId> => {
  const result = new Map<InstrumentId, InstrumentId>();
  for (const candidate of instruments) {
    if (candidate.kind !== "term_deposit") continue;
    if (candidate.maturityAction?.kind !== "rollover") continue;
    const target = instrumentsById.get(
      candidate.maturityAction.targetInstrumentId,
    );
    if (target === undefined) continue;
    if (candidate.currency !== target.currency) continue;
    if (candidate.maturityDate !== target.startDate) continue;
    result.set(target.id, candidate.id);
  }
  return result;
};

const resolveCashFlowTargetIssue = (
  rule: CashFlowRule,
  target: ProjectionInstrument | undefined,
  anchorDate: CalendarDate,
): ReadModelCashFlowTargetIssue | null => {
  if (target === undefined) return "missing_target";
  const hasCapability =
    rule.direction === "contribution"
      ? target.capabilities.replenishable
      : target.capabilities.partialWithdrawalAllowed;
  if (!hasCapability) {
    return rule.direction === "contribution"
      ? "target_not_replenishable"
      : "withdrawal_not_allowed";
  }
  if (
    target.startDate <= anchorDate &&
    target.kind === "term_deposit" &&
    target.maturityDate < anchorDate
  ) {
    return "target_matured";
  }
  return null;
};

const resolveDraftStatus = (
  map: Readonly<Record<string, ReadModelDraftStatus>>,
  id: string,
): ReadModelDraftStatus => map[id] ?? "unchanged";

export const buildDraftRows = (input: PublishDraftInput): PreparedDraftRows => {
  const instrumentsById = indexById(input.instruments);
  const rolloverSourceByTargetId = buildRolloverSourceByTargetId(
    input.instruments,
    instrumentsById,
  );

  const instrumentRows: DraftInstrumentInsertRow[] = input.instruments.map(
    (instrument, sourceOrdinal) => ({
      id: instrument.id,
      sourceOrdinal,
      name: instrument.name ?? "",
      kind: instrument.kind,
      currency: instrument.currency,
      balance: instrument.balance,
      annualRate: instrument.annualRate,
      startDate: instrument.startDate,
      balanceAnchorDate: instrument.balanceAnchorDate,
      maturityDate:
        instrument.kind === "term_deposit" ? instrument.maturityDate : null,
      replenishable: instrument.capabilities.replenishable,
      partialWithdrawalAllowed:
        instrument.capabilities.partialWithdrawalAllowed,
      routingTargetId: resolveRoutingTargetId(instrument),
      maturityTargetId: resolveMaturityTargetId(instrument),
      rolloverSourceId: rolloverSourceByTargetId.get(instrument.id) ?? null,
      draftStatus: resolveDraftStatus(
        input.instrumentDraftStatusById,
        instrument.id,
      ),
      seedPayloadJson: instrument,
    }),
  );

  const cashFlowRuleRows: CashFlowRuleInsertRow[] = input.cashFlowRules.map(
    (rule, sourceOrdinal) => ({
      id: rule.id,
      sourceOrdinal,
      name: rule.name ?? "",
      direction: rule.direction,
      targetInstrumentId: rule.targetInstrumentId,
      amount: rule.amount,
      ...extractScheduleColumns(rule.schedule),
      draftStatus: resolveDraftStatus(input.cashFlowDraftStatusById, rule.id),
      targetIssueCode: resolveCashFlowTargetIssue(
        rule,
        instrumentsById.get(rule.targetInstrumentId),
        input.anchorDate,
      ),
      seedPayloadJson: rule,
    }),
  );

  return {
    metaRow: {
      id: 1,
      draftRevision: input.draftRevision,
      simHash: input.simHash,
      anchorDate: input.anchorDate,
      horizonMonths: input.horizonMonths,
      isDirty: input.isDirty,
      updatedAt: input.updatedAt ?? Date.now(),
    },
    instrumentRows,
    cashFlowRuleRows,
  };
};

const upsertDraftMetaRow = async (
  txDb: ReadModelDb,
  metaRow: DraftMetaInsertRow,
): Promise<void> => {
  await txDb
    .insert(rmDraftMeta)
    .values(metaRow)
    .onConflictDoUpdate({
      target: rmDraftMeta.id,
      set: {
        draftRevision: sql`excluded.draft_revision`,
        simHash: sql`excluded.sim_hash`,
        anchorDate: sql`excluded.anchor_date`,
        horizonMonths: sql`excluded.horizon_months`,
        isDirty: sql`excluded.is_dirty`,
        updatedAt: sql`excluded.updated_at`,
      },
    });
};

export const publishDraft = async (
  executor: SqlExecutor,
  input: PublishDraftInput,
): Promise<void> => {
  const { metaRow, instrumentRows, cashFlowRuleRows } = buildDraftRows(input);

  await executor.withExclusiveTransactionAsync(async (txn) => {
    const txDb = createDrizzleDb(txn);
    await txDb.delete(rmCashFlowRules);
    await txDb.delete(rmDraftInstruments);

    await insertInChunks(
      instrumentRows,
      Object.keys(getTableColumns(rmDraftInstruments)).length,
      async (chunk) => {
        await txDb.insert(rmDraftInstruments).values(chunk);
      },
    );
    await insertInChunks(
      cashFlowRuleRows,
      Object.keys(getTableColumns(rmCashFlowRules)).length,
      async (chunk) => {
        await txDb.insert(rmCashFlowRules).values(chunk);
      },
    );
    await upsertDraftMetaRow(txDb, metaRow);
  });
};

const updateStatusMap = async <TId extends string>(
  entries: readonly (readonly [TId, ReadModelDraftStatus])[],
  applyUpdate: (id: TId, status: ReadModelDraftStatus) => Promise<void>,
): Promise<void> => {
  for (const [id, status] of entries) {
    await applyUpdate(id, status);
  }
};

export const updateDraftMetaAndStatuses = async (
  executor: SqlExecutor,
  input: UpdateDraftMetaAndStatusesInput,
): Promise<void> => {
  await executor.withExclusiveTransactionAsync(async (txn) => {
    const txDb = createDrizzleDb(txn);
    await upsertDraftMetaRow(txDb, {
      id: 1,
      draftRevision: input.draftRevision,
      simHash: input.simHash,
      anchorDate: input.anchorDate,
      horizonMonths: input.horizonMonths,
      isDirty: input.isDirty,
      updatedAt: input.updatedAt ?? Date.now(),
    });

    if (input.resetAllStatusesToUnchanged) {
      await txDb.update(rmDraftInstruments).set({ draftStatus: "unchanged" });
      await txDb.update(rmCashFlowRules).set({ draftStatus: "unchanged" });
      return;
    }

    if (input.instrumentDraftStatusById !== undefined) {
      const entries = Object.entries(input.instrumentDraftStatusById) as [
        InstrumentId,
        ReadModelDraftStatus,
      ][];
      await updateStatusMap(entries, async (id, draftStatus) => {
        await txDb
          .update(rmDraftInstruments)
          .set({ draftStatus })
          .where(eq(rmDraftInstruments.id, id));
      });
    }

    if (input.cashFlowDraftStatusById !== undefined) {
      const entries = Object.entries(input.cashFlowDraftStatusById) as [
        CashFlowRuleId,
        ReadModelDraftStatus,
      ][];
      await updateStatusMap(entries, async (id, draftStatus) => {
        await txDb
          .update(rmCashFlowRules)
          .set({ draftStatus })
          .where(eq(rmCashFlowRules.id, id));
      });
    }
  });
};
