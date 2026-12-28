import { FormErrorMessage } from "@/features/form/components/form-error-message";
import {
  FormDeleteButton,
  FormSheetFooter,
} from "@/features/form/components/form-sheet-actions";
import { getFormErrorKey } from "@/features/form/utils/form-error";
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
import { InstrumentMaturitySection } from "@/features/instrument-editor/components/instrument-rules-subfields";
import { createInstrumentFormStore } from "@/features/instrument-editor/store/instrument-form-store";
import { createInitialInstrumentFormState } from "@/features/instrument-editor/utils/instrument-form";
import { hasDependentFormError } from "@/features/instrument-editor/utils/instrument-form-helpers";
import { formatInstrumentDisplayName } from "@/features/portfolio/utils/instrument-labels";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { useDisplayCurrency } from "@/hooks/use-currency";
import {
  useCalculationAnchorDate,
  usePortfolioActions,
  useWorkingDraft,
} from "@/hooks/use-portfolio";
import { useI18n, useT } from "@/i18n/hooks";
import type { I18n } from "@/i18n/models/i18n";
import { getCurrentI18n } from "@/i18n/runtime";
import {
  Banner,
  BannerContent,
  BannerDescription,
  BannerIcon,
  BannerTitle,
} from "@/ui/banner";
import {
  SheetModal,
  SheetModalBody,
  SheetModalClose,
  SheetModalContent,
  SheetModalDescription,
  SheetModalHeader,
  SheetModalTitle,
} from "@/ui/sheet-modal";
import { toast } from "@/ui/toast";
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

const DeleteInstrumentAction: FC = () => {
  const t = useT();
  const isEdit = useInstrumentFormSelector((state) => state.isEdit);
  const { setActiveDialog } = useInstrumentFormActions();

  if (!isEdit) return null;

  return (
    <FormDeleteButton
      label={t("portfolio.delete.button")}
      onPress={() => setActiveDialog("delete")}
    />
  );
};

interface InstrumentFormFooterProps {
  readonly onSubmit: () => void;
}

const InstrumentFormFooter: FC<InstrumentFormFooterProps> = ({ onSubmit }) => {
  const t = useT();
  const isEdit = useInstrumentFormSelector((state) => state.isEdit);
  const { requestClose } = useInstrumentFormActions();

  const submitLabel = isEdit
    ? t("portfolio.form.saveSubmit")
    : t("portfolio.form.createSubmit");

  return (
    <FormSheetFooter
      cancelLabel={t("common.cancel")}
      submitLabel={submitLabel}
      onCancel={requestClose}
      onSubmit={onSubmit}
    />
  );
};

const formatInstrumentFormTitle = (
  i18n: I18n,
  instrument: ProjectionInstrument | undefined,
): string => {
  const { t } = i18n;
  if (instrument === undefined) return t("portfolio.form.addTitle");
  const trimmedName = instrument.name?.trim();
  if (trimmedName) {
    return t("portfolio.form.editTitleWithName", { name: trimmedName });
  }
  return t("portfolio.form.editTitle");
};

interface InstrumentFormHeaderProps {
  readonly instrument?: ProjectionInstrument;
}

const InstrumentFormHeader: FC<InstrumentFormHeaderProps> = ({
  instrument,
}) => {
  const i18n = useI18n();
  const { t } = i18n;
  const title = formatInstrumentFormTitle(i18n, instrument);

  return (
    <SheetModalHeader className="flex-row items-start justify-between gap-3">
      <View className="min-w-0 flex-1 gap-1">
        <SheetModalTitle>{title}</SheetModalTitle>
        <SheetModalDescription>
          {t("portfolio.form.subtitle")}
        </SheetModalDescription>
      </View>
      <SheetModalClose
        aria-label={t("common.close")}
        accessibilityLabel={t("common.close")}
      />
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
  const calculationAnchorDate = useCalculationAnchorDate();
  const displayCurrency = useDisplayCurrency();
  const workingDraft = useWorkingDraft();
  const { addInstrument, updateInstrument, removeInstrument } =
    usePortfolioActions();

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
    const i18n = getCurrentI18n();
    try {
      if (isEdit) {
        updateInstrument(result.instrument);
      } else {
        addInstrument(result.instrument);
      }
      toast.success(
        i18n.t(toastKey, {
          name: formatInstrumentDisplayName(i18n, result.instrument),
        }),
      );
      onClose();
    } catch {
      toast.error(i18n.t("portfolio.toast.saveFailed"));
    }
  };

  const handleConfirmDelete = (): void => {
    if (instrument === undefined) return;
    const i18n = getCurrentI18n();
    try {
      removeInstrument(instrument.id);
      toast.success(
        i18n.t("portfolio.toast.instrumentDeleted", {
          name: formatInstrumentDisplayName(i18n, instrument),
        }),
      );
      onClose();
    } catch {
      toast.error(i18n.t("portfolio.toast.saveFailed"));
    }
  };

  return (
    <SheetModal open onRequestClose={handleRequestClose}>
      <SheetModalContent>
        <InstrumentFormStoreProvider store={store}>
          <InstrumentFormHeader instrument={instrument} />
          <SheetModalBody contentContainerClassName="gap-4">
            <FormErrorsBanner />
            <InstrumentPrimaryFields />
            <InstrumentRulesSection />
            <InstrumentMaturitySection />
            <DeleteInstrumentAction />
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
