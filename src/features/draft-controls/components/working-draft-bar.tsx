import { RevertDraftConfirmDialog } from "@/features/draft-controls/components/revert-draft-confirm-dialog";
import { useDraftActions, useIsPortfolioDirty } from "@/hooks/use-portfolio";
import { useT } from "@/i18n/hooks";
import type {
  StaticTranslationKey,
  Translator,
} from "@/i18n/models/translation";
import { usePortfolioStore } from "@/store/portfolio";
import {
  Banner,
  BannerAction,
  BannerContent,
  BannerDescription,
  BannerIcon,
  BannerTitle,
} from "@/ui/banner";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { toast } from "@/ui/toast";
import { cn } from "@/utils/styles";
import { RotateCcw, Save } from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

const emitDraftActionToast = (
  t: Translator,
  successKey: StaticTranslationKey,
): void => {
  if (usePortfolioStore.getState().storageUnavailable) {
    toast.error(t("draft.toast.storageUnavailable"));
    return;
  }
  toast.success(t(successKey));
};

interface WorkingDraftBarProps {
  readonly className?: string;
}

const WorkingDraftBarContent: FC<WorkingDraftBarProps> = ({ className }) => {
  const t = useT();
  const { saveDraftAsBaseline, revertDraftToBaseline } = useDraftActions();

  const handleSaveBaseline = (): void => {
    saveDraftAsBaseline();
    emitDraftActionToast(t, "draft.toast.saved");
  };

  const handleConfirmRevert = (): void => {
    revertDraftToBaseline();
    emitDraftActionToast(t, "draft.toast.reverted");
  };

  return (
    <Banner
      variant="warning"
      role="status"
      className={cn(
        "flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <View className="flex-row items-start gap-2.5 sm:min-w-0 sm:flex-1 sm:items-center">
        <BannerIcon className="sm:mt-0" />
        <BannerContent className="flex-col gap-x-3 gap-y-0.5 sm:flex-row sm:flex-wrap sm:items-baseline">
          <BannerTitle>{t("draft.unsavedChanges")}</BannerTitle>
          <BannerDescription>
            {t("draft.liveProjectionActive")}
          </BannerDescription>
        </BannerContent>
      </View>
      <BannerAction className="flex-wrap items-stretch self-stretch sm:self-center">
        <RevertDraftConfirmDialog onConfirm={handleConfirmRevert}>
          <Button
            variant="secondary"
            className="h-auto min-h-11 flex-1 sm:h-auto sm:flex-none lg:min-h-9"
          >
            <Icon as={RotateCcw} size={15} aria-hidden={true} />
            <Text>{t("draft.revert")}</Text>
          </Button>
        </RevertDraftConfirmDialog>
        <Button
          className="h-auto min-h-11 flex-1 bg-chip-active active:opacity-90 sm:h-auto sm:flex-none lg:min-h-9 web:hover:bg-foreground"
          onPress={handleSaveBaseline}
        >
          <Icon
            as={Save}
            size={15}
            aria-hidden={true}
            className="text-chip-active-foreground"
          />
          <Text className="font-sans-semibold text-chip-active-foreground">
            {t("draft.saveBaseline")}
          </Text>
        </Button>
      </BannerAction>
    </Banner>
  );
};

export const WorkingDraftBar: FC<WorkingDraftBarProps> = ({ className }) => {
  const isDirty = useIsPortfolioDirty();
  if (!isDirty) return null;
  return <WorkingDraftBarContent className={className} />;
};
