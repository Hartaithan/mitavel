import { useThemeColor } from "@/hooks/use-theme-color";
import { toSvgId } from "@/utils/svg";
import { type FC, useId } from "react";
import { useWindowDimensions, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

type RecoveryHeroTone = "copper" | "negative";

interface ToneConfig {
  readonly cssVars: readonly [string, string, string, string, string];
  readonly glowOpacityCore: number;
  readonly glowOpacityMid: number;
  readonly areaOpacity: number;
}

const TONE_CONFIG: Record<RecoveryHeroTone, ToneConfig> = {
  copper: {
    cssVars: [
      "--color-glow-core",
      "--color-ring",
      "--color-foreground",
      "--color-border-subtle",
      "--color-background",
    ],
    glowOpacityCore: 0.8,
    glowOpacityMid: 0.36,
    areaOpacity: 0.24,
  },
  negative: {
    cssVars: [
      "--color-negative",
      "--color-negative",
      "--color-foreground",
      "--color-border-subtle",
      "--color-background",
    ],
    glowOpacityCore: 0.3,
    glowOpacityMid: 0.13,
    areaOpacity: 0.2,
  },
};

interface CopperCurve {
  readonly solidPath: string;
  readonly dashedPath: string;
  readonly dotX: number;
  readonly dotY: number;
}

interface NegativeCurve {
  readonly solidPath: string;
  readonly guideTopY: number;
  readonly dotX: number;
  readonly dotY: number;
}

interface HorizonGeometry {
  readonly width: number;
  readonly height: number;
  readonly glowCx: number;
  readonly glowCy: number;
  readonly glowR: number;
  readonly vignetteCx: number;
  readonly vignetteCy: number;
  readonly vignetteR: number;
  readonly gridY1: number;
  readonly gridY2: number;
  readonly copper: CopperCurve;
  readonly negative: NegativeCurve;
}

const LANDSCAPE_GEOMETRY: HorizonGeometry = {
  width: 640,
  height: 420,
  glowCx: 350,
  glowCy: 330,
  glowR: 380,
  vignetteCx: 320,
  vignetteCy: 205,
  vignetteR: 230,
  gridY1: 210,
  gridY2: 305,
  copper: {
    solidPath: "M 0 385 C 145 372, 295 315, 465 225",
    dashedPath: "M 474 221 C 535 194, 588 182, 640 168",
    dotX: 465,
    dotY: 225,
  },
  negative: {
    solidPath: "M 0 150 C 165 162, 315 215, 465 322",
    guideTopY: 215,
    dotX: 465,
    dotY: 322,
  },
};

const PORTRAIT_GEOMETRY: HorizonGeometry = {
  width: 420,
  height: 640,
  glowCx: 220,
  glowCy: 500,
  glowR: 360,
  vignetteCx: 210,
  vignetteCy: 315,
  vignetteR: 210,
  gridY1: 420,
  gridY2: 525,
  copper: {
    solidPath: "M 0 585 C 95 572, 195 520, 305 452",
    dashedPath: "M 314 447 C 352 426, 386 416, 420 404",
    dotX: 305,
    dotY: 452,
  },
  negative: {
    solidPath: "M 0 390 C 110 402, 205 445, 305 525",
    guideTopY: 435,
    dotX: 305,
    dotY: 525,
  },
};

const toAreaPath = (solidPath: string, dotX: number, height: number): string =>
  `${solidPath} L ${dotX} ${height} L 0 ${height} Z`;

interface ToneCurveMarkerProps {
  readonly tone: RecoveryHeroTone;
  readonly geo: HorizonGeometry;
  readonly accentColor: string;
  readonly lineEndColor: string;
}

const ToneCurveMarker: FC<ToneCurveMarkerProps> = ({
  tone,
  geo,
  accentColor,
  lineEndColor,
}) => {
  if (tone === "copper") {
    const { dashedPath, dotX, dotY } = geo.copper;
    return (
      <>
        <Path
          d={dashedPath}
          fill="none"
          stroke={accentColor}
          strokeOpacity={0.48}
          strokeWidth={1.75}
          strokeDasharray="5 7"
        />
        <Circle
          cx={dotX}
          cy={dotY}
          r={11}
          fill={accentColor}
          fillOpacity={0.18}
        />
        <Circle
          cx={dotX}
          cy={dotY}
          r={4.5}
          fill="none"
          stroke={lineEndColor}
          strokeWidth={2}
        />
      </>
    );
  }

  const { guideTopY, dotX, dotY } = geo.negative;
  return (
    <>
      <Line
        x1={dotX}
        y1={guideTopY}
        x2={dotX}
        y2={geo.height}
        stroke={accentColor}
        strokeOpacity={0.42}
        strokeWidth={1.25}
        strokeDasharray="4 6"
      />
      <Circle
        cx={dotX}
        cy={dotY}
        r={12}
        fill={accentColor}
        fillOpacity={0.22}
      />
      <Circle cx={dotX} cy={dotY} r={4.5} fill={accentColor} />
    </>
  );
};

interface RecoveryHeroGlowProps {
  readonly tone: RecoveryHeroTone;
}

export const RecoveryHeroGlow: FC<RecoveryHeroGlowProps> = ({ tone }) => {
  const rawId = useId();
  const { width, height } = useWindowDimensions();
  const config = TONE_CONFIG[tone];
  const [glowColor, accentColor, lineEndColor, gridColor, backgroundColor] =
    useThemeColor(config.cssVars);

  if (
    !glowColor ||
    !accentColor ||
    !lineEndColor ||
    !gridColor ||
    !backgroundColor
  ) {
    return null;
  }

  const geo = height > width ? PORTRAIT_GEOMETRY : LANDSCAPE_GEOMETRY;
  const curve = geo[tone];
  const areaPath = toAreaPath(curve.solidPath, curve.dotX, geo.height);
  const radialId = toSvgId(`recovery-radial-${tone}`, rawId);
  const areaId = toSvgId(`recovery-area-${tone}`, rawId);
  const strokeId = toSvgId(`recovery-stroke-${tone}`, rawId);
  const vignetteId = toSvgId(`recovery-vignette-${tone}`, rawId);

  return (
    <View
      testID={`recovery-hero-glow-${tone}`}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${geo.width} ${geo.height}`}
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <RadialGradient
            id={radialId}
            gradientUnits="userSpaceOnUse"
            cx={geo.glowCx}
            cy={geo.glowCy}
            fx={geo.glowCx}
            fy={geo.glowCy}
            r={geo.glowR}
          >
            <Stop
              offset="0%"
              stopColor={glowColor}
              stopOpacity={config.glowOpacityCore}
            />
            <Stop
              offset="50%"
              stopColor={glowColor}
              stopOpacity={config.glowOpacityMid}
            />
            <Stop offset="100%" stopColor={glowColor} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={areaId} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop
              offset="0%"
              stopColor={accentColor}
              stopOpacity={config.areaOpacity}
            />
            <Stop offset="100%" stopColor={accentColor} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id={strokeId} x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={accentColor} stopOpacity={0.18} />
            <Stop offset="55%" stopColor={accentColor} stopOpacity={0.85} />
            <Stop offset="100%" stopColor={lineEndColor} stopOpacity={0.92} />
          </LinearGradient>
          <RadialGradient
            id={vignetteId}
            gradientUnits="userSpaceOnUse"
            cx={geo.vignetteCx}
            cy={geo.vignetteCy}
            fx={geo.vignetteCx}
            fy={geo.vignetteCy}
            r={geo.vignetteR}
          >
            <Stop offset="0%" stopColor={backgroundColor} stopOpacity={0.84} />
            <Stop offset="55%" stopColor={backgroundColor} stopOpacity={0.56} />
            <Stop offset="100%" stopColor={backgroundColor} stopOpacity={0} />
          </RadialGradient>
        </Defs>

        <Rect
          x="0"
          y="0"
          width={geo.width}
          height={geo.height}
          fill={`url(#${radialId})`}
        />

        <Line
          x1="0"
          y1={geo.gridY1}
          x2={geo.width}
          y2={geo.gridY1}
          stroke={gridColor}
          strokeOpacity={0.26}
          strokeWidth={1}
        />
        <Line
          x1="0"
          y1={geo.gridY2}
          x2={geo.width}
          y2={geo.gridY2}
          stroke={gridColor}
          strokeOpacity={0.32}
          strokeWidth={1}
        />

        <Path d={areaPath} fill={`url(#${areaId})`} />
        <Path
          d={curve.solidPath}
          fill="none"
          stroke={`url(#${strokeId})`}
          strokeWidth={2}
        />
        <ToneCurveMarker
          tone={tone}
          geo={geo}
          accentColor={accentColor}
          lineEndColor={lineEndColor}
        />

        <Rect
          x="0"
          y="0"
          width={geo.width}
          height={geo.height}
          fill={`url(#${vignetteId})`}
        />
      </Svg>
    </View>
  );
};
