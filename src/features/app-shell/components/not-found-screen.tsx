import { RecoveryHeroGlow } from "@/features/app-shell/components/recovery-hero-glow";
import {
  RecoveryHeroButton,
  RecoveryHeroLayout,
} from "@/features/app-shell/components/recovery-hero-layout";
import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { useT } from "@/i18n/hooks";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { Link } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import type { FC } from "react";

export const NotFoundScreenContent: FC = () => {
  const t = useT();
  return (
    <ScreenContainer
      standalone
      contentClassName="justify-center"
      backdrop={<RecoveryHeroGlow tone="copper" />}
    >
      <RecoveryHeroLayout
        testID="not-found-hero"
        code="404"
        title={t("notFound.title")}
        description={t("notFound.description")}
      >
        <Link href="/" asChild>
          <RecoveryHeroButton>
            <Icon
              as={ArrowLeft}
              aria-hidden={true}
              className="size-4 text-primary-foreground"
            />
            <Text>{t("notFound.backToOverview")}</Text>
          </RecoveryHeroButton>
        </Link>
      </RecoveryHeroLayout>
    </ScreenContainer>
  );
};
