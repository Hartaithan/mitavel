import type {
  ProjectionChartGeometry,
  ProjectionMetric,
} from "@/features/overview/models/overview";
import { useThemeColor } from "@/hooks/use-theme-color";
import { toSvgId } from "@/utils/svg";
import { type FC, useId } from "react";
import Svg, {
  Defs,
  G,
  Line,
  LinearGradient,
  Mask,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

const CHART_SVG_VARIABLES = [
  "--color-chart-bar-primary-start",
  "--color-chart-bar-primary-end",
  "--color-glow-mid",
  "--color-background",
  "--color-ring",
  "--color-foreground",
  "--color-foreground-secondary",
  "--color-chart-grid",
  "--color-chart-nominal",
] as const;

const EDGE_MID_PX = 12;
const EDGE_FULL_PX = 36;

interface ProjectionChartSvgProps {
  readonly geometry: ProjectionChartGeometry;
  readonly metric: ProjectionMetric;
  readonly isDesktop: boolean;
}

export const ProjectionChartSvg: FC<ProjectionChartSvgProps> = ({
  geometry,
  metric,
  isDesktop,
}) => {
  const rawId = useId();
  const themeColors = useThemeColor(CHART_SVG_VARIABLES);
  const [
    barPrimaryStart,
    barPrimaryEnd,
    glowMid,
    background,
    ring,
    foreground,
    foregroundSecondary,
    chartGrid,
    chartNominal,
  ] = themeColors;

  if (
    themeColors.some((color) => !color) ||
    geometry.svgWidth <= 0 ||
    geometry.primaryLinePath === ""
  ) {
    return null;
  }

  const areaGradientId = toSvgId("projection-chart-area", rawId);
  const lineGradientId = toSvgId("projection-chart-line", rawId);
  const areaMaskGradId = toSvgId("projection-chart-area-mask-grad", rawId);
  const areaMaskId = toSvgId("projection-chart-area-mask", rawId);
  const plotMaskGradId = toSvgId("projection-chart-plot-mask-grad", rawId);
  const plotMaskId = toSvgId("projection-chart-plot-mask", rawId);
  const eventPulseBars = geometry.pulseBars.filter((bar) => bar.highlighted);

  const edgeMidPct = Math.min(
    48,
    Math.max(1, Math.round((EDGE_MID_PX / geometry.svgWidth) * 100)),
  );
  const edgeFullPct = Math.min(
    50,
    Math.max(
      edgeMidPct + 1,
      Math.round((EDGE_FULL_PX / geometry.svgWidth) * 100),
    ),
  );

  return (
    <Svg
      testID="projection-chart-svg"
      width={geometry.svgWidth}
      height={geometry.plotHeight}
      viewBox={`0 0 ${geometry.svgWidth} ${geometry.plotHeight}`}
    >
      <Defs>
        <LinearGradient id={areaGradientId} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={barPrimaryStart} stopOpacity={0.7} />
          <Stop offset="35%" stopColor={barPrimaryEnd} stopOpacity={0.82} />
          <Stop offset="90%" stopColor={glowMid} stopOpacity={0.1} />
          <Stop offset="100%" stopColor={background} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient
          id={lineGradientId}
          gradientUnits="userSpaceOnUse"
          x1={geometry.bleed}
          y1={0}
          x2={geometry.bleed + geometry.plotWidth}
          y2={0}
        >
          <Stop offset="0%" stopColor={ring} stopOpacity={1} />
          <Stop offset="76%" stopColor={foreground} stopOpacity={1} />
          <Stop offset="100%" stopColor={foreground} stopOpacity={1} />
        </LinearGradient>
        {isDesktop && (
          <>
            <LinearGradient
              id={areaMaskGradId}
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
              id={areaMaskId}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width={geometry.svgWidth}
              height={geometry.plotHeight}
            >
              <Rect
                x="0"
                y="0"
                width={geometry.svgWidth}
                height={geometry.plotHeight}
                fill={`url(#${areaMaskGradId})`}
              />
            </Mask>
            <LinearGradient
              id={plotMaskGradId}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
            >
              <Stop offset="0%" stopColor="#000000" stopOpacity={1} />
              <Stop
                offset={`${edgeMidPct}%`}
                stopColor="#999999"
                stopOpacity={1}
              />
              <Stop
                offset={`${edgeFullPct}%`}
                stopColor="#ffffff"
                stopOpacity={1}
              />
              <Stop
                offset={`${100 - edgeFullPct}%`}
                stopColor="#ffffff"
                stopOpacity={1}
              />
              <Stop
                offset={`${100 - edgeMidPct}%`}
                stopColor="#999999"
                stopOpacity={1}
              />
              <Stop offset="100%" stopColor="#000000" stopOpacity={1} />
            </LinearGradient>
            <Mask
              id={plotMaskId}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width={geometry.svgWidth}
              height={geometry.plotHeight}
            >
              <Rect
                x="0"
                y="0"
                width={geometry.svgWidth}
                height={geometry.plotHeight}
                fill={`url(#${plotMaskGradId})`}
              />
            </Mask>
          </>
        )}
      </Defs>

      <Path
        testID="projection-chart-area"
        d={geometry.primaryAreaPath}
        fill={`url(#${areaGradientId})`}
        opacity={metric === "monthly" ? 0.42 : 1}
        mask={isDesktop ? `url(#${areaMaskId})` : undefined}
      />

      <G
        testID="projection-chart-curves"
        mask={isDesktop ? `url(#${plotMaskId})` : undefined}
      >
        {geometry.yTicks.map((tick, tickIndex) => (
          <Line
            key={tickIndex}
            x1={0}
            y1={tick.y}
            x2={geometry.svgWidth}
            y2={tick.y}
            stroke={chartGrid}
            strokeWidth={0.7}
          />
        ))}
        <Path
          testID="projection-chart-comparison-line"
          d={geometry.comparisonLinePath}
          fill="none"
          stroke={foregroundSecondary}
          strokeOpacity={0.85}
          strokeWidth={1.5}
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        <Path
          testID="projection-chart-primary-line"
          d={geometry.primaryLinePath}
          fill="none"
          stroke={`url(#${lineGradientId})`}
          strokeWidth={2.25}
          strokeLinecap="round"
        />
      </G>

      {eventPulseBars.length > 0 && (
        <G testID="projection-chart-pulses">
          {eventPulseBars.map((bar) => (
            <Rect
              key={bar.index}
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
              rx={1}
              fill={chartNominal}
            />
          ))}
        </G>
      )}
    </Svg>
  );
};
