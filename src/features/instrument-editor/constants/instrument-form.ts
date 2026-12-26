import type {
  InstrumentFieldMeta,
  InstrumentFormDraft,
  InstrumentFormFieldName,
} from "@/features/instrument-editor/models/instrument-form";
import type {
  InstrumentKind,
  InterestRouting,
  PayoutSchedule,
  SavingsAccrualBasis,
  SavingsPayoutSchedule,
} from "@/features/projection-engine/models/instrument";
import type { MaturityActionKind } from "@/features/projection-engine/models/maturity";
import type { StaticTranslationKey } from "@/i18n/models/translation";

export const DEFAULT_TERM_MONTHS = 6;
export const MAX_ANNUAL_RATE_PERCENT = 1000;
export const MAX_PAYOUT_DAY_OF_MONTH = 31;
export const MIN_MONTHLY_REQUIRED_PAYOUT_KIND = "first_day_of_month" as const;

export const TERM_DEPOSIT_CREATE_DEFAULTS = {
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
} as const satisfies Partial<InstrumentFormDraft>;

export const SAVINGS_CREATE_DEFAULTS = {
  payoutScheduleKind: "first_day_of_month",
  payoutDay: "",
  accrualBasis: "daily_balance",
  interestRoutingKind: "capitalize",
  routingTargetInstrumentId: "",
  maturityActionKind: "withdraw",
  maturityTargetInstrumentId: "",
  rolloverAmount: "",
  replenishable: true,
  partialWithdrawalAllowed: true,
} as const satisfies Partial<InstrumentFormDraft>;

export const KIND_RESET_FIELD_DEFAULTS = {
  accrualBasis: "daily_balance",
  maturityActionKind: "withdraw",
  maturityTargetInstrumentId: "",
  rolloverAmount: "",
} as const satisfies Partial<InstrumentFormDraft>;

export const INSTRUMENT_FIELD_CONFIG: Readonly<
  Record<InstrumentFormFieldName, InstrumentFieldMeta>
> = {
  name: {
    layer: 1,
    appliesTo: "all",
    clearsErrors: ["name"],
  },
  currency: {
    layer: 1,
    appliesTo: "all",
    clearsErrors: [
      "currency",
      "routingTargetInstrumentId",
      "maturityTargetInstrumentId",
    ],
  },
  balance: {
    layer: 1,
    appliesTo: "all",
    clearsErrors: ["balance"],
  },
  annualRate: {
    layer: 1,
    appliesTo: "all",
    clearsErrors: ["annualRate"],
  },
  startDate: {
    layer: 1,
    appliesTo: "all",
    clearsErrors: ["startDate", "balanceAnchorDate", "maturityDate"],
  },
  balanceAnchorDate: {
    layer: 1,
    appliesTo: "all",
    clearsErrors: ["balanceAnchorDate"],
  },
  maturityDate: {
    layer: 1,
    appliesTo: "term_deposit",
    clearsErrors: ["maturityDate", "maturityTargetInstrumentId"],
  },
  payoutScheduleKind: {
    layer: 2,
    appliesTo: "all",
    clearsErrors: ["payoutScheduleKind", "payoutDay"],
  },
  payoutDay: {
    layer: 2,
    appliesTo: "all",
    clearsErrors: ["payoutDay"],
  },
  accrualBasis: {
    layer: 2,
    appliesTo: "savings_account",
    clearsErrors: ["accrualBasis", "payoutScheduleKind", "payoutDay"],
    resetOnKindChange: true,
  },
  interestRoutingKind: {
    layer: 2,
    appliesTo: "all",
    clearsErrors: ["interestRoutingKind", "routingTargetInstrumentId"],
  },
  routingTargetInstrumentId: {
    layer: 2,
    appliesTo: "all",
    clearsErrors: ["routingTargetInstrumentId"],
  },
  maturityActionKind: {
    layer: 2,
    appliesTo: "term_deposit",
    clearsErrors: [
      "maturityActionKind",
      "maturityTargetInstrumentId",
      "rolloverAmount",
    ],
    resetOnKindChange: true,
  },
  maturityTargetInstrumentId: {
    layer: 2,
    appliesTo: "term_deposit",
    clearsErrors: ["maturityTargetInstrumentId"],
    resetOnKindChange: true,
  },
  rolloverAmount: {
    layer: 2,
    appliesTo: "term_deposit",
    clearsErrors: ["rolloverAmount"],
    resetOnKindChange: true,
  },
  replenishable: {
    layer: 2,
    appliesTo: "all",
    clearsErrors: ["replenishable"],
  },
  partialWithdrawalAllowed: {
    layer: 2,
    appliesTo: "all",
    clearsErrors: ["partialWithdrawalAllowed"],
  },
};

export const INSTRUMENT_FORM_FIELD_NAMES: readonly InstrumentFormFieldName[] =
  Object.keys(INSTRUMENT_FIELD_CONFIG) as readonly InstrumentFormFieldName[];

export const LAYER_TWO_FIELD_NAMES: readonly InstrumentFormFieldName[] =
  INSTRUMENT_FORM_FIELD_NAMES.filter(
    (field) => INSTRUMENT_FIELD_CONFIG[field].layer === 2,
  );

export const INSTRUMENT_KIND_OPTION_KEYS = {
  term_deposit: "portfolio.form.kind.termDeposit",
  savings_account: "portfolio.form.kind.savings",
} as const satisfies Readonly<Record<InstrumentKind, StaticTranslationKey>>;

export const SAVINGS_PAYOUT_OPTION_KEYS = {
  first_day_of_month: "portfolio.form.rules.payoutOptions.firstDayOfMonth",
  last_day_of_month: "portfolio.form.rules.payoutOptions.lastDayOfMonth",
  day_of_month: "portfolio.form.rules.payoutOptions.dayOfMonth",
} as const satisfies Readonly<
  Record<SavingsPayoutSchedule["kind"], StaticTranslationKey>
>;

export const PAYOUT_SCHEDULE_OPTION_KEYS = {
  ...SAVINGS_PAYOUT_OPTION_KEYS,
  at_maturity: "portfolio.form.rules.payoutOptions.atMaturity",
} as const satisfies Readonly<
  Record<PayoutSchedule["kind"], StaticTranslationKey>
>;

export const ACCRUAL_BASIS_OPTION_KEYS = {
  daily_balance: "portfolio.form.rules.accrualOptions.dailyBalance",
  min_monthly_balance: "portfolio.form.rules.accrualOptions.minMonthlyBalance",
} as const satisfies Readonly<
  Record<SavingsAccrualBasis, StaticTranslationKey>
>;

export const INTEREST_ROUTING_OPTION_KEYS = {
  capitalize: "portfolio.form.rules.routingOptions.capitalize",
  transfer: "portfolio.form.rules.routingOptions.transfer",
  withdraw: "portfolio.form.rules.routingOptions.withdraw",
} as const satisfies Readonly<
  Record<InterestRouting["kind"], StaticTranslationKey>
>;

export const MATURITY_ACTION_OPTION_KEYS = {
  withdraw: "portfolio.form.rules.maturityOptions.withdraw",
  transfer: "portfolio.form.rules.maturityOptions.transfer",
  rollover: "portfolio.form.rules.maturityOptions.rollover",
} as const satisfies Readonly<Record<MaturityActionKind, StaticTranslationKey>>;

export const STATIC_PAYOUT_SUMMARY_KEYS = {
  first_day_of_month: "portfolio.card.payout.firstDayOfMonth",
  last_day_of_month: "portfolio.card.payout.lastDayOfMonth",
  at_maturity: "portfolio.card.payout.atMaturity",
} as const satisfies Readonly<
  Record<Exclude<PayoutSchedule["kind"], "day_of_month">, StaticTranslationKey>
>;

export const ACCRUAL_SUMMARY_KEYS = {
  daily_balance: "portfolio.card.accrual.dailyBalance",
  min_monthly_balance: "portfolio.card.accrual.minMonthlyBalance",
} as const satisfies Readonly<
  Record<SavingsAccrualBasis, StaticTranslationKey>
>;

export const ALL_PAYOUT_KINDS: readonly PayoutSchedule["kind"][] = Object.keys(
  PAYOUT_SCHEDULE_OPTION_KEYS,
) as readonly PayoutSchedule["kind"][];

export const SAVINGS_PAYOUT_KINDS: readonly SavingsPayoutSchedule["kind"][] =
  Object.keys(
    SAVINGS_PAYOUT_OPTION_KEYS,
  ) as readonly SavingsPayoutSchedule["kind"][];
