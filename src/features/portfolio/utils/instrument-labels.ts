import type { ReadModelLifecycleStatus } from "@/database/models/read-model-types";
import type {
  InstrumentId,
  PayoutSchedule,
  ProjectionInstrument,
  SavingsAccrualBasis,
} from "@/features/projection-engine/models/instrument";
import type { LocaleFormatters } from "@/i18n/models/format";
import type { Translator } from "@/i18n/models/translation";

export const getInstrumentDisplayName = (
  instrument: ProjectionInstrument,
  t: Translator,
): string => {
  const trimmed = instrument.name?.trim();
  if (trimmed) return trimmed;
  return instrument.kind === "term_deposit"
    ? t("portfolio.card.unnamed.termDeposit")
    : t("portfolio.card.unnamed.savingsAccount");
};

export const getInstrumentBadgeLabel = (
  instrument: ProjectionInstrument,
  lifecycle: ReadModelLifecycleStatus,
  t: Translator,
): string => {
  if (lifecycle === "planned") return t("portfolio.card.badges.planned");
  if (lifecycle === "matured") return t("portfolio.card.badges.matured");
  return instrument.kind === "savings_account"
    ? t("portfolio.card.badges.savings")
    : t("portfolio.card.badges.termDeposit");
};

export const getInstrumentLifecycleLabel = (
  instrument: ProjectionInstrument,
  lifecycle: ReadModelLifecycleStatus,
  t: Translator,
  formatCalendarDate: LocaleFormatters["formatCalendarDate"],
): string => {
  if (lifecycle === "planned") {
    return t("portfolio.card.lifecycle.starts", {
      date: formatCalendarDate(instrument.startDate),
    });
  }
  if (instrument.kind === "savings_account") {
    return t("portfolio.card.lifecycle.perpetual");
  }
  if (lifecycle === "matured") {
    return t("portfolio.card.lifecycle.matured", {
      date: formatCalendarDate(instrument.maturityDate),
    });
  }
  return t("portfolio.card.lifecycle.matures", {
    date: formatCalendarDate(instrument.maturityDate),
  });
};

export const getInstrumentRoutingLabel = (
  instrument: ProjectionInstrument,
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
  t: Translator,
): string => {
  const { interestRouting } = instrument;
  if (interestRouting.kind === "capitalize") {
    return t("portfolio.card.routing.capitalize");
  }
  if (interestRouting.kind === "withdraw") {
    return t("portfolio.card.routing.withdraw");
  }
  const target = instrumentsById.get(interestRouting.targetInstrumentId);
  if (target === undefined) {
    return t("portfolio.card.routing.transferMissing");
  }
  return t("portfolio.card.routing.transfer", {
    target: getInstrumentDisplayName(target, t),
  });
};

export const getPayoutScheduleLabel = (
  schedule: PayoutSchedule,
  t: Translator,
): string => {
  if (schedule.kind === "first_day_of_month") {
    return t("portfolio.card.payout.firstDayOfMonth");
  }
  if (schedule.kind === "last_day_of_month") {
    return t("portfolio.card.payout.lastDayOfMonth");
  }
  if (schedule.kind === "day_of_month") {
    return t("portfolio.card.payout.dayOfMonth", { day: schedule.day });
  }
  return t("portfolio.card.payout.atMaturity");
};

export const getAccrualBasisLabel = (
  accrualBasis: SavingsAccrualBasis,
  t: Translator,
): string =>
  accrualBasis === "daily_balance"
    ? t("portfolio.card.accrual.dailyBalance")
    : t("portfolio.card.accrual.minMonthlyBalance");

export const getInstrumentScheduleSummary = (
  instrument: ProjectionInstrument,
  t: Translator,
): string => {
  const payoutLabel = getPayoutScheduleLabel(instrument.payoutSchedule, t);
  if (instrument.kind !== "savings_account") return payoutLabel;
  return `${payoutLabel} (${getAccrualBasisLabel(instrument.accrualBasis, t)})`;
};
