import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/utils/styles";
import { toSvgId } from "@/utils/svg";
import { type FC, useId } from "react";
import { View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

const GLOW_VARIABLES = [
  "--color-glow-mid",
  "--color-glow-outer",
  "--color-background",
] as const;

interface AmbientGlowProps {
  readonly className?: string;
}

const AmbientGlow: FC<AmbientGlowProps> = ({ className }) => {
  const rawId = useId();
  const [midColor, outerColor, backgroundColor] = useThemeColor(GLOW_VARIABLES);

  if (!midColor || !outerColor || !backgroundColor) {
    return null;
  }

  const gradientId = toSvgId("ambient-glow", rawId);

  return (
    <View
      testID="ambient-glow"
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-0 top-0 h-85 overflow-hidden",
        className,
      )}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 425 340"
        preserveAspectRatio="none"
      >
        <Defs>
          <RadialGradient
            id={gradientId}
            gradientUnits="userSpaceOnUse"
            cx="148.75"
            cy="-60"
            r="340"
          >
            <Stop offset="0%" stopColor={midColor} stopOpacity={1} />
            <Stop offset="54%" stopColor={outerColor} stopOpacity={1} />
            <Stop offset="100%" stopColor={backgroundColor} stopOpacity={1} />
          </RadialGradient>
        </Defs>
        <Rect
          x="0"
          y="0"
          width="425"
          height="340"
          fill={`url(#${gradientId})`}
        />
      </Svg>
    </View>
  );
};

export { AmbientGlow };
