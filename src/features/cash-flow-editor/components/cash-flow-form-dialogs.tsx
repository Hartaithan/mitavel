import {
  useCashFlowFormActions,
  useCashFlowFormStore,
} from "@/features/cash-flow-editor/components/cash-flow-form-store-context";
import { formatCashFlowDisplayName } from "@/features/portfolio/utils/cash-flow-display";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import { useI18n, useT } from "@/i18n/hooks";
import type { I18n } from "@/i18n/models/i18n";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/ui/alert-dialog";
import { Text } from "@/ui/text";
import { scheduleAfterDialogClose } from "@/utils/modal-close-scheduler";
import type { FC } from "react";

export const DiscardChangesDialog: FC = () => {
  const t = useT();
  const open = useCashFlowFormStore(
    (state) => state.activeDialog === "discard",
  );
  const { setActiveDialog, confirmDiscard } = useCashFlowFormActions();

  const handleOpenChange = (nextOpen: boolean): void => {
    setActiveDialog(nextOpen ? "discard" : "none");
  };

  const handleConfirmDiscard = (): void => {
    setActiveDialog("none");
    scheduleAfterDialogClose(confirmDiscard);
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("cashFlows.form.discard.title")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("cashFlows.form.discard.description")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Text>{t("cashFlows.form.discard.stay")}</Text>
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onPress={handleConfirmDiscard}
          >
            <Text>{t("cashFlows.form.discard.confirm")}</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const resolveDeleteDescription = (
  i18n: I18n,
  open: boolean,
  rule: CashFlowRule | undefined,
): string | null => {
  if (!open || rule === undefined) return null;
  return i18n.t("cashFlows.delete.description", {
    name: formatCashFlowDisplayName(i18n, rule),
  });
};

interface DeleteCashFlowDialogProps {
  readonly rule?: CashFlowRule;
  readonly onConfirmDelete: () => void;
}

export const DeleteCashFlowDialog: FC<DeleteCashFlowDialogProps> = ({
  rule,
  onConfirmDelete,
}) => {
  const i18n = useI18n();
  const { t } = i18n;
  const { setActiveDialog } = useCashFlowFormActions();
  const open = useCashFlowFormStore((state) => state.activeDialog === "delete");

  const isOpen = open && rule !== undefined;
  const description = resolveDeleteDescription(i18n, open, rule);

  const handleOpenChange = (nextOpen: boolean): void => {
    setActiveDialog(nextOpen ? "delete" : "none");
  };

  const handleConfirmDelete = (): void => {
    setActiveDialog("none");
    scheduleAfterDialogClose(onConfirmDelete);
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("cashFlows.delete.title")}</AlertDialogTitle>
          {description !== null && (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Text>{t("cashFlows.delete.cancel")}</Text>
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onPress={handleConfirmDelete}
          >
            <Text>{t("cashFlows.delete.confirm")}</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
