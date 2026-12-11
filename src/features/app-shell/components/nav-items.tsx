import {
  APP_NAV_ITEMS,
  type AppNavIconName,
  type AppNavItem,
} from "@/features/app-shell/constants/navigation";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useT } from "@/i18n/hooks";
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
import { Platform, Pressable, View } from "react-native";

export type NavItemsVariant = "bottom" | "sidebar";

const ICON_VARIABLES = [
  "--color-foreground",
  "--color-muted-foreground",
] as const;

const NAV_ICONS: Record<AppNavIconName, LucideIcon> = {
  "layout-grid": LayoutGrid,
  wallet: Wallet,
  "calendar-clock": CalendarClock,
  "sliders-horizontal": SlidersHorizontal,
};

const WEB_FOCUS_CLASS = Platform.select({
  web: "transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
});

interface VariantStyleConfig {
  readonly baseClass: string;
  readonly activeClass: string;
  readonly inactiveClass: string | undefined;
  readonly iconSize: number;
  readonly activeTextClass: string;
  readonly inactiveTextClass: string;
  readonly adjustsFontSizeToFit: boolean;
  readonly showLeftAccent: boolean;
}

const VARIANT_CONFIG: Record<NavItemsVariant, VariantStyleConfig> = {
  bottom: {
    baseClass:
      "min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1.5 py-1.5",
    activeClass: "bg-glass-control",
    inactiveClass: Platform.select({ web: "hover:bg-glass-control/50" }),
    iconSize: 19,
    activeTextClass:
      "font-sans-medium text-[10px] leading-none text-foreground",
    inactiveTextClass:
      "font-sans-medium text-[10px] leading-none text-muted-foreground",
    adjustsFontSizeToFit: true,
    showLeftAccent: false,
  },
  sidebar: {
    baseClass:
      "relative h-11 w-full flex-row items-center gap-3 rounded-xl px-3",
    activeClass: "bg-secondary",
    inactiveClass: Platform.select({ web: "hover:bg-secondary/50" }),
    iconSize: 18,
    activeTextClass:
      "min-w-0 flex-1 font-sans-semibold text-[13px] text-foreground",
    inactiveTextClass:
      "min-w-0 flex-1 font-sans-medium text-[13px] text-muted-foreground",
    adjustsFontSizeToFit: false,
    showLeftAccent: true,
  },
};

interface NavItemButtonProps extends TabTriggerSlotProps {
  readonly variant: NavItemsVariant;
  readonly item: AppNavItem;
  readonly label: string;
  readonly activeColor?: string;
  readonly inactiveColor?: string;
}

const NavItemButton: FC<NavItemButtonProps> = ({
  variant,
  item,
  label,
  activeColor,
  inactiveColor,
  isFocused = false,
  ref: _ref,
  style: _tabTriggerStyle,
  href: _href,
  ...pressableProps
}) => {
  const Icon = NAV_ICONS[item.icon];
  const config = VARIANT_CONFIG[variant];
  const stateClass = isFocused ? config.activeClass : config.inactiveClass;
  const labelClass = isFocused
    ? config.activeTextClass
    : config.inactiveTextClass;

  return (
    <Pressable
      {...pressableProps}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      className={cn(config.baseClass, WEB_FOCUS_CLASS, stateClass)}
    >
      {config.showLeftAccent && isFocused ? (
        <View
          pointerEvents="none"
          className="absolute top-2.5 bottom-2.5 left-0 w-0.75 rounded-r-full bg-primary"
        />
      ) : null}
      <Icon
        size={config.iconSize}
        strokeWidth={isFocused ? 1.85 : 1.5}
        color={isFocused ? activeColor : inactiveColor}
      />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit={config.adjustsFontSizeToFit}
        minimumFontScale={config.adjustsFontSizeToFit ? 0.85 : undefined}
        className={labelClass}
      >
        {label}
      </Text>
    </Pressable>
  );
};

export interface NavItemsProps {
  readonly variant: NavItemsVariant;
  readonly className?: string;
}

const NavItems: FC<NavItemsProps> = ({ variant, className }) => {
  const t = useT();
  const [activeColor, inactiveColor] = useThemeColor(ICON_VARIABLES);

  return (
    <View accessibilityRole="tablist" className={className}>
      {APP_NAV_ITEMS.map((item) => (
        <TabTrigger key={item.id} name={item.id} asChild>
          <NavItemButton
            variant={variant}
            item={item}
            label={t(item.labelKey)}
            activeColor={activeColor}
            inactiveColor={inactiveColor}
          />
        </TabTrigger>
      ))}
    </View>
  );
};

export { NavItems };
