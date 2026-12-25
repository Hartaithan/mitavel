import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useT } from "@/i18n/hooks";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { ArrowLeftRight, Plus } from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

interface AddCashFlowHeaderButtonProps {
  readonly onPress: () => void;
}

const AddCashFlowHeaderButton: FC<AddCashFlowHeaderButtonProps> = ({
  onPress,
}) => {
  const t = useT();

  return (
    <Button
      variant="secondary"
      className="h-9 rounded-xl border border-border px-3"
      onPress={onPress}
      accessibilityLabel={t("portfolio.header.addCashFlow")}
    >
      <Icon as={ArrowLeftRight} className="size-4 text-foreground" />
      <Text>{t("portfolio.header.addCashFlow")}</Text>
    </Button>
  );
};

interface AddInstrumentButtonProps {
  readonly isMobile: boolean;
  readonly onPress: () => void;
}

const AddInstrumentButton: FC<AddInstrumentButtonProps> = ({
  isMobile,
  onPress,
}) => {
  const t = useT();
  const label = isMobile
    ? t("common.add")
    : t("portfolio.header.addInstrument");

  return (
    <Button
      className="h-10 rounded-xl px-3.5 sm:h-9"
      onPress={onPress}
      accessibilityLabel={t("portfolio.header.addInstrument")}
    >
      <Icon as={Plus} className="size-4 text-primary-foreground" />
      <Text>{label}</Text>
    </Button>
  );
};

interface PortfolioHeaderActionsProps {
  readonly onAddInstrument: () => void;
  readonly onAddCashFlow: () => void;
}

export const PortfolioHeaderActions: FC<PortfolioHeaderActionsProps> = ({
  onAddInstrument,
  onAddCashFlow,
}) => {
  const { isMobile } = useViewportLayout();

  if (isMobile) {
    return <AddInstrumentButton isMobile onPress={onAddInstrument} />;
  }

  return (
    <View className="flex-row items-center gap-2">
      <AddCashFlowHeaderButton onPress={onAddCashFlow} />
      <AddInstrumentButton isMobile={false} onPress={onAddInstrument} />
    </View>
  );
};
