import {
  PLOT_HEIGHT,
  PLOT_SCALE_TICK_SHIFT,
} from "@/features/overview/constants/horizons";
import type {
  MonthlyBasis,
  ProjectionChartPoint,
  ProjectionChartTick,
  ProjectionChartXLabel,
  ProjectionMetric,
} from "@/features/overview/models/overview";
import { computeBubblePosition } from "@/features/overview/utils/chart-geometry";
import {
  formatCompactChartAmount,
  formatMonthKeyLabel,
  formatPointComparisonText,
  formatPointEventSummary,
  normalizeDisplayedZero,
  resolveSignedToneClass,
} from "@/features/overview/utils/overview-format";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useI18n } from "@/i18n/hooks";
import type { CurrencyCode } from "@/models/currency";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { toSvgId } from "@/utils/svg";
import { type FC, useId, useState } from "react";
import { type LayoutChangeEvent, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

const DEFAULT_BUBBLE_WIDTH = 156;
const MARKER_RADIUS = 10;
const MIN_X_LABEL_SPACING = 76;
const GUIDE_TOP_OFFSET = Math.round(PLOT_HEIGHT * 0.18);
const GUIDE_BOTTOM_OFFSET = Math.round(PLOT_HEIGHT * 0.16);
const GUIDE_HEIGHT = PLOT_HEIGHT - GUIDE_TOP_OFFSET - GUIDE_BOTTOM_OFFSET;
const READOUT_BOTTOM_OFFSET = PLOT_HEIGHT - GUIDE_TOP_OFFSET;
const GUIDE_COLOR_VARIABLES = ["--color-foreground-secondary"] as const;

type XLabelAlignment = "start" | "end" | "center";

const getXLabelAlignment = (label: ProjectionChartXLabel): XLabelAlignment => {
  if (label.isFirst && !label.isLast) return "start";
  if (label.isLast && !label.isFirst) return "end";
  return "center";
};

// preserve endpoints while keeping intermediate labels spaced cleanly across long horizons
const selectVisibleXLabels = (
  xLabels: readonly ProjectionChartXLabel[],
): readonly ProjectionChartXLabel[] => {
  const candidates = xLabels.filter((label) => !label.hiddenOnCompact);
  if (candidates.length <= 2) return candidates;

  const first = candidates[0];
  const last = candidates[candidates.length - 1];
  const visible: ProjectionChartXLabel[] = [first];
  let lastKeptX = first.x;

  for (let i = 1; i < candidates.length - 1; i += 1) {
    const candidate = candidates[i];
    if (
      candidate.x - lastKeptX >= MIN_X_LABEL_SPACING &&
      last.x - candidate.x >= MIN_X_LABEL_SPACING
    ) {
      visible.push(candidate);
      lastKeptX = candidate.x;
    }
  }

  visible.push(last);
  return visible;
};

interface ProjectionChartYTicksProps {
  readonly yTicks: readonly ProjectionChartTick[];
  readonly metric: ProjectionMetric;
  readonly atScaleSide: boolean;
}

export const ProjectionChartYTicks: FC<ProjectionChartYTicksProps> = ({
  yTicks,
  metric,
  atScaleSide,
}) => {
  const tickOffset = atScaleSide ? PLOT_SCALE_TICK_SHIFT : 0;

  return (
    <>
      {yTicks.map((tick, tickIndex) =>
        tick.hiddenOnNarrow ? null : (
          <View
            key={tickIndex}
            testID={`projection-chart-ytick-${tickIndex}`}
            style={{
              top: tick.y,
              ...(metric === "capital"
                ? { left: tickOffset }
                : { right: tickOffset }),
            }}
            className="absolute -translate-y-1/2 rounded bg-glow-mid/70 px-1"
          >
            <Text className="font-sans-medium text-[11px] text-foreground tabular-nums">
              {tick.label}
            </Text>
          </View>
        ),
      )}
    </>
  );
};

interface ProjectionChartXLabelsProps {
  readonly xLabels: readonly ProjectionChartXLabel[];
}

export const ProjectionChartXLabels: FC<ProjectionChartXLabelsProps> = ({
  xLabels,
}) => {
  const i18n = useI18n();
  const visibleLabels = selectVisibleXLabels(xLabels);

  return (
    <>
      {visibleLabels.map((label) => {
        const alignment = getXLabelAlignment(label);
        return (
          <Text
            key={label.index}
            testID={`projection-chart-xlabel-${label.index}`}
            style={alignment === "center" ? { left: label.x } : undefined}
            className={cn(
              "absolute bottom-0 text-xs whitespace-nowrap text-muted-foreground",
              alignment === "start" && "left-0",
              alignment === "end" && "right-0",
              alignment === "center" && "-translate-x-1/2",
            )}
          >
            {formatMonthKeyLabel(i18n, label.monthKey)}
          </Text>
        );
      })}
    </>
  );
};

// static leaf with no scrub props so useThemeColor never re-runs while scrubbing
const GuideLineSvg: FC = () => {
  const rawId = useId();
  const [guideColor] = useThemeColor(GUIDE_COLOR_VARIABLES);
  if (!guideColor || GUIDE_HEIGHT <= 0) return null;

  const gradientId = toSvgId("projection-chart-guide-grad", rawId);

  return (
    <Svg width={1} height={GUIDE_HEIGHT} viewBox={`0 0 1 ${GUIDE_HEIGHT}`}>
      <Defs>
        <LinearGradient
          id={gradientId}
          gradientUnits="userSpaceOnUse"
          x1={0}
          y1={0}
          x2={0}
          y2={GUIDE_HEIGHT}
        >
          <Stop offset="0%" stopColor={guideColor} stopOpacity={1} />
          <Stop offset="100%" stopColor={guideColor} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect
        x={0}
        y={0}
        width={1}
        height={GUIDE_HEIGHT}
        fill={`url(#${gradientId})`}
      />
    </Svg>
  );
};

interface ProjectionChartGuideProps {
  readonly x: number;
}

export const ProjectionChartGuide: FC<ProjectionChartGuideProps> = ({ x }) => {
  if (GUIDE_HEIGHT <= 0) return null;

  return (
    <View
      testID="projection-chart-guide"
      style={{
        top: GUIDE_TOP_OFFSET,
        height: GUIDE_HEIGHT,
        transform: [{ translateX: x - 0.5 }],
      }}
      className="absolute left-0 w-px"
    >
      <GuideLineSvg />
    </View>
  );
};

interface ProjectionChartMarkerProps {
  readonly x: number;
  readonly y: number;
}

export const ProjectionChartMarker: FC<ProjectionChartMarkerProps> = ({
  x,
  y,
}) => (
  <View
    testID="projection-chart-marker"
    style={{
      transform: [
        { translateX: x - MARKER_RADIUS },
        { translateY: y - MARKER_RADIUS },
      ],
    }}
    className="absolute top-0 left-0 size-5 items-center justify-center rounded-full bg-hero-border"
  >
    <View className="size-3 rounded-full border-2 border-hero-mid bg-foreground" />
  </View>
);

interface ProjectionChartReadoutProps {
  readonly anchorX: number;
  readonly plotWidth: number;
  readonly value: number;
  readonly displayCurrency: CurrencyCode;
  readonly monthKey: string;
}

// isolate bubble layout measurement so readout width changes do not re-render the chart plot
export const ProjectionChartReadout: FC<ProjectionChartReadoutProps> = ({
  anchorX,
  plotWidth,
  value,
  displayCurrency,
  monthKey,
}) => {
  const i18n = useI18n();
  const [measuredWidth, setMeasuredWidth] = useState(0);

  const handleLayout = (event: LayoutChangeEvent): void => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0 && nextWidth !== measuredWidth) {
      setMeasuredWidth(nextWidth);
    }
  };

  const bubblePos = computeBubblePosition(
    anchorX,
    plotWidth,
    measuredWidth > 0 ? measuredWidth : DEFAULT_BUBBLE_WIDTH,
  );
  const valueText = i18n.formatters.formatCurrency(
    normalizeDisplayedZero(value),
    displayCurrency,
    { maximumFractionDigits: 0 },
  );
  const dateText = formatMonthKeyLabel(i18n, monthKey);

  return (
    <View
      testID="projection-chart-readout"
      onLayout={handleLayout}
      style={{
        bottom: READOUT_BOTTOM_OFFSET,
        transform: [{ translateX: bubblePos.left }],
      }}
      className="absolute left-0 flex-row flex-nowrap items-center gap-2 rounded-xl bg-foreground px-3 py-1.5 shadow-md web:w-max"
    >
      <Text
        testID="projection-chart-readout-value"
        className="shrink-0 font-figure text-[15px] whitespace-nowrap text-background tabular-nums"
      >
        {valueText}
      </Text>
      <Text
        testID="projection-chart-readout-date"
        className="shrink-0 font-sans-medium text-[11px] whitespace-nowrap text-background"
      >
        {dateText}
      </Text>
    </View>
  );
};

interface ProjectionPointDetailProps {
  readonly id: string;
  readonly point: ProjectionChartPoint;
  readonly metric: ProjectionMetric;
  readonly monthlyBasis: MonthlyBasis;
}

export const ProjectionPointDetail: FC<ProjectionPointDetailProps> = ({
  id,
  point,
  metric,
  monthlyBasis,
}) => {
  const i18n = useI18n();
  const monthLabel = formatMonthKeyLabel(i18n, point.monthKey);
  const eventSummary = formatPointEventSummary(i18n, point);
  const comparisonText = formatPointComparisonText(
    i18n,
    point,
    metric,
    monthlyBasis,
  );
  const displayedEarned = normalizeDisplayedZero(point.earnedInterest);
  const capitalEarnedText =
    metric === "capital"
      ? formatCompactChartAmount(i18n, displayedEarned, 1, true)
      : null;

  return (
    <View
      nativeID={id}
      testID="projection-chart-point-detail"
      className="mt-2.5 flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1"
    >
      <Text className="text-xs text-muted-foreground">
        <Text className="font-sans-semibold text-xs text-foreground">
          {monthLabel}
        </Text>
        {` · ${eventSummary}`}
      </Text>
      <Text className="text-xs text-muted-foreground tabular-nums">
        {comparisonText}
        {capitalEarnedText !== null && (
          <>
            {" · "}
            <Text
              testID="projection-chart-point-earned"
              className={cn(
                "font-sans-medium text-xs tabular-nums",
                resolveSignedToneClass(
                  displayedEarned,
                  "text-muted-foreground",
                ),
              )}
            >
              {capitalEarnedText}
            </Text>
          </>
        )}
      </Text>
    </View>
  );
};
