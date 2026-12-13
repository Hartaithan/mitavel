import { runAccrualEngine } from "@/features/projection-engine/engine/accrual-engine";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  InstrumentLifecycleStatus,
  InstrumentRuntimeState,
  IntradayHookContext,
} from "@/features/projection-engine/models/simulation";
import { createMaturityTransitionHandler } from "@/features/projection-engine/utils/maturity-transition";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

const makeTermDeposit = (
  id: InstrumentId,
  overrides: Parameters<typeof createTermDeposit>[0] = {},
) => createTermDeposit({ id, ...overrides });

const makeSavings = (
  id: InstrumentId,
  overrides: Parameters<typeof createSavingsAccount>[0] = {},
) => createSavingsAccount({ id, ...overrides });

interface MockEntry {
  readonly instrument: ProjectionInstrument;
  status: InstrumentLifecycleStatus;
  balance: number;
}

interface MockHookEntryInput {
  readonly instrument: ProjectionInstrument;
  readonly status?: InstrumentLifecycleStatus;
  readonly balance?: number;
}

interface MockHookContextOptions {
  readonly date: CalendarDate;
  readonly isRollForward?: boolean;
}

interface MockHookContextResult {
  readonly context: IntradayHookContext;
  readonly getBalance: (id: InstrumentId) => number | undefined;
}

const createMockHookContext = (
  entries: readonly MockHookEntryInput[],
  options: MockHookContextOptions,
): MockHookContextResult => {
  const map = new Map<InstrumentId, MockEntry>();
  for (const entry of entries) {
    map.set(entry.instrument.id, {
      instrument: entry.instrument,
      status: entry.status ?? "active",
      balance: entry.balance ?? entry.instrument.balance,
    });
  }

  const toRuntimeState = (entry: MockEntry): InstrumentRuntimeState => ({
    instrument: entry.instrument,
    status: entry.status,
    balance: entry.balance,
    unroundedAccrued: 0,
  });

  const context: IntradayHookContext = {
    date: options.date,
    phase: "maturity_transition",
    isRollForward: options.isRollForward ?? false,
    getInstrumentState: (id) => {
      const found = map.get(id);
      if (found === undefined) return undefined;
      return toRuntimeState(found);
    },
    getAllInstrumentStates: () => [...map.values()].map(toRuntimeState),
    creditBalance: (id, amount) => {
      const target = map.get(id);
      if (!target) {
        throw new RangeError(`Unknown instrument "${id}".`);
      }
      target.balance += amount;
    },
    debitBalance: (id, amount) => {
      const target = map.get(id);
      if (!target) {
        throw new RangeError(`Unknown instrument "${id}".`);
      }
      target.balance -= amount;
    },
  };

  return {
    context,
    getBalance: (id) => map.get(id)?.balance,
  };
};

describe("createMaturityTransitionHandler (Phase 4 runtime execution)", () => {
  it("executes full-principal rollover into planned non-replenishable successor and accrues starting next day", () => {
    const dep1 = makeTermDeposit("dep-1", {
      balance: 1_000_000,
      annualRate: 0,
      startDate: "2026-04-01",
      balanceAnchorDate: "2026-04-01",
      maturityDate: "2026-04-10",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "rollover", targetInstrumentId: "dep-2" },
    });
    const dep2 = makeTermDeposit("dep-2", {
      balance: 200_000,
      annualRate: 0.365,
      startDate: "2026-04-10",
      balanceAnchorDate: "2026-04-10",
      maturityDate: "2026-06-01",
      payoutSchedule: { kind: "at_maturity" },
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
      interestRouting: { kind: "withdraw" },
    });

    const handler = createMaturityTransitionHandler();
    const result = runAccrualEngine({
      instruments: [dep1, dep2],
      calculationAnchorDate: "2026-04-01",
      horizonMonths: 1,
      hooks: { onMaturityTransition: handler.onMaturityTransition },
    });

    const dep1Final = result.instruments.find((item) => item.id === "dep-1");
    const dep2Final = result.instruments.find((item) => item.id === "dep-2");

    expect(dep1Final?.status).toBe("matured");
    expect(dep1Final?.balance).toBe(0);
    expect(dep2Final?.status).toBe("active");
    expect(dep2Final?.balance).toBe(1_200_000);

    // dep-2 starts on 2026-04-10 and accrues from 2026-04-11 through 2026-04-30 (20 days)
    // 1_200_000 * 0.365 / 365 * 20 = 24_000
    expect(dep2Final?.totalAccrued).toBeCloseTo(24_000, 6);

    expect(handler.getWarnings()).toEqual([]);
    expect(handler.getEvents()).toEqual([
      {
        date: "2026-04-10",
        sourceInstrumentId: "dep-1",
        currency: "RUB",
        actionKind: "rollover",
        outcome: "rollover",
        targetInstrumentId: "dep-2",
        totalPrincipal: 1_000_000,
        movedAmount: 1_000_000,
        withdrawnAmount: 0,
      },
    ]);
  });

  it("processes multiple same-day maturities into same successor in lexical id order without mutating input array", () => {
    const depB = makeTermDeposit("dep-b", {
      balance: 300_000,
      annualRate: 0,
      startDate: "2026-04-01",
      balanceAnchorDate: "2026-04-01",
      maturityDate: "2026-04-15",
      maturityAction: { kind: "rollover", targetInstrumentId: "dep-next" },
    });
    const depA = makeTermDeposit("dep-a", {
      balance: 400_000,
      annualRate: 0,
      startDate: "2026-04-01",
      balanceAnchorDate: "2026-04-01",
      maturityDate: "2026-04-15",
      maturityAction: { kind: "rollover", targetInstrumentId: "dep-next" },
    });
    const depNext = makeTermDeposit("dep-next", {
      balance: 100_000,
      startDate: "2026-04-15",
      balanceAnchorDate: "2026-04-15",
      maturityDate: "2026-09-01",
    });

    const handler = createMaturityTransitionHandler();
    const { context, getBalance } = createMockHookContext(
      [
        { instrument: depB, status: "matured" },
        { instrument: depA, status: "matured" },
        { instrument: depNext, status: "active" },
      ],
      { date: "2026-04-15" },
    );

    const inputIds = ["dep-b", "dep-a"];
    handler.onMaturityTransition(context, inputIds);

    expect(inputIds).toEqual(["dep-b", "dep-a"]);
    expect(getBalance("dep-a")).toBe(0);
    expect(getBalance("dep-b")).toBe(0);
    expect(getBalance("dep-next")).toBe(800_000);
    expect(handler.getEvents().map((ev) => ev.sourceInstrumentId)).toEqual([
      "dep-a",
      "dep-b",
    ]);
    expect(handler.getEvents()).toEqual([
      expect.objectContaining({
        sourceInstrumentId: "dep-a",
        totalPrincipal: 400_000,
        movedAmount: 400_000,
        withdrawnAmount: 0,
      }),
      expect.objectContaining({
        sourceInstrumentId: "dep-b",
        totalPrincipal: 300_000,
        movedAmount: 300_000,
        withdrawnAmount: 0,
      }),
    ]);
  });

  it("handles custom rollover remainder, clamped rollover warning, and zero-balance maturity", () => {
    const depPartial = makeTermDeposit("dep-1-partial", {
      balance: 1_000_000,
      maturityDate: "2026-04-15",
      maturityAction: {
        kind: "rollover",
        targetInstrumentId: "dep-next",
        amount: 700_000,
      },
    });
    const depClamped = makeTermDeposit("dep-2-clamped", {
      balance: 500_000,
      maturityDate: "2026-04-15",
      maturityAction: {
        kind: "rollover",
        targetInstrumentId: "dep-next",
        amount: 800_000,
      },
    });
    const depZero = makeTermDeposit("dep-3-zero", {
      balance: 0,
      maturityDate: "2026-04-15",
      maturityAction: {
        kind: "rollover",
        targetInstrumentId: "dep-next",
      },
    });
    const depNext = makeTermDeposit("dep-next", {
      balance: 0,
      startDate: "2026-04-15",
      balanceAnchorDate: "2026-04-15",
      maturityDate: "2026-10-15",
    });

    const handler = createMaturityTransitionHandler();
    const { context, getBalance } = createMockHookContext(
      [
        { instrument: depPartial, status: "matured" },
        { instrument: depClamped, status: "matured" },
        { instrument: depZero, status: "matured" },
        { instrument: depNext, status: "active" },
      ],
      { date: "2026-04-15" },
    );

    handler.onMaturityTransition(context, [
      "dep-3-zero",
      "dep-2-clamped",
      "dep-1-partial",
    ]);

    expect(getBalance("dep-1-partial")).toBe(0);
    expect(getBalance("dep-2-clamped")).toBe(0);
    expect(getBalance("dep-3-zero")).toBe(0);
    expect(getBalance("dep-next")).toBe(1_200_000);

    expect(handler.getEvents()).toEqual([
      {
        date: "2026-04-15",
        sourceInstrumentId: "dep-1-partial",
        currency: "RUB",
        actionKind: "rollover",
        outcome: "rollover",
        targetInstrumentId: "dep-next",
        totalPrincipal: 1_000_000,
        movedAmount: 700_000,
        withdrawnAmount: 300_000,
      },
      {
        date: "2026-04-15",
        sourceInstrumentId: "dep-2-clamped",
        currency: "RUB",
        actionKind: "rollover",
        outcome: "rollover",
        targetInstrumentId: "dep-next",
        totalPrincipal: 500_000,
        movedAmount: 500_000,
        withdrawnAmount: 0,
      },
    ]);

    expect(handler.getWarnings()).toEqual([
      expect.objectContaining({
        code: "maturity_rollover_amount_clamped",
        date: "2026-04-15",
        sourceInstrumentId: "dep-2-clamped",
        targetInstrumentId: "dep-next",
        requestedAmount: 800_000,
        appliedAmount: 500_000,
        currency: "RUB",
      }),
    ]);
  });

  it("transfers principal to active min_monthly_balance savings on 1st without raising minBalance and defaults omitted action to withdraw", () => {
    const depTransfer = makeTermDeposit("dep-transfer", {
      balance: 200_000,
      annualRate: 0,
      startDate: "2026-04-01",
      balanceAnchorDate: "2026-04-01",
      maturityDate: "2026-05-01",
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-min" },
    });
    const depDefaultWithdraw = makeTermDeposit("dep-withdraw", {
      balance: 150_000,
      annualRate: 0,
      startDate: "2026-04-01",
      balanceAnchorDate: "2026-04-01",
      maturityDate: "2026-05-01",
    });
    const savMin = makeSavings("sav-min", {
      balance: 100_000,
      annualRate: 0.365,
      startDate: "2026-04-01",
      balanceAnchorDate: "2026-04-01",
      accrualBasis: "min_monthly_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      capabilities: { replenishable: true, partialWithdrawalAllowed: true },
      interestRouting: { kind: "withdraw" },
    });

    const handler = createMaturityTransitionHandler();
    let capturedMinBalanceAfterTransfer: number | undefined;

    const result = runAccrualEngine({
      instruments: [depTransfer, depDefaultWithdraw, savMin],
      calculationAnchorDate: "2026-04-01",
      horizonMonths: 2,
      hooks: {
        onMaturityTransition: (context, maturedIds) => {
          handler.onMaturityTransition(context, maturedIds);
          if (context.date === "2026-05-01") {
            capturedMinBalanceAfterTransfer =
              context.getInstrumentState("sav-min")?.minMonthlyState
                ?.minBalance;
          }
        },
      },
    });

    // on 2026-05-01, sav-min balance increases to 300_000 in phase 4, while minBalance remains 100_000
    expect(capturedMinBalanceAfterTransfer).toBe(100_000);
    expect(
      result.instruments.find((item) => item.id === "sav-min")?.balance,
    ).toBe(300_000);
    expect(
      result.instruments.find((item) => item.id === "dep-withdraw")?.balance,
    ).toBe(0);

    // may 2026 settles on 2026-06-01 (out of 2-month window ending 2026-05-31),
    // verify only april minBalance (100_000 * 0.365 * 30 / 365 = 3_000) was paid on 2026-05-01
    expect(
      result.payoutEvents.filter((ev) => ev.sourceInstrumentId === "sav-min"),
    ).toHaveLength(1);

    expect(handler.getWarnings()).toEqual([]);
    expect(handler.getEvents()).toEqual([
      {
        date: "2026-05-01",
        sourceInstrumentId: "dep-transfer",
        currency: "RUB",
        actionKind: "transfer",
        outcome: "transfer",
        targetInstrumentId: "sav-min",
        totalPrincipal: 200_000,
        movedAmount: 200_000,
        withdrawnAmount: 0,
      },
      {
        date: "2026-05-01",
        sourceInstrumentId: "dep-withdraw",
        currency: "RUB",
        actionKind: "withdraw",
        outcome: "withdraw",
        totalPrincipal: 150_000,
        movedAmount: 0,
        withdrawnAmount: 150_000,
      },
    ]);
  });

  it("emits withdraw_fallback events and warnings for all unavailable target reasons", () => {
    const depMissing = makeTermDeposit("dep-1-missing", {
      balance: 100_000,
      maturityAction: { kind: "transfer", targetInstrumentId: "no-such-id" },
    });
    const depSelf = makeTermDeposit("dep-2-self", {
      balance: 100_000,
      maturityAction: { kind: "rollover", targetInstrumentId: "dep-2-self" },
    });
    const depCurrency = makeTermDeposit("dep-3-currency", {
      currency: "RUB",
      balance: 100_000,
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-usd" },
    });
    const depNonReplenishable = makeTermDeposit("dep-4-non-repl", {
      balance: 100_000,
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-closed" },
    });
    const depDormant = makeTermDeposit("dep-5-dormant", {
      balance: 100_000,
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-dormant" },
    });
    const depMatured = makeTermDeposit("dep-6-matured", {
      balance: 100_000,
      maturityAction: { kind: "transfer", targetInstrumentId: "dep-old" },
    });
    const depSameDay = makeTermDeposit("dep-7-same-day", {
      balance: 100_000,
      maturityAction: {
        kind: "transfer",
        targetInstrumentId: "dep-same-day-target",
      },
    });
    const depRolloverMismatch = makeTermDeposit("dep-8-rollover-mismatch", {
      balance: 100_000,
      maturityAction: {
        kind: "rollover",
        targetInstrumentId: "dep-active-early",
      },
    });

    const savUsd = makeSavings("sav-usd", { currency: "USD" });
    const savClosed = makeSavings("sav-closed", {
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
    });
    const savDormant = makeSavings("sav-dormant", {
      startDate: "2026-06-01",
      balanceAnchorDate: "2026-06-01",
    });
    const depOld = makeTermDeposit("dep-old", {
      maturityDate: "2026-03-01",
      capabilities: { replenishable: true, partialWithdrawalAllowed: false },
    });
    const depSameDayTarget = makeTermDeposit("dep-same-day-target", {
      balance: 0,
      maturityDate: "2026-05-01",
      capabilities: { replenishable: true, partialWithdrawalAllowed: false },
    });
    const depActiveEarly = makeTermDeposit("dep-active-early", {
      startDate: "2026-04-01",
      maturityDate: "2026-09-01",
    });

    const handler = createMaturityTransitionHandler();
    const { context } = createMockHookContext(
      [
        { instrument: depMissing, status: "matured" },
        { instrument: depSelf, status: "matured" },
        { instrument: depCurrency, status: "matured" },
        { instrument: depNonReplenishable, status: "matured" },
        { instrument: depDormant, status: "matured" },
        { instrument: depMatured, status: "matured" },
        { instrument: depSameDay, status: "matured" },
        { instrument: depRolloverMismatch, status: "matured" },
        { instrument: savUsd, status: "active" },
        { instrument: savClosed, status: "active" },
        { instrument: savDormant, status: "dormant" },
        { instrument: depOld, status: "matured" },
        { instrument: depSameDayTarget, status: "matured" },
        { instrument: depActiveEarly, status: "active" },
      ],
      { date: "2026-05-01" },
    );

    handler.onMaturityTransition(context, [
      "dep-1-missing",
      "dep-2-self",
      "dep-3-currency",
      "dep-4-non-repl",
      "dep-5-dormant",
      "dep-6-matured",
      "dep-7-same-day",
      "dep-8-rollover-mismatch",
    ]);

    expect(
      handler.getWarnings().map((warning) => {
        if (warning.code !== "maturity_fallback_to_withdraw")
          return warning.code;
        return [warning.sourceInstrumentId, warning.reason];
      }),
    ).toEqual([
      ["dep-1-missing", "missing_target"],
      ["dep-2-self", "self_target"],
      ["dep-3-currency", "currency_mismatch"],
      ["dep-4-non-repl", "target_not_replenishable"],
      ["dep-5-dormant", "target_dormant"],
      ["dep-6-matured", "target_matured"],
      ["dep-7-same-day", "target_maturing_same_day"],
      ["dep-8-rollover-mismatch", "rollover_start_date_mismatch"],
    ]);

    expect(handler.getEvents()).toHaveLength(8);
    for (const event of handler.getEvents()) {
      expect(event.outcome).toBe("withdraw_fallback");
      expect(event.movedAmount).toBe(0);
      expect(event.withdrawnAmount).toBe(100_000);
    }
  });

  it("detects target_maturing_same_day in runAccrualEngine when source and target mature on the same date", () => {
    const dep1 = makeTermDeposit("dep-1", {
      balance: 100_000,
      annualRate: 0,
      startDate: "2026-04-01",
      balanceAnchorDate: "2026-04-01",
      maturityDate: "2026-04-15",
      maturityAction: { kind: "transfer", targetInstrumentId: "dep-2" },
    });
    const dep2: TermDepositInstrument = makeTermDeposit("dep-2", {
      balance: 50_000,
      annualRate: 0,
      startDate: "2026-04-01",
      balanceAnchorDate: "2026-04-01",
      maturityDate: "2026-04-15",
      capabilities: { replenishable: true, partialWithdrawalAllowed: false },
    });

    const handler = createMaturityTransitionHandler();
    const result = runAccrualEngine({
      instruments: [dep1, dep2],
      calculationAnchorDate: "2026-04-01",
      horizonMonths: 1,
      hooks: { onMaturityTransition: handler.onMaturityTransition },
    });

    expect(result.instruments.find((i) => i.id === "dep-1")?.balance).toBe(0);
    expect(result.instruments.find((i) => i.id === "dep-2")?.balance).toBe(0);
    expect(handler.getWarnings()).toEqual([
      expect.objectContaining({
        code: "maturity_fallback_to_withdraw",
        sourceInstrumentId: "dep-1",
        targetInstrumentId: "dep-2",
        reason: "target_maturing_same_day",
      }),
    ]);
  });

  it("respects roll-forward anchor guard for source and target and suppresses roll-forward events and warnings", () => {
    // unit-level check: source before its balanceAnchorDate is untouched; target before its balanceAnchorDate is not double-credited
    const futureAnchorSource = makeTermDeposit("dep-future-anchor", {
      balance: 100_000,
      startDate: "2026-02-01",
      balanceAnchorDate: "2026-03-20",
      maturityDate: "2026-03-10",
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-anchored" },
    });
    const rollForwardSource = makeTermDeposit("dep-rf-source", {
      balance: 250_000,
      startDate: "2026-02-01",
      balanceAnchorDate: "2026-02-01",
      maturityDate: "2026-03-10",
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-anchored" },
    });
    const rollForwardFallbackSource = makeTermDeposit("dep-rf-fallback", {
      balance: 80_000,
      startDate: "2026-02-01",
      balanceAnchorDate: "2026-02-01",
      maturityDate: "2026-03-10",
      maturityAction: {
        kind: "transfer",
        targetInstrumentId: "missing-target",
      },
    });
    const savAnchored = makeSavings("sav-anchored", {
      balance: 500_000,
      startDate: "2026-02-01",
      balanceAnchorDate: "2026-04-01",
    });

    const unitHandler = createMaturityTransitionHandler();
    const { context, getBalance } = createMockHookContext(
      [
        { instrument: futureAnchorSource, status: "matured" },
        { instrument: rollForwardSource, status: "matured" },
        { instrument: rollForwardFallbackSource, status: "matured" },
        { instrument: savAnchored, status: "active" },
      ],
      { date: "2026-03-10", isRollForward: true },
    );

    unitHandler.onMaturityTransition(context, [
      "dep-future-anchor",
      "dep-rf-source",
      "dep-rf-fallback",
    ]);

    expect(getBalance("dep-future-anchor")).toBe(100_000);
    expect(getBalance("dep-rf-source")).toBe(0);
    expect(getBalance("dep-rf-fallback")).toBe(0);
    expect(getBalance("sav-anchored")).toBe(500_000);
    expect(unitHandler.getEvents()).toEqual([]);
    expect(unitHandler.getWarnings()).toEqual([]);

    // integration check with runAccrualEngine during roll-forward (2026-03-01..2026-03-31)
    const rfDep = makeTermDeposit("dep-rf", {
      balance: 200_000,
      annualRate: 0,
      startDate: "2026-03-01",
      balanceAnchorDate: "2026-03-01",
      maturityDate: "2026-03-15",
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-later" },
    });
    const savLaterAnchor = makeSavings("sav-later", {
      balance: 300_000,
      annualRate: 0,
      startDate: "2026-03-01",
      balanceAnchorDate: "2026-04-01",
    });
    const inWindowDep = makeTermDeposit("dep-window", {
      balance: 150_000,
      annualRate: 0,
      startDate: "2026-04-01",
      balanceAnchorDate: "2026-04-01",
      maturityDate: "2026-04-20",
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-later" },
    });

    const engineHandler = createMaturityTransitionHandler();
    const engineResult = runAccrualEngine({
      instruments: [rfDep, savLaterAnchor, inWindowDep],
      calculationAnchorDate: "2026-04-01",
      horizonMonths: 1,
      hooks: { onMaturityTransition: engineHandler.onMaturityTransition },
    });

    // roll-forward transfer on 2026-03-15 did not double-credit sav-later (anchor 2026-04-01);
    // only in-window transfer on 2026-04-20 credited 150_000 onto 300_000 = 450_000
    expect(
      engineResult.instruments.find((item) => item.id === "sav-later")?.balance,
    ).toBe(450_000);
    expect(engineHandler.getEvents()).toEqual([
      {
        date: "2026-04-20",
        sourceInstrumentId: "dep-window",
        currency: "RUB",
        actionKind: "transfer",
        outcome: "transfer",
        targetInstrumentId: "sav-later",
        totalPrincipal: 150_000,
        movedAmount: 150_000,
        withdrawnAmount: 0,
      },
    ]);
    expect(engineHandler.getWarnings()).toEqual([]);
  });
});
