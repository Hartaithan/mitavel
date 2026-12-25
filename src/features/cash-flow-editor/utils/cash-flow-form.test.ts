import {
  applyCashFlowDirectionChange,
  createInitialCashFlowFormState,
  isCashFlowDraftDirty,
} from "@/features/cash-flow-editor/utils/cash-flow-form";
import { validateCashFlowForm } from "@/features/cash-flow-editor/utils/cash-flow-form-validation";
import {
  getEligibleCashFlowTargets,
  hasAnyEligibleCashFlowTarget,
} from "@/features/cash-flow-editor/utils/cash-flow-targets";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type {
  ProjectionInstrument,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import { assertValidCashFlowRules } from "@/features/projection-engine/utils/cash-flow-schedule";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { cashFlowRuleSchema } from "@/store/schema/cash-flow-schema";

const ANCHOR_DATE = "2026-10-01";

const DEPOSIT_REPLENISHABLE: TermDepositInstrument = {
  id: "inst-dep-1",
  kind: "term_deposit",
  name: "Bank A Deposit",
  currency: "RUB",
  balance: 500_000,
  annualRate: 0.16,
  startDate: "2026-01-01",
  balanceAnchorDate: ANCHOR_DATE,
  maturityDate: "2027-01-01",
  payoutSchedule: { kind: "last_day_of_month" },
  interestRouting: { kind: "capitalize" },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: false,
  },
};

const SAVINGS_BOTH: SavingsAccountInstrument = {
  id: "inst-sav-1",
  kind: "savings_account",
  name: "Bank E Savings",
  currency: "USD",
  balance: 10_000,
  annualRate: 0.04,
  startDate: "2026-01-01",
  balanceAnchorDate: ANCHOR_DATE,
  accrualBasis: "daily_balance",
  payoutSchedule: { kind: "first_day_of_month" },
  interestRouting: { kind: "capitalize" },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: true,
  },
};

const PLANNED_DEPOSIT: TermDepositInstrument = {
  id: "inst-planned-1",
  kind: "term_deposit",
  name: "Planned Deposit",
  currency: "RUB",
  balance: 100_000,
  annualRate: 0.15,
  startDate: "2026-11-01",
  balanceAnchorDate: "2026-11-01",
  maturityDate: "2027-11-01",
  payoutSchedule: { kind: "at_maturity" },
  interestRouting: { kind: "capitalize" },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: true,
  },
};

const MATURED_DEPOSIT: TermDepositInstrument = {
  id: "inst-matured-1",
  kind: "term_deposit",
  name: "Matured Deposit",
  currency: "RUB",
  balance: 200_000,
  annualRate: 0.12,
  startDate: "2025-01-01",
  balanceAnchorDate: "2025-01-01",
  maturityDate: "2026-09-30",
  payoutSchedule: { kind: "at_maturity" },
  interestRouting: { kind: "capitalize" },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: true,
  },
};

const FIXED_DEPOSIT: TermDepositInstrument = {
  id: "inst-fixed-1",
  kind: "term_deposit",
  name: "Fixed Deposit",
  currency: "RUB",
  balance: 300_000,
  annualRate: 0.18,
  startDate: "2026-01-01",
  balanceAnchorDate: ANCHOR_DATE,
  maturityDate: "2027-01-01",
  payoutSchedule: { kind: "at_maturity" },
  interestRouting: { kind: "capitalize" },
  capabilities: {
    replenishable: false,
    partialWithdrawalAllowed: false,
  },
};

const ALL_INSTRUMENTS: readonly ProjectionInstrument[] = [
  DEPOSIT_REPLENISHABLE,
  SAVINGS_BOTH,
  PLANNED_DEPOSIT,
  MATURED_DEPOSIT,
  FIXED_DEPOSIT,
];

const createSnapshot = (
  instruments: readonly ProjectionInstrument[] = ALL_INSTRUMENTS,
): PortfolioSnapshot => ({
  calculationAnchorDate: ANCHOR_DATE,
  horizonMonths: 12,
  instruments,
  cashFlowRules: [],
});

describe("cash-flow target filtering", () => {
  it("filters targets by direction capability, includes planned, and excludes pre-anchor matured", () => {
    const contributions = getEligibleCashFlowTargets({
      instruments: ALL_INSTRUMENTS,
      direction: "contribution",
      calculationAnchorDate: ANCHOR_DATE,
    });
    expect(contributions.map((entry) => entry.id)).toEqual([
      "inst-dep-1",
      "inst-sav-1",
      "inst-planned-1",
    ]);

    const withdrawals = getEligibleCashFlowTargets({
      instruments: ALL_INSTRUMENTS,
      direction: "withdrawal",
      calculationAnchorDate: ANCHOR_DATE,
    });
    expect(withdrawals.map((entry) => entry.id)).toEqual([
      "inst-sav-1",
      "inst-planned-1",
    ]);
  });

  it("reports whether any eligible target exists", () => {
    expect(hasAnyEligibleCashFlowTarget(ALL_INSTRUMENTS, ANCHOR_DATE)).toBe(
      true,
    );
    expect(
      hasAnyEligibleCashFlowTarget(
        [FIXED_DEPOSIT, MATURED_DEPOSIT],
        ANCHOR_DATE,
      ),
    ).toBe(false);
  });
});

describe("cash-flow form defaults, dirty checks, and direction transitions", () => {
  it("creates smart defaults for new rules and maps existing recurring/one-off rules", () => {
    const created = createInitialCashFlowFormState({
      calculationAnchorDate: ANCHOR_DATE,
      createId: () => "cf-new",
    });
    expect(created.id).toBe("cf-new");
    expect(created.isEdit).toBe(false);
    expect(created.draft).toEqual({
      name: "",
      direction: "contribution",
      targetInstrumentId: "",
      amount: "",
      scheduleKind: "recurring",
      cadence: "monthly",
      date: ANCHOR_DATE,
      startDate: ANCHOR_DATE,
      endDate: "",
      dayOfMonth: "",
    });

    const recurringRule: CashFlowRule = {
      id: "cf-rec",
      name: "Salary",
      direction: "contribution",
      targetInstrumentId: "inst-dep-1",
      amount: 25_000,
      schedule: {
        kind: "recurring",
        cadence: "monthly",
        startDate: "2026-10-01",
        endDate: "2027-10-01",
        dayOfMonth: 15,
      },
    };
    const editedRecurring = createInitialCashFlowFormState({
      calculationAnchorDate: ANCHOR_DATE,
      rule: recurringRule,
    });
    expect(editedRecurring.isEdit).toBe(true);
    expect(editedRecurring.draft.dayOfMonth).toBe("15");
    expect(editedRecurring.draft.endDate).toBe("2027-10-01");

    const oneOffRule: CashFlowRule = {
      id: "cf-one",
      direction: "withdrawal",
      targetInstrumentId: "inst-sav-1",
      amount: 500,
      schedule: { kind: "one_off", date: "2027-01-15" },
    };
    const editedOneOff = createInitialCashFlowFormState({
      calculationAnchorDate: ANCHOR_DATE,
      rule: oneOffRule,
    });
    expect(editedOneOff.draft.scheduleKind).toBe("one_off");
    expect(editedOneOff.draft.date).toBe("2027-01-15");
    expect(editedOneOff.draft.name).toBe("");
  });

  it("evaluates dirty state using normalized values scoped to active scheduleKind and cadence", () => {
    const initial = createInitialCashFlowFormState({
      calculationAnchorDate: ANCHOR_DATE,
      rule: {
        id: "cf-1",
        name: "Top up",
        direction: "contribution",
        targetInstrumentId: "inst-dep-1",
        amount: 25_000,
        schedule: {
          kind: "recurring",
          cadence: "weekly",
          startDate: ANCHOR_DATE,
        },
      },
    }).draft;

    expect(
      isCashFlowDraftDirty(initial, {
        ...initial,
        name: "  Top up  ",
        amount: "25 000.00",
        date: "2028-01-01",
        dayOfMonth: "31",
      }),
    ).toBe(false);

    expect(
      isCashFlowDraftDirty(initial, { ...initial, amount: "26000" }),
    ).toBe(true);
    expect(
      isCashFlowDraftDirty(initial, { ...initial, cadence: "monthly" }),
    ).toBe(true);
  });

  it("clears targetInstrumentId to empty string when switching to incompatible direction", () => {
    const draft = createInitialCashFlowFormState({
      calculationAnchorDate: ANCHOR_DATE,
      createId: () => "cf-1",
    }).draft;

    const incompatible = applyCashFlowDirectionChange({
      draft: { ...draft, targetInstrumentId: "inst-dep-1" },
      nextDirection: "withdrawal",
      instruments: ALL_INSTRUMENTS,
      calculationAnchorDate: ANCHOR_DATE,
    });
    expect(incompatible.targetCleared).toBe(true);
    expect(incompatible.draft.direction).toBe("withdrawal");
    expect(incompatible.draft.targetInstrumentId).toBe("");

    const compatible = applyCashFlowDirectionChange({
      draft: { ...draft, targetInstrumentId: "inst-sav-1" },
      nextDirection: "withdrawal",
      instruments: ALL_INSTRUMENTS,
      calculationAnchorDate: ANCHOR_DATE,
    });
    expect(compatible.targetCleared).toBe(false);
    expect(compatible.draft.targetInstrumentId).toBe("inst-sav-1");
  });
});

describe("validateCashFlowForm and engine/schema parity", () => {
  it("validates recurring and one-off rules and satisfies cashFlowRuleSchema and assertValidCashFlowRules", () => {
    const snapshot = createSnapshot();
    const base = createInitialCashFlowFormState({
      calculationAnchorDate: ANCHOR_DATE,
      createId: () => "cf-valid-1",
    });

    const recurringResult = validateCashFlowForm({
      state: {
        ...base,
        draft: {
          ...base.draft,
          name: "   ",
          targetInstrumentId: "inst-dep-1",
          amount: "25 000,50",
          cadence: "monthly",
          startDate: "2026-10-01",
          endDate: "2027-10-01",
          dayOfMonth: "31",
        },
      },
      snapshot,
    });

    expect(recurringResult.ok).toBe(true);
    if (!recurringResult.ok) return;
    expect(recurringResult.rule.name).toBeUndefined();
    expect(recurringResult.rule.amount).toBe(25_000.5);
    expect(recurringResult.rule.schedule).toEqual({
      kind: "recurring",
      cadence: "monthly",
      startDate: "2026-10-01",
      endDate: "2027-10-01",
      dayOfMonth: 31,
    });
    expect(cashFlowRuleSchema.safeParse(recurringResult.rule).success).toBe(
      true,
    );
    expect(() =>
      assertValidCashFlowRules([recurringResult.rule]),
    ).not.toThrow();

    const oneOffResult = validateCashFlowForm({
      state: {
        ...base,
        id: "cf-valid-2",
        draft: {
          ...base.draft,
          name: "Vacation",
          direction: "withdrawal",
          targetInstrumentId: "inst-sav-1",
          amount: "500",
          scheduleKind: "one_off",
          date: "2027-01-15",
          endDate: "2025-01-01",
          dayOfMonth: "99",
        },
      },
      snapshot,
    });

    expect(oneOffResult.ok).toBe(true);
    if (!oneOffResult.ok) return;
    expect(oneOffResult.rule.schedule).toEqual({
      kind: "one_off",
      date: "2027-01-15",
    });
    expect(cashFlowRuleSchema.safeParse(oneOffResult.rule).success).toBe(true);
    expect(() => assertValidCashFlowRules([oneOffResult.rule])).not.toThrow();
  });

  it("omits dayOfMonth on weekly and biweekly cadences even if draft contains one", () => {
    const snapshot = createSnapshot();
    const base = createInitialCashFlowFormState({
      calculationAnchorDate: ANCHOR_DATE,
      createId: () => "cf-weekly",
    });

    for (const cadence of ["weekly", "biweekly"] as const) {
      const result = validateCashFlowForm({
        state: {
          ...base,
          draft: {
            ...base.draft,
            targetInstrumentId: "inst-dep-1",
            amount: "1000",
            cadence,
            dayOfMonth: "31",
          },
        },
        snapshot,
      });

      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expect(result.rule.schedule).toEqual({
        kind: "recurring",
        cadence,
        startDate: ANCHOR_DATE,
      });
      expect(cashFlowRuleSchema.safeParse(result.rule).success).toBe(true);
      expect(() => assertValidCashFlowRules([result.rule])).not.toThrow();
    }
  });

  it("rejects invalid amounts, dates, and dayOfMonth", () => {
    const snapshot = createSnapshot();
    const base = createInitialCashFlowFormState({
      calculationAnchorDate: ANCHOR_DATE,
      createId: () => "cf-invalid",
    });

    for (const badAmount of ["", "0", "-50", "1e5", "abc"]) {
      const result = validateCashFlowForm({
        state: {
          ...base,
          draft: {
            ...base.draft,
            targetInstrumentId: "inst-dep-1",
            amount: badAmount,
          },
        },
        snapshot,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.fieldErrors.amount).toBeDefined();
      }
    }

    const badEndDate = validateCashFlowForm({
      state: {
        ...base,
        draft: {
          ...base.draft,
          targetInstrumentId: "inst-dep-1",
          amount: "1000",
          startDate: "2026-10-10",
          endDate: "2026-10-09",
          dayOfMonth: "32",
        },
      },
      snapshot,
    });
    expect(badEndDate.ok).toBe(false);
    if (!badEndDate.ok) {
      expect(badEndDate.fieldErrors.endDate?.key).toBe(
        "cashFlows.validation.endDateBeforeStart",
      );
      expect(badEndDate.fieldErrors.dayOfMonth?.key).toBe(
        "cashFlows.validation.dayOfMonthInvalid",
      );
    }

    const badOneOffDate = validateCashFlowForm({
      state: {
        ...base,
        draft: {
          ...base.draft,
          targetInstrumentId: "inst-dep-1",
          amount: "1000",
          scheduleKind: "one_off",
          date: "2026-02-30",
        },
      },
      snapshot,
    });
    expect(badOneOffDate.ok).toBe(false);
    if (!badOneOffDate.ok) {
      expect(badOneOffDate.fieldErrors.date?.key).toBe(
        "cashFlows.validation.dateInvalid",
      );
    }
  });

  it("rejects dangling, capability-incompatible, and pre-anchor matured targets", () => {
    const snapshot = createSnapshot();
    const base = createInitialCashFlowFormState({
      calculationAnchorDate: ANCHOR_DATE,
      createId: () => "cf-target-err",
    });

    const missing = validateCashFlowForm({
      state: {
        ...base,
        draft: {
          ...base.draft,
          targetInstrumentId: "inst-deleted",
          amount: "1000",
        },
      },
      snapshot,
    });
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.fieldErrors.targetInstrumentId?.key).toBe(
        "cashFlows.validation.targetNotFound",
      );
    }

    const notReplenishable = validateCashFlowForm({
      state: {
        ...base,
        draft: {
          ...base.draft,
          targetInstrumentId: "inst-fixed-1",
          amount: "1000",
        },
      },
      snapshot,
    });
    expect(notReplenishable.ok).toBe(false);
    if (!notReplenishable.ok) {
      expect(notReplenishable.fieldErrors.targetInstrumentId?.key).toBe(
        "cashFlows.validation.targetNotReplenishable",
      );
    }

    const withdrawalBlocked = validateCashFlowForm({
      state: {
        ...base,
        draft: {
          ...base.draft,
          direction: "withdrawal",
          targetInstrumentId: "inst-dep-1",
          amount: "1000",
        },
      },
      snapshot,
    });
    expect(withdrawalBlocked.ok).toBe(false);
    if (!withdrawalBlocked.ok) {
      expect(withdrawalBlocked.fieldErrors.targetInstrumentId?.key).toBe(
        "cashFlows.validation.withdrawalNotAllowed",
      );
    }

    const matured = validateCashFlowForm({
      state: {
        ...base,
        draft: {
          ...base.draft,
          targetInstrumentId: "inst-matured-1",
          amount: "1000",
        },
      },
      snapshot,
    });
    expect(matured.ok).toBe(false);
    if (!matured.ok) {
      expect(matured.fieldErrors.targetInstrumentId?.key).toBe(
        "cashFlows.validation.targetMatured",
      );
    }
  });
});
