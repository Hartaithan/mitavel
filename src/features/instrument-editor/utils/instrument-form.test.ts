import { getFormErrorKey } from "@/features/form/utils/form-error";
import {
  ACCRUAL_BASIS_OPTIONS,
  CURRENCY_OPTIONS,
  INSTRUMENT_KIND_OPTIONS,
  INTEREST_ROUTING_OPTIONS,
  MATURITY_ACTION_OPTIONS,
} from "@/features/instrument-editor/constants/instrument-form";
import type {
  FieldErrorRecorder,
  InstrumentFormDraft,
  InstrumentFormFieldErrors,
  InstrumentFormFieldName,
  InstrumentFormState,
} from "@/features/instrument-editor/models/instrument-form";
import { createInitialInstrumentFormState } from "@/features/instrument-editor/utils/instrument-form";
import { isInstrumentDraftDirty } from "@/features/instrument-editor/utils/instrument-form-equality";
import { parseSavingsPayout } from "@/features/instrument-editor/utils/instrument-form-field-parsers";
import {
  formatInstrumentRulesSummary,
  getPayoutScheduleOptions,
  hasDependentFormError,
  hasLayerTwoFieldError,
  resolveAnchorMinDate,
  resolveMaturityMinDate,
} from "@/features/instrument-editor/utils/instrument-form-helpers";
import {
  findInstrumentReferences,
  getCompatibleMaturityTransferTargets,
  getCompatibleRolloverTargets,
  getCompatibleRoutingTargets,
} from "@/features/instrument-editor/utils/instrument-form-targets";
import {
  applyAccrualBasisChange,
  applyDraftFieldChange,
  applyInstrumentKindChange,
  applyInstrumentStartDateChange,
} from "@/features/instrument-editor/utils/instrument-form-transitions";
import { validateInstrumentForm } from "@/features/instrument-editor/utils/instrument-form-validation";
import { isPlannedFormDraft } from "@/features/instrument-editor/utils/instrument-predicates";
import { buildInstrumentSelectOptions } from "@/features/portfolio/utils/instrument-labels";
import * as engineValidation from "@/features/projection-engine/engine/validation";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { getI18n } from "@/i18n/i18n";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import {
  CANONICAL_ANCHOR_DATE,
  createCanonicalPortfolioInstruments,
} from "../../../../tests/fixtures/canonical-portfolio";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

const withDraftPatch = (
  state: InstrumentFormState,
  patch: Partial<InstrumentFormDraft>,
): InstrumentFormState => ({
  ...state,
  draft: { ...state.draft, ...patch },
});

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
    expect(isPlannedFormDraft(initial.draft, "2026-10-01")).toBe(false);
    expect(initial.draft).toEqual({
      kind: "term_deposit",
      name: "",
      currency: "USD",
      balance: "",
      annualRate: "",
      startDate: "2026-10-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-04-01",
      payoutScheduleKind: "last_day_of_month",
      payoutDay: "",
      accrualBasis: "daily_balance",
      interestRoutingKind: "withdraw",
      routingTargetInstrumentId: "",
      maturityActionKind: "withdraw",
      maturityTargetInstrumentId: "",
      rolloverAmount: "",
      replenishable: false,
      partialWithdrawalAllowed: false,
    });

    const result = validateInstrumentForm({
      state: withDraftPatch(initial, {
        name: "   ",
        balance: "1 500,25",
        annualRate: "4,5",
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
    expect(isPlannedFormDraft(depositState.draft, "2026-10-01")).toBe(true);
    expect(depositState.draft.kind).toBe("term_deposit");
    expect(depositState.draft.balance).toBe("250000");
    expect(depositState.draft.annualRate).toBe("14");
    expect(depositState.draft.payoutScheduleKind).toBe("day_of_month");
    expect(depositState.draft.payoutDay).toBe("15");
    expect(depositState.draft.accrualBasis).toBe("daily_balance");
    expect(depositState.draft.maturityDate).toBe("2027-09-30");
    expect(depositState.draft.maturityActionKind).toBe("rollover");
    expect(depositState.draft.maturityTargetInstrumentId).toBe("next-1");
    expect(depositState.draft.rolloverAmount).toBe("100000");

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
    expect(isPlannedFormDraft(savingsState.draft, "2026-10-01")).toBe(false);
    expect(savingsState.draft.kind).toBe("savings_account");
    expect(savingsState.draft.accrualBasis).toBe("min_monthly_balance");
    expect(savingsState.draft.payoutScheduleKind).toBe("first_day_of_month");
    expect(savingsState.draft.payoutDay).toBe("");
    expect(savingsState.draft.interestRoutingKind).toBe("capitalize");
    expect(savingsState.draft.routingTargetInstrumentId).toBe("");
    expect(savingsState.draft.maturityDate).toBe("");
    expect(savingsState.draft.maturityActionKind).toBe("withdraw");
    expect(savingsState.draft.maturityTargetInstrumentId).toBe("");
    expect(savingsState.draft.rolloverAmount).toBe("");
  });
});

describe("Variant A transitions and dirty tracking", () => {
  it("applies savings smart defaults in create mode and preserves fields on edit-mode kind switches", () => {
    const createDeposit = withDraftPatch(
      createInitialInstrumentFormState({
        calculationAnchorDate: "2026-10-01",
        createId: () => "sav-new",
      }),
      { balance: "50000" },
    ).draft;

    expect(
      applyInstrumentKindChange(
        createDeposit,
        false,
        "term_deposit",
        "2026-10-01",
      ),
    ).toBe(createDeposit);

    const createSavings = applyInstrumentKindChange(
      createDeposit,
      false,
      "savings_account",
      "2026-10-01",
    );
    expect(createSavings.kind).toBe("savings_account");
    expect(createSavings.balance).toBe("50000");
    expect(createSavings.accrualBasis).toBe("daily_balance");
    expect(createSavings.payoutScheduleKind).toBe("first_day_of_month");
    expect(createSavings.payoutDay).toBe("");
    expect(createSavings.replenishable).toBe(true);
    expect(createSavings.partialWithdrawalAllowed).toBe(true);
    expect(createSavings.interestRoutingKind).toBe("capitalize");
    expect(createSavings.routingTargetInstrumentId).toBe("");

    const backToDeposit = applyInstrumentKindChange(
      createSavings,
      false,
      "term_deposit",
      "2026-10-01",
    );
    expect(backToDeposit.kind).toBe("term_deposit");
    expect(backToDeposit.balance).toBe("50000");
    expect(backToDeposit.payoutScheduleKind).toBe("last_day_of_month");
    expect(backToDeposit.payoutDay).toBe("");
    expect(backToDeposit.interestRoutingKind).toBe("withdraw");
    expect(backToDeposit.replenishable).toBe(false);
    expect(backToDeposit.partialWithdrawalAllowed).toBe(false);
    expect(backToDeposit.maturityDate).toBe("2027-04-01");
    expect(backToDeposit.maturityActionKind).toBe("withdraw");
    expect(backToDeposit.maturityTargetInstrumentId).toBe("");
    expect(backToDeposit.rolloverAmount).toBe("");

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
      editDeposit.draft,
      true,
      "savings_account",
      "2026-10-01",
    );
    expect(convertedEdit.kind).toBe("savings_account");
    expect(convertedEdit.payoutScheduleKind).toBe("first_day_of_month");
    expect(convertedEdit.payoutDay).toBe("");
    expect(convertedEdit.interestRoutingKind).toBe("withdraw");
    expect(convertedEdit.replenishable).toBe(false);
    expect(convertedEdit.partialWithdrawalAllowed).toBe(false);

    const dayOfMonthDeposit = createTermDeposit({
      id: "dep-day",
      payoutSchedule: { kind: "day_of_month", day: 12 },
    });
    const convertedDayEdit = applyInstrumentKindChange(
      createInitialInstrumentFormState({
        calculationAnchorDate: "2026-10-01",
        instrument: dayOfMonthDeposit,
      }).draft,
      true,
      "savings_account",
      "2026-10-01",
    );
    expect(convertedDayEdit.payoutScheduleKind).toBe("day_of_month");
    expect(convertedDayEdit.payoutDay).toBe("12");
  });

  it("enforces appliesTo guards and dependent resets in applyDraftFieldChange", () => {
    const createDeposit = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      createId: () => "draft-field",
    }).draft;

    expect(
      applyDraftFieldChange(
        createDeposit,
        "accrualBasis",
        "min_monthly_balance",
      ),
    ).toBe(createDeposit);

    const withDay = applyDraftFieldChange(
      applyDraftFieldChange(
        createDeposit,
        "payoutScheduleKind",
        "day_of_month",
      ),
      "payoutDay",
      "15",
    );
    expect(withDay.payoutDay).toBe("15");
    expect(
      applyDraftFieldChange(withDay, "payoutScheduleKind", "day_of_month")
        .payoutDay,
    ).toBe("15");
    const resetDay = applyDraftFieldChange(
      withDay,
      "payoutScheduleKind",
      "last_day_of_month",
    );
    expect(resetDay.payoutDay).toBe("");

    const withRoutingTarget = applyDraftFieldChange(
      applyDraftFieldChange(createDeposit, "interestRoutingKind", "transfer"),
      "routingTargetInstrumentId",
      "sav-1",
    );
    expect(
      applyDraftFieldChange(
        withRoutingTarget,
        "interestRoutingKind",
        "capitalize",
      ).routingTargetInstrumentId,
    ).toBe("");

    const withRollover = applyDraftFieldChange(
      applyDraftFieldChange(
        applyDraftFieldChange(createDeposit, "maturityActionKind", "rollover"),
        "maturityTargetInstrumentId",
        "dep-next",
      ),
      "rolloverAmount",
      "50000",
    );
    const toTransfer = applyDraftFieldChange(
      withRollover,
      "maturityActionKind",
      "transfer",
    );
    expect(toTransfer.maturityTargetInstrumentId).toBe("dep-next");
    expect(toTransfer.rolloverAmount).toBe("");

    const toWithdraw = applyDraftFieldChange(
      withRollover,
      "maturityActionKind",
      "withdraw",
    );
    expect(toWithdraw.maturityTargetInstrumentId).toBe("");
    expect(toWithdraw.rolloverAmount).toBe("");

    const savingsDraft = applyInstrumentKindChange(
      createDeposit,
      false,
      "savings_account",
      "2026-10-01",
    );
    expect(
      applyDraftFieldChange(savingsDraft, "maturityDate", "2028-01-01"),
    ).toBe(savingsDraft);
    expect(
      applyDraftFieldChange(savingsDraft, "payoutScheduleKind", "at_maturity"),
    ).toBe(savingsDraft);
  });

  it("synchronizes planned state, balanceAnchorDate, and maturityDate on startDate edits and enforces min_monthly_balance pairing", () => {
    const base = withDraftPatch(
      createInitialInstrumentFormState({
        calculationAnchorDate: "2026-10-01",
        createId: () => "inst-sync",
      }),
      {
        startDate: "2026-08-01",
        balanceAnchorDate: "2026-09-20",
        balance: "75000",
        maturityDate: "2026-11-01",
      },
    ).draft;

    const activeShift = applyInstrumentStartDateChange(
      base,
      "2026-09-01",
      "2026-10-01",
    );
    expect(activeShift.balanceAnchorDate).toBe("2026-09-20");
    expect(activeShift.maturityDate).toBe("2026-11-01");

    const invalidDate = applyInstrumentStartDateChange(
      activeShift,
      "2026-02-30",
      "2026-10-01",
    );
    expect(invalidDate.startDate).toBe("2026-02-30");
    expect(invalidDate.balanceAnchorDate).toBe("2026-09-20");

    const futureStart = applyInstrumentStartDateChange(
      activeShift,
      "2026-12-15",
      "2026-10-01",
    );
    expect(isPlannedFormDraft(futureStart, "2026-10-01")).toBe(true);
    expect(futureStart.balanceAnchorDate).toBe("2026-12-15");
    expect(futureStart.balance).toBe("75000");
    expect(futureStart.maturityDate).toBe("2027-06-15");

    const backToActive = applyInstrumentStartDateChange(
      futureStart,
      "2026-09-01",
      "2026-10-01",
    );
    expect(isPlannedFormDraft(backToActive, "2026-10-01")).toBe(false);
    expect(backToActive.balanceAnchorDate).toBe("2026-10-01");

    const plannedSavings = applyInstrumentKindChange(
      futureStart,
      false,
      "savings_account",
      "2026-10-01",
    );
    expect(isPlannedFormDraft(plannedSavings, "2026-10-01")).toBe(true);

    const minMonthly = applyAccrualBasisChange(
      {
        ...plannedSavings,
        payoutScheduleKind: "last_day_of_month",
        payoutDay: "",
      },
      "min_monthly_balance",
    );
    expect(minMonthly.kind).toBe("savings_account");
    expect(minMonthly.accrualBasis).toBe("min_monthly_balance");
    expect(minMonthly.payoutScheduleKind).toBe("first_day_of_month");
    expect(minMonthly.payoutDay).toBe("");

    expect(applyAccrualBasisChange(futureStart, "min_monthly_balance")).toBe(
      futureStart,
    );
  });

  it("ignores inactive and kind-inapplicable fields and handles kind round-trips in isInstrumentDraftDirty", () => {
    const deposit = createTermDeposit({
      id: "dep-dirty",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "withdraw" },
    });
    const depositInitial = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      instrument: deposit,
    }).draft;
    const depositWithHiddenEdits: InstrumentFormDraft = {
      ...depositInitial,
      payoutDay: "15",
      routingTargetInstrumentId: "sav-other",
      maturityTargetInstrumentId: "sav-other",
      rolloverAmount: "50000",
    };
    expect(isInstrumentDraftDirty(depositInitial, depositWithHiddenEdits)).toBe(
      false,
    );

    const depositWithKindChange = applyInstrumentKindChange(
      depositInitial,
      true,
      "savings_account",
      "2026-10-01",
    );
    expect(isInstrumentDraftDirty(depositInitial, depositWithKindChange)).toBe(
      true,
    );
    expect(
      isInstrumentDraftDirty(depositInitial, {
        ...depositWithKindChange,
        name: "Renamed Savings",
      }),
    ).toBe(true);

    const depositRoundTrip = applyInstrumentKindChange(
      depositWithKindChange,
      true,
      "term_deposit",
      "2026-10-01",
    );
    expect(isInstrumentDraftDirty(depositInitial, depositRoundTrip)).toBe(
      false,
    );

    const createInitial = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      createId: () => "dep-roundtrip",
    }).draft;
    const createRoundTrip = applyInstrumentKindChange(
      applyInstrumentKindChange(
        createInitial,
        false,
        "savings_account",
        "2026-10-01",
      ),
      false,
      "term_deposit",
      "2026-10-01",
    );
    expect(isInstrumentDraftDirty(createInitial, createRoundTrip)).toBe(false);

    const depositWithNameEdit: InstrumentFormDraft = {
      ...depositInitial,
      name: "Renamed",
    };
    expect(isInstrumentDraftDirty(depositInitial, depositWithNameEdit)).toBe(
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
    }).draft;
    const savingsWithHiddenEdits: InstrumentFormDraft = {
      ...savingsInitial,
      payoutDay: "10",
      routingTargetInstrumentId: "sav-other",
      maturityDate: "2030-01-01",
      maturityActionKind: "rollover",
      maturityTargetInstrumentId: "dep-other",
      rolloverAmount: "10000",
    };
    expect(isInstrumentDraftDirty(savingsInitial, savingsWithHiddenEdits)).toBe(
      false,
    );

    const savingsRoundTrip = applyInstrumentKindChange(
      applyInstrumentKindChange(
        savingsInitial,
        true,
        "term_deposit",
        "2026-10-01",
      ),
      true,
      "savings_account",
      "2026-10-01",
    );
    expect(isInstrumentDraftDirty(savingsInitial, savingsRoundTrip)).toBe(
      false,
    );

    const savingsWithBasisEdit = applyAccrualBasisChange(
      savingsInitial,
      "min_monthly_balance",
    );
    expect(isInstrumentDraftDirty(savingsInitial, savingsWithBasisEdit)).toBe(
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
      state: withDraftPatch(base, { balance: "-10", annualRate: "1000.01" }),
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
      state: withDraftPatch(base, { balance: "1e5", annualRate: "NaN" }),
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
      state: withDraftPatch(base, { balance: "0", annualRate: "1000" }),
      snapshot: createSnapshot(),
    });
    expect(maxRateValid.ok).toBe(true);
  });

  it("rejects invalid maturity dates, anchor bounds (including 120-month limit), and planned anchor mismatches", () => {
    const base = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      createId: () => "dep-dates",
    });
    const validBase = withDraftPatch(base, {
      balance: "10000",
      annualRate: "10",
    });

    const maturityBeforeStart = validateInstrumentForm({
      state: withDraftPatch(validBase, { maturityDate: "2026-10-01" }),
      snapshot: createSnapshot(),
    });
    expect(maturityBeforeStart.ok).toBe(false);
    if (!maturityBeforeStart.ok) {
      expect(maturityBeforeStart.fieldErrors.maturityDate?.key).toBe(
        "portfolio.validation.maturityBeforeOrEqualStart",
      );
    }

    const anchorBeforeStart = validateInstrumentForm({
      state: withDraftPatch(validBase, {
        startDate: "2026-08-01",
        balanceAnchorDate: "2026-07-31",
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
      state: withDraftPatch(validBase, {
        startDate: "2026-08-01",
        balanceAnchorDate: "2026-10-02",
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
      state: withDraftPatch(validBase, {
        startDate: "2016-01-01",
        balanceAnchorDate: "2016-09-30",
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
      state: withDraftPatch(validBase, {
        startDate: "2016-01-01",
        balanceAnchorDate: "2016-10-01",
      }),
      snapshot: createSnapshot(),
    });
    expect(anchorExactBoundary.ok).toBe(true);

    const plannedMismatch = validateInstrumentForm({
      state: withDraftPatch(validBase, {
        startDate: "2026-11-01",
        balanceAnchorDate: "2026-10-01",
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
    const savingsDraft = applyInstrumentKindChange(
      base.draft,
      false,
      "savings_account",
      "2026-10-01",
    );
    const savings = withDraftPatch(
      { ...base, draft: savingsDraft },
      { balance: "50000", annualRate: "12" },
    );

    const invalidDay = validateInstrumentForm({
      state: withDraftPatch(savings, {
        payoutScheduleKind: "day_of_month",
        payoutDay: "32",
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
      state: withDraftPatch(savings, {
        accrualBasis: "min_monthly_balance",
        payoutScheduleKind: "last_day_of_month",
        payoutDay: "",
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

  it("parseSavingsPayout rejects at_maturity defensively and collects payoutScheduleKind and payoutDay errors for disallowed min_monthly_balance payouts", () => {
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

    const baseSavingsDraft = applyInstrumentKindChange(
      createInitialInstrumentFormState({
        calculationAnchorDate: "2026-10-01",
        createId: () => "sav-parse",
      }).draft,
      false,
      "savings_account",
      "2026-10-01",
    );

    const atMaturityErrors: Partial<
      Record<
        InstrumentFormFieldName,
        InstrumentFormFieldErrors[InstrumentFormFieldName]
      >
    > = {};
    const atMaturityResult = parseSavingsPayout(
      { ...baseSavingsDraft, payoutScheduleKind: "at_maturity" },
      recordTo(atMaturityErrors),
    );
    expect(atMaturityResult).toBeUndefined();
    expect(atMaturityErrors).toEqual({
      payoutScheduleKind: {
        key: "portfolio.validation.savingsAtMaturityInvalid",
      },
    });

    const lastDayErrors: Partial<
      Record<
        InstrumentFormFieldName,
        InstrumentFormFieldErrors[InstrumentFormFieldName]
      >
    > = {};
    const lastDayResult = parseSavingsPayout(
      {
        ...baseSavingsDraft,
        accrualBasis: "min_monthly_balance",
        payoutScheduleKind: "last_day_of_month",
        payoutDay: "",
      },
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
      {
        ...baseSavingsDraft,
        accrualBasis: "min_monthly_balance",
        payoutScheduleKind: "day_of_month",
        payoutDay: "99",
      },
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

    const validState = withDraftPatch(
      createInitialInstrumentFormState({
        calculationAnchorDate: "2026-10-01",
        createId: () => "dep-defensive",
      }),
      { balance: "10000", annualRate: "10" },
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
      state: withDraftPatch(savBEdit, {
        interestRoutingKind: "transfer",
        routingTargetInstrumentId: "sav-a",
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
      state: withDraftPatch(depEdit, {
        maturityActionKind: "transfer",
        maturityTargetInstrumentId: "sav-future",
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
      state: withDraftPatch(depEdit, {
        maturityActionKind: "rollover",
        maturityTargetInstrumentId: "sav-future",
        rolloverAmount: "0",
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
      state: withDraftPatch(depEdit, {
        maturityActionKind: "rollover",
        maturityTargetInstrumentId: "sav-future",
        rolloverAmount: "50000",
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
      state: withDraftPatch(editBankE, {
        currency: "USD",
        replenishable: false,
        partialWithdrawalAllowed: false,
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
      state: withDraftPatch(editRollover, {
        startDate: "2027-01-05",
        balanceAnchorDate: "2027-01-05",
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
      state: withDraftPatch(editUnrelated, { annualRate: "12.5" }),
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

describe("instrument-form-helpers", () => {
  it("detects layer-2 field errors, dependent form errors, and builds stable error keys", () => {
    expect(
      hasLayerTwoFieldError({
        balance: { key: "portfolio.validation.balanceRequired" },
      }),
    ).toBe(false);
    expect(
      hasLayerTwoFieldError({
        balance: { key: "portfolio.validation.balanceRequired" },
        payoutDay: { key: "portfolio.validation.payoutDayInvalid" },
      }),
    ).toBe(true);

    expect(hasDependentFormError([{ key: "portfolio.toast.saveFailed" }])).toBe(
      false,
    );
    expect(
      hasDependentFormError([
        {
          key: "portfolio.validation.dependentCurrencyChange",
          params: { dependents: "Bank A" },
        },
      ]),
    ).toBe(true);

    expect(getFormErrorKey({ key: "portfolio.toast.saveFailed" })).toBe(
      "portfolio.toast.saveFailed",
    );
    expect(
      getFormErrorKey({
        key: "portfolio.validation.maturityTargetUnavailable",
        params: { date: "2027-01-15" },
      }),
    ).toBe("portfolio.validation.maturityTargetUnavailable:date=2027-01-15");
  });

  it("exposes static select options and builds localized instrument options", () => {
    const enI18n = getI18n("en");
    const ruI18n = getI18n("ru");

    expect(INSTRUMENT_KIND_OPTIONS.items.map((item) => item.value)).toEqual([
      "term_deposit",
      "savings_account",
    ]);
    expect(INSTRUMENT_KIND_OPTIONS.getSelected("savings_account")).toEqual({
      kind: "key",
      value: "savings_account",
      labelKey: "portfolio.form.kind.savings",
    });

    expect(
      getPayoutScheduleOptions("term_deposit").items.map((item) => item.value),
    ).toEqual([
      "first_day_of_month",
      "last_day_of_month",
      "day_of_month",
      "at_maturity",
    ]);
    expect(
      getPayoutScheduleOptions("savings_account").items.map(
        (item) => item.value,
      ),
    ).toEqual(["first_day_of_month", "last_day_of_month", "day_of_month"]);

    expect(ACCRUAL_BASIS_OPTIONS.items.map((item) => item.value)).toEqual([
      "daily_balance",
      "min_monthly_balance",
    ]);
    expect(INTEREST_ROUTING_OPTIONS.items.map((item) => item.value)).toEqual([
      "capitalize",
      "transfer",
      "withdraw",
    ]);
    expect(MATURITY_ACTION_OPTIONS.items.map((item) => item.value)).toEqual([
      "withdraw",
      "transfer",
      "rollover",
    ]);

    expect(CURRENCY_OPTIONS.getSelected("USD")).toEqual({
      kind: "label",
      value: "USD",
      label: "USD",
    });
    expect(CURRENCY_OPTIONS.getSelected("RUB")).toEqual({
      kind: "label",
      value: "RUB",
      label: "RUB",
    });

    const savTarget = createSavingsAccount({
      id: "sav-target",
      name: "Main Savings",
      currency: "RUB",
    });
    const unnamedSavings = createSavingsAccount({
      id: "sav-unnamed",
      name: undefined,
      currency: "RUB",
    });
    expect(
      buildInstrumentSelectOptions(enI18n, [savTarget, unnamedSavings]).items,
    ).toEqual([
      { kind: "label", value: "sav-target", label: "Main Savings (RUB)" },
      {
        kind: "label",
        value: "sav-unnamed",
        label: `${enI18n.t("portfolio.card.unnamed.savingsAccount")} (RUB)`,
      },
    ]);
    expect(
      buildInstrumentSelectOptions(ruI18n, [unnamedSavings]).items,
    ).toEqual([
      {
        kind: "label",
        value: "sav-unnamed",
        label: `${ruI18n.t("portfolio.card.unnamed.savingsAccount")} (RUB)`,
      },
    ]);
  });

  it("builds rules summaries and resolves anchor/maturity minimum dates", () => {
    const enI18n = getI18n("en");
    const ruI18n = getI18n("ru");
    const target = createSavingsAccount({
      id: "sav-1",
      name: "Reserve",
      currency: "RUB",
    });
    const baseDeposit = createInitialInstrumentFormState({
      calculationAnchorDate: "2026-10-01",
      createId: () => "dep-sum",
    }).draft;

    expect(formatInstrumentRulesSummary(enI18n, baseDeposit, [target])).toBe(
      "Last day of month · Withdraws to idle cash · Fixed principal",
    );
    expect(formatInstrumentRulesSummary(ruI18n, baseDeposit, [target])).toBe(
      [
        ruI18n.t("portfolio.card.payout.lastDayOfMonth"),
        ruI18n.t("portfolio.card.routing.withdraw"),
        ruI18n.t("portfolio.form.rules.fixedPrincipal"),
      ].join(" · "),
    );

    const savingsTransfer: InstrumentFormDraft = {
      ...applyInstrumentKindChange(
        baseDeposit,
        false,
        "savings_account",
        "2026-10-01",
      ),
      payoutScheduleKind: "day_of_month",
      payoutDay: "15",
      accrualBasis: "min_monthly_balance",
      interestRoutingKind: "transfer",
      routingTargetInstrumentId: "sav-1",
      replenishable: true,
    };
    expect(
      formatInstrumentRulesSummary(enI18n, savingsTransfer, [target]),
    ).toBe(
      "Day 15 of month · Min monthly balance · Transfers to Reserve · Replenishable",
    );

    const missingTransferTarget: InstrumentFormDraft = {
      ...savingsTransfer,
      payoutDay: "99",
      routingTargetInstrumentId: "missing",
    };
    expect(
      formatInstrumentRulesSummary(enI18n, missingTransferTarget, [target]),
    ).toBe(
      "Day of month · Min monthly balance · Transfer to target · Replenishable",
    );

    expect(resolveAnchorMinDate("2026-08-01", "2026-10-01")).toBe("2026-08-01");
    expect(resolveAnchorMinDate("2010-01-01", "2026-10-01")).toBe("2016-10-01");
    expect(resolveAnchorMinDate("invalid", "2026-10-01")).toBe("2016-10-01");
    expect(resolveMaturityMinDate("2026-10-01")).toBe("2026-10-02");
    expect(resolveMaturityMinDate("9999-12-31")).toBeUndefined();
    expect(resolveMaturityMinDate("invalid")).toBeUndefined();
  });
});
