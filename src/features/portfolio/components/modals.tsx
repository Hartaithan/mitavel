import { BalanceOverrideModal } from "@/features/balance-override/components/balance-override-modal";
import { CashFlowFormModal } from "@/features/cash-flow-editor/components/cash-flow-form-modal";
import { InstrumentFormModal } from "@/features/instrument-editor/components/instrument-form-modal";
import type { PortfolioModalState } from "@/features/portfolio/models/portfolio";
import type {
  CashFlowRule,
  CashFlowRuleId,
} from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { FC } from "react";

interface PortfolioModalsProps {
  readonly modalState: PortfolioModalState;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly cashFlowRulesById: ReadonlyMap<CashFlowRuleId, CashFlowRule>;
  readonly onClose: () => void;
}

export const PortfolioModals: FC<PortfolioModalsProps> = ({
  modalState,
  instrumentsById,
  cashFlowRulesById,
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

  if (modalState.kind === "create_cash_flow") {
    return <CashFlowFormModal open onClose={onClose} />;
  }

  if (modalState.kind === "edit_cash_flow") {
    const rule = cashFlowRulesById.get(modalState.ruleId);
    if (rule === undefined) return null;
    return <CashFlowFormModal open rule={rule} onClose={onClose} />;
  }

  return null;
};
