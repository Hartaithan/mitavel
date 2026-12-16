import type { InstrumentLifecycleStatus } from "@/features/portfolio/models/portfolio";
import { isTermDeposit } from "@/features/projection-engine/engine/predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";

// classify an instrument into active, planned, or matured relative to calculationAnchorDate
export const classifyInstrumentLifecycle = (
  instrument: ProjectionInstrument,
  calculationAnchorDate: CalendarDate,
): InstrumentLifecycleStatus => {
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
