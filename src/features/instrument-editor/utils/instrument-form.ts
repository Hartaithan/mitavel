import { DEFAULT_DISPLAY_CURRENCY } from "@/constants/currencies";
import { DEFAULT_TERM_MONTHS } from "@/features/instrument-editor/constants/instrument-form";
import type {
  CreateInstrumentFormStateParams,
  InstrumentFormCoreFields,
  InstrumentFormRoutingFields,
  InstrumentFormState,
  SavingsAccountFormValues,
  TermDepositFormValues,
  TermDepositSpecificFormFields,
} from "@/features/instrument-editor/models/instrument-form";
import {
  formatPlainDecimal,
  formatRatioAsPercentInput,
} from "@/features/instrument-editor/utils/decimal-input";
import {
  getMaturityTargetId,
  getRoutingTargetId,
} from "@/features/instrument-editor/utils/instrument-predicates";
import { isTermDeposit } from "@/features/projection-engine/engine/predicates";
import type {
  InstrumentId,
  PayoutSchedule,
  ProjectionInstrument,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import { addMonths } from "@/features/projection-engine/utils/calendar-date";
import type { CurrencyCode } from "@/models/currency";
import { isCurrencyCode } from "@/utils/currency";

const generateInstrumentId = (): InstrumentId => {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `inst-${globalThis.crypto.randomUUID()}`;
  }
  return `inst-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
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
