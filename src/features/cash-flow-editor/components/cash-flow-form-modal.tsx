import {
  DeleteCashFlowDialog,
  DiscardChangesDialog,
} from "@/features/cash-flow-editor/components/cash-flow-form-dialogs";
import { CashFlowFormFields } from "@/features/cash-flow-editor/components/cash-flow-form-fields";
import {
  CashFlowFormStoreProvider,
  useCashFlowFormActions,
  useCashFlowFormStore,
} from "@/features/cash-flow-editor/components/cash-flow-form-store-context";
import { createCashFlowFormStore } from "@/features/cash-flow-editor/store/cash-flow-form-store";
import { createInitialCashFlowFormState } from "@/features/cash-flow-editor/utils/cash-flow-form";
import {
  FormDeleteButton,
  FormSheetFooter,
} from "@/features/form/components/form-sheet-actions";
import { formatCashFlowDisplayName } from "@/features/portfolio/utils/cash-flow-display";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import {
  useCalculationAnchorDate,
  usePortfolioActions,
  useWorkingDraft,
} from "@/hooks/use-portfolio";
import { useI18n, useT } from "@/i18n/hooks";
import type { I18n } from "@/i18n/models/i18n";
import { getCurrentI18n } from "@/i18n/runtime";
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

const DeleteCashFlowAction: FC = () => {
  const t = useT();
  const isEdit = useCashFlowFormStore((state) => state.isEdit);
  const { setActiveDialog } = useCashFlowFormActions();

  if (!isEdit) return null;

  return (
    <FormDeleteButton
      label={t("cashFlows.delete.button")}
      onPress={() => setActiveDialog("delete")}
    />
  );
};

interface CashFlowFormFooterProps {
  readonly onSubmit: () => void;
}

const CashFlowFormFooter: FC<CashFlowFormFooterProps> = ({ onSubmit }) => {
  const t = useT();
  const isEdit = useCashFlowFormStore((state) => state.isEdit);
  const { requestClose } = useCashFlowFormActions();

  const submitLabel = t(
    isEdit ? "cashFlows.form.saveSubmit" : "cashFlows.form.createSubmit",
  );

  return (
    <FormSheetFooter
      cancelLabel={t("common.cancel")}
      submitLabel={submitLabel}
      onCancel={requestClose}
      onSubmit={onSubmit}
    />
  );
};

const formatCashFlowFormTitle = (
  i18n: I18n,
  rule: CashFlowRule | undefined,
): string => {
  const { t } = i18n;
  if (rule === undefined) return t("cashFlows.form.addTitle");
  const trimmedName = rule.name?.trim();
  if (trimmedName) {
    return t("cashFlows.form.editTitleWithName", { name: trimmedName });
  }
  return t("cashFlows.form.editTitle");
};

interface CashFlowFormHeaderProps {
  readonly rule?: CashFlowRule;
}

const CashFlowFormHeader: FC<CashFlowFormHeaderProps> = ({ rule }) => {
  const i18n = useI18n();
  const { t } = i18n;
  const title = formatCashFlowFormTitle(i18n, rule);

  return (
    <SheetModalHeader className="flex-row items-start justify-between gap-3">
      <View className="min-w-0 flex-1 gap-1">
        <SheetModalTitle>{title}</SheetModalTitle>
        <SheetModalDescription>
          {t("cashFlows.form.subtitle")}
        </SheetModalDescription>
      </View>
      <SheetModalClose
        aria-label={t("common.close")}
        accessibilityLabel={t("common.close")}
      />
    </SheetModalHeader>
  );
};

interface CashFlowFormSessionProps {
  readonly rule?: CashFlowRule;
  readonly onClose: () => void;
}

const CashFlowFormSession: FC<CashFlowFormSessionProps> = ({
  rule,
  onClose,
}) => {
  const calculationAnchorDate = useCalculationAnchorDate();
  const workingDraft = useWorkingDraft();
  const { addCashFlowRule, updateCashFlowRule, removeCashFlowRule } =
    usePortfolioActions();

  const [store] = useState(() =>
    createCashFlowFormStore({
      initialState: createInitialCashFlowFormState({
        calculationAnchorDate,
        rule,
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
      ? "cashFlows.toast.updated"
      : "cashFlows.toast.created";
    const i18n = getCurrentI18n();
    try {
      if (isEdit) {
        updateCashFlowRule(result.rule);
      } else {
        addCashFlowRule(result.rule);
      }
      toast.success(
        i18n.t(toastKey, {
          name: formatCashFlowDisplayName(i18n, result.rule),
        }),
      );
      onClose();
    } catch {
      toast.error(i18n.t("cashFlows.toast.saveFailed"));
    }
  };

  const handleConfirmDelete = (): void => {
    if (rule === undefined) return;
    const i18n = getCurrentI18n();
    try {
      removeCashFlowRule(rule.id);
      toast.success(
        i18n.t("cashFlows.toast.deleted", {
          name: formatCashFlowDisplayName(i18n, rule),
        }),
      );
      onClose();
    } catch {
      toast.error(i18n.t("cashFlows.toast.saveFailed"));
    }
  };

  return (
    <SheetModal open onRequestClose={handleRequestClose}>
      <SheetModalContent className="lg:max-w-md">
        <CashFlowFormStoreProvider store={store}>
          <CashFlowFormHeader rule={rule} />
          <SheetModalBody contentContainerClassName="gap-4">
            <CashFlowFormFields />
            <DeleteCashFlowAction />
          </SheetModalBody>
          <CashFlowFormFooter onSubmit={handleSubmit} />
          <DiscardChangesDialog />
          <DeleteCashFlowDialog
            rule={rule}
            onConfirmDelete={handleConfirmDelete}
          />
        </CashFlowFormStoreProvider>
      </SheetModalContent>
    </SheetModal>
  );
};

interface CashFlowFormModalProps {
  readonly open: boolean;
  readonly rule?: CashFlowRule;
  readonly onClose: () => void;
}

export const CashFlowFormModal: FC<CashFlowFormModalProps> = ({
  open,
  rule,
  onClose,
}) => {
  if (!open) return null;

  return (
    <CashFlowFormSession
      key={rule?.id ?? "create"}
      rule={rule}
      onClose={onClose}
    />
  );
};
