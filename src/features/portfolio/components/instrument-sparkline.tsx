import type {
  ReadModelSparklineTrend,
  SparklinePoints,
} from "@/database/models/read-model-types";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { FC } from "react";
import { View } from "react-native";
import Svg, { Polyline } from "react-native-svg";

const DEFAULT_WIDTH = 44;
const DEFAULT_HEIGHT = 18;
const RANGE_EPSILON = 1e-9;

const TREND_CSS_VARS = [
  "--color-positive",
  "--color-negative",
  "--color-chart-nominal",
] as const;

const FALLBACK_COLORS: Readonly<Record<ReadModelSparklineTrend, string>> = {
  positive: "#34D399",
  negative: "#F06464",
  nominal: "#5B8BFF",
};

const buildBaselinePoints = (width: number, height: number): string => {
  const midY = (height / 2).toFixed(1);
  return `1,${midY} ${width - 1},${midY}`;
};

export const buildSparklinePolylinePoints = (
  points: SparklinePoints,
  width: number,
  height: number,
): string => {
  if (points.length < 2) return buildBaselinePoints(width, height);

  let min = points[0];
  let max = points[0];
  for (const value of points) {
    if (value < min) min = value;
    if (value > max) max = value;
  }

  const range = max - min;
  if (range <= RANGE_EPSILON) return buildBaselinePoints(width, height);

  const lastIndex = points.length - 1;
  return points
    .map((value, index) => {
      const x = (index / lastIndex) * (width - 2) + 1;
      const y = height - 2 - ((value - min) / range) * (height - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
};

interface InstrumentSparklineProps {
  readonly points: SparklinePoints;
  readonly trend: ReadModelSparklineTrend;
  readonly width?: number;
  readonly height?: number;
}

export const InstrumentSparkline: FC<InstrumentSparklineProps> = ({
  points,
  trend,
  width = DEFAULT_WIDTH,
  height = DEFAULT_HEIGHT,
}) => {
  const [positiveColor, negativeColor, nominalColor] =
    useThemeColor(TREND_CSS_VARS);

  const strokeByTrend: Readonly<Record<ReadModelSparklineTrend, string>> = {
    positive: positiveColor ?? FALLBACK_COLORS.positive,
    negative: negativeColor ?? FALLBACK_COLORS.negative,
    nominal: nominalColor ?? FALLBACK_COLORS.nominal,
  };
  const stroke = strokeByTrend[trend];

  const polylinePoints = buildSparklinePolylinePoints(points, width, height);

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
    >
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Polyline
          fill="none"
          stroke={stroke}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylinePoints}
        />
      </Svg>
    </View>
  );
};
