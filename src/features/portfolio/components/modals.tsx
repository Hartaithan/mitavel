import { BalanceOverrideModal } from "@/features/balance-override/components/balance-override-modal";
import { InstrumentFormModal } from "@/features/instrument-editor/components/instrument-form-modal";
import type { PortfolioModalState } from "@/features/portfolio/models/portfolio";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { FC } from "react";

interface InstrumentModalsProps {
  readonly modalState: PortfolioModalState;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly onClose: () => void;
}

export const InstrumentModals: FC<InstrumentModalsProps> = ({
  modalState,
  instrumentsById,
  onClose,
}) => {
  const handleOpenChange = (open: boolean): void => {
    if (!open) onClose();
  };

  if (modalState.kind === "create") {
    return <InstrumentFormModal open onOpenChange={handleOpenChange} />;
  }

  if (modalState.kind === "edit") {
    const instrument = instrumentsById.get(modalState.instrumentId);
    if (instrument === undefined) return null;
    return (
      <InstrumentFormModal
        open
        onOpenChange={handleOpenChange}
        instrument={instrument}
      />
    );
  }

  if (modalState.kind === "override") {
    const instrument = instrumentsById.get(modalState.instrumentId);
    if (instrument === undefined) return null;
    return (
      <BalanceOverrideModal
        open
        onOpenChange={handleOpenChange}
        instrument={instrument}
      />
    );
  }

  return null;
};
