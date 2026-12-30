import { useT } from "@/i18n/hooks";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/ui/alert-dialog";
import { Text } from "@/ui/text";
import type { FC, PropsWithChildren } from "react";

interface RevertDraftConfirmDialogProps extends PropsWithChildren {
  readonly onConfirm: () => void;
}

export const RevertDraftConfirmDialog: FC<RevertDraftConfirmDialogProps> = ({
  children,
  onConfirm,
}) => {
  const t = useT();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("draft.revertDialog.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("draft.revertDialog.description")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Text>{t("common.cancel")}</Text>
          </AlertDialogCancel>
          <AlertDialogAction variant="destructive" onPress={onConfirm}>
            <Text>{t("draft.revertDialog.confirm")}</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
