import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { useT } from "@/i18n/hooks";
import { Text } from "@/ui/text";
import { type FC } from "react";

const MaturitiesScreen: FC = () => {
  const t = useT();
  return (
    <ScreenContainer title={t("nav.maturities")}>
      <Text className="text-sm text-muted-foreground">
        {t("shell.placeholders.maturities")}
      </Text>
    </ScreenContainer>
  );
};

export default MaturitiesScreen;
