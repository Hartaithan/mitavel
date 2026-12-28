import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useT } from "@/i18n/hooks";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { ArrowLeftRight, Plus } from "lucide-react-native";
import type { FC } from "react";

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
      className="min-h-11 rounded-xl border border-border px-3.5 lg:h-9 lg:min-h-9"
      onPress={onPress}
      accessibilityLabel={t("portfolio.header.addCashFlow")}
    >
      <Icon as={ArrowLeftRight} className="size-4 text-foreground" />
      <Text>{t("portfolio.header.addCashFlow")}</Text>
    </Button>
  );
};

interface AddInstrumentButtonProps {
  readonly compact: boolean;
  readonly onPress: () => void;
}

const AddInstrumentButton: FC<AddInstrumentButtonProps> = ({
  compact,
  onPress,
}) => {
  const t = useT();
  const label = compact ? t("common.add") : t("portfolio.header.addInstrument");

  return (
    <Button
      className="min-h-11 rounded-xl px-3.5 lg:h-9 lg:min-h-9"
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
  const { isCompact } = useViewportLayout();

  return (
    <>
      {!isCompact && <AddCashFlowHeaderButton onPress={onAddCashFlow} />}
      <AddInstrumentButton compact={isCompact} onPress={onAddInstrument} />
    </>
  );
};
