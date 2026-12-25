import type { PortfolioLifecycleCounts } from "@/features/portfolio/models/portfolio";
import { classifyInstrumentLifecycle } from "@/features/portfolio/utils/instrument-predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";

export const computeLifecycleCounts = (
  instruments: readonly ProjectionInstrument[],
  calculationAnchorDate: CalendarDate,
): PortfolioLifecycleCounts => {
  let active = 0;
  let planned = 0;
  let matured = 0;

  for (const instrument of instruments) {
    const status = classifyInstrumentLifecycle(
      instrument,
      calculationAnchorDate,
    );
    if (status === "active") active += 1;
    else if (status === "planned") planned += 1;
    else matured += 1;
  }

  return { active, planned, matured };
};
