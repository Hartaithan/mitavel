import { useThemeColor } from "@/hooks/use-theme-color";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { toSvgId } from "@/utils/svg";
import { type FC, useId } from "react";
import { View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

const GLOW_VARIABLES = ["--color-glow-core"] as const;

interface GlowStop {
  readonly offset: string;
  readonly opacity: number;
}

interface GlowSpec {
  readonly viewBox: string;
  readonly width: number;
  readonly height: number;
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly stops: readonly GlowStop[];
}

// matches mockup radial-gradient(ellipse 78% 50% at 22% 50%, glowCore 88%, transparent)
const MOBILE_GLOW_SPEC: GlowSpec = {
  viewBox: "0 0 100 156",
  width: 100,
  height: 156,
  cx: 22,
  cy: 78,
  r: 78,
  stops: [
    { offset: "0%", opacity: 0.88 },
    { offset: "100%", opacity: 0 },
  ],
};

// matches desktop masked glow (full vertical bleed, faded sides across ~0-74% width)
const DESKTOP_GLOW_SPEC: GlowSpec = {
  viewBox: "0 0 100 76",
  width: 100,
  height: 76,
  cx: 36,
  cy: 38,
  r: 38,
  stops: [
    { offset: "0%", opacity: 0.8 },
    { offset: "40%", opacity: 0.52 },
    { offset: "72%", opacity: 0.18 },
    { offset: "100%", opacity: 0 },
  ],
};

export const SummaryCopperGlow: FC = () => {
  const rawId = useId();
  const [glowCore] = useThemeColor(GLOW_VARIABLES);
  const { isDesktop } = useViewportLayout();

  if (!glowCore) return null;

  const gradientId = toSvgId("summary-glow", rawId);
  const spec = isDesktop ? DESKTOP_GLOW_SPEC : MOBILE_GLOW_SPEC;

  return (
    <View
      testID="summary-copper-glow"
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
      className="pointer-events-none absolute inset-x-0 -inset-y-5 lg:-inset-y-16"
    >
      <Svg
        testID="summary-copper-glow-svg"
        width="100%"
        height="100%"
        viewBox={spec.viewBox}
        preserveAspectRatio="none"
      >
        <Defs>
          <RadialGradient
            id={gradientId}
            gradientUnits="userSpaceOnUse"
            cx={spec.cx}
            cy={spec.cy}
            fx={spec.cx}
            fy={spec.cy}
            r={spec.r}
          >
            {spec.stops.map((stop) => (
              <Stop
                key={stop.offset}
                offset={stop.offset}
                stopColor={glowCore}
                stopOpacity={stop.opacity}
              />
            ))}
          </RadialGradient>
        </Defs>
        <Rect
          x="0"
          y="0"
          width={spec.width}
          height={spec.height}
          fill={`url(#${gradientId})`}
        />
      </Svg>
    </View>
  );
};
