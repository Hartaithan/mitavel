import { runAccrualEngine } from "@/features/projection-engine/engine/accrual-engine";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowRule,
  CashFlowSchedule,
} from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  InstrumentLifecycleStatus,
  InstrumentRuntimeState,
  IntradayHookContext,
} from "@/features/projection-engine/models/simulation";
import {
  assertValidCashFlowRules,
  createCashFlowScheduleHandler,
  matchesCashFlowSchedule,
  validateCashFlowRules,
} from "@/features/projection-engine/utils/cash-flow-schedule";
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

const makeOneOffRule = (
  id: string,
  overrides: Partial<CashFlowRule> = {},
): CashFlowRule => ({
  id,
  direction: "contribution",
  targetInstrumentId: "sav-1",
  amount: 10_000,
  schedule: { kind: "one_off", date: "2026-04-10" },
  ...overrides,
});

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
  readonly getCreditCalls: () => number;
  readonly getDebitCalls: () => number;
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

  let creditCalls = 0;
  let debitCalls = 0;

  const toRuntimeState = (entry: MockEntry): InstrumentRuntimeState => ({
    instrument: entry.instrument,
    status: entry.status,
    balance: entry.balance,
    unroundedAccrued: 0,
  });

  const context: IntradayHookContext = {
    date: options.date,
    phase: "scheduled_cash_flow",
    isRollForward: options.isRollForward ?? false,
    getInstrumentState: (id) => {
      const found = map.get(id);
      if (found === undefined) return undefined;
      return toRuntimeState(found);
    },
    getAllInstrumentStates: () => [...map.values()].map(toRuntimeState),
    creditBalance: (id, amount) => {
      creditCalls += 1;
      const target = map.get(id);
      if (!target) {
        throw new RangeError(`Unknown instrument "${id}".`);
      }
      target.balance += amount;
    },
    debitBalance: (id, amount) => {
      debitCalls += 1;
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
    getCreditCalls: () => creditCalls,
    getDebitCalls: () => debitCalls,
  };
};

describe("assertValidCashFlowRules", () => {
  it("accepts valid one_off and all recurring cadences", () => {
    const rules: CashFlowRule[] = [
      makeOneOffRule("cf-one-off", {
        name: "Bonus",
        direction: "contribution",
        schedule: { kind: "one_off", date: "2026-04-15" },
      }),
      {
        id: "cf-weekly",
        direction: "withdrawal",
        targetInstrumentId: "sav-1",
        amount: 2_500,
        schedule: {
          kind: "recurring",
          cadence: "weekly",
          startDate: "2026-04-01",
          endDate: "2026-04-01",
        },
      },
      {
        id: "cf-biweekly",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 5_000,
        schedule: {
          kind: "recurring",
          cadence: "biweekly",
          startDate: "2026-04-01",
        },
      },
      {
        id: "cf-monthly",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 10_000,
        schedule: {
          kind: "recurring",
          cadence: "monthly",
          startDate: "2026-01-31",
          endDate: "2026-12-31",
          dayOfMonth: 31,
        },
      },
      {
        id: "cf-quarterly",
        direction: "withdrawal",
        targetInstrumentId: "sav-1",
        amount: 15_000,
        schedule: {
          kind: "recurring",
          cadence: "quarterly",
          startDate: "2026-01-01",
          dayOfMonth: 1,
        },
      },
      {
        id: "cf-annual",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 50_000,
        schedule: {
          kind: "recurring",
          cadence: "annual",
          startDate: "2026-02-28",
        },
      },
    ];

    expect(() => assertValidCashFlowRules(rules)).not.toThrow();
    expect(() => assertValidCashFlowRules([])).not.toThrow();
  });

  it("throws RangeError when rules is not an array or contains non-plain-object items", () => {
    expect(() =>
      assertValidCashFlowRules(null as unknown as CashFlowRule[]),
    ).toThrow(RangeError);
    expect(() =>
      assertValidCashFlowRules([null as unknown as CashFlowRule]),
    ).toThrow(RangeError);
  });

  it("throws RangeError on empty, whitespace, non-string, or duplicate rule ids", () => {
    expect(() => assertValidCashFlowRules([makeOneOffRule("")])).toThrow(
      RangeError,
    );
    expect(() => assertValidCashFlowRules([makeOneOffRule("   ")])).toThrow(
      RangeError,
    );
    expect(() =>
      assertValidCashFlowRules([makeOneOffRule(42 as unknown as string)]),
    ).toThrow(RangeError);
    expect(() =>
      assertValidCashFlowRules([
        makeOneOffRule("dup-id"),
        makeOneOffRule("dup-id"),
      ]),
    ).toThrow(RangeError);
  });

  it("throws RangeError on invalid direction or empty targetInstrumentId", () => {
    expect(() =>
      assertValidCashFlowRules([
        makeOneOffRule("bad-dir", {
          direction: "transfer" as unknown as CashFlowRule["direction"],
        }),
      ]),
    ).toThrow(RangeError);

    for (const badTarget of ["", "   ", 123 as unknown as string]) {
      expect(() =>
        assertValidCashFlowRules([
          makeOneOffRule("bad-target", { targetInstrumentId: badTarget }),
        ]),
      ).toThrow(RangeError);
    }
  });

  it("throws RangeError when amount is zero, negative, NaN, Infinity, or non-number", () => {
    for (const badAmount of [
      0,
      -500,
      Number.NaN,
      Infinity,
      -Infinity,
      "100" as unknown as number,
    ]) {
      expect(() =>
        assertValidCashFlowRules([
          makeOneOffRule("bad-amount", { amount: badAmount }),
        ]),
      ).toThrow(RangeError);
    }
  });

  it("throws RangeError on invalid schedule shape, kind, cadence, or dates", () => {
    expect(() =>
      assertValidCashFlowRules([
        makeOneOffRule("bad-sched", {
          schedule: null as unknown as CashFlowSchedule,
        }),
      ]),
    ).toThrow(RangeError);

    expect(() =>
      assertValidCashFlowRules([
        makeOneOffRule("bad-kind", {
          schedule: { kind: "daily" } as unknown as CashFlowSchedule,
        }),
      ]),
    ).toThrow(RangeError);

    expect(() =>
      assertValidCashFlowRules([
        makeOneOffRule("bad-one-off-date", {
          schedule: { kind: "one_off", date: "2026-02-30" as CalendarDate },
        }),
      ]),
    ).toThrow(RangeError);

    expect(() =>
      assertValidCashFlowRules([
        makeOneOffRule("bad-cadence", {
          schedule: {
            kind: "recurring",
            cadence: "daily" as unknown as "weekly",
            startDate: "2026-04-01",
          },
        }),
      ]),
    ).toThrow(RangeError);

    expect(() =>
      assertValidCashFlowRules([
        makeOneOffRule("bad-start-date", {
          schedule: {
            kind: "recurring",
            cadence: "monthly",
            startDate: "not-a-date" as CalendarDate,
          },
        }),
      ]),
    ).toThrow(RangeError);

    expect(() =>
      assertValidCashFlowRules([
        makeOneOffRule("bad-end-date", {
          schedule: {
            kind: "recurring",
            cadence: "monthly",
            startDate: "2026-04-01",
            endDate: "2026-04-31" as CalendarDate,
          },
        }),
      ]),
    ).toThrow(RangeError);

    expect(() =>
      assertValidCashFlowRules([
        makeOneOffRule("end-before-start", {
          schedule: {
            kind: "recurring",
            cadence: "monthly",
            startDate: "2026-05-01",
            endDate: "2026-04-30",
          },
        }),
      ]),
    ).toThrow(RangeError);
  });

  it("throws RangeError when dayOfMonth is used on weekly/biweekly or outside integer 1..31", () => {
    for (const cadence of ["weekly", "biweekly"] as const) {
      expect(() =>
        assertValidCashFlowRules([
          makeOneOffRule(`dom-${cadence}`, {
            schedule: {
              kind: "recurring",
              cadence,
              startDate: "2026-04-01",
              dayOfMonth: 1,
            },
          }),
        ]),
      ).toThrow(RangeError);
    }

    for (const badDay of [0, -1, 32, 15.5, Number.NaN]) {
      expect(() =>
        assertValidCashFlowRules([
          makeOneOffRule("bad-dom", {
            schedule: {
              kind: "recurring",
              cadence: "monthly",
              startDate: "2026-04-01",
              dayOfMonth: badDay,
            },
          }),
        ]),
      ).toThrow(RangeError);
    }
  });
});

describe("validateCashFlowRules", () => {
  it("returns valid when all targets exist and satisfy direction capability flags", () => {
    const instruments: ProjectionInstrument[] = [
      makeSavings("sav-1", {
        capabilities: { replenishable: true, partialWithdrawalAllowed: true },
      }),
      makeTermDeposit("dep-1", {
        capabilities: { replenishable: true, partialWithdrawalAllowed: false },
      }),
    ];
    const rules: CashFlowRule[] = [
      makeOneOffRule("cf-1", {
        direction: "contribution",
        targetInstrumentId: "dep-1",
      }),
      makeOneOffRule("cf-2", {
        direction: "withdrawal",
        targetInstrumentId: "sav-1",
      }),
    ];

    expect(validateCashFlowRules(rules, instruments)).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("reports missing_target, target_not_replenishable, and withdrawal_not_allowed in deterministic lexical id order", () => {
    const instruments: ProjectionInstrument[] = [
      makeTermDeposit("dep-locked", {
        capabilities: { replenishable: false, partialWithdrawalAllowed: false },
      }),
      makeSavings("sav-no-withdraw", {
        capabilities: { replenishable: true, partialWithdrawalAllowed: false },
      }),
    ];
    const rules: CashFlowRule[] = [
      makeOneOffRule("cf-z-withdraw", {
        direction: "withdrawal",
        targetInstrumentId: "sav-no-withdraw",
      }),
      makeOneOffRule("cf-m-missing", {
        direction: "contribution",
        targetInstrumentId: "missing-id",
      }),
      makeOneOffRule("cf-a-contrib", {
        direction: "contribution",
        targetInstrumentId: "dep-locked",
      }),
    ];

    const result = validateCashFlowRules(rules, instruments);
    expect(result.valid).toBe(false);
    expect(result.errors.map((err) => [err.ruleId, err.code])).toEqual([
      ["cf-a-contrib", "target_not_replenishable"],
      ["cf-m-missing", "missing_target"],
      ["cf-z-withdraw", "withdrawal_not_allowed"],
    ]);
  });
});

describe("matchesCashFlowSchedule", () => {
  it("matches one_off schedules only on the exact date", () => {
    const schedule: CashFlowSchedule = {
      kind: "one_off",
      date: "2026-04-10",
    };

    expect(matchesCashFlowSchedule(schedule, "2026-04-09")).toBe(false);
    expect(matchesCashFlowSchedule(schedule, "2026-04-10")).toBe(true);
    expect(matchesCashFlowSchedule(schedule, "2026-04-11")).toBe(false);
  });

  it("matches weekly and biweekly cadences with inclusive startDate and endDate bounds", () => {
    const weekly: CashFlowSchedule = {
      kind: "recurring",
      cadence: "weekly",
      startDate: "2026-04-01",
      endDate: "2026-04-15",
    };

    expect(matchesCashFlowSchedule(weekly, "2026-03-25")).toBe(false);
    expect(matchesCashFlowSchedule(weekly, "2026-04-01")).toBe(true);
    expect(matchesCashFlowSchedule(weekly, "2026-04-07")).toBe(false);
    expect(matchesCashFlowSchedule(weekly, "2026-04-08")).toBe(true);
    expect(matchesCashFlowSchedule(weekly, "2026-04-15")).toBe(true);
    expect(matchesCashFlowSchedule(weekly, "2026-04-22")).toBe(false);

    const biweekly: CashFlowSchedule = {
      kind: "recurring",
      cadence: "biweekly",
      startDate: "2026-04-01",
      endDate: "2026-04-29",
    };

    expect(matchesCashFlowSchedule(biweekly, "2026-04-01")).toBe(true);
    expect(matchesCashFlowSchedule(biweekly, "2026-04-08")).toBe(false);
    expect(matchesCashFlowSchedule(biweekly, "2026-04-15")).toBe(true);
    expect(matchesCashFlowSchedule(biweekly, "2026-04-29")).toBe(true);
    expect(matchesCashFlowSchedule(biweekly, "2026-05-13")).toBe(false);
  });

  it("matches monthly schedules with month-end clamping and inclusive endDate", () => {
    const monthly: CashFlowSchedule = {
      kind: "recurring",
      cadence: "monthly",
      startDate: "2026-01-31",
      endDate: "2026-04-30",
      dayOfMonth: 31,
    };

    expect(matchesCashFlowSchedule(monthly, "2026-01-31")).toBe(true);
    expect(matchesCashFlowSchedule(monthly, "2026-02-28")).toBe(true);
    expect(matchesCashFlowSchedule(monthly, "2026-03-31")).toBe(true);
    expect(matchesCashFlowSchedule(monthly, "2026-04-30")).toBe(true);
    expect(matchesCashFlowSchedule(monthly, "2026-05-31")).toBe(false);
  });

  it("matches quarterly schedules anchored to startDate month and explicit dayOfMonth", () => {
    const quarterly: CashFlowSchedule = {
      kind: "recurring",
      cadence: "quarterly",
      startDate: "2026-01-20",
      dayOfMonth: 5,
    };

    expect(matchesCashFlowSchedule(quarterly, "2026-01-05")).toBe(false);
    expect(matchesCashFlowSchedule(quarterly, "2026-01-20")).toBe(false);
    expect(matchesCashFlowSchedule(quarterly, "2026-04-05")).toBe(true);
    expect(matchesCashFlowSchedule(quarterly, "2026-05-05")).toBe(false);
    expect(matchesCashFlowSchedule(quarterly, "2026-07-05")).toBe(true);
  });

  it("matches annual leap-day schedules with clamping on common years", () => {
    const annualLeap: CashFlowSchedule = {
      kind: "recurring",
      cadence: "annual",
      startDate: "2028-02-29",
    };

    expect(matchesCashFlowSchedule(annualLeap, "2028-02-29")).toBe(true);
    expect(matchesCashFlowSchedule(annualLeap, "2029-02-28")).toBe(true);
    expect(matchesCashFlowSchedule(annualLeap, "2029-03-01")).toBe(false);
    expect(matchesCashFlowSchedule(annualLeap, "2032-02-28")).toBe(false);
    expect(matchesCashFlowSchedule(annualLeap, "2032-02-29")).toBe(true);
  });
});

describe("createCashFlowScheduleHandler", () => {
  it("rounds contribution and withdrawal amounts to target currency minor units and skips sub-half-unit amounts", () => {
    const usdSav = makeSavings("sav-usd", { currency: "USD", balance: 1_000 });
    const rubSav = makeSavings("sav-rub", { currency: "RUB", balance: 1_000 });

    const handler = createCashFlowScheduleHandler([
      makeOneOffRule("cf-1-usd-contrib", {
        direction: "contribution",
        targetInstrumentId: "sav-usd",
        amount: 100.236,
      }),
      makeOneOffRule("cf-2-usd-tiny", {
        direction: "contribution",
        targetInstrumentId: "sav-usd",
        amount: 0.001,
      }),
      makeOneOffRule("cf-3-rub-withdraw", {
        direction: "withdrawal",
        targetInstrumentId: "sav-rub",
        amount: 100.654,
      }),
    ]);

    const mock = createMockHookContext(
      [{ instrument: usdSav }, { instrument: rubSav }],
      { date: "2026-04-10" },
    );

    handler.onScheduledCashFlow(mock.context);

    expect(mock.getBalance("sav-usd")).toBe(1_100.24);
    expect(mock.getBalance("sav-rub")).toBe(899.35);
    expect(handler.getEvents()).toEqual([
      {
        date: "2026-04-10",
        ruleId: "cf-1-usd-contrib",
        targetInstrumentId: "sav-usd",
        direction: "contribution",
        currency: "USD",
        requestedAmount: 100.24,
        appliedAmount: 100.24,
      },
      {
        date: "2026-04-10",
        ruleId: "cf-3-rub-withdraw",
        targetInstrumentId: "sav-rub",
        direction: "withdrawal",
        currency: "RUB",
        requestedAmount: 100.65,
        appliedAmount: 100.65,
      },
    ]);
    expect(handler.getWarnings()).toEqual([]);
  });

  it("executes contributions before withdrawals and sorts by lexical id within each direction across mixed schedule kinds", () => {
    const sav = makeSavings("sav-1", { balance: 10_000 });
    const handler = createCashFlowScheduleHandler([
      {
        id: "w-1-recurring",
        direction: "withdrawal",
        targetInstrumentId: "sav-1",
        amount: 12_000,
        schedule: {
          kind: "recurring",
          cadence: "monthly",
          startDate: "2026-04-10",
        },
      },
      {
        id: "c-2-one-off",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 3_000,
        schedule: { kind: "one_off", date: "2026-04-10" },
      },
      {
        id: "c-1-recurring",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 2_000,
        schedule: {
          kind: "recurring",
          cadence: "weekly",
          startDate: "2026-04-03",
        },
      },
      {
        id: "w-2-one-off",
        direction: "withdrawal",
        targetInstrumentId: "sav-1",
        amount: 1_000,
        schedule: { kind: "one_off", date: "2026-04-10" },
      },
    ]);

    const mock = createMockHookContext([{ instrument: sav }], {
      date: "2026-04-10",
    });

    handler.onScheduledCashFlow(mock.context);

    expect(mock.getBalance("sav-1")).toBe(2_000);
    expect(handler.getEvents().map((event) => event.ruleId)).toEqual([
      "c-1-recurring",
      "c-2-one-off",
      "w-1-recurring",
      "w-2-one-off",
    ]);
    expect(handler.getWarnings()).toEqual([]);
  });

  it("avoids false shortfall when same-day contribution precedes withdrawal", () => {
    const sav = makeSavings("sav-1", { balance: 10_000 });
    const handler = createCashFlowScheduleHandler([
      makeOneOffRule("w-withdraw-first-lex", {
        direction: "withdrawal",
        targetInstrumentId: "sav-1",
        amount: 12_000,
      }),
      makeOneOffRule("z-contrib-second-lex", {
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 5_000,
      }),
    ]);

    const mock = createMockHookContext([{ instrument: sav }], {
      date: "2026-04-10",
    });

    handler.onScheduledCashFlow(mock.context);

    expect(mock.getBalance("sav-1")).toBe(3_000);
    expect(handler.getWarnings()).toEqual([]);
    expect(handler.getEvents().map((event) => event.ruleId)).toEqual([
      "z-contrib-second-lex",
      "w-withdraw-first-lex",
    ]);
  });

  it("emits typed cash_flow_skipped warnings and leaves balances untouched for invalid runtime targets", () => {
    const dormantSav = makeSavings("sav-dormant", {
      startDate: "2026-05-01",
      balance: 1_000,
    });
    const maturedDep = makeTermDeposit("dep-matured", {
      balance: 10_000,
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
    });
    const lockedDep = makeTermDeposit("dep-locked", {
      balance: 20_000,
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
    });
    const noWithdrawSav = makeSavings("sav-no-withdraw", {
      balance: 15_000,
      capabilities: { replenishable: true, partialWithdrawalAllowed: false },
    });

    const handler = createCashFlowScheduleHandler([
      makeOneOffRule("r-1-missing", {
        direction: "contribution",
        targetInstrumentId: "missing-inst",
        amount: 500.129,
      }),
      makeOneOffRule("r-2-dormant", {
        direction: "contribution",
        targetInstrumentId: "sav-dormant",
        amount: 1_000,
      }),
      makeOneOffRule("r-3-matured", {
        direction: "contribution",
        targetInstrumentId: "dep-matured",
        amount: 2_000,
      }),
      makeOneOffRule("r-4-not-replenishable", {
        direction: "contribution",
        targetInstrumentId: "dep-locked",
        amount: 3_000,
      }),
      makeOneOffRule("r-5-no-withdrawal", {
        direction: "withdrawal",
        targetInstrumentId: "sav-no-withdraw",
        amount: 4_000,
      }),
    ]);

    const mock = createMockHookContext(
      [
        { instrument: dormantSav, status: "dormant" },
        { instrument: maturedDep, status: "matured" },
        { instrument: lockedDep, status: "active" },
        { instrument: noWithdrawSav, status: "active" },
      ],
      { date: "2026-04-10" },
    );

    handler.onScheduledCashFlow(mock.context);

    expect(mock.getCreditCalls()).toBe(0);
    expect(mock.getDebitCalls()).toBe(0);
    expect(mock.getBalance("sav-dormant")).toBe(1_000);
    expect(mock.getBalance("dep-matured")).toBe(10_000);
    expect(mock.getBalance("dep-locked")).toBe(20_000);
    expect(mock.getBalance("sav-no-withdraw")).toBe(15_000);
    expect(handler.getEvents()).toEqual([]);

    const warnings = handler.getWarnings();
    expect(warnings).toHaveLength(5);
    expect(warnings.map((warning) => [warning.ruleId, warning.code])).toEqual([
      ["r-1-missing", "cash_flow_skipped"],
      ["r-2-dormant", "cash_flow_skipped"],
      ["r-3-matured", "cash_flow_skipped"],
      ["r-4-not-replenishable", "cash_flow_skipped"],
      ["r-5-no-withdrawal", "cash_flow_skipped"],
    ]);

    expect(warnings[0]).toMatchObject({
      code: "cash_flow_skipped",
      reason: "missing_target",
      amount: 500.129,
    });
    expect("currency" in warnings[0]).toBe(false);
    expect(warnings[1]).toMatchObject({
      reason: "target_dormant",
      amount: 1_000,
      currency: "RUB",
    });
    expect(warnings[2]).toMatchObject({
      reason: "target_matured",
      amount: 2_000,
      currency: "RUB",
    });
    expect(warnings[3]).toMatchObject({
      reason: "target_not_replenishable",
      amount: 3_000,
      currency: "RUB",
    });
    expect(warnings[4]).toMatchObject({
      reason: "withdrawal_not_allowed",
      amount: 4_000,
      currency: "RUB",
    });
  });

  it("clamps partial withdrawal shortfalls and skips debitBalance when balance is zero", () => {
    const partialSav = makeSavings("sav-partial", { balance: 15_000 });
    const emptySav = makeSavings("sav-empty", { balance: 0 });

    const handler = createCashFlowScheduleHandler([
      makeOneOffRule("w-partial", {
        direction: "withdrawal",
        targetInstrumentId: "sav-partial",
        amount: 25_000,
      }),
      makeOneOffRule("w-empty", {
        direction: "withdrawal",
        targetInstrumentId: "sav-empty",
        amount: 5_000,
      }),
    ]);

    const mock = createMockHookContext(
      [{ instrument: partialSav }, { instrument: emptySav }],
      { date: "2026-04-10" },
    );

    handler.onScheduledCashFlow(mock.context);

    expect(mock.getBalance("sav-partial")).toBe(0);
    expect(mock.getBalance("sav-empty")).toBe(0);
    expect(mock.getDebitCalls()).toBe(1);
    expect(handler.getEvents()).toEqual([
      {
        date: "2026-04-10",
        ruleId: "w-empty",
        targetInstrumentId: "sav-empty",
        direction: "withdrawal",
        currency: "RUB",
        requestedAmount: 5_000,
        appliedAmount: 0,
      },
      {
        date: "2026-04-10",
        ruleId: "w-partial",
        targetInstrumentId: "sav-partial",
        direction: "withdrawal",
        currency: "RUB",
        requestedAmount: 25_000,
        appliedAmount: 15_000,
      },
    ]);
    expect(handler.getWarnings()).toEqual([
      {
        code: "cash_flow_insufficient_balance",
        date: "2026-04-10",
        ruleId: "w-empty",
        targetInstrumentId: "sav-empty",
        requestedAmount: 5_000,
        appliedAmount: 0,
        currency: "RUB",
        message: expect.any(String),
      },
      {
        code: "cash_flow_insufficient_balance",
        date: "2026-04-10",
        ruleId: "w-partial",
        targetInstrumentId: "sav-partial",
        requestedAmount: 25_000,
        appliedAmount: 15_000,
        currency: "RUB",
        message: expect.any(String),
      },
    ]);
  });

  it("enforces roll-forward anchor guard and suppresses events and warnings during roll-forward", () => {
    const sav = makeSavings("sav-1", {
      balance: 10_000,
      startDate: "2026-03-01",
      balanceAnchorDate: "2026-03-10",
    });

    const handler = createCashFlowScheduleHandler([
      {
        id: "cf-recurring",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 5_000,
        schedule: {
          kind: "recurring",
          cadence: "weekly",
          startDate: "2026-03-05",
        },
      },
      makeOneOffRule("cf-missing", {
        direction: "contribution",
        targetInstrumentId: "missing-id",
        amount: 1_000,
        schedule: { kind: "one_off", date: "2026-03-12" },
      }),
    ]);

    const beforeAnchor = createMockHookContext([{ instrument: sav }], {
      date: "2026-03-05",
      isRollForward: true,
    });
    handler.onScheduledCashFlow(beforeAnchor.context);
    expect(beforeAnchor.getBalance("sav-1")).toBe(10_000);
    expect(beforeAnchor.getCreditCalls()).toBe(0);

    const onOrAfterAnchor = createMockHookContext([{ instrument: sav }], {
      date: "2026-03-12",
      isRollForward: true,
    });
    handler.onScheduledCashFlow(onOrAfterAnchor.context);
    expect(onOrAfterAnchor.getBalance("sav-1")).toBe(15_000);
    expect(onOrAfterAnchor.getCreditCalls()).toBe(1);
    expect(handler.getEvents()).toEqual([]);
    expect(handler.getWarnings()).toEqual([]);
  });

  it("silently skips historical one_off rules before target balanceAnchorDate when not dormant", () => {
    const activeSav = makeSavings("sav-active", {
      balance: 20_000,
      startDate: "2026-04-01",
      balanceAnchorDate: "2026-04-15",
    });
    const dormantSav = makeSavings("sav-dormant", {
      balance: 0,
      startDate: "2026-04-20",
      balanceAnchorDate: "2026-04-20",
    });

    const handler = createCashFlowScheduleHandler([
      makeOneOffRule("cf-historical-active", {
        direction: "contribution",
        targetInstrumentId: "sav-active",
        amount: 5_000,
        schedule: { kind: "one_off", date: "2026-04-10" },
      }),
      makeOneOffRule("cf-historical-dormant", {
        direction: "contribution",
        targetInstrumentId: "sav-dormant",
        amount: 5_000,
        schedule: { kind: "one_off", date: "2026-04-10" },
      }),
    ]);

    const mock = createMockHookContext(
      [
        { instrument: activeSav, status: "active" },
        { instrument: dormantSav, status: "dormant" },
      ],
      { date: "2026-04-10", isRollForward: false },
    );

    handler.onScheduledCashFlow(mock.context);

    expect(mock.getBalance("sav-active")).toBe(20_000);
    expect(mock.getBalance("sav-dormant")).toBe(0);
    expect(mock.getCreditCalls()).toBe(0);
    expect(handler.getEvents()).toEqual([]);
    expect(handler.getWarnings()).toEqual([
      {
        code: "cash_flow_skipped",
        date: "2026-04-10",
        ruleId: "cf-historical-dormant",
        targetInstrumentId: "sav-dormant",
        direction: "contribution",
        reason: "target_dormant",
        amount: 5_000,
        currency: "RUB",
        message: expect.any(String),
      },
    ]);
  });

  it("integrates with runAccrualEngine for min_monthly_balance and daily_balance accounts", () => {
    const minMonthlySav = makeSavings("sav-min", {
      balance: 50_000,
      annualRate: 0.365,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      accrualBasis: "min_monthly_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });

    const dailySav = makeSavings("sav-daily", {
      balance: 10_000,
      annualRate: 0.365,
      startDate: "2026-09-30",
      balanceAnchorDate: "2026-10-01",
      accrualBasis: "daily_balance",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });

    const handler = createCashFlowScheduleHandler([
      makeOneOffRule("cf-min-add", {
        direction: "contribution",
        targetInstrumentId: "sav-min",
        amount: 10_000,
        schedule: { kind: "one_off", date: "2026-10-10" },
      }),
      makeOneOffRule("cf-min-withdraw", {
        direction: "withdrawal",
        targetInstrumentId: "sav-min",
        amount: 20_000,
        schedule: { kind: "one_off", date: "2026-10-20" },
      }),
      makeOneOffRule("cf-daily-add", {
        direction: "contribution",
        targetInstrumentId: "sav-daily",
        amount: 10_000,
        schedule: { kind: "one_off", date: "2026-10-10" },
      }),
    ]);

    const result = runAccrualEngine({
      instruments: [minMonthlySav, dailySav],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 2,
      hooks: { onScheduledCashFlow: handler.onScheduledCashFlow },
    });

    const minPayoutOct = result.payoutEvents.find(
      (event) =>
        event.sourceInstrumentId === "sav-min" && event.date === "2026-11-01",
    );
    // october min balance drops to 40,000 after 50k + 10k - 20k: 40,000 * 0.365 * (31 / 365) = 1,240
    expect(minPayoutOct?.amount).toBe(1_240);

    const dailyPayoutOct = result.payoutEvents.find(
      (event) =>
        event.sourceInstrumentId === "sav-daily" && event.date === "2026-10-31",
    );
    // oct 1..10 at 10,000 (10 * 10 = 100) + oct 11..31 at 20,000 (21 * 20 = 420) = 520
    expect(dailyPayoutOct?.amount).toBe(520);
  });
});
