import { FormErrorMessage } from "@/features/form/components/form-error-message";
import {
  DeleteInstrumentDialog,
  DiscardChangesDialog,
} from "@/features/instrument-editor/components/instrument-form-dialogs";
import {
  InstrumentFormStoreProvider,
  useInstrumentFormActions,
  useInstrumentFormSelector,
} from "@/features/instrument-editor/components/instrument-form-store-context";
import { InstrumentPrimaryFields } from "@/features/instrument-editor/components/instrument-primary-fields";
import { InstrumentRulesSection } from "@/features/instrument-editor/components/instrument-rules-section";
import { createInstrumentFormStore } from "@/features/instrument-editor/store/instrument-form-store";
import { createInitialInstrumentFormState } from "@/features/instrument-editor/utils/instrument-form";
import {
  getFormErrorKey,
  hasDependentFormError,
} from "@/features/instrument-editor/utils/instrument-form-helpers";
import { getInstrumentDisplayName } from "@/features/portfolio/utils/instrument-labels";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { useDisplayCurrency } from "@/hooks/use-currency";
import {
  useCalculationAnchorDate,
  usePortfolioActions,
  useWorkingDraft,
} from "@/hooks/use-portfolio";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useT } from "@/i18n/hooks";
import type { Translator } from "@/i18n/types";
import {
  Banner,
  BannerContent,
  BannerDescription,
  BannerIcon,
  BannerTitle,
} from "@/ui/banner";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import {
  SheetModal,
  SheetModalBody,
  SheetModalClose,
  SheetModalContent,
  SheetModalDescription,
  SheetModalFooter,
  SheetModalHeader,
  SheetModalTitle,
} from "@/ui/sheet-modal";
import { Text } from "@/ui/text";
import { toast } from "@/ui/toast";
import { cn } from "@/utils/styles";
import { Trash2 } from "lucide-react-native";
import { useState, type FC } from "react";
import { View } from "react-native";

const FormErrorsBanner: FC = () => {
  const t = useT();
  const formErrors = useInstrumentFormSelector((state) => state.formErrors);

  if (formErrors.length === 0) return null;

  const hasDependentError = hasDependentFormError(formErrors);

  return (
    <Banner variant="negative">
      <BannerIcon />
      <BannerContent>
        {hasDependentError && (
          <BannerTitle>
            {t("portfolio.validation.dependentBannerTitle")}
          </BannerTitle>
        )}
        {formErrors.map((error, index) => (
          <BannerDescription key={`${getFormErrorKey(error)}-${index}`}>
            <FormErrorMessage error={error} />
          </BannerDescription>
        ))}
      </BannerContent>
    </Banner>
  );
};

interface InstrumentFormFooterProps {
  readonly onSubmit: () => void;
}

const InstrumentFormFooter: FC<InstrumentFormFooterProps> = ({ onSubmit }) => {
  const t = useT();
  const { isMobile } = useViewportLayout();
  const isEdit = useInstrumentFormSelector((state) => state.isEdit);
  const { requestClose, setActiveDialog } = useInstrumentFormActions();

  const submitLabel = isEdit
    ? t("portfolio.form.saveSubmit")
    : t("portfolio.form.createSubmit");
  const buttonClass = cn(
    "min-h-11 rounded-xl sm:h-9 sm:min-h-0",
    isMobile && "flex-1",
  );

  return (
    <SheetModalFooter
      className={cn(
        isMobile
          ? "flex-col items-stretch gap-2.5"
          : "flex-row items-center gap-2",
        !isMobile && (isEdit ? "justify-between" : "justify-end"),
      )}
    >
      <View
        className={cn(
          "flex-row items-center gap-2.5",
          !isMobile && isEdit && "order-2",
        )}
      >
        <Button
          variant="secondary"
          onPress={requestClose}
          className={cn("border border-border", buttonClass)}
        >
          <Text>{t("common.cancel")}</Text>
        </Button>
        <Button onPress={onSubmit} className={buttonClass}>
          <Text>{submitLabel}</Text>
        </Button>
      </View>

      {isEdit && (
        <Button
          variant="destructive"
          onPress={() => setActiveDialog("delete")}
          className={cn(
            "min-h-11 rounded-xl sm:h-9 sm:min-h-0",
            !isMobile && "order-1",
          )}
        >
          <Icon as={Trash2} className="size-4 text-white" />
          <Text>{t("portfolio.delete.button")}</Text>
        </Button>
      )}
    </SheetModalFooter>
  );
};

const resolveInstrumentFormTitle = (
  instrument: ProjectionInstrument | undefined,
  t: Translator,
): string => {
  if (instrument === undefined) return t("portfolio.form.addTitle");
  if (instrument.name !== undefined && instrument.name.trim().length > 0) {
    return t("portfolio.form.editTitleWithName", {
      name: instrument.name.trim(),
    });
  }
  return t("portfolio.form.editTitle");
};

interface InstrumentFormHeaderProps {
  readonly instrument?: ProjectionInstrument;
}

const InstrumentFormHeader: FC<InstrumentFormHeaderProps> = ({
  instrument,
}) => {
  const t = useT();

  return (
    <SheetModalHeader className="flex-row items-start justify-between gap-3">
      <View className="min-w-0 flex-1 gap-1">
        <SheetModalTitle>
          {resolveInstrumentFormTitle(instrument, t)}
        </SheetModalTitle>
        <SheetModalDescription>
          {t("portfolio.form.subtitle")}
        </SheetModalDescription>
      </View>
      <SheetModalClose />
    </SheetModalHeader>
  );
};

interface InstrumentFormSessionProps {
  readonly instrument?: ProjectionInstrument;
  readonly onClose: () => void;
}

const InstrumentFormSession: FC<InstrumentFormSessionProps> = ({
  instrument,
  onClose,
}) => {
  const t = useT();
  const calculationAnchorDate = useCalculationAnchorDate();
  const displayCurrency = useDisplayCurrency();
  const workingDraft = useWorkingDraft();
  const { addInstrument, updateInstrument, removeInstrument } =
    usePortfolioActions();
  const { isDesktop } = useViewportLayout();

  const [store] = useState(() =>
    createInstrumentFormStore({
      initialState: createInitialInstrumentFormState({
        calculationAnchorDate,
        displayCurrency,
        instrument,
      }),
      calculationAnchorDate,
      onClose,
    }),
  );

  const handleRequestClose = (): void => {
    store.getState().requestClose();
  };

  const handleSubmit = (): void => {
    const result = store.getState().submit(workingDraft);
    if (!result.ok) return;

    const { isEdit } = store.getState();
    const toastKey = isEdit
      ? "portfolio.toast.instrumentUpdated"
      : "portfolio.toast.instrumentCreated";
    try {
      if (isEdit) {
        updateInstrument(result.instrument);
      } else {
        addInstrument(result.instrument);
      }
      toast.success(
        t(toastKey, { name: getInstrumentDisplayName(result.instrument, t) }),
      );
      onClose();
    } catch {
      toast.error(t("portfolio.toast.saveFailed"));
    }
  };

  const handleConfirmDelete = (): void => {
    if (instrument === undefined) return;
    const displayName = getInstrumentDisplayName(instrument, t);
    try {
      removeInstrument(instrument.id);
      toast.success(
        t("portfolio.toast.instrumentDeleted", { name: displayName }),
      );
      onClose();
    } catch {
      toast.error(t("portfolio.toast.saveFailed"));
    }
  };

  return (
    <SheetModal open onRequestClose={handleRequestClose}>
      <SheetModalContent className={isDesktop ? "max-w-lg" : undefined}>
        <InstrumentFormStoreProvider store={store}>
          <InstrumentFormHeader instrument={instrument} />
          <SheetModalBody contentContainerClassName="gap-4">
            <FormErrorsBanner />
            <InstrumentPrimaryFields />
            <InstrumentRulesSection />
          </SheetModalBody>
          <InstrumentFormFooter onSubmit={handleSubmit} />
          <DiscardChangesDialog />
          <DeleteInstrumentDialog
            instrument={instrument}
            onConfirmDelete={handleConfirmDelete}
          />
        </InstrumentFormStoreProvider>
      </SheetModalContent>
    </SheetModal>
  );
};

interface InstrumentFormModalProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly instrument?: ProjectionInstrument;
}

export const InstrumentFormModal: FC<InstrumentFormModalProps> = ({
  open,
  onOpenChange,
  instrument,
}) => {
  if (!open) return null;

  return (
    <InstrumentFormSession
      key={instrument?.id ?? "create"}
      instrument={instrument}
      onClose={() => onOpenChange(false)}
    />
  );
};
