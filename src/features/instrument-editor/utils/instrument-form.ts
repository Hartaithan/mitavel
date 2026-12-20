import { DEFAULT_DISPLAY_CURRENCY } from "@/constants/currencies";
import {
  formatPlainDecimal,
  formatRatioAsPercentInput,
} from "@/features/form/utils/decimal-input";
import {
  DEFAULT_TERM_MONTHS,
  TERM_DEPOSIT_CREATE_DEFAULTS,
} from "@/features/instrument-editor/constants/instrument-form";
import type {
  CreateInstrumentFormStateParams,
  InstrumentFormDraft,
  InstrumentFormState,
} from "@/features/instrument-editor/models/instrument-form";
import {
  getMaturityTargetId,
  getRoutingTargetId,
} from "@/features/portfolio/utils/instrument-predicates";
import { isTermDeposit } from "@/features/projection-engine/engine/predicates";
import type {
  InstrumentId,
  PayoutSchedule,
  ProjectionInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import type { MaturityActionKind } from "@/features/projection-engine/models/maturity";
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

const extractPayoutDay = (payoutSchedule: PayoutSchedule): string => {
  if (payoutSchedule.kind === "day_of_month") {
    return String(payoutSchedule.day);
  }
  return "";
};

interface ExtractedMaturityFields {
  readonly maturityDate: string;
  readonly maturityActionKind: MaturityActionKind;
  readonly maturityTargetInstrumentId: string;
  readonly rolloverAmount: string;
}

const extractMaturityFields = (
  instrument: TermDepositInstrument,
): ExtractedMaturityFields => {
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

const createDraftFromInstrument = (
  instrument: ProjectionInstrument,
): InstrumentFormDraft => {
  const shared = {
    name: instrument.name ?? "",
    currency: instrument.currency,
    balance: formatPlainDecimal(instrument.balance),
    annualRate: formatRatioAsPercentInput(instrument.annualRate),
    startDate: instrument.startDate,
    balanceAnchorDate: instrument.balanceAnchorDate,
    payoutScheduleKind: instrument.payoutSchedule.kind,
    payoutDay: extractPayoutDay(instrument.payoutSchedule),
    interestRoutingKind: instrument.interestRouting.kind,
    routingTargetInstrumentId: getRoutingTargetId(instrument) ?? "",
    replenishable: instrument.capabilities.replenishable,
    partialWithdrawalAllowed: instrument.capabilities.partialWithdrawalAllowed,
  };

  if (isTermDeposit(instrument)) {
    return {
      ...shared,
      kind: "term_deposit",
      accrualBasis: "daily_balance",
      ...extractMaturityFields(instrument),
    };
  }

  return {
    ...shared,
    kind: "savings_account",
    accrualBasis: instrument.accrualBasis,
    maturityDate: "",
    maturityActionKind: "withdraw",
    maturityTargetInstrumentId: "",
    rolloverAmount: "",
  };
};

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
    return {
      id: instrument.id,
      isEdit: true,
      draft: createDraftFromInstrument(instrument),
    };
  }

  const id = createId !== undefined ? createId() : generateInstrumentId();
  return {
    id,
    isEdit: false,
    draft: {
      kind: "term_deposit",
      name: "",
      currency: resolveDefaultCurrency(displayCurrency),
      balance: "",
      annualRate: "",
      startDate: calculationAnchorDate,
      balanceAnchorDate: calculationAnchorDate,
      maturityDate: addMonths(calculationAnchorDate, DEFAULT_TERM_MONTHS),
      ...TERM_DEPOSIT_CREATE_DEFAULTS,
    },
  };
};
