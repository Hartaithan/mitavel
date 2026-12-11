import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { useT } from "@/i18n/hooks";
import { Text } from "@/ui/text";
import { type FC } from "react";

const SettingsScreen: FC = () => {
  const t = useT();
  return (
    <ScreenContainer title={t("nav.settings")}>
      <Text className="text-sm text-muted-foreground">
        {t("shell.placeholders.settings")}
      </Text>
    </ScreenContainer>
  );
};

export default SettingsScreen;
