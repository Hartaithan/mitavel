import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { InstrumentFormModalController } from "@/features/instrument-editor/components/instrument-form-modal-controller";
import type { InstrumentFormModalHandle } from "@/features/instrument-editor/models/instrument-form";
import { MaturitiesEmptyState } from "@/features/maturities/components/empty-state";
import { hasUpcomingTermDeposits } from "@/features/maturities/utils/maturity-predicates";
import {
  useCalculationAnchorDate,
  useInstruments,
} from "@/hooks/use-portfolio";
import { useT } from "@/i18n/hooks";
import { Text } from "@/ui/text";
import { useRef, type FC } from "react";

export const MaturitiesScreen: FC = () => {
  const t = useT();
  const instruments = useInstruments();
  const calculationAnchorDate = useCalculationAnchorDate();
  const addModalRef = useRef<InstrumentFormModalHandle>(null);

  const isEmpty = !hasUpcomingTermDeposits(instruments, calculationAnchorDate);
  const handleOpenAddModal = (): void => addModalRef.current?.open();

  return (
    <>
      <ScreenContainer
        title={t("nav.maturities")}
        subtitle={isEmpty ? t("maturities.header.emptySubtitle") : undefined}
      >
        {isEmpty && (
          <MaturitiesEmptyState onAddTermDeposit={handleOpenAddModal} />
        )}
        {!isEmpty && (
          // todo(maturity-planning-ui): replace placeholder with maturity planning timeline
          <Text className="text-sm text-muted-foreground">
            {t("shell.placeholders.maturities")}
          </Text>
        )}
      </ScreenContainer>
      <InstrumentFormModalController ref={addModalRef} />
    </>
  );
};
