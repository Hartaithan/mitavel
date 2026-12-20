import type {
  FieldErrorRecorder,
  InstrumentFormError,
  InstrumentFormFieldErrors,
  InstrumentFormFieldName,
  InstrumentFormState,
  InstrumentFormValidationResult,
  InstrumentFormValues,
  SavingsAccountFormValues,
  TermDepositFormValues,
} from "@/features/instrument-editor/models/instrument-form";
import { getMinAllowedBalanceAnchorDate } from "@/features/instrument-editor/utils/instrument-field-validation";
import { collectCrossInstrumentErrors } from "@/features/instrument-editor/utils/instrument-form-cross-validation";
import {
  parseAnchorDateField,
  parseAnnualRateField,
  parseBalanceField,
  parseCurrencyField,
  parseMaturityAction,
  parseMaturityDate,
  parseRoutingField,
  parseSavingsPayout,
  parseStartDateField,
  parseTermDepositPayout,
} from "@/features/instrument-editor/utils/instrument-form-field-parsers";
import { validateInstrumentInvariants } from "@/features/projection-engine/engine/validation";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  BaseInstrument,
  InterestRouting,
  ProjectionInstrument,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import type { CurrencyCode } from "@/models/currency";
import type { PortfolioSnapshot } from "@/store/models/portfolio";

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
  recordError: FieldErrorRecorder,
): TermDepositInstrument | undefined => {
  const maturityDate = parseMaturityDate(
    values.deposit.maturityDate,
    startDate,
    recordError,
  );
  const payoutSchedule = parseTermDepositPayout(values.payout, recordError);
  const maturityAction = parseMaturityAction(values.deposit, recordError);

  if (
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
  recordError: FieldErrorRecorder,
): SavingsAccountInstrument | undefined => {
  const payoutSchedule = parseSavingsPayout(
    values.payout,
    values.savings.accrualBasis,
    recordError,
  );

  if (base === undefined || payoutSchedule === undefined) {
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
  const recordError: FieldErrorRecorder = (field, error) => {
    fieldErrors[field] = error;
  };

  const currency = parseCurrencyField(values.core.currency, recordError);
  const balance = parseBalanceField(values.core.balance, recordError);
  const annualRate = parseAnnualRateField(values.core.annualRate, recordError);
  const startDate = parseStartDateField(values.core.startDate, recordError);
  const balanceAnchorDate = parseAnchorDateField(
    values.core.balanceAnchorDate,
    startDate,
    calculationAnchorDate,
    recordError,
  );
  const routing = parseRoutingField(values.routing, recordError);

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
      recordError,
    );
  } else {
    candidate = validateSavingsPhaseOne(base, values, recordError);
  }

  if (Object.keys(fieldErrors).length > 0 || candidate === undefined) {
    return { ok: false, fieldErrors };
  }
  return { ok: true, candidate };
};

interface CandidatePortfolioContext {
  readonly previousInstrument: ProjectionInstrument | undefined;
  readonly candidateInstruments: readonly ProjectionInstrument[];
}

const resolveCandidatePortfolio = (
  isEdit: boolean,
  candidate: ProjectionInstrument,
  instruments: readonly ProjectionInstrument[],
): CandidatePortfolioContext => {
  const previousInstrument = isEdit
    ? instruments.find((entry) => entry.id === candidate.id)
    : undefined;
  const candidateInstruments =
    previousInstrument !== undefined
      ? instruments.map((entry) =>
          entry.id === candidate.id ? candidate : entry,
        )
      : [...instruments, candidate];
  return { previousInstrument, candidateInstruments };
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
  const { previousInstrument, candidateInstruments } =
    resolveCandidatePortfolio(state.isEdit, candidate, snapshot.instruments);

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
