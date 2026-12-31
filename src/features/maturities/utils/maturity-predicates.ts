import { isTermDeposit } from "@/features/projection-engine/engine/predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";

export const hasUpcomingTermDeposits = (
  instruments: readonly ProjectionInstrument[],
  calculationAnchorDate: CalendarDate,
): boolean =>
  instruments.some(
    (instrument) =>
      isTermDeposit(instrument) &&
      instrument.maturityDate >= calculationAnchorDate,
  );
