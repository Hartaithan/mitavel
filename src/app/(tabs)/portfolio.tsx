import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { useT } from "@/i18n/hooks";
import { Text } from "@/ui/text";
import { type FC } from "react";

const PortfolioScreen: FC = () => {
  const t = useT();
  return (
    <ScreenContainer title={t("nav.portfolio")}>
      <Text className="text-sm text-muted-foreground">
        {t("shell.placeholders.portfolio")}
      </Text>
    </ScreenContainer>
  );
};

export default PortfolioScreen;
