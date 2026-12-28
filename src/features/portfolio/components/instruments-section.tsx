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
  ReadErrorBanner,
} from "@/features/portfolio/components/empty-states";
import { InstrumentCard } from "@/features/portfolio/components/instrument-card";
import { InstrumentFilterBar } from "@/features/portfolio/components/instrument-filter-bar";
import { indexRolloverSourcesByTargetId } from "@/features/portfolio/utils/instrument-labels";
import type {
  InstrumentId,
  ProjectionInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import { useFilterCounts } from "@/features/read-model/hooks/use-filter-counts";
import { usePortfolioInstruments } from "@/features/read-model/hooks/use-portfolio-instruments";
import { useState, type FC } from "react";
import { View } from "react-native";

interface VisibleInstrumentItem {
  readonly row: PortfolioInstrumentRow;
  readonly instrument: ProjectionInstrument;
}

interface ResolvedVisibleItems {
  readonly items: readonly VisibleInstrumentItem[];
  readonly hasPlanned: boolean;
}

const resolveVisibleInstrumentItems = (
  rows: readonly PortfolioInstrumentRow[],
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): ResolvedVisibleItems => {
  const items: VisibleInstrumentItem[] = [];
  let hasPlanned = false;
  for (const row of rows) {
    const instrument = instrumentsById.get(row.instrumentId);
    // skip rows whose instrument was already removed from workingDraft during async read-model sync
    if (instrument === undefined) continue;
    if (row.status === "planned") hasPlanned = true;
    items.push({ row, instrument });
  }
  return { items, hasPlanned };
};

interface InstrumentsListProps {
  readonly data: PortfolioInstrumentsReadModel | undefined;
  readonly isError: boolean;
  readonly isFetching: boolean;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly onEdit: (instrument: ProjectionInstrument) => void;
  readonly onOverride: (instrument: ProjectionInstrument) => void;
  readonly onClearFilters: () => void;
}

const InstrumentsList: FC<InstrumentsListProps> = ({
  data,
  isError,
  isFetching,
  instrumentsById,
  onEdit,
  onOverride,
  onClearFilters,
}) => {
  if (data === undefined) {
    return isError ? <ErrorFallback /> : <LoadingState />;
  }

  const { items, hasPlanned } = resolveVisibleInstrumentItems(
    data.rows,
    instrumentsById,
  );
  if (items.length === 0) {
    // avoid false no-matches while stale rows are awaiting async read-model sync
    if (isFetching && data.rows.length > 0) return <LoadingState />;
    return (
      <>
        {isError && <ReadErrorBanner className="mb-3" />}
        <NoMatchesFallback onClearFilters={onClearFilters} />
      </>
    );
  }

  const rolloverSourcesByTargetId: ReadonlyMap<
    InstrumentId,
    TermDepositInstrument
  > | null = hasPlanned
    ? indexRolloverSourcesByTargetId(instrumentsById)
    : null;

  return (
    <View testID="portfolio-instruments-ledger">
      {isError && <ReadErrorBanner className="mb-3" />}
      {items.map(({ row, instrument }, index) => (
        <InstrumentCard
          key={row.instrumentId}
          instrument={instrument}
          row={row}
          displayCurrency={data.displayCurrency}
          instrumentsById={instrumentsById}
          rolloverSource={rolloverSourcesByTargetId?.get(row.instrumentId)}
          isFirst={index === 0}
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
  readonly className?: string;
  readonly onAddInstrument: () => void;
  readonly onEdit: (instrument: ProjectionInstrument) => void;
  readonly onOverride: (instrument: ProjectionInstrument) => void;
}

export const InstrumentsSection: FC<InstrumentsSectionProps> = ({
  isEmpty,
  instrumentsById,
  className,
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

  if (isEmpty) {
    return <EmptyPortfolioFallback onAddInstrument={onAddInstrument} />;
  }

  if (filterCountsQuery.data === undefined) {
    if (filterCountsQuery.isError || instrumentsQuery.isError) {
      return <ErrorFallback />;
    }
    return <LoadingState />;
  }

  return (
    <View testID="instruments-section" className={className}>
      <InstrumentFilterBar
        filter={filter}
        onFilterChange={setFilter}
        counts={filterCountsQuery.data}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
      />
      <InstrumentsList
        data={instrumentsQuery.data}
        isError={instrumentsQuery.isError || filterCountsQuery.isError}
        isFetching={instrumentsQuery.isFetching}
        instrumentsById={instrumentsById}
        onEdit={onEdit}
        onOverride={onOverride}
        onClearFilters={handleClearFilters}
      />
    </View>
  );
};
