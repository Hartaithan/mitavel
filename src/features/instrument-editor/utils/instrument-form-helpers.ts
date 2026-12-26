import { CURRENCY_CODES } from "@/constants/currencies";
import type {
  SelectOptionCollection,
  StaticSelectOptionCollection,
} from "@/features/form/models/select";
import { parsePositiveIntInput } from "@/features/form/utils/decimal-input";
import {
  createSelectOptions,
  createStaticSelectOptions,
} from "@/features/form/utils/select-options";
import {
  ACCRUAL_BASIS_OPTION_KEYS,
  ACCRUAL_SUMMARY_KEYS,
  ALL_PAYOUT_KINDS,
  INSTRUMENT_KIND_OPTION_KEYS,
  INTEREST_ROUTING_OPTION_KEYS,
  LAYER_TWO_FIELD_NAMES,
  MATURITY_ACTION_OPTION_KEYS,
  MAX_PAYOUT_DAY_OF_MONTH,
  PAYOUT_SCHEDULE_OPTION_KEYS,
  SAVINGS_PAYOUT_KINDS,
  STATIC_PAYOUT_SUMMARY_KEYS,
} from "@/features/instrument-editor/constants/instrument-form";
import type {
  InstrumentFormDisplay,
  InstrumentFormError,
  InstrumentFormFieldErrors,
  RulesSummaryDraftSlice,
} from "@/features/instrument-editor/models/instrument-form";
import type { InstrumentLabels } from "@/features/portfolio/models/portfolio";
import { getMinAllowedBalanceAnchorDate } from "@/features/portfolio/utils/instrument-field-validation";
import { createInstrumentLabels } from "@/features/portfolio/utils/instrument-labels";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  InstrumentKind,
  InterestRouting,
  PayoutSchedule,
  ProjectionInstrument,
  SavingsAccrualBasis,
} from "@/features/projection-engine/models/instrument";
import type { MaturityActionKind } from "@/features/projection-engine/models/maturity";
import {
  addDays,
  isValidCalendarDate,
} from "@/features/projection-engine/utils/calendar-date";
import type { I18n } from "@/i18n/models/i18n";
import type { CurrencyCode } from "@/models/currency";

export const hasLayerTwoFieldError = (
  fieldErrors: InstrumentFormFieldErrors,
): boolean =>
  LAYER_TWO_FIELD_NAMES.some((field) => fieldErrors[field] !== undefined);

export const hasDependentFormError = (
  formErrors: readonly InstrumentFormError[],
): boolean =>
  formErrors.some((error) =>
    error.key.startsWith("portfolio.validation.dependent"),
  );

export const getFormErrorKey = (error: InstrumentFormError): string => {
  if (error.params === undefined) return error.key;
  const serializedParams = Object.entries(error.params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join("&");
  return `${error.key}:${serializedParams}`;
};

export const INSTRUMENT_KIND_OPTIONS: StaticSelectOptionCollection<InstrumentKind> =
  createStaticSelectOptions(INSTRUMENT_KIND_OPTION_KEYS);

export const ACCRUAL_BASIS_OPTIONS: StaticSelectOptionCollection<SavingsAccrualBasis> =
  createStaticSelectOptions(ACCRUAL_BASIS_OPTION_KEYS);

export const INTEREST_ROUTING_OPTIONS: StaticSelectOptionCollection<
  InterestRouting["kind"]
> = createStaticSelectOptions(INTEREST_ROUTING_OPTION_KEYS);

export const MATURITY_ACTION_OPTIONS: StaticSelectOptionCollection<MaturityActionKind> =
  createStaticSelectOptions(MATURITY_ACTION_OPTION_KEYS);

const TERM_DEPOSIT_PAYOUT_OPTIONS: StaticSelectOptionCollection<
  PayoutSchedule["kind"]
> = createStaticSelectOptions(PAYOUT_SCHEDULE_OPTION_KEYS, ALL_PAYOUT_KINDS);

const SAVINGS_PAYOUT_OPTIONS: StaticSelectOptionCollection<
  PayoutSchedule["kind"]
> = createStaticSelectOptions(
  PAYOUT_SCHEDULE_OPTION_KEYS,
  SAVINGS_PAYOUT_KINDS,
);

export const getPayoutScheduleOptions = (
  kind: InstrumentKind,
): StaticSelectOptionCollection<PayoutSchedule["kind"]> =>
  kind === "term_deposit"
    ? TERM_DEPOSIT_PAYOUT_OPTIONS
    : SAVINGS_PAYOUT_OPTIONS;

interface FormDisplayContext {
  readonly i18n: I18n;
  readonly labels: InstrumentLabels;
}

const buildCurrencyOptionsForLocale = (
  i18n: I18n,
): SelectOptionCollection<CurrencyCode> =>
  createSelectOptions(
    CURRENCY_CODES.map((code) => ({
      value: code,
      label: `${code} - ${i18n.t(`currencies.${code}`)}`,
    })),
  );

const buildTargetInstrumentOptionsForLocale = (
  instruments: readonly ProjectionInstrument[],
  labels: InstrumentLabels,
): SelectOptionCollection<InstrumentId> =>
  createSelectOptions(
    instruments.map((item) => ({
      value: item.id,
      label: labels.optionLabel(item),
    })),
  );

const getPayoutSummaryLabel = (
  draft: RulesSummaryDraftSlice,
  i18n: I18n,
): string => {
  if (draft.payoutScheduleKind !== "day_of_month") {
    return i18n.t(STATIC_PAYOUT_SUMMARY_KEYS[draft.payoutScheduleKind]);
  }
  const parsedDay = parsePositiveIntInput(draft.payoutDay);
  if (parsedDay.ok && parsedDay.value <= MAX_PAYOUT_DAY_OF_MONTH) {
    return i18n.t("portfolio.card.payout.dayOfMonth", { day: parsedDay.value });
  }
  return i18n.t("portfolio.form.rules.payoutOptions.dayOfMonth");
};

const getRoutingSummaryLabel = (
  draft: RulesSummaryDraftSlice,
  instruments: readonly ProjectionInstrument[],
  ctx: FormDisplayContext,
): string => {
  if (draft.interestRoutingKind === "capitalize") {
    return ctx.i18n.t("portfolio.card.routing.capitalize");
  }
  if (draft.interestRoutingKind === "withdraw") {
    return ctx.i18n.t("portfolio.card.routing.withdraw");
  }
  const target = instruments.find(
    (item) => item.id === draft.routingTargetInstrumentId,
  );
  if (target !== undefined) {
    return ctx.i18n.t("portfolio.card.routing.transfer", {
      target: ctx.labels.displayName(target),
    });
  }
  return ctx.i18n.t("portfolio.form.rules.routingOptions.transfer");
};

const buildRulesSummaryForLocale = (
  draft: RulesSummaryDraftSlice,
  instruments: readonly ProjectionInstrument[],
  ctx: FormDisplayContext,
): string => {
  const parts: string[] = [getPayoutSummaryLabel(draft, ctx.i18n)];
  if (draft.kind === "savings_account") {
    parts.push(ctx.i18n.t(ACCRUAL_SUMMARY_KEYS[draft.accrualBasis]));
  }
  parts.push(getRoutingSummaryLabel(draft, instruments, ctx));
  parts.push(
    draft.replenishable
      ? ctx.i18n.t("portfolio.card.capabilities.replenishable")
      : ctx.i18n.t("portfolio.form.rules.fixedPrincipal"),
  );
  return parts.join(" · ");
};

export const createInstrumentFormDisplay = (
  i18n: I18n,
): InstrumentFormDisplay => {
  const labels = createInstrumentLabels(i18n);
  const ctx: FormDisplayContext = { i18n, labels };

  return {
    buildCurrencyOptions: () => buildCurrencyOptionsForLocale(i18n),
    buildTargetInstrumentOptions: (instruments) =>
      buildTargetInstrumentOptionsForLocale(instruments, labels),
    buildRulesSummary: (draft, instruments) =>
      buildRulesSummaryForLocale(draft, instruments, ctx),
  };
};

export const resolveAnchorMinDate = (
  startDate: string,
  calculationAnchorDate: CalendarDate,
): CalendarDate | undefined => {
  const minAllowed = getMinAllowedBalanceAnchorDate(calculationAnchorDate);
  if (!isValidCalendarDate(startDate)) return minAllowed;
  if (minAllowed === undefined) return startDate;
  return startDate > minAllowed ? startDate : minAllowed;
};

export const resolveMaturityMinDate = (
  startDate: string,
): CalendarDate | undefined => {
  if (!isValidCalendarDate(startDate) || startDate >= "9999-12-31") {
    return undefined;
  }
  return addDays(startDate, 1);
};
