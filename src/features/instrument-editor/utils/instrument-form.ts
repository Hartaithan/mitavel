import { DEFAULT_DISPLAY_CURRENCY } from "@/constants/currencies";
import type {
  CreateInstrumentFormStateParams,
  InstrumentFormCapabilities,
  InstrumentFormCoreFields,
  InstrumentFormRoutingFields,
  InstrumentFormState,
  InstrumentFormValues,
  SavingsAccountFormValues,
  SavingsPayoutFormFields,
  TermDepositFormValues,
  TermDepositPayoutFormFields,
  TermDepositSpecificFormFields,
} from "@/features/instrument-editor/models/instrument-form";
import {
  formatPlainDecimal,
  formatRatioAsPercentInput,
} from "@/features/instrument-editor/utils/decimal-input";
import {
  getMaturityTargetId,
  getRoutingTargetId,
  isDateAfter,
} from "@/features/instrument-editor/utils/instrument-predicates";
import { isTermDeposit } from "@/features/projection-engine/engine/predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  InstrumentKind,
  PayoutSchedule,
  ProjectionInstrument,
  SavingsAccountInstrument,
  SavingsAccrualBasis,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import {
  addMonths,
  isValidCalendarDate,
} from "@/features/projection-engine/utils/calendar-date";
import type { CurrencyCode } from "@/models/currency";
import { isCurrencyCode } from "@/utils/currency";

const DEFAULT_TERM_MONTHS = 6;

const generateInstrumentId = (): InstrumentId => {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `inst-${globalThis.crypto.randomUUID()}`;
  }
  return `inst-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
};

export const isPlannedFormValues = (
  values: InstrumentFormValues,
  calculationAnchorDate: CalendarDate,
): boolean => isDateAfter(values.core.startDate, calculationAnchorDate);

export const resolveMaturityDateAfterStart = (
  startDate: string,
  currentMaturityDate: string,
  fallbackAnchorDate: CalendarDate,
): string => {
  const validStart = isValidCalendarDate(startDate)
    ? startDate
    : fallbackAnchorDate;
  if (isDateAfter(currentMaturityDate, validStart)) {
    return currentMaturityDate;
  }
  return addMonths(validStart, DEFAULT_TERM_MONTHS);
};

const extractCoreFields = (
  instrument: ProjectionInstrument,
): InstrumentFormCoreFields => ({
  name: instrument.name ?? "",
  currency: instrument.currency,
  balance: formatPlainDecimal(instrument.balance),
  annualRate: formatRatioAsPercentInput(instrument.annualRate),
  startDate: instrument.startDate,
  balanceAnchorDate: instrument.balanceAnchorDate,
});

const extractRoutingFields = (
  instrument: ProjectionInstrument,
): InstrumentFormRoutingFields => ({
  kind: instrument.interestRouting.kind,
  targetInstrumentId: getRoutingTargetId(instrument) ?? "",
});

const extractPayoutDay = (payoutSchedule: PayoutSchedule): string => {
  if (payoutSchedule.kind === "day_of_month") {
    return String(payoutSchedule.day);
  }
  return "";
};

const extractDepositFields = (
  instrument: TermDepositInstrument,
): TermDepositSpecificFormFields => {
  const action = instrument.maturityAction;
  if (action === undefined) {
    return {
      maturityDate: instrument.maturityDate,
      maturityActionKind: "withdraw",
      maturityTargetInstrumentId: "",
      rolloverAmount: "",
    };
  }
  let rolloverAmount = "";
  if (action.kind === "rollover" && action.amount !== undefined) {
    rolloverAmount = formatPlainDecimal(action.amount);
  }
  return {
    maturityDate: instrument.maturityDate,
    maturityActionKind: action.kind,
    maturityTargetInstrumentId: getMaturityTargetId(instrument) ?? "",
    rolloverAmount,
  };
};

const createTermDepositFormValues = (
  instrument: TermDepositInstrument,
): TermDepositFormValues => ({
  kind: "term_deposit",
  core: extractCoreFields(instrument),
  routing: extractRoutingFields(instrument),
  capabilities: {
    replenishable: instrument.capabilities.replenishable,
    partialWithdrawalAllowed: instrument.capabilities.partialWithdrawalAllowed,
  },
  payout: {
    kind: instrument.payoutSchedule.kind,
    day: extractPayoutDay(instrument.payoutSchedule),
  },
  deposit: extractDepositFields(instrument),
});

const createSavingsFormValues = (
  instrument: SavingsAccountInstrument,
): SavingsAccountFormValues => ({
  kind: "savings_account",
  core: extractCoreFields(instrument),
  routing: extractRoutingFields(instrument),
  capabilities: {
    replenishable: instrument.capabilities.replenishable,
    partialWithdrawalAllowed: instrument.capabilities.partialWithdrawalAllowed,
  },
  payout: {
    kind: instrument.payoutSchedule.kind,
    day: extractPayoutDay(instrument.payoutSchedule),
  },
  savings: {
    accrualBasis: instrument.accrualBasis,
  },
});

const resolveDefaultCurrency = (
  displayCurrency: CurrencyCode | undefined,
): CurrencyCode => {
  if (displayCurrency !== undefined && isCurrencyCode(displayCurrency)) {
    return displayCurrency;
  }
  return DEFAULT_DISPLAY_CURRENCY;
};

export const createInitialInstrumentFormState = ({
  calculationAnchorDate,
  displayCurrency,
  instrument,
  createId,
}: CreateInstrumentFormStateParams): InstrumentFormState => {
  if (instrument !== undefined) {
    if (isTermDeposit(instrument)) {
      return {
        id: instrument.id,
        isEdit: true,
        values: createTermDepositFormValues(instrument),
      };
    }
    return {
      id: instrument.id,
      isEdit: true,
      values: createSavingsFormValues(instrument),
    };
  }

  const id = createId !== undefined ? createId() : generateInstrumentId();
  return {
    id,
    isEdit: false,
    values: {
      kind: "term_deposit",
      core: {
        name: "",
        currency: resolveDefaultCurrency(displayCurrency),
        balance: "",
        annualRate: "",
        startDate: calculationAnchorDate,
        balanceAnchorDate: calculationAnchorDate,
      },
      payout: { kind: "last_day_of_month", day: "" },
      routing: { kind: "withdraw", targetInstrumentId: "" },
      capabilities: {
        replenishable: false,
        partialWithdrawalAllowed: false,
      },
      deposit: {
        maturityDate: addMonths(calculationAnchorDate, DEFAULT_TERM_MONTHS),
        maturityActionKind: "withdraw",
        maturityTargetInstrumentId: "",
        rolloverAmount: "",
      },
    },
  };
};

const toSavingsPayoutFields = (
  payout: TermDepositPayoutFormFields,
): SavingsPayoutFormFields => {
  if (payout.kind === "at_maturity") {
    return { kind: "first_day_of_month", day: "" };
  }
  return { kind: payout.kind, day: payout.day };
};

export const applyInstrumentKindChange = (
  state: InstrumentFormState,
  nextKind: InstrumentKind,
  calculationAnchorDate: CalendarDate,
): InstrumentFormState => {
  const { values } = state;
  if (values.kind === nextKind) return state;

  if (values.kind === "term_deposit") {
    if (!state.isEdit) {
      return {
        ...state,
        values: {
          kind: "savings_account",
          core: values.core,
          payout: { kind: "first_day_of_month", day: "" },
          routing: { kind: "capitalize", targetInstrumentId: "" },
          capabilities: { replenishable: true, partialWithdrawalAllowed: true },
          savings: { accrualBasis: "daily_balance" },
        },
      };
    }
    return {
      ...state,
      values: {
        kind: "savings_account",
        core: values.core,
        payout: toSavingsPayoutFields(values.payout),
        routing: values.routing,
        capabilities: values.capabilities,
        savings: { accrualBasis: "daily_balance" },
      },
    };
  }

  return {
    ...state,
    values: {
      kind: "term_deposit",
      core: values.core,
      payout: values.payout,
      routing: values.routing,
      capabilities: values.capabilities,
      deposit: {
        maturityDate: resolveMaturityDateAfterStart(
          values.core.startDate,
          "",
          calculationAnchorDate,
        ),
        maturityActionKind: "withdraw",
        maturityTargetInstrumentId: "",
        rolloverAmount: "",
      },
    },
  };
};

const updateStartDateValues = (
  values: InstrumentFormValues,
  nextStartDate: CalendarDate,
  nextBalanceAnchorDate: string,
  calculationAnchorDate: CalendarDate,
): InstrumentFormValues => {
  const core: InstrumentFormCoreFields = {
    ...values.core,
    startDate: nextStartDate,
    balanceAnchorDate: nextBalanceAnchorDate,
  };
  if (values.kind === "term_deposit") {
    return {
      ...values,
      core,
      deposit: {
        ...values.deposit,
        maturityDate: resolveMaturityDateAfterStart(
          nextStartDate,
          values.deposit.maturityDate,
          calculationAnchorDate,
        ),
      },
    };
  }
  return { ...values, core };
};

export const applyInstrumentStartDateChange = (
  state: InstrumentFormState,
  nextStartDate: string,
  calculationAnchorDate: CalendarDate,
): InstrumentFormState => {
  const { values } = state;
  if (isDateAfter(nextStartDate, calculationAnchorDate)) {
    return {
      ...state,
      values: updateStartDateValues(
        values,
        nextStartDate,
        nextStartDate,
        calculationAnchorDate,
      ),
    };
  }

  if (!isValidCalendarDate(nextStartDate)) {
    return {
      ...state,
      values: {
        ...values,
        core: { ...values.core, startDate: nextStartDate },
      },
    };
  }

  let nextBalanceAnchorDate = values.core.balanceAnchorDate;
  if (isPlannedFormValues(values, calculationAnchorDate)) {
    nextBalanceAnchorDate = calculationAnchorDate;
  }

  return {
    ...state,
    values: updateStartDateValues(
      values,
      nextStartDate,
      nextBalanceAnchorDate,
      calculationAnchorDate,
    ),
  };
};

export const applyAccrualBasisChange = (
  state: InstrumentFormState,
  nextBasis: SavingsAccrualBasis,
): InstrumentFormState => {
  if (state.values.kind !== "savings_account") return state;

  if (nextBasis === "min_monthly_balance") {
    return {
      ...state,
      values: {
        ...state.values,
        payout: { kind: "first_day_of_month", day: "" },
        savings: { accrualBasis: "min_monthly_balance" },
      },
    };
  }
  return {
    ...state,
    values: {
      ...state.values,
      savings: { accrualBasis: nextBasis },
    },
  };
};

const areCoreFieldsEqual = (
  left: InstrumentFormCoreFields,
  right: InstrumentFormCoreFields,
): boolean =>
  left.name === right.name &&
  left.currency === right.currency &&
  left.balance === right.balance &&
  left.annualRate === right.annualRate &&
  left.startDate === right.startDate &&
  left.balanceAnchorDate === right.balanceAnchorDate;

const areCapabilitiesEqual = (
  left: InstrumentFormCapabilities,
  right: InstrumentFormCapabilities,
): boolean =>
  left.replenishable === right.replenishable &&
  left.partialWithdrawalAllowed === right.partialWithdrawalAllowed;

const arePayoutFieldsEqual = (
  left: TermDepositPayoutFormFields,
  right: TermDepositPayoutFormFields,
): boolean => {
  if (left.kind !== right.kind) return false;
  if (left.kind !== "day_of_month") return true;
  return left.day === right.day;
};

const areRoutingFieldsEqual = (
  left: InstrumentFormRoutingFields,
  right: InstrumentFormRoutingFields,
): boolean => {
  if (left.kind !== right.kind) return false;
  if (left.kind !== "transfer") return true;
  return left.targetInstrumentId === right.targetInstrumentId;
};

const areDepositFieldsEqual = (
  left: TermDepositSpecificFormFields,
  right: TermDepositSpecificFormFields,
): boolean => {
  if (left.maturityDate !== right.maturityDate) return false;
  if (left.maturityActionKind !== right.maturityActionKind) return false;
  if (left.maturityActionKind === "withdraw") return true;
  if (left.maturityTargetInstrumentId !== right.maturityTargetInstrumentId) {
    return false;
  }
  if (left.maturityActionKind !== "rollover") return true;
  return left.rolloverAmount === right.rolloverAmount;
};

export const isInstrumentFormDirty = (
  initialState: InstrumentFormState,
  currentState: InstrumentFormState,
): boolean => {
  const initialValues = initialState.values;
  const currentValues = currentState.values;
  if (initialValues.kind !== currentValues.kind) return true;

  if (!areCoreFieldsEqual(initialValues.core, currentValues.core)) return true;
  if (
    !areCapabilitiesEqual(
      initialValues.capabilities,
      currentValues.capabilities,
    )
  ) {
    return true;
  }
  if (!arePayoutFieldsEqual(initialValues.payout, currentValues.payout)) {
    return true;
  }
  if (!areRoutingFieldsEqual(initialValues.routing, currentValues.routing)) {
    return true;
  }

  if (
    initialValues.kind === "term_deposit" &&
    currentValues.kind === "term_deposit"
  ) {
    return !areDepositFieldsEqual(initialValues.deposit, currentValues.deposit);
  }
  if (
    initialValues.kind === "savings_account" &&
    currentValues.kind === "savings_account"
  ) {
    return (
      initialValues.savings.accrualBasis !== currentValues.savings.accrualBasis
    );
  }
  return false;
};
