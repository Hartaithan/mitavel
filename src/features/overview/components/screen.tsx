import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { InstrumentFormModalController } from "@/features/instrument-editor/components/instrument-form-modal-controller";
import type { InstrumentFormModalHandle } from "@/features/instrument-editor/models/instrument-form";
import { OverviewOnboardingEmptyState } from "@/features/overview/components/onboarding-empty-state";
import { useInstruments } from "@/hooks/use-portfolio";
import { useT } from "@/i18n/hooks";
import { Text } from "@/ui/text";
import { useRef, type FC } from "react";

export const OverviewScreen: FC = () => {
  const t = useT();
  const instruments = useInstruments();
  const addModalRef = useRef<InstrumentFormModalHandle>(null);

  const isEmpty = instruments.length === 0;
  const handleOpenAddModal = (): void => addModalRef.current?.open();

  return (
    <>
      <ScreenContainer
        title={t("nav.overview")}
        subtitle={isEmpty ? t("overview.header.emptySubtitle") : undefined}
      >
        {isEmpty && (
          <OverviewOnboardingEmptyState onAddInstrument={handleOpenAddModal} />
        )}
        {!isEmpty && (
          // todo(projection-dashboard): replace placeholder with projection dashboard
          <Text className="text-sm text-muted-foreground">
            {t("shell.placeholders.overview")}
          </Text>
        )}
      </ScreenContainer>
      <InstrumentFormModalController ref={addModalRef} />
    </>
  );
};
