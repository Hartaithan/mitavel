import type {
  InstrumentFormError,
  InstrumentFormFieldErrors,
  InstrumentFormFieldName,
  InstrumentFormRoutingFields,
  InstrumentFormState,
  InstrumentFormValidationResult,
  InstrumentFormValues,
  SavingsAccountFormValues,
  SavingsPayoutFormFields,
  TermDepositFormValues,
  TermDepositPayoutFormFields,
  TermDepositSpecificFormFields,
} from "@/features/instrument-editor/models/instrument-form";
import {
  parseDecimalInput,
  parsePositiveIntInput,
  shiftDecimalExponent,
} from "@/features/instrument-editor/utils/decimal-input";
import {
  getMinAllowedBalanceAnchorDate,
  validateActiveAnchorDate,
  validateNonNegativeBalance,
} from "@/features/instrument-editor/utils/instrument-field-validation";
import { collectCrossInstrumentErrors } from "@/features/instrument-editor/utils/instrument-form-cross-validation";
import { validateInstrumentInvariants } from "@/features/projection-engine/engine/validation";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  BaseInstrument,
  InterestRouting,
  ProjectionInstrument,
  SavingsAccountInstrument,
  SavingsAccrualBasis,
  SavingsPayoutSchedule,
  TermDepositInstrument,
  TermDepositPayoutSchedule,
} from "@/features/projection-engine/models/instrument";
import type { MaturityAction } from "@/features/projection-engine/models/maturity";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import type { CurrencyCode } from "@/models/currency";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { isCurrencyCode } from "@/utils/currency";

const MAX_ANNUAL_RATE_PERCENT = 1000;

type MutableFormFieldErrors = Partial<
  Record<InstrumentFormFieldName, InstrumentFormError>
>;

interface ParsedCoreDates {
  readonly startDate: CalendarDate;
  readonly balanceAnchorDate: CalendarDate;
}

interface PhaseOneSuccess {
  readonly ok: true;
  readonly candidate: ProjectionInstrument;
}

interface PhaseOneFailure {
  readonly ok: false;
  readonly fieldErrors: InstrumentFormFieldErrors;
}

type PhaseOneResult = PhaseOneSuccess | PhaseOneFailure;

const parseBalanceField = (
  raw: string,
  fieldErrors: MutableFormFieldErrors,
): number | undefined => {
  const result = validateNonNegativeBalance(raw);
  if (!result.ok) {
    fieldErrors.balance = result.error;
    return undefined;
  }
  return result.value;
};

const parseAnnualRateField = (
  raw: string,
  fieldErrors: MutableFormFieldErrors,
): number | undefined => {
  const parsed = parseDecimalInput(raw);
  if (!parsed.ok) {
    if (parsed.reason === "empty") {
      fieldErrors.annualRate = { key: "portfolio.validation.rateRequired" };
    } else {
      fieldErrors.annualRate = { key: "portfolio.validation.rateInvalid" };
    }
    return undefined;
  }
  if (parsed.value < 0) {
    fieldErrors.annualRate = { key: "portfolio.validation.rateNegative" };
    return undefined;
  }
  if (parsed.value > MAX_ANNUAL_RATE_PERCENT) {
    fieldErrors.annualRate = { key: "portfolio.validation.rateTooHigh" };
    return undefined;
  }
  return shiftDecimalExponent(parsed.value, -2);
};

const parseCurrencyField = (
  currency: CurrencyCode,
  fieldErrors: MutableFormFieldErrors,
): CurrencyCode | undefined => {
  if (!isCurrencyCode(currency)) {
    fieldErrors.currency = { key: "portfolio.toast.saveFailed" };
    return undefined;
  }
  return currency;
};

const parseAnchorDateField = (
  rawAnchorDate: string,
  startDate: CalendarDate | undefined,
  calculationAnchorDate: CalendarDate,
  fieldErrors: MutableFormFieldErrors,
): CalendarDate | undefined => {
  if (startDate === undefined) {
    if (!isValidCalendarDate(rawAnchorDate)) {
      fieldErrors.balanceAnchorDate = {
        key: "portfolio.validation.dateInvalid",
      };
      return undefined;
    }
    return rawAnchorDate;
  }

  if (startDate > calculationAnchorDate) {
    if (!isValidCalendarDate(rawAnchorDate)) {
      fieldErrors.balanceAnchorDate = {
        key: "portfolio.validation.dateInvalid",
      };
      return undefined;
    }
    if (rawAnchorDate !== startDate) {
      fieldErrors.balanceAnchorDate = {
        key: "portfolio.validation.plannedAnchorMustEqualStart",
      };
      return undefined;
    }
    return rawAnchorDate;
  }

  const result = validateActiveAnchorDate(
    rawAnchorDate,
    startDate,
    calculationAnchorDate,
  );
  if (!result.ok) {
    fieldErrors.balanceAnchorDate = result.error;
    return undefined;
  }
  return result.value;
};

const parseStartDateField = (
  rawStartDate: string,
  fieldErrors: MutableFormFieldErrors,
): CalendarDate | undefined => {
  if (!isValidCalendarDate(rawStartDate)) {
    fieldErrors.startDate = { key: "portfolio.validation.dateInvalid" };
    return undefined;
  }
  return rawStartDate;
};

const parseRoutingField = (
  routing: InstrumentFormRoutingFields,
  fieldErrors: MutableFormFieldErrors,
): InterestRouting | undefined => {
  if (routing.kind === "transfer") {
    const targetId = routing.targetInstrumentId.trim();
    if (targetId.length === 0) {
      fieldErrors.routingTargetInstrumentId = {
        key: "portfolio.validation.routingTargetRequired",
      };
      return undefined;
    }
    return { kind: "transfer", targetInstrumentId: targetId };
  }
  return { kind: routing.kind };
};

const parsePeriodicPayoutDay = (
  rawDay: string,
  fieldErrors: MutableFormFieldErrors,
): number | undefined => {
  const parsedDay = parsePositiveIntInput(rawDay);
  if (!parsedDay.ok || parsedDay.value > 31) {
    fieldErrors.payoutDay = { key: "portfolio.validation.payoutDayInvalid" };
    return undefined;
  }
  return parsedDay.value;
};

const parseTermDepositPayout = (
  payout: TermDepositPayoutFormFields,
  fieldErrors: MutableFormFieldErrors,
): TermDepositPayoutSchedule | undefined => {
  if (payout.kind === "day_of_month") {
    const day = parsePeriodicPayoutDay(payout.day, fieldErrors);
    if (day === undefined) return undefined;
    return { kind: "day_of_month", day };
  }
  return { kind: payout.kind };
};

const parseSavingsPayout = (
  payout: SavingsPayoutFormFields,
  accrualBasis: SavingsAccrualBasis,
  fieldErrors: MutableFormFieldErrors,
): SavingsPayoutSchedule | undefined => {
  if (
    accrualBasis === "min_monthly_balance" &&
    payout.kind !== "first_day_of_month"
  ) {
    fieldErrors.payoutScheduleKind = {
      key: "portfolio.validation.minMonthlyRequiresFirstDay",
    };
  }
  if (payout.kind === "day_of_month") {
    const day = parsePeriodicPayoutDay(payout.day, fieldErrors);
    if (day === undefined) return undefined;
    return { kind: "day_of_month", day };
  }
  return { kind: payout.kind };
};

const parseMaturityDate = (
  rawMaturityDate: string,
  startDate: CalendarDate | undefined,
  fieldErrors: MutableFormFieldErrors,
): CalendarDate | undefined => {
  if (!isValidCalendarDate(rawMaturityDate)) {
    fieldErrors.maturityDate = { key: "portfolio.validation.dateInvalid" };
    return undefined;
  }
  if (startDate !== undefined && rawMaturityDate <= startDate) {
    fieldErrors.maturityDate = {
      key: "portfolio.validation.maturityBeforeOrEqualStart",
    };
    return undefined;
  }
  return rawMaturityDate;
};

const parseMaturityAction = (
  deposit: TermDepositSpecificFormFields,
  fieldErrors: MutableFormFieldErrors,
): MaturityAction | undefined => {
  if (deposit.maturityActionKind === "withdraw") {
    return { kind: "withdraw" };
  }

  const targetId = deposit.maturityTargetInstrumentId.trim();
  if (targetId.length === 0) {
    fieldErrors.maturityTargetInstrumentId = {
      key: "portfolio.validation.maturityTargetRequired",
    };
  }

  if (deposit.maturityActionKind === "transfer") {
    if (targetId.length === 0) return undefined;
    return { kind: "transfer", targetInstrumentId: targetId };
  }

  const rawRollover = deposit.rolloverAmount.trim();
  if (rawRollover.length === 0) {
    if (targetId.length === 0) return undefined;
    return { kind: "rollover", targetInstrumentId: targetId };
  }

  const parsedRollover = parseDecimalInput(rawRollover);
  if (!parsedRollover.ok || parsedRollover.value <= 0) {
    fieldErrors.rolloverAmount = {
      key: "portfolio.validation.rolloverAmountInvalid",
    };
    return undefined;
  }
  if (targetId.length === 0) return undefined;
  return {
    kind: "rollover",
    targetInstrumentId: targetId,
    amount: parsedRollover.value,
  };
};

const buildBaseInstrument = (
  id: string,
  values: InstrumentFormValues,
  currency: CurrencyCode,
  balance: number,
  annualRate: number,
  dates: ParsedCoreDates,
  interestRouting: InterestRouting,
): BaseInstrument => {
  const trimmedName = values.core.name.trim();
  if (trimmedName.length > 0) {
    return {
      id,
      name: trimmedName,
      currency,
      balance,
      annualRate,
      startDate: dates.startDate,
      balanceAnchorDate: dates.balanceAnchorDate,
      capabilities: values.capabilities,
      interestRouting,
    };
  }
  return {
    id,
    currency,
    balance,
    annualRate,
    startDate: dates.startDate,
    balanceAnchorDate: dates.balanceAnchorDate,
    capabilities: values.capabilities,
    interestRouting,
  };
};

const validateTermDepositPhaseOne = (
  base: BaseInstrument | undefined,
  values: TermDepositFormValues,
  startDate: CalendarDate | undefined,
  fieldErrors: MutableFormFieldErrors,
): TermDepositInstrument | undefined => {
  const maturityDate = parseMaturityDate(
    values.deposit.maturityDate,
    startDate,
    fieldErrors,
  );
  const payoutSchedule = parseTermDepositPayout(values.payout, fieldErrors);
  const maturityAction = parseMaturityAction(values.deposit, fieldErrors);

  if (
    Object.keys(fieldErrors).length > 0 ||
    base === undefined ||
    maturityDate === undefined ||
    payoutSchedule === undefined ||
    maturityAction === undefined
  ) {
    return undefined;
  }
  return {
    ...base,
    kind: "term_deposit",
    maturityDate,
    payoutSchedule,
    maturityAction,
  };
};

const validateSavingsPhaseOne = (
  base: BaseInstrument | undefined,
  values: SavingsAccountFormValues,
  fieldErrors: MutableFormFieldErrors,
): SavingsAccountInstrument | undefined => {
  const payoutSchedule = parseSavingsPayout(
    values.payout,
    values.savings.accrualBasis,
    fieldErrors,
  );

  if (
    Object.keys(fieldErrors).length > 0 ||
    base === undefined ||
    payoutSchedule === undefined
  ) {
    return undefined;
  }
  return {
    ...base,
    kind: "savings_account",
    accrualBasis: values.savings.accrualBasis,
    payoutSchedule,
  };
};

const runPhaseOneValidation = (
  state: InstrumentFormState,
  calculationAnchorDate: CalendarDate,
): PhaseOneResult => {
  const { values } = state;
  const fieldErrors: MutableFormFieldErrors = {};

  const currency = parseCurrencyField(values.core.currency, fieldErrors);
  const balance = parseBalanceField(values.core.balance, fieldErrors);
  const annualRate = parseAnnualRateField(values.core.annualRate, fieldErrors);
  const startDate = parseStartDateField(values.core.startDate, fieldErrors);
  const balanceAnchorDate = parseAnchorDateField(
    values.core.balanceAnchorDate,
    startDate,
    calculationAnchorDate,
    fieldErrors,
  );
  const routing = parseRoutingField(values.routing, fieldErrors);

  let base: BaseInstrument | undefined;
  if (
    currency !== undefined &&
    balance !== undefined &&
    annualRate !== undefined &&
    startDate !== undefined &&
    balanceAnchorDate !== undefined &&
    routing !== undefined
  ) {
    base = buildBaseInstrument(
      state.id,
      values,
      currency,
      balance,
      annualRate,
      { startDate, balanceAnchorDate },
      routing,
    );
  }

  let candidate: ProjectionInstrument | undefined;
  if (values.kind === "term_deposit") {
    candidate = validateTermDepositPhaseOne(
      base,
      values,
      startDate,
      fieldErrors,
    );
  } else {
    candidate = validateSavingsPhaseOne(base, values, fieldErrors);
  }

  if (Object.keys(fieldErrors).length > 0 || candidate === undefined) {
    return { ok: false, fieldErrors };
  }
  return { ok: true, candidate };
};

interface ValidateInstrumentFormParams {
  readonly state: InstrumentFormState;
  readonly snapshot: PortfolioSnapshot;
}

export const validateInstrumentForm = ({
  state,
  snapshot,
}: ValidateInstrumentFormParams): InstrumentFormValidationResult => {
  const { calculationAnchorDate } = snapshot;
  const phaseOne = runPhaseOneValidation(state, calculationAnchorDate);
  if (!phaseOne.ok) {
    return { ok: false, fieldErrors: phaseOne.fieldErrors, formErrors: [] };
  }

  const { candidate } = phaseOne;
  let previousInstrument: ProjectionInstrument | undefined;
  if (state.isEdit) {
    previousInstrument = snapshot.instruments.find(
      (entry) => entry.id === candidate.id,
    );
  }

  let candidateInstruments: readonly ProjectionInstrument[];
  if (previousInstrument !== undefined) {
    candidateInstruments = snapshot.instruments.map((entry) =>
      entry.id === candidate.id ? candidate : entry,
    );
  } else {
    candidateInstruments = [...snapshot.instruments, candidate];
  }

  const cross = collectCrossInstrumentErrors({
    candidate,
    previousInstrument,
    candidateInstruments,
    cashFlowRules: snapshot.cashFlowRules,
    calculationAnchorDate,
  });

  if (
    Object.keys(cross.fieldErrors).length > 0 ||
    cross.formErrors.length > 0
  ) {
    return {
      ok: false,
      fieldErrors: cross.fieldErrors,
      formErrors: cross.formErrors,
    };
  }

  try {
    validateInstrumentInvariants({
      instrument: candidate,
      calculationAnchorDate,
      minAllowedBalanceAnchorDate: getMinAllowedBalanceAnchorDate(
        calculationAnchorDate,
      ),
    });
  } catch {
    return {
      ok: false,
      fieldErrors: {},
      formErrors: [{ key: "portfolio.toast.saveFailed" }],
    };
  }

  return { ok: true, instrument: candidate };
};
