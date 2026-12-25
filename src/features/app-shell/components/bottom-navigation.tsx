import { NavItems } from "@/features/app-shell/components/nav-items";
import { BOTTOM_NAV_BOTTOM_OFFSET } from "@/features/app-shell/constants/layout";
import { type FC } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const BottomNavigation: FC = () => {
  const insets = useSafeAreaInsets();

  const bottomOffset = Math.max(insets.bottom, BOTTOM_NAV_BOTTOM_OFFSET);

  return (
    <View
      pointerEvents="box-none"
      className="absolute inset-x-0 z-20"
      style={{ bottom: bottomOffset }}
    >
      <NavItems
        variant="bottom"
        className="mx-4 h-15 flex-row items-center rounded-full border border-glass-border px-2 web:bg-glass-surface web:backdrop-blur-xl native:bg-glass-surface-native"
      />
    </View>
  );
};

export { BottomNavigation };
