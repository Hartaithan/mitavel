import type {
  FieldErrorRecorder,
  InstrumentFormCoreFields,
  InstrumentFormFieldErrors,
  InstrumentFormFieldName,
  InstrumentFormState,
  SavingsAccountFormValues,
  TermDepositFormValues,
} from "@/features/instrument-editor/models/instrument-form";
import { createInitialInstrumentFormState } from "@/features/instrument-editor/utils/instrument-form";
import { isInstrumentFormDirty } from "@/features/instrument-editor/utils/instrument-form-equality";
import { parseSavingsPayout } from "@/features/instrument-editor/utils/instrument-form-field-parsers";
import {
  findInstrumentReferences,
  getCompatibleMaturityTransferTargets,
  getCompatibleRolloverTargets,
  getCompatibleRoutingTargets,
} from "@/features/instrument-editor/utils/instrument-form-targets";
import {
  applyAccrualBasisChange,
  applyInstrumentKindChange,
  applyInstrumentStartDateChange,
} from "@/features/instrument-editor/utils/instrument-form-transitions";
import { validateInstrumentForm } from "@/features/instrument-editor/utils/instrument-form-validation";
import { isPlannedFormValues } from "@/features/instrument-editor/utils/instrument-predicates";
import * as engineValidation from "@/features/projection-engine/engine/validation";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import {
  CANONICAL_ANCHOR_DATE,
  createCanonicalPortfolioInstruments,
} from "../../../../tests/fixtures/canonical-portfolio";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

interface TermDepositFormPatch {
  readonly core?: Partial<InstrumentFormCoreFields>;
  readonly payout?: Partial<TermDepositFormValues["payout"]>;
  readonly routing?: Partial<TermDepositFormValues["routing"]>;
  readonly capabilities?: Partial<TermDepositFormValues["capabilities"]>;
  readonly deposit?: Partial<TermDepositFormValues["deposit"]>;
}

interface SavingsFormPatch {
  readonly core?: Partial<InstrumentFormCoreFields>;
  readonly payout?: Partial<SavingsAccountFormValues["payout"]>;
  readonly routing?: Partial<SavingsAccountFormValues["routing"]>;
  readonly capabilities?: Partial<SavingsAccountFormValues["capabilities"]>;
  readonly savings?: Partial<SavingsAccountFormValues["savings"]>;
}

const withTermDepositPatch = (
  state: InstrumentFormState,
  patch: TermDepositFormPatch,
): InstrumentFormState => {
  if (state.values.kind !== "term_deposit") {
    throw new Error("Expected term_deposit form state");
  }
  return {
    ...state,
    values: {
      ...state.values,
      core: { ...state.values.core, ...patch.core },
      payout: { ...state.values.payout, ...patch.payout },
      routing: { ...state.values.routing, ...patch.routing },
      capabilities: { ...state.values.capabilities, ...patch.capabilities },
      deposit: { ...state.values.deposit, ...patch.deposit },
    },
  };
};

const withSavingsPatch = (
  state: InstrumentFormState,
  patch: SavingsFormPatch,
): InstrumentFormState => {
  if (state.values.kind !== "savings_account") {
    throw new Error("Expected savings_account form state");
  }
  return {
    ...state,
    values: {
      ...state.values,
      core: { ...state.values.core, ...patch.core },
      payout: { ...state.values.payout, ...patch.payout },
      routing: { ...state.values.routing, ...patch.routing },
      capabilities: { ...state.values.capabilities, ...patch.capabilities },
      savings: { ...state.values.savings, ...patch.savings },
    },
  };
};

const createSnapshot = (
  overrides: Partial<PortfolioSnapshot> = {},
): PortfolioSnapshot => ({
  instruments: [],
  cashFlowRules: [],
  calculationAnchorDate: CANONICAL_ANCHOR_DATE,
  horizonMonths: 18,
  ...overrides,
});

const makeContributionRule = (
  overrides: Partial<CashFlowRule> = {},
): CashFlowRule => ({
  id: "cf-in-1",
  name: "Monthly Top-up",
  direction: "contribution",
  targetInstrumentId: "sav-1",
  amount: 10_000,
  schedule: {
    kind: "recurring",
    cadence: "monthly",
    startDate: "2026-10-01",
  },
  ...overrides,
});

const makeWithdrawalRule = (
  overrides: Partial<CashFlowRule> = {},
): CashFlowRule => ({
  id: "cf-out-1",
  name: "Monthly Rent",
  direction: "withdrawal",
  targetInstrumentId: "sav-1",
  amount: 5_000,
  schedule: {
    kind: "recurring",
    cadence: "monthly",
    startDate: "2026-10-01",
  },
  ...overrides,
});

describe("createInitialInstrumentFormState", () => {
  it("creates smart defaults for a new term deposit and trims blank names to undefined", () => {
    const initial = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      displayCurrency: "USD",
      createId: () => "new-dep",
    });

    expect(initial.id).toBe("new-dep");
    expect(initial.isEdit).toBe(false);
    expect(isPlannedFormValues(initial.values, "2026-10-01")).toBe(false);
    expect(initial.values.kind).toBe("term_deposit");
    if (initial.values.kind !== "term_deposit") return;
    expect(initial.values.core.currency).toBe("USD");
    expect(initial.values.core.startDate).toBe("2026-10-01");
    expect(initial.values.core.balanceAnchorDate).toBe("2026-10-01");
    expect(initial.values.core.balance).toBe("");
    expect(initial.values.core.annualRate).toBe("");
    expect(initial.values.payout).toEqual({
      kind: "last_day_of_month",
      day: "",
    });
    expect(initial.values.routing).toEqual({
      kind: "withdraw",
      targetInstrumentId: "",
    });
    expect(initial.values.deposit).toEqual({
      maturityDate: "2027-04-01",
      maturityActionKind: "withdraw",
      maturityTargetInstrumentId: "",
      rolloverAmount: "",
    });

    const result = validateInstrumentForm({
      state: withTermDepositPatch(initial, {
        core: {
          name: "   ",
          balance: "1 500,25",
          annualRate: "4,5",
        },
      }),
      snapshot: createSnapshot(),
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.instrument.name).toBeUndefined();
    expect(result.instrument.balance).toBe(1500.25);
    expect(result.instrument.annualRate).toBe(0.045);
    expect(result.instrument.kind).toBe("term_deposit");
  });

  it("maps an existing planned term deposit and savings account accurately in edit mode", () => {
    const planned = createTermDeposit({
      id: "planned-1",
      name: "Planned Deposit",
      balance: 250_000,
      annualRate: 0.14,
      startDate: "2026-12-31",
      balanceAnchorDate: "2026-12-31",
      maturityDate: "2027-09-30",
      payoutSchedule: { kind: "day_of_month", day: 15 },
      maturityAction: {
        kind: "rollover",
        targetInstrumentId: "next-1",
        amount: 100_000,
      },
    });

    const depositState = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      instrument: planned,
    });

    expect(depositState.isEdit).toBe(true);
    expect(isPlannedFormValues(depositState.values, "2026-10-01")).toBe(true);
    expect(depositState.values.kind).toBe("term_deposit");
    if (depositState.values.kind === "term_deposit") {
      expect(depositState.values.core.balance).toBe("250000");
      expect(depositState.values.core.annualRate).toBe("14");
      expect(depositState.values.payout).toEqual({
        kind: "day_of_month",
        day: "15",
      });
      expect(depositState.values.deposit).toEqual({
        maturityDate: "2027-09-30",
        maturityActionKind: "rollover",
        maturityTargetInstrumentId: "next-1",
        rolloverAmount: "100000",
      });
    }

    const savings = createSavingsAccount({
      id: "sav-edit",
      balance: 80_000,
      annualRate: 0.125,
      accrualBasis: "min_monthly_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });
    const savingsState = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      instrument: savings,
    });

    expect(savingsState.isEdit).toBe(true);
    expect(isPlannedFormValues(savingsState.values, "2026-10-01")).toBe(false);
    expect(savingsState.values.kind).toBe("savings_account");
    if (savingsState.values.kind === "savings_account") {
      expect(savingsState.values.savings.accrualBasis).toBe(
        "min_monthly_balance",
      );
      expect(savingsState.values.payout).toEqual({
        kind: "first_day_of_month",
        day: "",
      });
      expect(savingsState.values.routing).toEqual({
        kind: "capitalize",
        targetInstrumentId: "",
      });
    }
  });
});

describe("Variant A transitions and dirty tracking", () => {
  it("applies savings smart defaults in create mode and preserves fields on edit-mode kind switches", () => {
    const createDeposit = withTermDepositPatch(
      createInitialInstrumentFormState({
        calculationAnchorDate: "2026-10-01",
        createId: () => "sav-new",
      }),
      { core: { balance: "50000" } },
    );

    expect(
      applyInstrumentKindChange(createDeposit, "term_deposit", "2026-10-01"),
    ).toBe(createDeposit);

    const createSavings = applyInstrumentKindChange(
      createDeposit,
      "savings_account",
      "2026-10-01",
    );
    expect(createSavings.values.kind).toBe("savings_account");
    if (createSavings.values.kind === "savings_account") {
      expect(createSavings.values.core.balance).toBe("50000");
      expect(createSavings.values.savings.accrualBasis).toBe("daily_balance");
      expect(createSavings.values.payout).toEqual({
        kind: "first_day_of_month",
        day: "",
      });
      expect(createSavings.values.capabilities).toEqual({
        replenishable: true,
        partialWithdrawalAllowed: true,
      });
      expect(createSavings.values.routing).toEqual({
        kind: "capitalize",
        targetInstrumentId: "",
      });
    }

    const backToDeposit = applyInstrumentKindChange(
      createSavings,
      "term_deposit",
      "2026-10-01",
    );
    expect(backToDeposit.values.kind).toBe("term_deposit");
    if (backToDeposit.values.kind === "term_deposit") {
      expect(backToDeposit.values.core.balance).toBe("50000");
      expect(backToDeposit.values.payout).toEqual({
        kind: "first_day_of_month",
        day: "",
      });
      expect(backToDeposit.values.routing.kind).toBe("capitalize");
      expect(backToDeposit.values.deposit).toEqual({
        maturityDate: "2027-04-01",
        maturityActionKind: "withdraw",
        maturityTargetInstrumentId: "",
        rolloverAmount: "",
      });
    }

    const atMaturityDeposit = createTermDeposit({
      id: "dep-mat",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
    });
    const editDeposit = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      instrument: atMaturityDeposit,
    });
    const convertedEdit = applyInstrumentKindChange(
      editDeposit,
      "savings_account",
      "2026-10-01",
    );
    expect(convertedEdit.values.kind).toBe("savings_account");
    if (convertedEdit.values.kind === "savings_account") {
      expect(convertedEdit.values.payout).toEqual({
        kind: "first_day_of_month",
        day: "",
      });
      expect(convertedEdit.values.routing.kind).toBe("withdraw");
      expect(convertedEdit.values.capabilities).toEqual({
        replenishable: false,
        partialWithdrawalAllowed: false,
      });
    }

    const dayOfMonthDeposit = createTermDeposit({
      id: "dep-day",
      payoutSchedule: { kind: "day_of_month", day: 12 },
    });
    const convertedDayEdit = applyInstrumentKindChange(
      createInitialInstrumentFormState({
        calculationAnchorDate: "2026-10-01",
        instrument: dayOfMonthDeposit,
      }),
      "savings_account",
      "2026-10-01",
    );
    expect(convertedDayEdit.values.payout).toEqual({
      kind: "day_of_month",
      day: "12",
    });
  });

  it("synchronizes planned state, balanceAnchorDate, and maturityDate on startDate edits and enforces min_monthly_balance pairing", () => {
    const base = withTermDepositPatch(
      createInitialInstrumentFormState({
        calculationAnchorDate: "2026-10-01",
        createId: () => "inst-sync",
      }),
      {
        core: {
          startDate: "2026-08-01",
          balanceAnchorDate: "2026-09-20",
          balance: "75000",
        },
        deposit: { maturityDate: "2026-11-01" },
      },
    );

    const activeShift = applyInstrumentStartDateChange(
      base,
      "2026-09-01",
      "2026-10-01",
    );
    expect(activeShift.values.core.balanceAnchorDate).toBe("2026-09-20");
    if (activeShift.values.kind === "term_deposit") {
      expect(activeShift.values.deposit.maturityDate).toBe("2026-11-01");
    }

    const invalidDate = applyInstrumentStartDateChange(
      activeShift,
      "2026-02-30",
      "2026-10-01",
    );
    expect(invalidDate.values.core.startDate).toBe("2026-02-30");
    expect(invalidDate.values.core.balanceAnchorDate).toBe("2026-09-20");

    const futureStart = applyInstrumentStartDateChange(
      activeShift,
      "2026-12-15",
      "2026-10-01",
    );
    expect(isPlannedFormValues(futureStart.values, "2026-10-01")).toBe(true);
    expect(futureStart.values.core.balanceAnchorDate).toBe("2026-12-15");
    expect(futureStart.values.core.balance).toBe("75000");
    if (futureStart.values.kind === "term_deposit") {
      expect(futureStart.values.deposit.maturityDate).toBe("2027-06-15");
    }

    const backToActive = applyInstrumentStartDateChange(
      futureStart,
      "2026-09-01",
      "2026-10-01",
    );
    expect(isPlannedFormValues(backToActive.values, "2026-10-01")).toBe(false);
    expect(backToActive.values.core.balanceAnchorDate).toBe("2026-10-01");

    const plannedSavings = applyInstrumentKindChange(
      futureStart,
      "savings_account",
      "2026-10-01",
    );
    expect(isPlannedFormValues(plannedSavings.values, "2026-10-01")).toBe(true);

    const minMonthly = applyAccrualBasisChange(
      withSavingsPatch(plannedSavings, {
        payout: { kind: "last_day_of_month", day: "" },
      }),
      "min_monthly_balance",
    );
    expect(minMonthly.values.kind).toBe("savings_account");
    if (minMonthly.values.kind === "savings_account") {
      expect(minMonthly.values.savings.accrualBasis).toBe(
        "min_monthly_balance",
      );
      expect(minMonthly.values.payout).toEqual({
        kind: "first_day_of_month",
        day: "",
      });
    }

    expect(applyAccrualBasisChange(futureStart, "min_monthly_balance")).toBe(
      futureStart,
    );
  });

  it("ignores inactive sub-fields and detects active edits in isInstrumentFormDirty", () => {
    const deposit = createTermDeposit({
      id: "dep-dirty",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "withdraw" },
    });
    const depositInitial = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      instrument: deposit,
    });
    const depositWithHiddenEdits = withTermDepositPatch(depositInitial, {
      payout: { day: "15" },
      routing: { targetInstrumentId: "sav-other" },
      deposit: {
        maturityTargetInstrumentId: "sav-other",
        rolloverAmount: "50000",
      },
    });
    expect(isInstrumentFormDirty(depositInitial, depositWithHiddenEdits)).toBe(
      false,
    );

    const depositWithKindChange = applyInstrumentKindChange(
      depositInitial,
      "savings_account",
      "2026-10-01",
    );
    expect(isInstrumentFormDirty(depositInitial, depositWithKindChange)).toBe(
      true,
    );

    const depositWithNameEdit = withTermDepositPatch(depositInitial, {
      core: { name: "Renamed" },
    });
    expect(isInstrumentFormDirty(depositInitial, depositWithNameEdit)).toBe(
      true,
    );

    const savings = createSavingsAccount({
      id: "sav-dirty",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });
    const savingsInitial = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      instrument: savings,
    });
    const savingsWithHiddenEdits = withSavingsPatch(savingsInitial, {
      payout: { day: "10" },
      routing: { targetInstrumentId: "sav-other" },
    });
    expect(isInstrumentFormDirty(savingsInitial, savingsWithHiddenEdits)).toBe(
      false,
    );

    const savingsWithBasisEdit = applyAccrualBasisChange(
      savingsInitial,
      "min_monthly_balance",
    );
    expect(isInstrumentFormDirty(savingsInitial, savingsWithBasisEdit)).toBe(
      true,
    );
  });
});

describe("validateInstrumentForm numeric, date, and schedule invariants", () => {
  it("rejects negative, scientific, empty, and > 1000% numeric inputs", () => {
    const base = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      createId: () => "dep-num",
    });

    const emptyResult = validateInstrumentForm({
      state: base,
      snapshot: createSnapshot(),
    });
    expect(emptyResult.ok).toBe(false);
    if (emptyResult.ok) return;
    expect(emptyResult.fieldErrors.balance?.key).toBe(
      "portfolio.validation.balanceRequired",
    );
    expect(emptyResult.fieldErrors.annualRate?.key).toBe(
      "portfolio.validation.rateRequired",
    );

    const badValues = validateInstrumentForm({
      state: withTermDepositPatch(base, {
        core: { balance: "-10", annualRate: "1000.01" },
      }),
      snapshot: createSnapshot(),
    });
    expect(badValues.ok).toBe(false);
    if (badValues.ok) return;
    expect(badValues.fieldErrors.balance?.key).toBe(
      "portfolio.validation.balanceNegative",
    );
    expect(badValues.fieldErrors.annualRate?.key).toBe(
      "portfolio.validation.rateTooHigh",
    );

    const sciValues = validateInstrumentForm({
      state: withTermDepositPatch(base, {
        core: { balance: "1e5", annualRate: "NaN" },
      }),
      snapshot: createSnapshot(),
    });
    expect(sciValues.ok).toBe(false);
    if (sciValues.ok) return;
    expect(sciValues.fieldErrors.balance?.key).toBe(
      "portfolio.validation.balanceInvalid",
    );
    expect(sciValues.fieldErrors.annualRate?.key).toBe(
      "portfolio.validation.rateInvalid",
    );

    const maxRateValid = validateInstrumentForm({
      state: withTermDepositPatch(base, {
        core: { balance: "0", annualRate: "1000" },
      }),
      snapshot: createSnapshot(),
    });
    expect(maxRateValid.ok).toBe(true);
  });

  it("rejects invalid maturity dates, anchor bounds (including 120-month limit), and planned anchor mismatches", () => {
    const base = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      createId: () => "dep-dates",
    });
    const validBase = withTermDepositPatch(base, {
      core: { balance: "10000", annualRate: "10" },
    });

    const maturityBeforeStart = validateInstrumentForm({
      state: withTermDepositPatch(validBase, {
        deposit: { maturityDate: "2026-10-01" },
      }),
      snapshot: createSnapshot(),
    });
    expect(maturityBeforeStart.ok).toBe(false);
    if (!maturityBeforeStart.ok) {
      expect(maturityBeforeStart.fieldErrors.maturityDate?.key).toBe(
        "portfolio.validation.maturityBeforeOrEqualStart",
      );
    }

    const anchorBeforeStart = validateInstrumentForm({
      state: withTermDepositPatch(validBase, {
        core: {
          startDate: "2026-08-01",
          balanceAnchorDate: "2026-07-31",
        },
      }),
      snapshot: createSnapshot(),
    });
    expect(anchorBeforeStart.ok).toBe(false);
    if (!anchorBeforeStart.ok) {
      expect(anchorBeforeStart.fieldErrors.balanceAnchorDate?.key).toBe(
        "portfolio.validation.anchorBeforeStart",
      );
    }

    const anchorAfterCalc = validateInstrumentForm({
      state: withTermDepositPatch(validBase, {
        core: {
          startDate: "2026-08-01",
          balanceAnchorDate: "2026-10-02",
        },
      }),
      snapshot: createSnapshot(),
    });
    expect(anchorAfterCalc.ok).toBe(false);
    if (!anchorAfterCalc.ok) {
      expect(anchorAfterCalc.fieldErrors.balanceAnchorDate).toEqual({
        key: "portfolio.validation.anchorAfterCalculationDate",
        params: { date: "2026-10-01" },
      });
    }

    const anchorTooOld = validateInstrumentForm({
      state: withTermDepositPatch(validBase, {
        core: {
          startDate: "2016-01-01",
          balanceAnchorDate: "2016-09-30",
        },
      }),
      snapshot: createSnapshot(),
    });
    expect(anchorTooOld.ok).toBe(false);
    if (!anchorTooOld.ok) {
      expect(anchorTooOld.fieldErrors.balanceAnchorDate).toEqual({
        key: "portfolio.validation.anchorTooOld",
        params: { date: "2026-10-01" },
      });
    }

    const anchorExactBoundary = validateInstrumentForm({
      state: withTermDepositPatch(validBase, {
        core: {
          startDate: "2016-01-01",
          balanceAnchorDate: "2016-10-01",
        },
      }),
      snapshot: createSnapshot(),
    });
    expect(anchorExactBoundary.ok).toBe(true);

    const plannedMismatch = validateInstrumentForm({
      state: withTermDepositPatch(validBase, {
        core: {
          startDate: "2026-11-01",
          balanceAnchorDate: "2026-10-01",
        },
      }),
      snapshot: createSnapshot(),
    });
    expect(plannedMismatch.ok).toBe(false);
    if (!plannedMismatch.ok) {
      expect(plannedMismatch.fieldErrors.balanceAnchorDate?.key).toBe(
        "portfolio.validation.plannedAnchorMustEqualStart",
      );
    }
  });

  it("validates day_of_month range 1..31 and min_monthly_balance pairing on savings_account", () => {
    const base = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      createId: () => "sav-sched",
    });
    const savings = withSavingsPatch(
      applyInstrumentKindChange(base, "savings_account", "2026-10-01"),
      { core: { balance: "50000", annualRate: "12" } },
    );

    const invalidDay = validateInstrumentForm({
      state: withSavingsPatch(savings, {
        payout: { kind: "day_of_month", day: "32" },
      }),
      snapshot: createSnapshot(),
    });
    expect(invalidDay.ok).toBe(false);
    if (!invalidDay.ok) {
      expect(invalidDay.fieldErrors.payoutDay?.key).toBe(
        "portfolio.validation.payoutDayInvalid",
      );
    }

    const invalidMinMonthly = validateInstrumentForm({
      state: withSavingsPatch(savings, {
        savings: { accrualBasis: "min_monthly_balance" },
        payout: { kind: "last_day_of_month", day: "" },
      }),
      snapshot: createSnapshot(),
    });
    expect(invalidMinMonthly.ok).toBe(false);
    if (!invalidMinMonthly.ok) {
      expect(invalidMinMonthly.fieldErrors.payoutScheduleKind?.key).toBe(
        "portfolio.validation.minMonthlyRequiresFirstDay",
      );
    }
  });

  it("parseSavingsPayout returns undefined and collects payoutScheduleKind and payoutDay errors for disallowed min_monthly_balance payouts", () => {
    const recordTo = (
      errors: Partial<
        Record<
          InstrumentFormFieldName,
          InstrumentFormFieldErrors[InstrumentFormFieldName]
        >
      >,
    ): FieldErrorRecorder => {
      return (field, error) => {
        errors[field] = error;
      };
    };

    const lastDayErrors: Partial<
      Record<
        InstrumentFormFieldName,
        InstrumentFormFieldErrors[InstrumentFormFieldName]
      >
    > = {};
    const lastDayResult = parseSavingsPayout(
      { kind: "last_day_of_month", day: "" },
      "min_monthly_balance",
      recordTo(lastDayErrors),
    );
    expect(lastDayResult).toBeUndefined();
    expect(lastDayErrors).toEqual({
      payoutScheduleKind: {
        key: "portfolio.validation.minMonthlyRequiresFirstDay",
      },
    });

    const dayOfMonthErrors: Partial<
      Record<
        InstrumentFormFieldName,
        InstrumentFormFieldErrors[InstrumentFormFieldName]
      >
    > = {};
    const dayOfMonthResult = parseSavingsPayout(
      { kind: "day_of_month", day: "99" },
      "min_monthly_balance",
      recordTo(dayOfMonthErrors),
    );
    expect(dayOfMonthResult).toBeUndefined();
    expect(dayOfMonthErrors).toEqual({
      payoutScheduleKind: {
        key: "portfolio.validation.minMonthlyRequiresFirstDay",
      },
      payoutDay: {
        key: "portfolio.validation.payoutDayInvalid",
      },
    });
  });

  it("returns saveFailed form error instead of throwing if engine invariants fail defensively", () => {
    const spy = jest
      .spyOn(engineValidation, "validateInstrumentInvariants")
      .mockImplementationOnce(() => {
        throw new RangeError("Unexpected invariant mismatch");
      });

    const validState = withTermDepositPatch(
      createInitialInstrumentFormState({
        calculationAnchorDate: "2026-10-01",
        createId: () => "dep-defensive",
      }),
      { core: { balance: "10000", annualRate: "10" } },
    );

    const result = validateInstrumentForm({
      state: validState,
      snapshot: createSnapshot(),
    });
    spy.mockRestore();

    expect(result).toEqual({
      ok: false,
      fieldErrors: {},
      formErrors: [{ key: "portfolio.toast.saveFailed" }],
    });
  });
});

describe("compatible target filtering and routing/maturity validation", () => {
  it("filters routing targets by currency, replenishable, self, and multi-hop cycles", () => {
    const a = createSavingsAccount({
      id: "sav-a",
      currency: "RUB",
      capabilities: { replenishable: true, partialWithdrawalAllowed: true },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-b" },
    });
    const b = createSavingsAccount({
      id: "sav-b",
      currency: "RUB",
      capabilities: { replenishable: true, partialWithdrawalAllowed: true },
      interestRouting: { kind: "capitalize" },
    });
    const c = createSavingsAccount({
      id: "sav-c",
      currency: "RUB",
      capabilities: { replenishable: true, partialWithdrawalAllowed: true },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-a" },
    });
    const nonReplenishable = createTermDeposit({
      id: "dep-fixed",
      currency: "RUB",
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
    });
    const usdSavings = createSavingsAccount({
      id: "sav-usd",
      currency: "USD",
      capabilities: { replenishable: true, partialWithdrawalAllowed: true },
    });

    const compatibleForB = getCompatibleRoutingTargets({
      instruments: [a, b, c, nonReplenishable, usdSavings],
      currentId: "sav-b",
      currency: "RUB",
    });

    expect(compatibleForB.map((item) => item.id)).toEqual([]);

    const compatibleForA = getCompatibleRoutingTargets({
      instruments: [a, b, c, nonReplenishable, usdSavings],
      currentId: "sav-a",
      currency: "RUB",
    });
    expect(compatibleForA.map((item) => item.id)).toEqual(["sav-b"]);
  });

  it("filters maturity transfer and rollover targets accurately", () => {
    const instruments = createCanonicalPortfolioInstruments();

    const transferTargets = getCompatibleMaturityTransferTargets({
      instruments,
      currentId: "bank-c-deposit",
      currency: "RUB",
      maturityDate: "2026-12-31",
    });
    expect(transferTargets.map((item) => item.id)).toEqual(["bank-e-savings"]);

    const rolloverTargets = getCompatibleRolloverTargets({
      instruments,
      currentId: "bank-c-deposit",
      currency: "RUB",
      maturityDate: "2026-12-31",
    });
    expect(rolloverTargets.map((item) => item.id)).toEqual([
      "bank-c-rollover-deposit",
    ]);
  });

  it("enforces two-phase validation and blocks routing cycles, invalid rollover startDate/amount, and unavailable maturity transfer targets", () => {
    const savA = createSavingsAccount({
      id: "sav-a",
      name: "Savings A",
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-b" },
    });
    const savB = createSavingsAccount({
      id: "sav-b",
      name: "Savings B",
      interestRouting: { kind: "capitalize" },
    });
    const futureSavings = createSavingsAccount({
      id: "sav-future",
      name: "Future Savings",
      startDate: "2027-06-01",
      balanceAnchorDate: "2027-06-01",
    });
    const dep = createTermDeposit({
      id: "dep-1",
      startDate: "2026-06-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-01-15",
    });

    const savBEdit = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      instrument: savB,
    });
    const cycleResult = validateInstrumentForm({
      state: withSavingsPatch(savBEdit, {
        routing: { kind: "transfer", targetInstrumentId: "sav-a" },
      }),
      snapshot: createSnapshot({ instruments: [savA, savB] }),
    });
    expect(cycleResult.ok).toBe(false);
    if (!cycleResult.ok) {
      expect(cycleResult.fieldErrors.routingTargetInstrumentId?.key).toBe(
        "portfolio.validation.routingCycleDetected",
      );
    }

    const depEdit = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      instrument: dep,
    });
    const badTransfer = validateInstrumentForm({
      state: withTermDepositPatch(depEdit, {
        deposit: {
          maturityActionKind: "transfer",
          maturityTargetInstrumentId: "sav-future",
        },
      }),
      snapshot: createSnapshot({ instruments: [dep, futureSavings] }),
    });
    expect(badTransfer.ok).toBe(false);
    if (!badTransfer.ok) {
      expect(badTransfer.fieldErrors.maturityTargetInstrumentId).toEqual({
        key: "portfolio.validation.maturityTargetUnavailable",
        params: { date: "2027-01-15" },
      });
    }

    const phaseOneBlocked = validateInstrumentForm({
      state: withTermDepositPatch(depEdit, {
        deposit: {
          maturityActionKind: "rollover",
          maturityTargetInstrumentId: "sav-future",
          rolloverAmount: "0",
        },
      }),
      snapshot: createSnapshot({ instruments: [dep, futureSavings] }),
    });
    expect(phaseOneBlocked.ok).toBe(false);
    if (!phaseOneBlocked.ok) {
      expect(phaseOneBlocked.fieldErrors).toEqual({
        rolloverAmount: { key: "portfolio.validation.rolloverAmountInvalid" },
      });
      expect(phaseOneBlocked.formErrors).toEqual([]);
    }

    const phaseTwoRollover = validateInstrumentForm({
      state: withTermDepositPatch(depEdit, {
        deposit: {
          maturityActionKind: "rollover",
          maturityTargetInstrumentId: "sav-future",
          rolloverAmount: "50000",
        },
      }),
      snapshot: createSnapshot({ instruments: [dep, futureSavings] }),
    });
    expect(phaseTwoRollover.ok).toBe(false);
    if (!phaseTwoRollover.ok) {
      expect(phaseTwoRollover.fieldErrors.maturityTargetInstrumentId).toEqual({
        key: "portfolio.validation.rolloverStartDateMismatch",
        params: { date: "2027-01-15" },
      });
    }
  });
});

describe("scoped cross-instrument and cashFlowRules validation", () => {
  it("blocks edits that break dependent instruments or cashFlowRules with a form-level banner error", () => {
    const instruments = createCanonicalPortfolioInstruments();
    const bankE = instruments.find((item) => item.id === "bank-e-savings");
    expect(bankE).toBeDefined();
    if (bankE === undefined) return;

    const rules: readonly CashFlowRule[] = [
      makeContributionRule({ targetInstrumentId: "bank-e-savings" }),
      makeWithdrawalRule({ targetInstrumentId: "bank-e-savings" }),
    ];
    const snapshot = createSnapshot({ instruments, cashFlowRules: rules });
    const editBankE = createInitialInstrumentFormState({
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      instrument: bankE,
    });

    const brokenEdit = validateInstrumentForm({
      state: withSavingsPatch(editBankE, {
        core: { currency: "USD" },
        capabilities: {
          replenishable: false,
          partialWithdrawalAllowed: false,
        },
      }),
      snapshot,
    });

    expect(brokenEdit.ok).toBe(false);
    if (brokenEdit.ok) return;

    const keys = brokenEdit.formErrors.map((err) => err.key);
    expect(keys).toContain("portfolio.validation.dependentCurrencyChange");
    expect(keys).toContain(
      "portfolio.validation.dependentDisableReplenishable",
    );
    expect(keys).toContain(
      "portfolio.validation.dependentDisablePartialWithdrawal",
    );

    const currencyError = brokenEdit.formErrors.find(
      (err) => err.key === "portfolio.validation.dependentCurrencyChange",
    );
    expect(String(currencyError?.params?.dependents)).toContain(
      "Bank A Deposit",
    );
    expect(String(currencyError?.params?.dependents)).toContain(
      "Monthly Top-up",
    );

    const withdrawalError = brokenEdit.formErrors.find(
      (err) =>
        err.key === "portfolio.validation.dependentDisablePartialWithdrawal",
    );
    expect(withdrawalError?.params?.dependents).toBe("Monthly Rent");
  });

  it("blocks shifting startDate on a rollover target deposit", () => {
    const instruments = createCanonicalPortfolioInstruments();
    const rolloverTarget = instruments.find(
      (item) => item.id === "bank-c-rollover-deposit",
    );
    expect(rolloverTarget).toBeDefined();
    if (rolloverTarget === undefined) return;

    const editRollover = createInitialInstrumentFormState({
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      instrument: rolloverTarget,
    });

    const shifted = validateInstrumentForm({
      state: withTermDepositPatch(editRollover, {
        core: {
          startDate: "2027-01-05",
          balanceAnchorDate: "2027-01-05",
        },
      }),
      snapshot: createSnapshot({ instruments }),
    });

    expect(shifted.ok).toBe(false);
    if (shifted.ok) return;
    expect(shifted.formErrors).toEqual([
      {
        key: "portfolio.validation.dependentStartDateShift",
        params: { dependents: "Bank C Deposit" },
      },
    ]);
  });

  it("allows editing an unrelated instrument when another instrument has a pre-existing dangling target", () => {
    const danglingDeposit = createTermDeposit({
      id: "dep-dangling",
      interestRouting: { kind: "transfer", targetInstrumentId: "deleted-id" },
      maturityAction: { kind: "transfer", targetInstrumentId: "deleted-id" },
    });
    const unrelatedSavings = createSavingsAccount({
      id: "sav-unrelated",
      name: "Unrelated Savings",
      annualRate: 0.1,
    });
    const snapshot = createSnapshot({
      instruments: [danglingDeposit, unrelatedSavings],
    });
    const editUnrelated = createInitialInstrumentFormState({
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      instrument: unrelatedSavings,
    });

    const result = validateInstrumentForm({
      state: withSavingsPatch(editUnrelated, {
        core: { annualRate: "12.5" },
      }),
      snapshot,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.instrument.annualRate).toBe(0.125);
  });
});

describe("findInstrumentReferences", () => {
  it("discovers routing, maturity, and cashFlowRule references to a target instrument", () => {
    const instruments = createCanonicalPortfolioInstruments();
    const cashFlowRules: readonly CashFlowRule[] = [
      makeContributionRule({ targetInstrumentId: "bank-e-savings" }),
      makeWithdrawalRule({ targetInstrumentId: "bank-f-usd-deposit" }),
    ];
    const snapshot = createSnapshot({ instruments, cashFlowRules });

    const bankERefs = findInstrumentReferences(snapshot, "bank-e-savings");
    expect(bankERefs.hasReferences).toBe(true);
    expect(bankERefs.routingSources.map((item) => item.id)).toEqual([
      "bank-a-deposit",
      "bank-b-deposit",
      "bank-c-deposit",
      "bank-c-rollover-deposit",
      "bank-d-deposit",
    ]);
    expect(bankERefs.maturitySources).toEqual([]);
    expect(bankERefs.cashFlowRules.map((rule) => rule.id)).toEqual(["cf-in-1"]);

    const rolloverRefs = findInstrumentReferences(
      snapshot,
      "bank-c-rollover-deposit",
    );
    expect(rolloverRefs.hasReferences).toBe(true);
    expect(rolloverRefs.maturitySources.map((item) => item.id)).toEqual([
      "bank-c-deposit",
    ]);

    const unreferenced: readonly ProjectionInstrument[] = [
      createTermDeposit({ id: "lone-dep" }),
    ];
    const loneRefs = findInstrumentReferences(
      createSnapshot({ instruments: unreferenced }),
      "lone-dep",
    );
    expect(loneRefs).toEqual({
      hasReferences: false,
      routingSources: [],
      maturitySources: [],
      cashFlowRules: [],
    });
  });
});
