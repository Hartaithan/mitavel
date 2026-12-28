import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { useT } from "@/i18n/hooks";
import { Button } from "@/ui/button";
import { Text } from "@/ui/text";
import { Link } from "expo-router";
import { type FC } from "react";
import { View } from "react-native";

const NotFoundScreen: FC = () => {
  const t = useT();
  return (
    <ScreenContainer standalone contentClassName="items-center justify-center">
      <View className="w-full max-w-sm items-center gap-3">
        <Text className="font-sans-bold text-4xl tracking-tight text-foreground tabular-nums">
          404
        </Text>
        <Text
          role="heading"
          aria-level="1"
          className="text-center font-sans-semibold text-xl tracking-tight text-foreground"
        >
          {t("notFound.title")}
        </Text>
        <Text className="text-center text-sm leading-5 text-muted-foreground">
          {t("notFound.description")}
        </Text>
        <Link href="/" asChild>
          <Button className="mt-3">
            <Text>{t("notFound.backToOverview")}</Text>
          </Button>
        </Link>
      </View>
    </ScreenContainer>
  );
};

export default NotFoundScreen;
