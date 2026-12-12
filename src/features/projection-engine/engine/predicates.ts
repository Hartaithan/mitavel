import type {
  DayContext,
  MutableInstrumentState,
} from "@/features/projection-engine/models/accrual-engine";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  ProjectionInstrument,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";

// normalize negative zero to positive zero
export const normalizeZero = (value: number): number =>
  Object.is(value, -0) || value === 0 ? 0 : value;

// check whether value is a non-null plain object
export const isPlainObject = (
  value: unknown,
): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

// narrow instrument to term_deposit
export const isTermDeposit = (
  instrument: ProjectionInstrument,
): instrument is TermDepositInstrument => instrument.kind === "term_deposit";

// narrow instrument to min_monthly_balance savings account
export const isMinMonthlySavings = (
  instrument: ProjectionInstrument,
): instrument is SavingsAccountInstrument =>
  instrument.kind === "savings_account" &&
  instrument.accrualBasis === "min_monthly_balance";

// check whether a term deposit matured before its anchor or simulation start
export const isAlreadyMatured = (
  instrument: ProjectionInstrument,
  simulationStartDate: CalendarDate,
): boolean => {
  if (!isTermDeposit(instrument)) return false;
  return (
    instrument.maturityDate < instrument.balanceAnchorDate ||
    instrument.maturityDate < simulationStartDate
  );
};

// check whether an instrument accrues interest on the given calendar date
export const isEligibleForDailyAccrual = (
  state: MutableInstrumentState,
  date: CalendarDate,
): boolean => {
  const { instrument } = state;
  if (state.status !== "active") return false;
  if (date < instrument.balanceAnchorDate) return false;
  if (date <= instrument.startDate) return false;
  if (isTermDeposit(instrument) && date > instrument.maturityDate) return false;
  return true;
};

// check whether first-day accrual should be deferred past phase 2
export const shouldDeferFirstDayAccrual = (
  instrument: ProjectionInstrument,
  day: DayContext,
): boolean => {
  if (!day.isFirstDay) return false;
  if (instrument.payoutSchedule.kind !== "first_day_of_month") return false;
  if (isTermDeposit(instrument) && day.date === instrument.maturityDate) {
    return false;
  }
  return true;
};

// check whether a term deposit reaches maturity on the given date
export const isMaturingOnDate = (
  state: MutableInstrumentState,
  date: CalendarDate,
): boolean =>
  isTermDeposit(state.instrument) &&
  state.status !== "matured" &&
  date === state.instrument.maturityDate;

// check whether min_monthly_balance state can be initialized on the 1st of month
export const canInitializeMinMonthlyState = (
  state: MutableInstrumentState,
  date: CalendarDate,
): boolean =>
  state.status === "active" &&
  date >= state.instrument.balanceAnchorDate &&
  isMinMonthlySavings(state.instrument);
