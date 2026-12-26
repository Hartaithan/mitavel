import { CURRENCY_CODES } from "@/constants/currencies";
import type { SelectOptionCollection } from "@/features/form/models/select";
import { parsePositiveIntInput } from "@/features/form/utils/decimal-input";
import {
  buildOptionsFromKeyMap,
  createSelectOptions,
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
  STATIC_PAYOUT_SUMMARY_KEYS,
} from "@/features/instrument-editor/constants/instrument-form";
import type {
  InstrumentFormError,
  InstrumentFormFieldErrors,
  RulesSummaryDraftSlice,
} from "@/features/instrument-editor/models/instrument-form";
import { getMinAllowedBalanceAnchorDate } from "@/features/portfolio/utils/instrument-field-validation";
import { getInstrumentDisplayName } from "@/features/portfolio/utils/instrument-labels";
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
import type {
  StaticTranslationKey,
  Translator,
} from "@/i18n/models/translation";
import type { CurrencyCode } from "@/models/currency";

type StaticTranslator = (key: StaticTranslationKey) => string;

const translateKey = (t: Translator, key: StaticTranslationKey): string =>
  (t as StaticTranslator)(key);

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

export const buildInstrumentKindOptions = (
  t: Translator,
): SelectOptionCollection<InstrumentKind> =>
  buildOptionsFromKeyMap(INSTRUMENT_KIND_OPTION_KEYS, t);

export const buildCurrencyOptions = (
  t: Translator,
): SelectOptionCollection<CurrencyCode> =>
  createSelectOptions(
    CURRENCY_CODES.map((code) => ({
      value: code,
      label: `${code} - ${translateKey(t, `currencies.${code}`)}`,
    })),
  );

export const buildPayoutScheduleOptions = (
  kind: InstrumentKind,
  t: Translator,
): SelectOptionCollection<PayoutSchedule["kind"]> => {
  const kinds =
    kind === "term_deposit"
      ? ALL_PAYOUT_KINDS
      : ALL_PAYOUT_KINDS.filter((payoutKind) => payoutKind !== "at_maturity");
  return buildOptionsFromKeyMap(PAYOUT_SCHEDULE_OPTION_KEYS, t, kinds);
};

export const buildAccrualBasisOptions = (
  t: Translator,
): SelectOptionCollection<SavingsAccrualBasis> =>
  buildOptionsFromKeyMap(ACCRUAL_BASIS_OPTION_KEYS, t);

export const buildInterestRoutingOptions = (
  t: Translator,
): SelectOptionCollection<InterestRouting["kind"]> =>
  buildOptionsFromKeyMap(INTEREST_ROUTING_OPTION_KEYS, t);

export const buildMaturityActionOptions = (
  t: Translator,
): SelectOptionCollection<MaturityActionKind> =>
  buildOptionsFromKeyMap(MATURITY_ACTION_OPTION_KEYS, t);

export const buildTargetInstrumentOptions = (
  instruments: readonly ProjectionInstrument[],
  t: Translator,
): SelectOptionCollection<InstrumentId> =>
  createSelectOptions(
    instruments.map((item) => ({
      value: item.id,
      label: `${getInstrumentDisplayName(item, t)} (${item.currency})`,
    })),
  );

const getPayoutSummaryLabel = (
  draft: RulesSummaryDraftSlice,
  t: Translator,
): string => {
  if (draft.payoutScheduleKind !== "day_of_month") {
    return translateKey(
      t,
      STATIC_PAYOUT_SUMMARY_KEYS[draft.payoutScheduleKind],
    );
  }
  const parsedDay = parsePositiveIntInput(draft.payoutDay);
  if (parsedDay.ok && parsedDay.value <= MAX_PAYOUT_DAY_OF_MONTH) {
    return t("portfolio.card.payout.dayOfMonth", { day: parsedDay.value });
  }
  return t("portfolio.form.rules.payoutOptions.dayOfMonth");
};

const getRoutingSummaryLabel = (
  draft: RulesSummaryDraftSlice,
  instruments: readonly ProjectionInstrument[],
  t: Translator,
): string => {
  if (draft.interestRoutingKind === "capitalize") {
    return t("portfolio.card.routing.capitalize");
  }
  if (draft.interestRoutingKind === "withdraw") {
    return t("portfolio.card.routing.withdraw");
  }
  const target = instruments.find(
    (item) => item.id === draft.routingTargetInstrumentId,
  );
  if (target !== undefined) {
    return t("portfolio.card.routing.transfer", {
      target: getInstrumentDisplayName(target, t),
    });
  }
  return t("portfolio.form.rules.routingOptions.transfer");
};

export const buildRulesSummary = (
  draft: RulesSummaryDraftSlice,
  instruments: readonly ProjectionInstrument[],
  t: Translator,
): string => {
  const parts: string[] = [getPayoutSummaryLabel(draft, t)];
  if (draft.kind === "savings_account") {
    parts.push(translateKey(t, ACCRUAL_SUMMARY_KEYS[draft.accrualBasis]));
  }
  parts.push(getRoutingSummaryLabel(draft, instruments, t));
  parts.push(
    draft.replenishable
      ? t("portfolio.card.capabilities.replenishable")
      : t("portfolio.form.rules.fixedPrincipal"),
  );
  return parts.join(" · ");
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
