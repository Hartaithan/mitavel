import {
  APP_NAV_ITEMS,
  type AppNavIconName,
  type AppNavItem,
} from "@/features/app-shell/constants/navigation";
import { useT } from "@/i18n/hooks";
import type { TranslationKey } from "@/i18n/models/translation";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { TabTrigger, type TabTriggerSlotProps } from "expo-router/ui";
import {
  CalendarClock,
  LayoutGrid,
  SlidersHorizontal,
  Wallet,
  type LucideIcon,
} from "lucide-react-native";
import { type FC } from "react";
import { Pressable, View } from "react-native";

type NavItemsVariant = "bottom" | "sidebar";
type NavLabelKey = Extract<
  TranslationKey,
  "shell.primaryNavigationLabel" | "shell.sidebarNavigationLabel"
>;

const NAV_ICONS: Readonly<Record<AppNavIconName, LucideIcon>> = {
  "layout-grid": LayoutGrid,
  wallet: Wallet,
  "calendar-clock": CalendarClock,
  "sliders-horizontal": SlidersHorizontal,
};

interface VariantStyleConfig {
  readonly navLabelKey: NavLabelKey;
  readonly baseClass: string;
  readonly activeClass: string;
  readonly inactiveClass: string;
  readonly iconSize: number;
  readonly activeTextClass: string;
  readonly inactiveTextClass: string;
}

const VARIANT_CONFIG: Readonly<Record<NavItemsVariant, VariantStyleConfig>> = {
  bottom: {
    navLabelKey: "shell.primaryNavigationLabel",
    baseClass:
      "min-h-13 min-w-11 flex-1 flex-col items-center justify-center gap-1 rounded-[22px] px-1 py-1.5",
    activeClass: "bg-hero-action",
    inactiveClass: "active:bg-secondary web:hover:bg-secondary",
    iconSize: 20,
    activeTextClass:
      "text-center font-sans-medium text-[11px] leading-tight text-ring",
    inactiveTextClass:
      "text-center font-sans-medium text-[11px] leading-tight text-muted-foreground",
  },
  sidebar: {
    navLabelKey: "shell.sidebarNavigationLabel",
    baseClass:
      "min-h-15 w-full flex-col items-center justify-center gap-1.5 rounded-2xl px-1 py-2",
    activeClass: "bg-hero-action",
    inactiveClass: "active:bg-secondary web:hover:bg-secondary",
    iconSize: 20,
    activeTextClass:
      "text-center font-sans-medium text-xs leading-tight text-ring",
    inactiveTextClass:
      "text-center font-sans-medium text-xs leading-tight text-muted-foreground",
  },
};

interface NavItemButtonProps extends TabTriggerSlotProps {
  readonly variant: NavItemsVariant;
  readonly item: AppNavItem;
  readonly label: string;
}

const NavItemButton: FC<NavItemButtonProps> = ({
  variant,
  item,
  label,
  isFocused = false,
  ref: _ref,
  style: _tabTriggerStyle,
  href: _href,
  ...pressableProps
}) => {
  const IconComponent = NAV_ICONS[item.icon];
  const config = VARIANT_CONFIG[variant];

  return (
    <Pressable
      {...pressableProps}
      testID={`nav-item-${variant}-${item.id}`}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      className={cn(
        config.baseClass,
        "web:cursor-pointer web:transition-colors web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring web:motion-reduce:transition-none",
        isFocused ? config.activeClass : config.inactiveClass,
      )}
    >
      <Icon
        as={IconComponent}
        size={config.iconSize}
        strokeWidth={isFocused ? 2 : 1.65}
        className={isFocused ? "text-ring" : "text-muted-foreground"}
      />
      <Text
        numberOfLines={2}
        className={
          isFocused ? config.activeTextClass : config.inactiveTextClass
        }
      >
        {label}
      </Text>
    </Pressable>
  );
};

interface NavItemsProps {
  readonly variant: NavItemsVariant;
  readonly className?: string;
}

const NavItems: FC<NavItemsProps> = ({ variant, className }) => {
  const t = useT();
  const { navLabelKey } = VARIANT_CONFIG[variant];

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t(navLabelKey)}
      className={className}
    >
      {APP_NAV_ITEMS.map((item) => (
        <TabTrigger key={item.id} name={item.id} asChild>
          <NavItemButton
            variant={variant}
            item={item}
            label={t(item.labelKey)}
          />
        </TabTrigger>
      ))}
    </View>
  );
};

export { NavItems };
