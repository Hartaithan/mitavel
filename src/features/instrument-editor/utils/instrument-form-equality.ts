import type {
  InstrumentFormCapabilities,
  InstrumentFormCoreFields,
  InstrumentFormRoutingFields,
  InstrumentFormState,
  TermDepositPayoutFormFields,
  TermDepositSpecificFormFields,
} from "@/features/instrument-editor/models/instrument-form";

const CORE_FIELD_KEYS = {
  name: true,
  currency: true,
  balance: true,
  annualRate: true,
  startDate: true,
  balanceAnchorDate: true,
} as const satisfies Record<keyof InstrumentFormCoreFields, true>;

const CAPABILITY_KEYS = {
  replenishable: true,
  partialWithdrawalAllowed: true,
} as const satisfies Record<keyof InstrumentFormCapabilities, true>;

const areRecordFieldsEqual = <T extends object>(
  left: T,
  right: T,
  keys: Readonly<Record<keyof T, true>>,
): boolean => {
  for (const key in keys) {
    if (left[key] !== right[key]) return false;
  }
  return true;
};

const areCoreFieldsEqual = (
  left: InstrumentFormCoreFields,
  right: InstrumentFormCoreFields,
): boolean => areRecordFieldsEqual(left, right, CORE_FIELD_KEYS);

const areCapabilitiesEqual = (
  left: InstrumentFormCapabilities,
  right: InstrumentFormCapabilities,
): boolean => areRecordFieldsEqual(left, right, CAPABILITY_KEYS);

// compare only fields active for the selected branch
const arePayoutFieldsEqual = (
  left: TermDepositPayoutFormFields,
  right: TermDepositPayoutFormFields,
): boolean => {
  if (left.kind !== right.kind) return false;
  if (left.kind !== "day_of_month") return true;
  return left.day === right.day;
};

// compare only fields active for the selected branch
const areRoutingFieldsEqual = (
  left: InstrumentFormRoutingFields,
  right: InstrumentFormRoutingFields,
): boolean => {
  if (left.kind !== right.kind) return false;
  if (left.kind !== "transfer") return true;
  return left.targetInstrumentId === right.targetInstrumentId;
};

// compare only fields active for the selected branch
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
