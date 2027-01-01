import { useT } from "@/i18n/hooks";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import { cn } from "@/utils/styles";
import { useRouter } from "expo-router";
import { Bell, type LucideIcon, Search } from "lucide-react-native";
import type { FC, PropsWithChildren } from "react";
import { View } from "react-native";

interface HeaderIconButtonProps extends PropsWithChildren {
  readonly icon: LucideIcon;
  readonly label: string;
  readonly onPress: () => void;
  readonly testID: string;
  readonly className?: string;
}

const HeaderIconButton: FC<HeaderIconButtonProps> = ({
  icon,
  label,
  onPress,
  testID,
  className,
  children,
}) => (
  <Button
    variant="ghost"
    size="icon"
    testID={testID}
    className={cn(
      "h-11 min-h-11 w-11 min-w-11 rounded-full bg-glass-control sm:h-11 sm:w-11 lg:h-9 lg:min-h-9 lg:w-9 lg:min-w-9",
      className,
    )}
    onPress={onPress}
    accessibilityLabel={label}
  >
    <Icon as={icon} aria-hidden={true} className="size-4.5 text-foreground" />
    {children}
  </Button>
);

interface OverviewHeaderActionsProps {
  readonly hasUrgentMaturity: boolean;
}

export const OverviewHeaderActions: FC<OverviewHeaderActionsProps> = ({
  hasUrgentMaturity,
}) => {
  const router = useRouter();
  const t = useT();
  const maturitiesLabel = hasUrgentMaturity
    ? t("overview.header.upcomingMaturitiesUrgent")
    : t("overview.header.upcomingMaturities");

  return (
    <>
      <HeaderIconButton
        testID="overview-header-search"
        icon={Search}
        label={t("overview.header.searchPortfolio")}
        onPress={() => router.push("/portfolio")}
      />
      <HeaderIconButton
        testID="overview-header-maturities"
        icon={Bell}
        label={maturitiesLabel}
        className="relative"
        onPress={() => router.push("/maturities")}
      >
        {hasUrgentMaturity && (
          <View
            testID="overview-header-urgent-dot"
            aria-hidden={true}
            className="absolute top-2 right-2.5 size-2 rounded-full bg-primary lg:top-1.5 lg:right-2"
          />
        )}
      </HeaderIconButton>
    </>
  );
};
