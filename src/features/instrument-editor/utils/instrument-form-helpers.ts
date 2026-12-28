import type { SelectOptionCollection } from "@/features/form/models/select";
import { parsePositiveIntInput } from "@/features/form/utils/decimal-input";
import { createSelectOptions } from "@/features/form/utils/select-options";
import {
  LAYER_TWO_FIELD_NAMES,
  MAX_PAYOUT_DAY_OF_MONTH,
  SAVINGS_PAYOUT_OPTIONS,
  TERM_DEPOSIT_PAYOUT_OPTIONS,
} from "@/features/instrument-editor/constants/instrument-form";
import type {
  InstrumentFormError,
  InstrumentFormFieldErrors,
  MaturitySummaryDraftSlice,
  RulesSummaryDraftSlice,
} from "@/features/instrument-editor/models/instrument-form";
import { getMinAllowedBalanceAnchorDate } from "@/features/portfolio/utils/instrument-field-validation";
import {
  formatAccrualBasisLabel,
  formatInstrumentDisplayName,
  formatInstrumentOptionLabel,
  formatPayoutScheduleLabel,
} from "@/features/portfolio/utils/instrument-labels";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  InstrumentKind,
  PayoutSchedule,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import {
  addDays,
  isValidCalendarDate,
} from "@/features/projection-engine/utils/calendar-date";
import type { I18n } from "@/i18n/models/i18n";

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

export const getPayoutScheduleOptions = (
  kind: InstrumentKind,
): SelectOptionCollection<PayoutSchedule["kind"]> =>
  kind === "term_deposit"
    ? TERM_DEPOSIT_PAYOUT_OPTIONS
    : SAVINGS_PAYOUT_OPTIONS;

export const buildTargetInstrumentOptions = (
  i18n: I18n,
  instruments: readonly ProjectionInstrument[],
): SelectOptionCollection<InstrumentId> =>
  createSelectOptions(
    instruments.map((item) => ({
      value: item.id,
      label: formatInstrumentOptionLabel(i18n, item),
    })),
  );

const getPayoutSummaryLabel = (
  i18n: I18n,
  draft: RulesSummaryDraftSlice,
): string => {
  if (draft.payoutScheduleKind !== "day_of_month") {
    return formatPayoutScheduleLabel(i18n, { kind: draft.payoutScheduleKind });
  }
  const parsedDay = parsePositiveIntInput(draft.payoutDay);
  if (parsedDay.ok && parsedDay.value <= MAX_PAYOUT_DAY_OF_MONTH) {
    return formatPayoutScheduleLabel(i18n, {
      kind: "day_of_month",
      day: parsedDay.value,
    });
  }
  return i18n.t("portfolio.form.rules.payoutOptions.dayOfMonth");
};

const getRoutingSummaryLabel = (
  i18n: I18n,
  draft: RulesSummaryDraftSlice,
  instruments: readonly ProjectionInstrument[],
): string => {
  if (draft.interestRoutingKind === "capitalize") {
    return i18n.t("portfolio.card.routing.capitalize");
  }
  if (draft.interestRoutingKind === "withdraw") {
    return i18n.t("portfolio.card.routing.withdraw");
  }
  const target = instruments.find(
    (item) => item.id === draft.routingTargetInstrumentId,
  );
  if (target !== undefined) {
    return i18n.t("portfolio.card.routing.transfer", {
      target: formatInstrumentDisplayName(i18n, target),
    });
  }
  return i18n.t("portfolio.form.rules.routingOptions.transfer");
};

export const formatInstrumentRulesSummary = (
  i18n: I18n,
  draft: RulesSummaryDraftSlice,
  instruments: readonly ProjectionInstrument[],
): string => {
  const parts: string[] = [getPayoutSummaryLabel(i18n, draft)];
  if (draft.kind === "savings_account") {
    parts.push(formatAccrualBasisLabel(i18n, draft.accrualBasis));
  }
  parts.push(getRoutingSummaryLabel(i18n, draft, instruments));
  parts.push(
    draft.replenishable
      ? i18n.t("portfolio.card.capabilities.replenishable")
      : i18n.t("portfolio.form.rules.fixedPrincipal"),
  );
  return parts.join(" · ");
};

const getMaturityActionSummaryLabel = (
  i18n: I18n,
  draft: MaturitySummaryDraftSlice,
  instruments: readonly ProjectionInstrument[],
): string => {
  if (draft.maturityActionKind === "withdraw") {
    return i18n.t("portfolio.form.rules.maturitySummaryWithdraw");
  }
  const target = instruments.find(
    (item) => item.id === draft.maturityTargetInstrumentId,
  );
  if (draft.maturityActionKind === "transfer") {
    if (target !== undefined) {
      return i18n.t("portfolio.form.rules.maturitySummaryTransfer", {
        target: formatInstrumentDisplayName(i18n, target),
      });
    }
    return i18n.t("portfolio.form.rules.maturitySummaryTransferPending");
  }
  if (target !== undefined) {
    return i18n.t("portfolio.form.rules.maturitySummaryRollover", {
      target: formatInstrumentDisplayName(i18n, target),
    });
  }
  return i18n.t("portfolio.form.rules.maturitySummaryRolloverPending");
};

export const formatInstrumentMaturitySummary = (
  i18n: I18n,
  draft: MaturitySummaryDraftSlice,
  instruments: readonly ProjectionInstrument[],
): string => {
  const action = getMaturityActionSummaryLabel(i18n, draft, instruments);
  if (!isValidCalendarDate(draft.maturityDate)) return action;
  return i18n.t("portfolio.form.rules.maturitySummaryWithDate", {
    action,
    date: i18n.formatters.formatCalendarDate(draft.maturityDate),
  });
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
