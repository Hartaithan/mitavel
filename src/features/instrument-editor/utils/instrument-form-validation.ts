import type {
  FieldErrorRecorder,
  InstrumentFormDraft,
  InstrumentFormError,
  InstrumentFormFieldErrors,
  InstrumentFormFieldName,
  InstrumentFormState,
  InstrumentFormValidationResult,
} from "@/features/instrument-editor/models/instrument-form";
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
import { getMinAllowedBalanceAnchorDate } from "@/features/portfolio/utils/instrument-field-validation";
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
  draft: InstrumentFormDraft,
  currency: CurrencyCode,
  balance: number,
  annualRate: number,
  dates: ParsedCoreDates,
  interestRouting: InterestRouting,
): BaseInstrument => {
  const capabilities = {
    replenishable: draft.replenishable,
    partialWithdrawalAllowed: draft.partialWithdrawalAllowed,
  };
  const trimmedName = draft.name.trim();
  return {
    id,
    ...(trimmedName.length > 0 ? { name: trimmedName } : {}),
    currency,
    balance,
    annualRate,
    startDate: dates.startDate,
    balanceAnchorDate: dates.balanceAnchorDate,
    capabilities,
    interestRouting,
  };
};

const validateTermDepositPhaseOne = (
  base: BaseInstrument | undefined,
  draft: InstrumentFormDraft,
  startDate: CalendarDate | undefined,
  recordError: FieldErrorRecorder,
): TermDepositInstrument | undefined => {
  const maturityDate = parseMaturityDate(
    draft.maturityDate,
    startDate,
    recordError,
  );
  const payoutSchedule = parseTermDepositPayout(draft, recordError);
  const maturityAction = parseMaturityAction(draft, recordError);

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
  draft: InstrumentFormDraft,
  recordError: FieldErrorRecorder,
): SavingsAccountInstrument | undefined => {
  const payoutSchedule = parseSavingsPayout(draft, recordError);

  if (base === undefined || payoutSchedule === undefined) {
    return undefined;
  }
  return {
    ...base,
    kind: "savings_account",
    accrualBasis: draft.accrualBasis,
    payoutSchedule,
  };
};

const runPhaseOneValidation = (
  state: InstrumentFormState,
  calculationAnchorDate: CalendarDate,
): PhaseOneResult => {
  const { draft } = state;
  const fieldErrors: MutableFormFieldErrors = {};
  const recordError: FieldErrorRecorder = (field, error) => {
    fieldErrors[field] = error;
  };

  const currency = parseCurrencyField(draft.currency, recordError);
  const balance = parseBalanceField(draft.balance, recordError);
  const annualRate = parseAnnualRateField(draft.annualRate, recordError);
  const startDate = parseStartDateField(draft.startDate, recordError);
  const balanceAnchorDate = parseAnchorDateField(
    draft.balanceAnchorDate,
    startDate,
    calculationAnchorDate,
    recordError,
  );
  const routing = parseRoutingField(draft, recordError);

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
      draft,
      currency,
      balance,
      annualRate,
      { startDate, balanceAnchorDate },
      routing,
    );
  }

  let candidate: ProjectionInstrument | undefined;
  if (draft.kind === "term_deposit") {
    candidate = validateTermDepositPhaseOne(
      base,
      draft,
      startDate,
      recordError,
    );
  } else {
    candidate = validateSavingsPhaseOne(base, draft, recordError);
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
