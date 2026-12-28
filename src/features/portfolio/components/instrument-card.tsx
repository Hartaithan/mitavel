import type { PortfolioInstrumentRow } from "@/database/models/repository";
import {
  CardFinancialSection,
  CardFooterSection,
  CardIdentitySection,
} from "@/features/portfolio/components/instrument-card-sections";
import type {
  InstrumentId,
  ProjectionInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import type { CurrencyCode } from "@/models/currency";
import type { InstrumentDraftStatus } from "@/store/models/portfolio";
import { cn } from "@/utils/styles";
import type { FC } from "react";
import { View } from "react-native";

interface InstrumentCardProps {
  readonly instrument: ProjectionInstrument;
  readonly row: PortfolioInstrumentRow;
  readonly displayCurrency: CurrencyCode;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly rolloverSource?: TermDepositInstrument;
  readonly draftStatus?: InstrumentDraftStatus;
  readonly isFirst?: boolean;
  readonly onEdit: (instrument: ProjectionInstrument) => void;
  readonly onOverride: (instrument: ProjectionInstrument) => void;
}

export const InstrumentCard: FC<InstrumentCardProps> = ({
  instrument,
  row,
  displayCurrency,
  instrumentsById,
  rolloverSource,
  draftStatus,
  isFirst = true,
  onEdit,
  onOverride,
}) => {
  const isDraftHighlighted =
    draftStatus !== undefined && draftStatus !== "unchanged";

  return (
    <View
      testID={`instrument-row-${instrument.id}`}
      className={cn(
        "py-5",
        !isFirst && !isDraftHighlighted && "border-t border-border-subtle",
        isDraftHighlighted && "my-1.5 rounded-xl bg-warning-muted px-4",
      )}
    >
      <View className="flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <CardIdentitySection instrument={instrument} status={row.status} />
        <CardFinancialSection
          instrument={instrument}
          row={row}
          displayCurrency={displayCurrency}
          rolloverSource={rolloverSource}
        />
      </View>
      <CardFooterSection
        instrument={instrument}
        canOverride={row.status === "active"}
        instrumentsById={instrumentsById}
        onOverride={onOverride}
        onEdit={onEdit}
      />
    </View>
  );
};
