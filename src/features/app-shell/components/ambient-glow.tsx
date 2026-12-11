import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/utils/styles";
import { type FC, useId } from "react";
import { View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

const GLOW_VARIABLES = [
  "--color-glow-core",
  "--color-glow-mid",
  "--color-glow-outer",
  "--color-background",
] as const;

export interface AmbientGlowProps {
  readonly className?: string;
}

const AmbientGlow: FC<AmbientGlowProps> = ({ className }) => {
  const rawId = useId();
  const [coreColor, midColor, outerColor, backgroundColor] =
    useThemeColor(GLOW_VARIABLES);

  if (!coreColor || !midColor || !outerColor || !backgroundColor) {
    return null;
  }

  const gradientId = `ambient-glow-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <View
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
        viewBox="0 0 800 340"
        preserveAspectRatio="none"
      >
        <Defs>
          <RadialGradient id={gradientId} cx="50%" cy="0%" r="68%">
            <Stop offset="0%" stopColor={coreColor} stopOpacity={0.34} />
            <Stop offset="36%" stopColor={midColor} stopOpacity={0.16} />
            <Stop offset="68%" stopColor={outerColor} stopOpacity={0.06} />
            <Stop offset="100%" stopColor={backgroundColor} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect
          x="0"
          y="0"
          width="800"
          height="340"
          fill={`url(#${gradientId})`}
        />
      </Svg>
    </View>
  );
};

export { AmbientGlow };
