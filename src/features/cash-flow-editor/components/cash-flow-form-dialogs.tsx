import {
  useCashFlowFormActions,
  useCashFlowFormStore,
} from "@/features/cash-flow-editor/components/cash-flow-form-store-context";
import { createCashFlowDisplay } from "@/features/portfolio/utils/cash-flow-display";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import { useLocalized, useT } from "@/i18n/hooks";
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

const useDeleteDescription = (
  open: boolean,
  rule: CashFlowRule | undefined,
): string | null => {
  const t = useT();
  const cashFlowDisplay = useLocalized(createCashFlowDisplay);
  if (!open || rule === undefined) return null;
  return t("cashFlows.delete.description", {
    name: cashFlowDisplay.displayName(rule),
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
  const t = useT();
  const open = useCashFlowFormStore((state) => state.activeDialog === "delete");
  const { setActiveDialog } = useCashFlowFormActions();

  const description = useDeleteDescription(open, rule);

  const handleOpenChange = (nextOpen: boolean): void => {
    setActiveDialog(nextOpen ? "delete" : "none");
  };

  const handleConfirmDelete = (): void => {
    setActiveDialog("none");
    scheduleAfterDialogClose(onConfirmDelete);
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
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
