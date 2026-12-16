import type {
  HasInstrument,
  InstrumentFilterCounts,
  PortfolioFilterKey,
  SearchableInstrumentItem,
} from "@/features/portfolio/models/portfolio";
import {
  classifyInstrumentLifecycle,
  isPlannedInstrument,
} from "@/features/portfolio/utils/portfolio-predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";

// check whether an instrument belongs to the selected portfolio filter bucket
const matchesInstrumentFilter = (
  instrument: ProjectionInstrument,
  filter: PortfolioFilterKey,
  calculationAnchorDate: CalendarDate,
): boolean => {
  if (filter === "all") return true;
  const isPlanned = isPlannedInstrument(instrument, calculationAnchorDate);
  if (filter === "planned") return isPlanned;
  if (isPlanned) return false;
  if (filter === "deposits") return instrument.kind === "term_deposit";
  return instrument.kind === "savings_account";
};

// check whether a localized instrument item matches the normalized search query
const matchesSearchQuery = (
  item: SearchableInstrumentItem,
  normalizedQuery: string,
): boolean => {
  if (normalizedQuery === "") return true;
  const candidates = [
    item.displayName,
    item.instrument.currency,
    item.typeLabel,
    item.routingLabel,
  ];
  return candidates.some((field) =>
    field.toLowerCase().includes(normalizedQuery),
  );
};

// compute instrument counts across all, deposits, savings, and planned filters
export const getInstrumentFilterCounts = (
  instruments: readonly ProjectionInstrument[],
  calculationAnchorDate: CalendarDate,
): InstrumentFilterCounts => {
  let deposits = 0;
  let savings = 0;
  let planned = 0;
  for (const instrument of instruments) {
    if (isPlannedInstrument(instrument, calculationAnchorDate)) {
      planned += 1;
    } else if (instrument.kind === "term_deposit") {
      deposits += 1;
    } else {
      savings += 1;
    }
  }
  return {
    all: instruments.length,
    deposits,
    savings,
    planned,
  };
};

// order instruments stably as Active -> Planned -> Matured preserving original order per group
export const sortInstrumentsByLifecycle = <TItem extends HasInstrument>(
  items: readonly TItem[],
  calculationAnchorDate: CalendarDate,
): readonly TItem[] => {
  const active: TItem[] = [];
  const planned: TItem[] = [];
  const matured: TItem[] = [];
  for (const item of items) {
    const lifecycle = classifyInstrumentLifecycle(
      item.instrument,
      calculationAnchorDate,
    );
    if (lifecycle === "active") active.push(item);
    else if (lifecycle === "planned") planned.push(item);
    else matured.push(item);
  }
  return [...active, ...planned, ...matured];
};

// filter localized instrument items by type and search query with stable lifecycle ordering
export const filterAndSearchInstruments = <
  TItem extends SearchableInstrumentItem,
>(
  items: readonly TItem[],
  filter: PortfolioFilterKey,
  searchQuery: string,
  calculationAnchorDate: CalendarDate,
): readonly TItem[] => {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = items.filter(
    (item) =>
      matchesInstrumentFilter(item.instrument, filter, calculationAnchorDate) &&
      matchesSearchQuery(item, normalizedQuery),
  );
  return sortInstrumentsByLifecycle(filtered, calculationAnchorDate);
};
