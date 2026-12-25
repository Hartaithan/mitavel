import type {
  PortfolioFilterKey,
  PortfolioInstrumentRow,
  PortfolioInstrumentsReadModel,
} from "@/database/models/repository";
import {
  EmptyPortfolioFallback,
  ErrorFallback,
  LoadingState,
  NoMatchesFallback,
} from "@/features/portfolio/components/empty-states";
import { InstrumentCard } from "@/features/portfolio/components/instrument-card";
import { InstrumentFilterBar } from "@/features/portfolio/components/instrument-filter-bar";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import { useFilterCounts } from "@/features/read-model/hooks/use-filter-counts";
import { usePortfolioInstruments } from "@/features/read-model/hooks/use-portfolio-instruments";
import { useState, type FC } from "react";
import { View } from "react-native";

interface VisibleInstrumentItem {
  readonly row: PortfolioInstrumentRow;
  readonly instrument: ProjectionInstrument;
}

const resolveVisibleInstrumentItems = (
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

interface InstrumentsListProps {
  readonly data: PortfolioInstrumentsReadModel | undefined;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly onEdit: (instrument: ProjectionInstrument) => void;
  readonly onOverride: (instrument: ProjectionInstrument) => void;
  readonly onClearFilters: () => void;
}

const InstrumentsList: FC<InstrumentsListProps> = ({
  data,
  instrumentsById,
  onEdit,
  onOverride,
  onClearFilters,
}) => {
  if (data === undefined) return <LoadingState />;

  const visibleItems = resolveVisibleInstrumentItems(
    data.rows,
    instrumentsById,
  );
  if (visibleItems.length === 0) {
    return <NoMatchesFallback onClearFilters={onClearFilters} />;
  }

  return (
    <View className="gap-3">
      {visibleItems.map(({ row, instrument }) => (
        <InstrumentCard
          key={row.instrumentId}
          instrument={instrument}
          row={row}
          displayCurrency={data.displayCurrency}
          instrumentsById={instrumentsById}
          onEdit={onEdit}
          onOverride={onOverride}
        />
      ))}
    </View>
  );
};

interface InstrumentsSectionProps {
  readonly isEmpty: boolean;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly onAddInstrument: () => void;
  readonly onEdit: (instrument: ProjectionInstrument) => void;
  readonly onOverride: (instrument: ProjectionInstrument) => void;
}

export const InstrumentsSection: FC<InstrumentsSectionProps> = ({
  isEmpty,
  instrumentsById,
  onAddInstrument,
  onEdit,
  onOverride,
}) => {
  const [filter, setFilter] = useState<PortfolioFilterKey>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const instrumentsQuery = usePortfolioInstruments({
    filter,
    search: searchQuery,
  });
  const filterCountsQuery = useFilterCounts();

  const handleClearFilters = (): void => {
    setFilter("all");
    setSearchQuery("");
  };

  if (instrumentsQuery.isError || filterCountsQuery.isError) {
    return <ErrorFallback />;
  }

  if (isEmpty) {
    return <EmptyPortfolioFallback onAddInstrument={onAddInstrument} />;
  }

  if (filterCountsQuery.data === undefined) {
    return <LoadingState />;
  }

  return (
    <>
      <InstrumentFilterBar
        filter={filter}
        onFilterChange={setFilter}
        counts={filterCountsQuery.data}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
      />
      <InstrumentsList
        data={instrumentsQuery.data}
        instrumentsById={instrumentsById}
        onEdit={onEdit}
        onOverride={onOverride}
        onClearFilters={handleClearFilters}
      />
    </>
  );
};
