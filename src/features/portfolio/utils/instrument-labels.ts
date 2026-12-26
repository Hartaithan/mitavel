import type { ReadModelLifecycleStatus } from "@/database/models/read-model-types";
import type { InstrumentLabels } from "@/features/portfolio/models/portfolio";
import type {
  InstrumentId,
  PayoutSchedule,
  ProjectionInstrument,
  SavingsAccrualBasis,
} from "@/features/projection-engine/models/instrument";
import type { I18n } from "@/i18n/models/i18n";
import type { Translator } from "@/i18n/models/translation";

// temporary compatibility wrapper until section 4 completes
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

const resolveInstrumentDisplayName = (
  instrument: ProjectionInstrument,
  i18n: I18n,
): string => getInstrumentDisplayName(instrument, i18n.t);

const resolveInstrumentOptionLabel = (
  instrument: ProjectionInstrument,
  i18n: I18n,
): string =>
  `${resolveInstrumentDisplayName(instrument, i18n)} (${instrument.currency})`;

const resolveInstrumentBadgeLabel = (
  instrument: ProjectionInstrument,
  lifecycle: ReadModelLifecycleStatus,
  i18n: I18n,
): string => {
  if (lifecycle === "planned") return i18n.t("portfolio.card.badges.planned");
  if (lifecycle === "matured") return i18n.t("portfolio.card.badges.matured");
  return instrument.kind === "savings_account"
    ? i18n.t("portfolio.card.badges.savings")
    : i18n.t("portfolio.card.badges.termDeposit");
};

const resolveInstrumentLifecycleLabel = (
  instrument: ProjectionInstrument,
  lifecycle: ReadModelLifecycleStatus,
  i18n: I18n,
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

const resolveInstrumentRoutingLabel = (
  instrument: ProjectionInstrument,
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
  i18n: I18n,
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
    target: resolveInstrumentDisplayName(target, i18n),
  });
};

const resolvePayoutScheduleLabel = (
  schedule: PayoutSchedule,
  i18n: I18n,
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

const resolveAccrualBasisLabel = (
  accrualBasis: SavingsAccrualBasis,
  i18n: I18n,
): string =>
  accrualBasis === "daily_balance"
    ? i18n.t("portfolio.card.accrual.dailyBalance")
    : i18n.t("portfolio.card.accrual.minMonthlyBalance");

const resolveInstrumentScheduleSummary = (
  instrument: ProjectionInstrument,
  i18n: I18n,
): string => {
  const payoutLabel = resolvePayoutScheduleLabel(
    instrument.payoutSchedule,
    i18n,
  );
  if (instrument.kind !== "savings_account") return payoutLabel;
  return `${payoutLabel} (${resolveAccrualBasisLabel(instrument.accrualBasis, i18n)})`;
};

export const createInstrumentLabels = (i18n: I18n): InstrumentLabels => ({
  displayName: (instrument) => resolveInstrumentDisplayName(instrument, i18n),
  optionLabel: (instrument) => resolveInstrumentOptionLabel(instrument, i18n),
  badgeLabel: (instrument, lifecycle) =>
    resolveInstrumentBadgeLabel(instrument, lifecycle, i18n),
  lifecycleLabel: (instrument, lifecycle) =>
    resolveInstrumentLifecycleLabel(instrument, lifecycle, i18n),
  routingLabel: (instrument, instrumentsById) =>
    resolveInstrumentRoutingLabel(instrument, instrumentsById, i18n),
  payoutScheduleLabel: (schedule) => resolvePayoutScheduleLabel(schedule, i18n),
  accrualBasisLabel: (accrualBasis) =>
    resolveAccrualBasisLabel(accrualBasis, i18n),
  scheduleSummary: (instrument) =>
    resolveInstrumentScheduleSummary(instrument, i18n),
});
