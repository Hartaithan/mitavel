import { NavItems } from "@/features/app-shell/components/nav-items";
import {
  BOTTOM_FADE_BASE_HEIGHT,
  BOTTOM_NAV_BOTTOM_OFFSET,
} from "@/features/app-shell/constants/layout";
import { useThemeColor } from "@/hooks/use-theme-color";
import { type FC, useId } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

const FADE_VARIABLES = ["--color-background"] as const;

interface BottomFadeProps {
  readonly height: number;
}

const BottomFade: FC<BottomFadeProps> = ({ height }) => {
  const rawId = useId();
  const [backgroundColor] = useThemeColor(FADE_VARIABLES);

  if (!backgroundColor) return null;

  const gradientId = `bottom-fade-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <View
      testID="bottom-nav-fade"
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 z-20"
      style={{ height }}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={backgroundColor} stopOpacity={0} />
            <Stop offset="50%" stopColor={backgroundColor} stopOpacity={0.8} />
            <Stop offset="100%" stopColor={backgroundColor} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect
          x="0"
          y="0"
          width="100"
          height="100"
          fill={`url(#${gradientId})`}
        />
      </Svg>
    </View>
  );
};

const BottomNavigation: FC = () => {
  const insets = useSafeAreaInsets();

  const safeBottom = Math.max(insets.bottom, 0);
  const bottomOffset = safeBottom + BOTTOM_NAV_BOTTOM_OFFSET;
  const fadeHeight = safeBottom + BOTTOM_FADE_BASE_HEIGHT;

  return (
    <>
      <BottomFade height={fadeHeight} />
      <View
        testID="bottom-nav-dock"
        pointerEvents="box-none"
        className="absolute inset-x-0 z-30 px-2 sm:px-4"
        style={{ bottom: bottomOffset }}
      >
        <View className="mx-auto w-full max-w-md rounded-[26px] border border-border-subtle p-1 web:bg-glass-surface web:backdrop-blur-xl native:bg-glass-surface-native">
          <NavItems
            variant="bottom"
            className="w-full flex-row items-stretch gap-1"
          />
        </View>
      </View>
    </>
  );
};

export { BottomNavigation };
