import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { ErrorFallback } from "@/features/portfolio/components/empty-states";
import { InstrumentsSection } from "@/features/portfolio/components/instruments-section";
import { InstrumentModals } from "@/features/portfolio/components/modals";
import { SummarySection } from "@/features/portfolio/components/summary-section";
import type {
  PortfolioLifecycleCounts,
  PortfolioModalState,
} from "@/features/portfolio/models/portfolio";
import {
  buildInstrumentsById,
  computeLifecycleCounts,
} from "@/features/portfolio/utils/screen-utils";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { useReadModelStatus } from "@/features/read-model/hooks/use-read-model-status";
import {
  useCalculationAnchorDate,
  useInstruments,
} from "@/hooks/use-portfolio";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useT } from "@/i18n/hooks";
import type { Translator } from "@/i18n/types";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { Plus } from "lucide-react-native";
import { useState, type FC } from "react";
import { View } from "react-native";

interface AddInstrumentButtonProps {
  readonly isMobile: boolean;
  readonly onPress: () => void;
}

const AddInstrumentButton: FC<AddInstrumentButtonProps> = ({
  isMobile,
  onPress,
}) => {
  const t = useT();
  const label = isMobile
    ? t("common.add")
    : t("portfolio.header.addInstrument");

  return (
    <Button
      className="h-10 rounded-xl px-3.5 sm:h-9"
      onPress={onPress}
      accessibilityLabel={t("portfolio.header.addInstrument")}
    >
      <Icon as={Plus} className="size-4 text-primary-foreground" />
      <Text>{label}</Text>
    </Button>
  );
};

const formatHeaderSubtitle = (
  totalCount: number,
  counts: PortfolioLifecycleCounts,
  t: Translator,
): string => {
  if (totalCount === 0) return t("portfolio.header.emptySubtitle");
  if (counts.active > 0 && counts.planned > 0) {
    return t("portfolio.header.summarySubtitle", {
      active: counts.active,
      planned: counts.planned,
    });
  }
  if (counts.planned > 0) {
    return t("portfolio.header.plannedCount", { count: counts.planned });
  }
  return t("portfolio.header.activeCount", { count: counts.active });
};

export const PortfolioScreen: FC = () => {
  const t = useT();
  const { isMobile } = useViewportLayout();
  const instruments = useInstruments();
  const calculationAnchorDate = useCalculationAnchorDate();
  const readModelStatus = useReadModelStatus();

  const [modalState, setModalState] = useState<PortfolioModalState>({
    kind: "closed",
  });

  const lifecycleCounts = computeLifecycleCounts(
    instruments,
    calculationAnchorDate,
  );
  const instrumentsById = buildInstrumentsById(instruments);
  const isEmpty = instruments.length === 0;

  const handleOpenCreate = (): void => setModalState({ kind: "create" });
  const handleOpenEdit = (instrument: ProjectionInstrument): void =>
    setModalState({ kind: "edit", instrumentId: instrument.id });
  const handleOpenOverride = (instrument: ProjectionInstrument): void =>
    setModalState({ kind: "override", instrumentId: instrument.id });
  const handleCloseModal = (): void => setModalState({ kind: "closed" });

  return (
    <>
      <ScreenContainer
        title={t("portfolio.header.title")}
        subtitle={formatHeaderSubtitle(instruments.length, lifecycleCounts, t)}
        headerRight={
          <AddInstrumentButton isMobile={isMobile} onPress={handleOpenCreate} />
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
          </View>
        )}
      </ScreenContainer>
      <InstrumentModals
        modalState={modalState}
        instrumentsById={instrumentsById}
        onClose={handleCloseModal}
      />
    </>
  );
};
