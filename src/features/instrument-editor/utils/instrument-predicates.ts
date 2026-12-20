import type { ReadModelLifecycleStatus } from "@/database/models/read-model-types";
import { MIN_MONTHLY_REQUIRED_PAYOUT_KIND } from "@/features/instrument-editor/constants/instrument-form";
import type { InstrumentFormValues } from "@/features/instrument-editor/models/instrument-form";
import { isTermDeposit } from "@/features/projection-engine/engine/predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
  SavingsAccrualBasis,
  SavingsPayoutSchedule,
} from "@/features/projection-engine/models/instrument";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";

// classify an instrument into active, planned, or matured relative to calculationAnchorDate
export const classifyInstrumentLifecycle = (
  instrument: ProjectionInstrument,
  calculationAnchorDate: CalendarDate,
): ReadModelLifecycleStatus => {
  if (instrument.startDate > calculationAnchorDate) return "planned";
  if (
    isTermDeposit(instrument) &&
    instrument.maturityDate < calculationAnchorDate
  ) {
    return "matured";
  }
  return "active";
};

export const isPlannedInstrument = (
  instrument: ProjectionInstrument,
  calculationAnchorDate: CalendarDate,
): boolean =>
  classifyInstrumentLifecycle(instrument, calculationAnchorDate) === "planned";

export const isDateOnOrBefore = (
  date: string,
  bound: CalendarDate,
): date is CalendarDate => isValidCalendarDate(date) && date <= bound;

export const isDateAfter = (
  date: string,
  bound: CalendarDate,
): date is CalendarDate => isValidCalendarDate(date) && date > bound;

export const isPlannedFormValues = (
  values: InstrumentFormValues,
  calculationAnchorDate: CalendarDate,
): boolean => isDateAfter(values.core.startDate, calculationAnchorDate);

export const isSavingsPayoutAllowedForAccrualBasis = (
  accrualBasis: SavingsAccrualBasis,
  payoutKind: SavingsPayoutSchedule["kind"],
): boolean =>
  accrualBasis !== "min_monthly_balance" ||
  payoutKind === MIN_MONTHLY_REQUIRED_PAYOUT_KIND;

export const getRoutingTargetId = (
  instrument: ProjectionInstrument,
): InstrumentId | undefined =>
  instrument.interestRouting.kind === "transfer"
    ? instrument.interestRouting.targetInstrumentId
    : undefined;

export const getMaturityTargetId = (
  instrument: ProjectionInstrument,
): InstrumentId | undefined => {
  if (!isTermDeposit(instrument) || instrument.maturityAction === undefined) {
    return undefined;
  }
  return instrument.maturityAction.kind !== "withdraw"
    ? instrument.maturityAction.targetInstrumentId
    : undefined;
};
