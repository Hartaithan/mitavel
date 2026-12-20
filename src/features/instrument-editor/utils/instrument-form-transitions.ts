import {
  DEFAULT_TERM_MONTHS,
  MIN_MONTHLY_REQUIRED_PAYOUT_KIND,
} from "@/features/instrument-editor/constants/instrument-form";
import type {
  InstrumentFormCoreFields,
  InstrumentFormState,
  InstrumentFormValues,
  SavingsPayoutFormFields,
  TermDepositPayoutFormFields,
} from "@/features/instrument-editor/models/instrument-form";
import { isPlannedFormValues } from "@/features/instrument-editor/utils/instrument-predicates";
import { isDateAfter } from "@/features/portfolio/utils/instrument-predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentKind,
  SavingsAccrualBasis,
} from "@/features/projection-engine/models/instrument";
import {
  addMonths,
  isValidCalendarDate,
} from "@/features/projection-engine/utils/calendar-date";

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
        payout: { kind: MIN_MONTHLY_REQUIRED_PAYOUT_KIND, day: "" },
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
