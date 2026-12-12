import { runAccrualEngine } from "@/features/projection-engine/engine/accrual-engine";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  AccrualEngineInput,
  IntradayPhase,
} from "@/features/projection-engine/models/simulation";
import type { CurrencyCode } from "@/models/currency";
import { roundToCurrencyMinorUnits } from "@/utils/currency";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

describe("runAccrualEngine validation", () => {
  it("rejects invalid input shapes, horizonMonths, and roll-forward bounds with RangeError", () => {
    expect(() =>
      runAccrualEngine(null as unknown as AccrualEngineInput),
    ).toThrow(RangeError);

    expect(() =>
      runAccrualEngine({
        instruments: [],
        calculationAnchorDate: "2026-02-29" as CalendarDate,
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runAccrualEngine({
        instruments: [],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 0,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runAccrualEngine({
        instruments: [],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 121,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runAccrualEngine({
        instruments: [],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1.5,
      }),
    ).toThrow(RangeError);

    // > 120 months prior roll-forward throws RangeError
    expect(() =>
      runAccrualEngine({
        instruments: [
          createSavingsAccount({
            startDate: "2016-09-01",
            balanceAnchorDate: "2016-09-30",
          }),
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    // exact 120 months prior roll-forward is accepted
    expect(() =>
      runAccrualEngine({
        instruments: [
          createSavingsAccount({
            startDate: "2016-10-01",
            balanceAnchorDate: "2016-10-01",
          }),
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).not.toThrow();
  });

  it("rejects duplicate IDs, empty IDs, negative/non-finite numbers, and invalid currencies", () => {
    expect(() =>
      runAccrualEngine({
        instruments: [
          createTermDeposit({ id: "dup" }),
          createSavingsAccount({ id: "dup" }),
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runAccrualEngine({
        instruments: [createTermDeposit({ id: "" })],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runAccrualEngine({
        instruments: [createTermDeposit({ balance: -1 })],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runAccrualEngine({
        instruments: [createTermDeposit({ annualRate: Number.NaN })],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runAccrualEngine({
        instruments: [
          createTermDeposit({ currency: "EUR" as unknown as CurrencyCode }),
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);
  });

  it("rejects inconsistent date invariants and invalid min_monthly_balance schedule", () => {
    // balanceAnchorDate > calculationAnchorDate for active instrument
    expect(() =>
      runAccrualEngine({
        instruments: [
          createTermDeposit({
            startDate: "2026-09-01",
            balanceAnchorDate: "2026-10-02",
          }),
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    // balanceAnchorDate < startDate
    expect(() =>
      runAccrualEngine({
        instruments: [
          createTermDeposit({
            startDate: "2026-09-15",
            balanceAnchorDate: "2026-09-14",
          }),
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    // future-starting instrument with balanceAnchorDate !== startDate
    expect(() =>
      runAccrualEngine({
        instruments: [
          createTermDeposit({
            startDate: "2026-11-15",
            balanceAnchorDate: "2026-10-01",
          }),
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 3,
      }),
    ).toThrow(RangeError);

    // maturityDate <= startDate
    expect(() =>
      runAccrualEngine({
        instruments: [
          createTermDeposit({
            startDate: "2026-10-01",
            balanceAnchorDate: "2026-10-01",
            maturityDate: "2026-10-01",
          }),
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    // min_monthly_balance requires first_day_of_month
    expect(() =>
      runAccrualEngine({
        instruments: [
          createSavingsAccount({
            accrualBasis: "min_monthly_balance",
            payoutSchedule: { kind: "last_day_of_month" },
          }),
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    // day_of_month out of range
    expect(() =>
      runAccrualEngine({
        instruments: [
          createTermDeposit({
            payoutSchedule: { kind: "day_of_month", day: 32 },
          }),
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);
  });
});

describe("runAccrualEngine determinism and lifecycle", () => {
  it("handles empty instruments array and leaves inputs unmutated with identical repeated runs", () => {
    const emptyResult = runAccrualEngine({
      instruments: [],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 2,
    });
    expect(emptyResult.instruments).toEqual([]);
    expect(emptyResult.payoutEvents).toEqual([]);
    expect(emptyResult.monthlySnapshots).toHaveLength(2);
    expect(emptyResult.totals).toEqual({
      totalAccrued: 0,
      totalPaid: 0,
      totalRouted: 0,
      totalWithdrawn: 0,
    });

    const input: AccrualEngineInput = {
      instruments: [
        createTermDeposit({
          id: "dep-1",
          startDate: "2026-09-01",
          balanceAnchorDate: "2026-10-01",
          maturityDate: "2027-01-01",
          interestRouting: { kind: "transfer", targetInstrumentId: "sav-1" },
        }),
        createSavingsAccount({
          id: "sav-1",
          startDate: "2026-09-01",
          balanceAnchorDate: "2026-10-01",
        }),
      ],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 3,
    };
    const snapshotBefore = JSON.stringify(input);
    const first = runAccrualEngine(input);
    const second = runAccrualEngine(input);

    expect(JSON.stringify(input)).toBe(snapshotBefore);
    expect(first).toEqual(second);
  });

  it("is permutation-invariant across instrument array order", () => {
    const dep = createTermDeposit({
      id: "b-dep",
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-03-01",
      interestRouting: { kind: "transfer", targetInstrumentId: "a-sav" },
    });
    const sav = createSavingsAccount({
      id: "a-sav",
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
    });

    const first = runAccrualEngine({
      instruments: [dep, sav],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 3,
    });
    const second = runAccrualEngine({
      instruments: [sav, dep],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 3,
    });

    expect(first).toEqual(second);
  });

  it("keeps future-starting instruments dormant until startDate + 1 and matured deposits at 0", () => {
    const future = createTermDeposit({
      id: "future",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-11-15",
      balanceAnchorDate: "2026-11-15",
      maturityDate: "2027-11-15",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });
    const matured = createTermDeposit({
      id: "matured",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2025-09-15",
      balanceAnchorDate: "2026-09-16",
      maturityDate: "2026-09-15",
      interestRouting: { kind: "capitalize" },
    });
    let maturityHookCalledForMatured = false;

    const result = runAccrualEngine({
      instruments: [future, matured],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 2,
      hooks: {
        onMaturityTransition: (_ctx, ids) => {
          if (ids.includes("matured")) {
            maturityHookCalledForMatured = true;
          }
        },
      },
    });

    const futureState = result.instruments.find((i) => i.id === "future");
    const maturedState = result.instruments.find((i) => i.id === "matured");

    expect(maturityHookCalledForMatured).toBe(false);
    expect(maturedState).toEqual({
      id: "matured",
      status: "matured",
      balance: 100_000,
      unroundedAccrued: 0,
      totalAccrued: 0,
      totalPaid: 0,
    });

    // Oct 31 snapshot: future is still dormant
    expect(result.monthlySnapshots[0]?.instruments).toContainEqual({
      id: "future",
      status: "dormant",
      balance: 100_000,
      unroundedAccrued: 0,
    });

    // Nov 16..30 = 15 days accrued in November
    const expectedAccrued = (100_000 * 0.12 * 15) / 365;
    const expectedPaid = roundToCurrencyMinorUnits(expectedAccrued, "RUB");
    expect(futureState?.status).toBe("active");
    expect(futureState?.totalAccrued).toBeCloseTo(expectedAccrued, 10);
    expect(futureState?.totalPaid).toBe(expectedPaid);
  });
});

describe("runAccrualEngine calendar-day accrual and payout schedules", () => {
  it("accrues across leap-year boundary with opening date excluded and maturity date included", () => {
    const deposit = createTermDeposit({
      id: "leap-dep",
      balance: 1_000_000,
      annualRate: 0.12,
      startDate: "2027-12-31",
      balanceAnchorDate: "2027-12-31",
      maturityDate: "2028-01-02",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
    });

    const result = runAccrualEngine({
      instruments: [deposit],
      calculationAnchorDate: "2027-12-31",
      horizonMonths: 1,
    });

    // 2027-12-31 accrues 0; 2028-01-01 and 2028-01-02 accrue at /366; 2028-01-03+ accrues 0
    const expectedUnrounded = (1_000_000 * 0.12 * 2) / 366;
    const expectedPaid = roundToCurrencyMinorUnits(expectedUnrounded, "RUB");

    expect(result.instruments[0]).toEqual({
      id: "leap-dep",
      status: "matured",
      balance: 1_000_000,
      unroundedAccrued: 0,
      totalAccrued: expectedUnrounded,
      totalPaid: expectedPaid,
    });
    expect(result.payoutEvents).toHaveLength(1);
    expect(result.payoutEvents[0]).toMatchObject({
      date: "2028-01-02",
      amount: expectedPaid,
      isMaturityPayout: true,
    });
  });

  it("handles start-of-day anchor semantics for full-month vs mid-month anchor", () => {
    const fullMonth = createTermDeposit({
      id: "full",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-09-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });
    const midMonth = createTermDeposit({
      id: "mid",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-15",
      maturityDate: "2027-09-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });

    const fullResult = runAccrualEngine({
      instruments: [fullMonth],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 1,
    });
    const midResult = runAccrualEngine({
      instruments: [midMonth],
      calculationAnchorDate: "2026-10-15",
      horizonMonths: 1,
    });

    // 31 days in October at 100/day = 3100
    expect(fullResult.instruments[0]?.totalPaid).toBe(3100);
    // Oct 15..31 (17 days) + Nov 1..14 (14 days) = 31 days; Oct 31 payout = 1700
    expect(midResult.payoutEvents[0]).toMatchObject({
      date: "2026-10-31",
      amount: 1700,
    });
    expect(midResult.endDate).toBe("2026-11-15");
    // final snapshot on mid-month endDate - 1 = 2026-11-14
    expect(midResult.monthlySnapshots.map((s) => s.date)).toEqual([
      "2026-10-31",
      "2026-11-14",
    ]);
  });

  it("supports day_of_month clamping, mid-month maturity final payout, and sub-minor carry-over", () => {
    const day31 = createTermDeposit({
      id: "day-31",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-01-31",
      balanceAnchorDate: "2026-02-01",
      maturityDate: "2026-05-15",
      payoutSchedule: { kind: "day_of_month", day: 31 },
      interestRouting: { kind: "withdraw" },
    });

    const result = runAccrualEngine({
      instruments: [day31],
      calculationAnchorDate: "2026-02-01",
      horizonMonths: 4,
    });

    expect(
      result.payoutEvents.map((e) => [e.date, e.isMaturityPayout]),
    ).toEqual([
      ["2026-02-28", false],
      ["2026-03-31", false],
      ["2026-04-30", false],
      ["2026-05-15", true],
    ]);

    // sub-minor-unit carry-over: daily interest = 10 * 0.1 / 365 = 0.0027397...
    // day 1 (2026-10-02): ~0.00274 -> rounds to 0.00 -> no payout, carries over
    // day 2 (2026-10-03): ~0.00548 -> rounds to 0.01 -> payout emitted on 2026-10-03? Wait:
    // test with day_of_month = 2 in Oct (1 active day: 2026-10-02 = 0.00274 -> 0) and Nov 2 (32 days = 0.08767 -> 0.09)
    const tiny = createTermDeposit({
      id: "tiny",
      balance: 10,
      annualRate: 0.1,
      startDate: "2026-10-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-10-01",
      payoutSchedule: { kind: "day_of_month", day: 2 },
      interestRouting: { kind: "withdraw" },
    });

    const tinyResult = runAccrualEngine({
      instruments: [tiny],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 2,
    });

    expect(tinyResult.payoutEvents).toHaveLength(1);
    expect(tinyResult.payoutEvents[0]).toMatchObject({
      date: "2026-11-02",
      amount: 0.09,
    });
  });
});

describe("runAccrualEngine min_monthly_balance savings accounts", () => {
  it("includes 1st-of-month capitalization and incoming transfers in new month minBalance, ignores mid-month inflows, and lowers minBalance on outflows", () => {
    const sav = createSavingsAccount({
      id: "sav-min",
      balance: 50_000,
      annualRate: 0.12,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      accrualBasis: "min_monthly_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });
    const dep = createTermDeposit({
      id: "dep-feeder",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-09-30",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-min" },
    });

    const result = runAccrualEngine({
      instruments: [sav, dep],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 3,
      hooks: {
        onScheduledCashFlow: (ctx) => {
          // mid-month inflow on Oct 15 should not raise October minBalance
          if (ctx.date === "2026-10-15") {
            ctx.creditBalance("sav-min", 10_000);
          }
          // outflow on Oct 20 lowers October minBalance from 50,000 to 35,000
          if (ctx.date === "2026-10-20") {
            ctx.debitBalance("sav-min", 25_000);
          }
        },
      },
    });

    // October settled on 2026-11-01 using minBalance=35,000 for 31 days
    const octSavPayout = roundToCurrencyMinorUnits(
      35_000 * 0.12 * (31 / 365),
      "RUB",
    );
    const octDepPayout = roundToCurrencyMinorUnits(
      ((100_000 * 0.12) / 365) * 31,
      "RUB",
    );
    const novMinBalance = 35_000 + octSavPayout + octDepPayout;
    const novSavPayout = roundToCurrencyMinorUnits(
      novMinBalance * 0.12 * (30 / 365),
      "RUB",
    );
    const novDepPayout = roundToCurrencyMinorUnits(
      ((100_000 * 0.12) / 365) * 30,
      "RUB",
    );

    expect(result.payoutEvents).toContainEqual(
      expect.objectContaining({
        date: "2026-11-01",
        sourceInstrumentId: "sav-min",
        amount: octSavPayout,
        routingOutcome: "capitalize",
      }),
    );
    expect(result.payoutEvents).toContainEqual(
      expect.objectContaining({
        date: "2026-11-01",
        sourceInstrumentId: "dep-feeder",
        amount: octDepPayout,
        routingOutcome: "transfer",
        targetInstrumentId: "sav-min",
      }),
    );
    expect(result.payoutEvents).toContainEqual(
      expect.objectContaining({
        date: "2026-12-01",
        sourceInstrumentId: "sav-min",
        amount: novSavPayout,
        routingOutcome: "capitalize",
      }),
    );

    expect(result.instruments.find((i) => i.id === "sav-min")?.balance).toBe(
      novMinBalance + novSavPayout + novDepPayout,
    );
  });

  it("settles December across year boundary using December's year day-count", () => {
    // 2027 is 365 days; 2028 is 366 days; Jan 1 2028 settlement must use 365
    const sav = createSavingsAccount({
      id: "sav-year",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2027-11-30",
      balanceAnchorDate: "2027-12-01",
      accrualBasis: "min_monthly_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });

    const result = runAccrualEngine({
      instruments: [sav],
      calculationAnchorDate: "2027-12-01",
      horizonMonths: 2,
    });

    // 31 days in Dec 2027 at 365_000 * 0.1 / 365 = 3100 exact
    expect(result.payoutEvents).toHaveLength(1);
    expect(result.payoutEvents[0]).toMatchObject({
      date: "2028-01-01",
      amount: 3100,
    });
  });
});

describe("runAccrualEngine intraday ordering, hooks, routing fallbacks, and roll-forward", () => {
  it("executes 6 intraday phases in strict order and marks matured before onMaturityTransition", () => {
    const phasesSeen: IntradayPhase[] = [];
    let statusDuringHook: string | undefined;

    const dep = createTermDeposit({
      id: "dep-mat",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-10-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-10-02",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-target" },
    });
    const sav = createSavingsAccount({
      id: "sav-target",
      balance: 0,
      annualRate: 0.365,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });

    const result = runAccrualEngine({
      instruments: [dep, sav],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 1,
      hooks: {
        onMaturityTransition: (ctx, maturedIds) => {
          phasesSeen.push(ctx.phase);
          if (maturedIds.includes("dep-mat")) {
            statusDuringHook = ctx.getInstrumentState("dep-mat")?.status;
          }
        },
        onScheduledCashFlow: (ctx) => {
          if (ctx.date === "2026-10-02") {
            phasesSeen.push(ctx.phase);
          }
        },
        onTaxAndExpenseOutflow: (ctx) => {
          if (ctx.date === "2026-10-02") {
            phasesSeen.push(ctx.phase);
          }
        },
      },
    });

    expect(statusDuringHook).toBe("matured");
    expect(phasesSeen).toEqual([
      "maturity_transition",
      "scheduled_cash_flow",
      "tax_and_expense_outflow",
    ]);

    // dep pays 100 RUB on 2026-10-02; sav receives 100 on 2026-10-02 after phase 1,
    // so sav accrues on 100 RUB for Oct 3..31 = 29 days (29 * 0.1 = 2.90 RUB)
    expect(
      result.instruments.find((i) => i.id === "sav-target")?.totalPaid,
    ).toBe(2.9);
  });

  it("emits structured fallback warnings on cyclic, dormant, and same-day-maturing targets", () => {
    const a = createSavingsAccount({
      id: "a",
      balance: 100_000,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "b" },
    });
    const b = createSavingsAccount({
      id: "b",
      balance: 100_000,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "a" },
    });
    const depToDormant = createTermDeposit({
      id: "c-to-dormant",
      balance: 100_000,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-09-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "d-future" },
    });
    const futureTarget = createSavingsAccount({
      id: "d-future",
      balance: 0,
      startDate: "2026-11-15",
      balanceAnchorDate: "2026-11-15",
      payoutSchedule: { kind: "last_day_of_month" },
    });
    const maturingTarget = createTermDeposit({
      id: "e-maturing",
      balance: 100_000,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-10-31",
      capabilities: { replenishable: true, partialWithdrawalAllowed: false },
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
    });
    const depToMaturing = createTermDeposit({
      id: "f-to-maturing",
      balance: 100_000,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-09-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "e-maturing" },
    });

    const result = runAccrualEngine({
      instruments: [
        a,
        b,
        depToDormant,
        futureTarget,
        maturingTarget,
        depToMaturing,
      ],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 1,
    });

    expect(
      result.warnings.map((w) => [w.sourceInstrumentId, w.reason]),
    ).toEqual([
      ["a", "routing_cycle"],
      ["b", "routing_cycle"],
      ["c-to-dormant", "target_dormant"],
      ["f-to-maturing", "target_matured"],
    ]);
    expect(result.totals.totalRouted).toBe(0);
    expect(result.totals.totalWithdrawn).toBe(result.totals.totalPaid);
  });

  it("rolls forward without double-crediting anchored targets and isolates roll-forward events", () => {
    const dep = createTermDeposit({
      id: "dep-rf",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-08-31",
      balanceAnchorDate: "2026-09-01",
      maturityDate: "2027-08-31",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-rf" },
    });
    const sav = createSavingsAccount({
      id: "sav-rf",
      balance: 50_000,
      annualRate: 0.1,
      startDate: "2026-08-31",
      balanceAnchorDate: "2026-10-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });

    const result = runAccrualEngine({
      instruments: [dep, sav],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 1,
    });

    // Sep 30 payout (3000) is < sav.balanceAnchorDate (2026-10-01), so sav is NOT double-credited;
    // Oct 31 payout (3100) IS credited to sav (balance becomes 53,100)
    expect(result.instruments.find((i) => i.id === "sav-rf")?.balance).toBe(
      53_100,
    );
    // payoutEvents and totals exclude the historical Sep 30 payout
    expect(result.payoutEvents).toHaveLength(2);
    expect(result.payoutEvents.every((e) => e.date === "2026-10-31")).toBe(
      true,
    );
  });

  it("credits first_day_of_month roll-forward payout on calculationAnchorDate", () => {
    const dep = createTermDeposit({
      id: "dep-first",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-08-31",
      balanceAnchorDate: "2026-09-01",
      maturityDate: "2027-08-31",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-first" },
    });
    const sav = createSavingsAccount({
      id: "sav-first",
      balance: 10_000,
      annualRate: 0,
      startDate: "2026-08-31",
      balanceAnchorDate: "2026-10-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });

    const capDep = createTermDeposit({
      id: "dep-cap-first",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-08-31",
      balanceAnchorDate: "2026-09-01",
      maturityDate: "2027-08-31",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });

    const result = runAccrualEngine({
      instruments: [dep, sav, capDep],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 1,
    });

    // Oct 1 payout settles 30 days of Sep (3000) and IS >= sav.balanceAnchorDate (2026-10-01)
    expect(result.instruments.find((i) => i.id === "sav-first")?.balance).toBe(
      13_000,
    );
    expect(
      result.instruments.find((i) => i.id === "dep-first")?.totalAccrued,
    ).toBeCloseTo(3100, 10);
    expect(
      result.instruments.find((i) => i.id === "dep-first")?.totalPaid,
    ).toBe(3000);
    // capitalize deposit must not emit a spurious Sep 1 payout; Oct 1 payout is exact 3000
    expect(
      result.instruments.find((i) => i.id === "dep-cap-first")?.balance,
    ).toBe(368_000);
    expect(result.payoutEvents).toHaveLength(2);
    expect(result.payoutEvents).toContainEqual(
      expect.objectContaining({
        date: "2026-10-01",
        sourceInstrumentId: "dep-first",
        amount: 3000,
        routingOutcome: "transfer",
        targetInstrumentId: "sav-first",
      }),
    );
  });
});

describe("runAccrualEngine additional edge cases", () => {
  it("does not emit a Day-1 payout for daily_balance with first_day_of_month starting at calculationAnchorDate", () => {
    const sav = createSavingsAccount({
      id: "sav-daily-first",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      accrualBasis: "daily_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });

    const result = runAccrualEngine({
      instruments: [sav],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 2,
    });

    expect(result.payoutEvents).toHaveLength(1);
    expect(result.payoutEvents[0]).toMatchObject({
      date: "2026-11-01",
      amount: 3100,
      routingOutcome: "capitalize",
    });
  });

  it("handles min_monthly_balance startDate on 1st of month, Day-1 Phase 5 outflow, and roll-forward totalAccrued isolation", () => {
    const savStart1st = createSavingsAccount({
      id: "sav-start-1st",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-10-01",
      balanceAnchorDate: "2026-10-01",
      accrualBasis: "min_monthly_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });
    const savRf = createSavingsAccount({
      id: "sav-rf-min",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-08-31",
      balanceAnchorDate: "2026-09-01",
      accrualBasis: "min_monthly_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });

    const result = runAccrualEngine({
      instruments: [savStart1st, savRf],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 2,
      hooks: {
        onScheduledCashFlow: (ctx) => {
          if (ctx.date === "2026-10-01") {
            ctx.debitBalance("sav-start-1st", 100_000);
          }
        },
      },
    });

    // savStart1st: 30 active days in Oct (Oct 2..31) with Day-1 outflow lowering minBalance to 265,000
    const expectedStart1stOct = roundToCurrencyMinorUnits(
      265_000 * 0.1 * (30 / 365),
      "RUB",
    );
    expect(result.payoutEvents).toContainEqual(
      expect.objectContaining({
        date: "2026-11-01",
        sourceInstrumentId: "sav-start-1st",
        amount: expectedStart1stOct,
      }),
    );

    // savRf: Sep 1..30 (3000) paid on Oct 1, but 0 accrued inside window during Sep -> only Oct (3100) counts in totalAccrued
    const savRfState = result.instruments.find((i) => i.id === "sav-rf-min");
    expect(savRfState?.totalPaid).toBe(6100);
    expect(savRfState?.totalAccrued).toBeCloseTo(3100, 10);
  });

  it("isolates roll-forward warnings and handles remaining fallback reasons", () => {
    const rfSource = createTermDeposit({
      id: "a-rf-fallback",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-08-31",
      balanceAnchorDate: "2026-09-01",
      maturityDate: "2026-09-30",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "transfer", targetInstrumentId: "missing-id" },
    });
    const selfLoop = createSavingsAccount({
      id: "b-self",
      balance: 100_000,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "b-self" },
    });
    const toMissing = createTermDeposit({
      id: "c-missing",
      balance: 100_000,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-09-30",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "nope" },
    });
    const closed = createTermDeposit({
      id: "d-closed",
      balance: 100_000,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-09-30",
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });
    const toClosed = createTermDeposit({
      id: "e-to-closed",
      balance: 100_000,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-09-30",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "d-closed" },
    });
    const usdToRub = createTermDeposit({
      id: "f-usd",
      currency: "USD",
      balance: 10_000,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-09-30",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "d-closed" },
    });

    const result = runAccrualEngine({
      instruments: [rfSource, selfLoop, toMissing, closed, toClosed, usdToRub],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 1,
    });

    // roll-forward warning on 2026-09-30 from a-rf-fallback is excluded
    expect(
      result.warnings.map((w) => [w.sourceInstrumentId, w.reason]),
    ).toEqual([
      ["b-self", "self_cycle"],
      ["c-missing", "missing_target"],
      ["e-to-closed", "target_not_replenishable"],
      ["f-usd", "currency_mismatch"],
    ]);
  });

  it("handles maturityDate === balanceAnchorDate, maturity on endDate, and sub-minor maturity carry-over", () => {
    const sameDayMat = createTermDeposit({
      id: "same-day-mat",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-10-01",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "capitalize" },
    });
    const endDateMat = createTermDeposit({
      id: "end-date-mat",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-11-01",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
    });
    const tinyMat = createTermDeposit({
      id: "tiny-mat",
      balance: 10,
      annualRate: 0.1,
      startDate: "2026-10-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-10-02",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
    });

    const result = runAccrualEngine({
      instruments: [sameDayMat, endDateMat, tinyMat],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 1,
    });

    expect(result.instruments.find((i) => i.id === "same-day-mat")).toEqual({
      id: "same-day-mat",
      status: "matured",
      balance: 365_100,
      unroundedAccrued: 0,
      totalAccrued: 100,
      totalPaid: 100,
    });
    expect(
      result.instruments.find((i) => i.id === "end-date-mat")?.status,
    ).toBe("active");
    expect(result.instruments.find((i) => i.id === "tiny-mat")?.totalPaid).toBe(
      0,
    );
  });

  it("enforces hook balance guards, validates malformed instrument shapes, normalizes -0, and keeps startDate >= endDate dormant", () => {
    const sav = createSavingsAccount({
      id: "sav-hook",
      balance: -0,
      annualRate: 0,
      startDate: "2026-10-01",
      balanceAnchorDate: "2026-10-01",
    });
    const beyondEnd = createTermDeposit({
      id: "beyond-end",
      startDate: "2026-11-01",
      balanceAnchorDate: "2026-11-01",
      maturityDate: "2027-11-01",
    });

    const res = runAccrualEngine({
      instruments: [sav, beyondEnd],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 1,
      hooks: {
        onScheduledCashFlow: (ctx) => {
          if (ctx.date === "2026-10-01") {
            expect(ctx.getAllInstrumentStates()).toHaveLength(2);
            expect(() => ctx.creditBalance("unknown", 10)).toThrow(RangeError);
            expect(() => ctx.debitBalance("sav-hook", 1)).toThrow(RangeError);
            expect(() => ctx.creditBalance("sav-hook", -5)).toThrow(RangeError);
          }
        },
      },
    });

    expect(
      Object.is(res.instruments.find((i) => i.id === "sav-hook")?.balance, -0),
    ).toBe(false);
    expect(res.instruments.find((i) => i.id === "beyond-end")?.status).toBe(
      "dormant",
    );

    // historical year 0005-01-01 with empty portfolio does not throw
    expect(() =>
      runAccrualEngine({
        instruments: [],
        calculationAnchorDate: "0005-01-01",
        horizonMonths: 1,
      }),
    ).not.toThrow();

    // malformed instrument shapes reject with RangeError
    expect(() =>
      runAccrualEngine({
        instruments: [[] as unknown as ReturnType<typeof createTermDeposit>],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runAccrualEngine({
        instruments: [
          {
            ...createTermDeposit(),
            kind: "bond",
          } as unknown as ReturnType<typeof createTermDeposit>,
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runAccrualEngine({
        instruments: [
          {
            ...createTermDeposit(),
            capabilities: null,
          } as unknown as ReturnType<typeof createTermDeposit>,
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runAccrualEngine({
        instruments: [
          {
            ...createTermDeposit(),
            interestRouting: { kind: "reinvest" },
          } as unknown as ReturnType<typeof createTermDeposit>,
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);
  });
});
