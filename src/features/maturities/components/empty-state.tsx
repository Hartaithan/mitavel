import { useT } from "@/i18n/hooks";
import { Button } from "@/ui/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateIcon,
  EmptyStateTitle,
} from "@/ui/empty-state";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { CalendarClock, Plus } from "lucide-react-native";
import type { FC } from "react";

interface MaturitiesEmptyStateProps {
  readonly onAddTermDeposit: () => void;
}

export const MaturitiesEmptyState: FC<MaturitiesEmptyStateProps> = ({
  onAddTermDeposit,
}) => {
  const t = useT();
  return (
    <EmptyState
      testID="maturities-empty-state"
      className="mx-auto mt-4 w-full max-w-xl sm:mt-8"
    >
      <EmptyStateIcon>
        <Icon as={CalendarClock} className="text-ring" />
      </EmptyStateIcon>
      <EmptyStateTitle role="heading" aria-level="2">
        {t("maturities.empty.title")}
      </EmptyStateTitle>
      <EmptyStateDescription>
        {t("maturities.empty.description")}
      </EmptyStateDescription>
      <EmptyStateActions className="w-full sm:w-auto">
        <Button
          className="h-auto min-h-11 w-full rounded-xl px-5 sm:h-auto sm:w-auto lg:h-10 lg:min-h-10"
          onPress={onAddTermDeposit}
        >
          <Icon
            as={Plus}
            aria-hidden={true}
            className="size-4 text-primary-foreground"
          />
          <Text>{t("maturities.empty.addTermDeposit")}</Text>
        </Button>
      </EmptyStateActions>
    </EmptyState>
  );
};
