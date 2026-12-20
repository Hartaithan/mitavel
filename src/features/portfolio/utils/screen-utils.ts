import type {
  PortfolioInstrumentRow,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import type {
  PortfolioLifecycleCounts,
  VisibleInstrumentItem,
} from "@/features/portfolio/models/portfolio";
import { classifyInstrumentLifecycle } from "@/features/portfolio/utils/instrument-predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { CurrencyCode } from "@/models/currency";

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

export const buildInstrumentsById = (
  instruments: readonly ProjectionInstrument[],
): ReadonlyMap<InstrumentId, ProjectionInstrument> =>
  new Map(instruments.map((instrument) => [instrument.id, instrument]));

export const createEmptySummary = (
  displayCurrency: CurrencyCode,
): PortfolioSummaryReadModel => ({
  displayCurrency,
  totalActiveCapital: 0,
  monthlyPassiveIncome: 0,
  weightedNominalRate: 0,
  idleCapital: 0,
  perCurrencyRates: [],
});

export const resolveVisibleInstrumentItems = (
  rows: readonly PortfolioInstrumentRow[],
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): readonly VisibleInstrumentItem[] => {
  const items: VisibleInstrumentItem[] = [];
  for (const row of rows) {
    const instrument = instrumentsById.get(row.instrumentId);
    // skip rows whose instrument was already removed from workingDraft during async read-model sync
    if (instrument !== undefined) items.push({ row, instrument });
  }
  return items;
};
