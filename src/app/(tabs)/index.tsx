import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { useT } from "@/i18n/hooks";
import { Text } from "@/ui/text";
import { type FC } from "react";

const OverviewScreen: FC = () => {
  const t = useT();
  return (
    <ScreenContainer title={t("nav.overview")}>
      <Text className="text-sm text-muted-foreground">
        {t("shell.placeholders.overview")}
      </Text>
    </ScreenContainer>
  );
};

export default OverviewScreen;
