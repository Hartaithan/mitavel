import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { CashFlowsSection } from "@/features/portfolio/components/cash-flows-section";
import { ErrorFallback } from "@/features/portfolio/components/empty-states";
import { InstrumentsSection } from "@/features/portfolio/components/instruments-section";
import { PortfolioModals } from "@/features/portfolio/components/modals";
import { PortfolioHeaderActions } from "@/features/portfolio/components/portfolio-header-actions";
import { SummarySection } from "@/features/portfolio/components/summary-section";
import type { PortfolioModalState } from "@/features/portfolio/models/portfolio";
import { createPortfolioHeaderFormatter } from "@/features/portfolio/utils/portfolio-header";
import { computeLifecycleCounts } from "@/features/portfolio/utils/portfolio-lifecycle";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { useReadModelStatus } from "@/features/read-model/hooks/use-read-model-status";
import {
  useCalculationAnchorDate,
  useCashFlowRules,
  useInstruments,
} from "@/hooks/use-portfolio";
import { useLocalized, useT } from "@/i18n/hooks";
import { indexById } from "@/utils/collection";
import { useState, type FC } from "react";
import { View } from "react-native";

export const PortfolioScreen: FC = () => {
  const t = useT();
  const instruments = useInstruments();
  const cashFlowRules = useCashFlowRules();
  const calculationAnchorDate = useCalculationAnchorDate();
  const readModelStatus = useReadModelStatus();
  const formatHeaderSubtitle = useLocalized(createPortfolioHeaderFormatter);

  const [modalState, setModalState] = useState<PortfolioModalState>({
    kind: "closed",
  });

  const lifecycleCounts = computeLifecycleCounts(
    instruments,
    calculationAnchorDate,
  );
  const instrumentsById = indexById(instruments);
  const cashFlowRulesById = indexById(cashFlowRules);
  const isEmpty = instruments.length === 0;
  const showCashFlowsSection = !isEmpty || cashFlowRules.length > 0;

  const handleOpenCreate = (): void => setModalState({ kind: "create" });
  const handleOpenEdit = (instrument: ProjectionInstrument): void =>
    setModalState({ kind: "edit", instrumentId: instrument.id });
  const handleOpenOverride = (instrument: ProjectionInstrument): void =>
    setModalState({ kind: "override", instrumentId: instrument.id });
  const handleOpenCreateCashFlow = (): void =>
    setModalState({ kind: "create_cash_flow" });
  const handleOpenEditCashFlow = (rule: CashFlowRule): void =>
    setModalState({ kind: "edit_cash_flow", ruleId: rule.id });
  const handleCloseModal = (): void => setModalState({ kind: "closed" });

  return (
    <>
      <ScreenContainer
        title={t("portfolio.header.title")}
        subtitle={formatHeaderSubtitle(
          instruments.length,
          lifecycleCounts,
          cashFlowRules.length,
        )}
        headerRight={
          <PortfolioHeaderActions
            onAddInstrument={handleOpenCreate}
            onAddCashFlow={handleOpenCreateCashFlow}
          />
        }
      >
        {readModelStatus === "error" && <ErrorFallback />}
        {readModelStatus !== "error" && (
          <View className="gap-5 lg:gap-6">
            <SummarySection
              isEmpty={isEmpty}
              lifecycleCounts={lifecycleCounts}
            />
            <InstrumentsSection
              isEmpty={isEmpty}
              instrumentsById={instrumentsById}
              onAddInstrument={handleOpenCreate}
              onEdit={handleOpenEdit}
              onOverride={handleOpenOverride}
            />
            {showCashFlowsSection && (
              <CashFlowsSection
                instruments={instruments}
                instrumentsById={instrumentsById}
                cashFlowRules={cashFlowRules}
                calculationAnchorDate={calculationAnchorDate}
                onAddCashFlow={handleOpenCreateCashFlow}
                onEditCashFlow={handleOpenEditCashFlow}
              />
            )}
          </View>
        )}
      </ScreenContainer>
      <PortfolioModals
        modalState={modalState}
        instrumentsById={instrumentsById}
        cashFlowRulesById={cashFlowRulesById}
        onClose={handleCloseModal}
      />
    </>
  );
};
