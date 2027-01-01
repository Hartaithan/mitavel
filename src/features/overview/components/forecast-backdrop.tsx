import { useThemeColor } from "@/hooks/use-theme-color";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { toSvgId } from "@/utils/svg";
import { type FC, useId } from "react";
import { View } from "react-native";
import Svg, {
  Defs,
  G,
  LinearGradient,
  Mask,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

const BACKDROP_WIDTH = 640;
const BACKDROP_HEIGHT = 1000;

const BACKDROP_VARIABLES = [
  "--color-hero-start",
  "--color-hero-mid",
  "--color-hero-end",
  "--color-background",
] as const;

export const ForecastBackdrop: FC = () => {
  const rawId = useId();
  const [heroStart, heroMid, heroEnd, background] =
    useThemeColor(BACKDROP_VARIABLES);
  const { isDesktop } = useViewportLayout();

  if (!heroStart || !heroMid || !heroEnd || !background) return null;

  const baseId = toSvgId("forecast-backdrop-base", rawId);
  const lightId = toSvgId("forecast-backdrop-light", rawId);
  const fadeId = toSvgId("forecast-backdrop-fade", rawId);
  const maskGradientId = toSvgId("forecast-backdrop-mask-gradient", rawId);
  const maskId = toSvgId("forecast-backdrop-mask", rawId);

  return (
    <View
      testID="forecast-backdrop"
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      <Svg
        testID="forecast-backdrop-svg"
        width="100%"
        height="100%"
        viewBox={`0 0 ${BACKDROP_WIDTH} ${BACKDROP_HEIGHT}`}
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id={baseId} x1="0%" y1="0%" x2="0%" y2="58%">
            <Stop offset="0%" stopColor={heroStart} stopOpacity={0} />
            <Stop offset="100%" stopColor={heroStart} stopOpacity={1} />
          </LinearGradient>
          <RadialGradient
            id={lightId}
            gradientUnits="userSpaceOnUse"
            cx={467}
            cy={800}
            fx={467}
            fy={800}
            r={670}
          >
            <Stop offset="0%" stopColor={heroEnd} stopOpacity={1} />
            <Stop offset="53%" stopColor={heroMid} stopOpacity={1} />
            <Stop offset="100%" stopColor={heroMid} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={fadeId} x1="0%" y1="68%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={background} stopOpacity={0} />
            <Stop offset="100%" stopColor={background} stopOpacity={1} />
          </LinearGradient>
          {isDesktop && (
            <>
              <LinearGradient
                id={maskGradientId}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <Stop offset="0%" stopColor="#000000" stopOpacity={1} />
                <Stop offset="12%" stopColor="#ffffff" stopOpacity={1} />
                <Stop offset="88%" stopColor="#ffffff" stopOpacity={1} />
                <Stop offset="100%" stopColor="#000000" stopOpacity={1} />
              </LinearGradient>
              <Mask
                id={maskId}
                maskUnits="userSpaceOnUse"
                x="0"
                y="0"
                width={BACKDROP_WIDTH}
                height={BACKDROP_HEIGHT}
              >
                <Rect
                  x="0"
                  y="0"
                  width={BACKDROP_WIDTH}
                  height={BACKDROP_HEIGHT}
                  fill={`url(#${maskGradientId})`}
                />
              </Mask>
            </>
          )}
        </Defs>
        <G
          testID="forecast-backdrop-layers"
          mask={isDesktop ? `url(#${maskId})` : undefined}
        >
          <Rect
            x="0"
            y="0"
            width={BACKDROP_WIDTH}
            height={BACKDROP_HEIGHT}
            fill={`url(#${baseId})`}
          />
          <Rect
            x="0"
            y="0"
            width={BACKDROP_WIDTH}
            height={BACKDROP_HEIGHT}
            fill={`url(#${lightId})`}
          />
          <Rect
            x="0"
            y="0"
            width={BACKDROP_WIDTH}
            height={BACKDROP_HEIGHT}
            fill={`url(#${fadeId})`}
          />
        </G>
      </Svg>
    </View>
  );
};
