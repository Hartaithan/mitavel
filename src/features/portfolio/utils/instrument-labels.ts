import type { ReadModelLifecycleStatus } from "@/database/models/read-model-types";
import type { SelectOptionCollection } from "@/features/form/models/select";
import { createSelectOptions } from "@/features/form/utils/select-options";
import type {
  InstrumentId,
  PayoutSchedule,
  ProjectionInstrument,
  SavingsAccrualBasis,
} from "@/features/projection-engine/models/instrument";
import type { I18n } from "@/i18n/models/i18n";

export const formatInstrumentDisplayName = (
  i18n: I18n,
  instrument: ProjectionInstrument,
): string => {
  const trimmed = instrument.name?.trim();
  if (trimmed) return trimmed;
  return instrument.kind === "term_deposit"
    ? i18n.t("portfolio.card.unnamed.termDeposit")
    : i18n.t("portfolio.card.unnamed.savingsAccount");
};

export const formatInstrumentOptionLabel = (
  i18n: I18n,
  instrument: ProjectionInstrument,
): string =>
  `${formatInstrumentDisplayName(i18n, instrument)} (${instrument.currency})`;

export const buildInstrumentSelectOptions = (
  i18n: I18n,
  instruments: readonly ProjectionInstrument[],
): SelectOptionCollection<InstrumentId> =>
  createSelectOptions(
    instruments.map((item) => ({
      value: item.id,
      label: formatInstrumentOptionLabel(i18n, item),
    })),
  );

export const formatInstrumentBadgeLabel = (
  i18n: I18n,
  instrument: ProjectionInstrument,
  lifecycle: ReadModelLifecycleStatus,
): string => {
  if (lifecycle === "planned") return i18n.t("portfolio.card.badges.planned");
  if (lifecycle === "matured") return i18n.t("portfolio.card.badges.matured");
  return instrument.kind === "savings_account"
    ? i18n.t("portfolio.card.badges.savings")
    : i18n.t("portfolio.card.badges.termDeposit");
};

export const formatInstrumentLifecycleLabel = (
  i18n: I18n,
  instrument: ProjectionInstrument,
  lifecycle: ReadModelLifecycleStatus,
): string => {
  const { formatCalendarDate } = i18n.formatters;
  if (lifecycle === "planned") {
    return i18n.t("portfolio.card.lifecycle.starts", {
      date: formatCalendarDate(instrument.startDate),
    });
  }
  if (instrument.kind === "savings_account") {
    return i18n.t("portfolio.card.lifecycle.perpetual");
  }
  if (lifecycle === "matured") {
    return i18n.t("portfolio.card.lifecycle.matured", {
      date: formatCalendarDate(instrument.maturityDate),
    });
  }
  return i18n.t("portfolio.card.lifecycle.matures", {
    date: formatCalendarDate(instrument.maturityDate),
  });
};

export const formatInstrumentRoutingLabel = (
  i18n: I18n,
  instrument: ProjectionInstrument,
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): string => {
  const { interestRouting } = instrument;
  if (interestRouting.kind === "capitalize") {
    return i18n.t("portfolio.card.routing.capitalize");
  }
  if (interestRouting.kind === "withdraw") {
    return i18n.t("portfolio.card.routing.withdraw");
  }
  const target = instrumentsById.get(interestRouting.targetInstrumentId);
  if (target === undefined) {
    return i18n.t("portfolio.card.routing.transferMissing");
  }
  return i18n.t("portfolio.card.routing.transfer", {
    target: formatInstrumentDisplayName(i18n, target),
  });
};

export const formatPayoutScheduleLabel = (
  i18n: I18n,
  schedule: PayoutSchedule,
): string => {
  if (schedule.kind === "first_day_of_month") {
    return i18n.t("portfolio.card.payout.firstDayOfMonth");
  }
  if (schedule.kind === "last_day_of_month") {
    return i18n.t("portfolio.card.payout.lastDayOfMonth");
  }
  if (schedule.kind === "day_of_month") {
    return i18n.t("portfolio.card.payout.dayOfMonth", { day: schedule.day });
  }
  return i18n.t("portfolio.card.payout.atMaturity");
};

export const formatAccrualBasisLabel = (
  i18n: I18n,
  accrualBasis: SavingsAccrualBasis,
): string =>
  accrualBasis === "daily_balance"
    ? i18n.t("portfolio.card.accrual.dailyBalance")
    : i18n.t("portfolio.card.accrual.minMonthlyBalance");

export const formatInstrumentScheduleSummary = (
  i18n: I18n,
  instrument: ProjectionInstrument,
): string => {
  const payoutLabel = formatPayoutScheduleLabel(
    i18n,
    instrument.payoutSchedule,
  );
  if (instrument.kind !== "savings_account") return payoutLabel;
  return `${payoutLabel} (${formatAccrualBasisLabel(i18n, instrument.accrualBasis)})`;
};
