import type { ReadModelLifecycleStatus } from "@/database/models/read-model-types";
import type { RolloverSourceInfo } from "@/features/portfolio/models/portfolio";
import type {
  InstrumentId,
  PayoutSchedule,
  ProjectionInstrument,
  SavingsAccrualBasis,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  RolloverMaturityAction,
  TransferMaturityAction,
} from "@/features/projection-engine/models/maturity";
import type { I18n } from "@/i18n/models/i18n";
import type { CurrencyCode } from "@/models/currency";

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

export const formatInstrumentOptionLabelWithRate = (
  i18n: I18n,
  instrument: ProjectionInstrument,
): string => {
  const formattedRate = i18n.formatters.formatNumber(
    instrument.annualRate * 100,
    { minimumFractionDigits: 1, maximumFractionDigits: 2 },
  );
  return `${formatInstrumentOptionLabel(i18n, instrument)} · ${formattedRate}%`;
};

export const formatInstrumentKindBadgeLabel = (
  i18n: I18n,
  instrument: ProjectionInstrument,
): string =>
  instrument.kind === "savings_account"
    ? i18n.t("portfolio.card.badges.savings")
    : i18n.t("portfolio.card.badges.termDeposit");

export const formatInstrumentStatusBadgeLabel = (
  i18n: I18n,
  lifecycle: ReadModelLifecycleStatus,
): string | undefined => {
  if (lifecycle === "planned") return i18n.t("portfolio.card.badges.planned");
  if (lifecycle === "matured") return i18n.t("portfolio.card.badges.matured");
  return undefined;
};

export const formatInstrumentBadgeLabel = (
  i18n: I18n,
  instrument: ProjectionInstrument,
  lifecycle: ReadModelLifecycleStatus,
): string =>
  formatInstrumentStatusBadgeLabel(i18n, lifecycle) ??
  formatInstrumentKindBadgeLabel(i18n, instrument);

const formatTransferMaturityLabel = (
  i18n: I18n,
  action: TransferMaturityAction,
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): string => {
  const target = instrumentsById.get(action.targetInstrumentId);
  if (target === undefined) {
    return i18n.t("portfolio.card.maturity.transferMissing");
  }
  return i18n.t("portfolio.card.maturity.transfer", {
    target: formatInstrumentDisplayName(i18n, target),
  });
};

const formatRolloverAmount = (
  i18n: I18n,
  amount: number | undefined,
  currency: CurrencyCode,
): string | undefined => {
  if (amount === undefined) return undefined;
  return i18n.formatters.formatCurrency(amount, currency, {
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  });
};

const formatRolloverMaturityLabel = (
  i18n: I18n,
  action: RolloverMaturityAction,
  currency: CurrencyCode,
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): string => {
  const target = instrumentsById.get(action.targetInstrumentId);
  const amount = formatRolloverAmount(i18n, action.amount, currency);

  if (target === undefined) {
    if (amount === undefined) {
      return i18n.t("portfolio.card.maturity.rolloverMissing");
    }
    return i18n.t("portfolio.card.maturity.rolloverMissingWithAmount", {
      amount,
    });
  }

  const targetName = formatInstrumentDisplayName(i18n, target);
  if (amount === undefined) {
    return i18n.t("portfolio.card.maturity.rollover", { target: targetName });
  }
  return i18n.t("portfolio.card.maturity.rolloverWithAmount", {
    amount,
    target: targetName,
  });
};

export const formatInstrumentMaturityDetailLabel = (
  i18n: I18n,
  instrument: ProjectionInstrument,
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): string | undefined => {
  if (instrument.kind !== "term_deposit") return undefined;
  const action = instrument.maturityAction;
  if (action === undefined || action.kind === "withdraw") return undefined;
  if (action.kind === "transfer") {
    return formatTransferMaturityLabel(i18n, action, instrumentsById);
  }
  return formatRolloverMaturityLabel(
    i18n,
    action,
    instrument.currency,
    instrumentsById,
  );
};

// build O(1) lookup of rollover source term deposits keyed by their planned target instrument id
export const indexRolloverSourcesByTargetId = (
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): ReadonlyMap<InstrumentId, TermDepositInstrument> => {
  const result = new Map<InstrumentId, TermDepositInstrument>();
  for (const candidate of instrumentsById.values()) {
    if (candidate.kind !== "term_deposit") continue;
    if (candidate.maturityAction?.kind !== "rollover") continue;
    const target = instrumentsById.get(
      candidate.maturityAction.targetInstrumentId,
    );
    if (target === undefined) continue;
    if (candidate.currency !== target.currency) continue;
    if (candidate.maturityDate !== target.startDate) continue;
    result.set(target.id, candidate);
  }
  return result;
};

export const buildRolloverSourceInfo = (
  i18n: I18n,
  source: TermDepositInstrument | undefined,
): RolloverSourceInfo | undefined => {
  if (source === undefined || source.maturityAction?.kind !== "rollover") {
    return undefined;
  }
  return {
    sourceName: formatInstrumentDisplayName(i18n, source),
    rolloverPrincipal: source.maturityAction.amount ?? source.balance,
  };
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
