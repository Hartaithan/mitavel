import { ForecastBackdrop } from "@/features/overview/components/forecast-backdrop";
import { ProjectionChartScrubber } from "@/features/overview/components/projection-chart-scrubber";
import { ProjectionChartSvg } from "@/features/overview/components/projection-chart-svg";
import {
  HORIZON_PRESETS,
  MOBILE_PLOT_BLEED,
  PLOT_HEIGHT,
  PLOT_SCALE_TICK_SHIFT,
} from "@/features/overview/constants/horizons";
import type {
  HorizonPresetMonths,
  MonthlyBasis,
  ProjectionChartPoint,
  ProjectionChartTick,
  ProjectionChartXLabel,
  ProjectionMetric,
  ProjectionScrubState,
} from "@/features/overview/models/overview";
import {
  clampChartIndex,
  computeBubblePosition,
  computeProjectionChartGeometry,
  isActivePointOnScaleSide,
} from "@/features/overview/utils/chart-geometry";
import {
  formatCompactChartAmount,
  formatMonthKeyLabel,
  formatPointComparisonText,
  formatPointEventSummary,
  formatScrubberValueText,
} from "@/features/overview/utils/overview-format";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useI18n, useT } from "@/i18n/hooks";
import type { StaticTranslationKey } from "@/i18n/models/translation";
import type { CurrencyCode } from "@/models/currency";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { toSvgId } from "@/utils/svg";
import { cva } from "class-variance-authority";
import { type FC, type PropsWithChildren, useId, useState } from "react";
import { type LayoutChangeEvent, Pressable, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

const DEFAULT_BUBBLE_WIDTH = 156;
const MARKER_RADIUS = 10;
const MIN_X_LABEL_SPACING = 76;
const FALLBACK_MIN_PLOT_WIDTH = 240;
const GUIDE_TOP_OFFSET = Math.round(PLOT_HEIGHT * 0.18);
const GUIDE_BOTTOM_OFFSET = Math.round(PLOT_HEIGHT * 0.16);
const GUIDE_HEIGHT = PLOT_HEIGHT - GUIDE_TOP_OFFSET - GUIDE_BOTTOM_OFFSET;
const READOUT_BOTTOM_OFFSET = PLOT_HEIGHT - GUIDE_TOP_OFFSET;
const GUIDE_COLOR_VARIABLES = ["--color-foreground-secondary"] as const;

interface MonthlyBasisCopy {
  readonly primaryKey: StaticTranslationKey;
  readonly comparisonKey: StaticTranslationKey;
  readonly descriptionKey: StaticTranslationKey;
}

const MONTHLY_BASIS_COPY: Readonly<Record<MonthlyBasis, MonthlyBasisCopy>> = {
  accrued: {
    primaryKey: "overview.chart.basisAccrued",
    comparisonKey: "overview.chart.basisPaid",
    descriptionKey: "overview.chart.basisAccruedDescription",
  },
  paid: {
    primaryKey: "overview.chart.basisPaid",
    comparisonKey: "overview.chart.basisAccrued",
    descriptionKey: "overview.chart.basisPaidDescription",
  },
};

type XLabelAlignment = "start" | "end" | "center";

const getXLabelAlignment = (label: ProjectionChartXLabel): XLabelAlignment => {
  if (label.isFirst && !label.isLast) return "start";
  if (label.isLast && !label.isFirst) return "end";
  return "center";
};

const chartPillButtonVariants = cva(
  "group min-h-11 min-w-11 flex-row items-center justify-center rounded-full px-3 py-1 lg:min-h-8 lg:min-w-8 web:cursor-pointer web:transition-colors web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring web:motion-reduce:transition-none",
  {
    variants: {
      active: {
        true: "bg-chip-active",
        false: "bg-transparent active:bg-secondary web:hover:bg-secondary",
      },
    },
  },
);

const chartPillTextVariants = cva("font-sans-semibold text-xs tabular-nums", {
  variants: {
    active: {
      true: "text-chip-active-foreground",
      false: "text-muted-foreground web:group-hover:text-foreground",
    },
  },
});

const resolveEarnedToneClass = (amount: number): string => {
  if (amount > 0) return "text-positive";
  if (amount < 0) return "text-negative";
  return "text-muted-foreground";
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

interface ChartPillButtonProps {
  readonly label: string;
  readonly active: boolean;
  readonly onPress: () => void;
  readonly testID?: string;
}

const ChartPillButton: FC<ChartPillButtonProps> = ({
  label,
  active,
  onPress,
  testID,
}) => (
  <Pressable
    testID={testID}
    accessibilityRole="button"
    accessibilityState={{ selected: active }}
    aria-pressed={active}
    onPress={onPress}
    className={chartPillButtonVariants({ active })}
  >
    <Text className={chartPillTextVariants({ active })}>{label}</Text>
  </Pressable>
);

interface ProjectionChartLegendProps {
  readonly primaryLabel: string;
  readonly comparisonLabel: string;
}

const ProjectionChartLegend: FC<ProjectionChartLegendProps> = ({
  primaryLabel,
  comparisonLabel,
}) => (
  <View
    testID="projection-chart-legend"
    className="flex-row flex-wrap items-center gap-2.5"
  >
    <View className="flex-row items-center gap-1">
      <View className="h-0.5 w-3 rounded-full bg-ring web:bg-linear-to-r web:from-ring web:to-foreground" />
      <Text className="text-xs text-muted-foreground">{primaryLabel}</Text>
    </View>
    <View className="flex-row items-center gap-1">
      <View className="w-3 border-t border-dashed border-foreground-secondary" />
      <Text className="text-xs text-muted-foreground">{comparisonLabel}</Text>
    </View>
  </View>
);

interface ProjectionSectionHeaderProps {
  readonly metric: ProjectionMetric;
  readonly onMetricChange: (metric: ProjectionMetric) => void;
}

const ProjectionSectionHeader: FC<ProjectionSectionHeaderProps> = ({
  metric,
  onMetricChange,
}) => {
  const t = useT();

  return (
    <View className="mt-2 flex-row flex-wrap items-center justify-between gap-2 lg:mt-5">
      <Text
        role="heading"
        aria-level={2}
        className="font-sans-semibold text-[19px] leading-[1.3] tracking-[-0.03em] text-foreground"
      >
        {t("overview.chart.title")}
      </Text>
      <View
        role="group"
        accessibilityLabel={t("overview.chart.metricGroupLabel")}
        className="flex-row rounded-full bg-background/45 p-0.5"
      >
        <ChartPillButton
          testID="projection-metric-capital"
          label={t("overview.chart.metricCapital")}
          active={metric === "capital"}
          onPress={() => onMetricChange("capital")}
        />
        <ChartPillButton
          testID="projection-metric-monthly"
          label={t("overview.chart.metricMonthly")}
          active={metric === "monthly"}
          onPress={() => onMetricChange("monthly")}
        />
      </View>
    </View>
  );
};

interface ProjectionChartControlsProps {
  readonly horizonMonths: number;
  readonly metric: ProjectionMetric;
  readonly monthlyBasis: MonthlyBasis;
  readonly onHorizonChange: (months: HorizonPresetMonths) => void;
  readonly onMonthlyBasisChange: (basis: MonthlyBasis) => void;
}

const ProjectionChartControls: FC<ProjectionChartControlsProps> = ({
  horizonMonths,
  metric,
  monthlyBasis,
  onHorizonChange,
  onMonthlyBasisChange,
}) => {
  const t = useT();
  const isCapital = metric === "capital";
  const basisCopy = MONTHLY_BASIS_COPY[monthlyBasis];

  return (
    <>
      <View className="mt-2 flex-row flex-wrap items-center justify-between gap-2">
        <View
          role="group"
          accessibilityLabel={t("overview.chart.horizonGroupLabel")}
          className="flex-row flex-wrap items-center gap-1"
        >
          {HORIZON_PRESETS.map((preset) => (
            <ChartPillButton
              key={preset.months}
              testID={`projection-horizon-${preset.months}`}
              label={t(preset.labelKey)}
              active={horizonMonths === preset.months}
              onPress={() => onHorizonChange(preset.months)}
            />
          ))}
        </View>

        {isCapital ? (
          <ProjectionChartLegend
            primaryLabel={t("overview.chart.legendTotal")}
            comparisonLabel={t("overview.chart.legendInvested")}
          />
        ) : (
          <View
            role="group"
            accessibilityLabel={t("overview.chart.monthlyBasisGroupLabel")}
            className="flex-row gap-0.5 rounded-full bg-card p-0.5"
          >
            <ChartPillButton
              testID="projection-basis-accrued"
              label={t("overview.chart.basisAccrued")}
              active={monthlyBasis === "accrued"}
              onPress={() => onMonthlyBasisChange("accrued")}
            />
            <ChartPillButton
              testID="projection-basis-paid"
              label={t("overview.chart.basisPaid")}
              active={monthlyBasis === "paid"}
              onPress={() => onMonthlyBasisChange("paid")}
            />
          </View>
        )}
      </View>

      {!isCapital && (
        <View className="mt-3 gap-2">
          <ProjectionChartLegend
            primaryLabel={t(basisCopy.primaryKey)}
            comparisonLabel={t(basisCopy.comparisonKey)}
          />
          <Text
            testID="projection-basis-description"
            className="text-xs text-muted-foreground"
          >
            {t(basisCopy.descriptionKey)}
          </Text>
        </View>
      )}
    </>
  );
};

interface ProjectionPointDetailProps {
  readonly id: string;
  readonly point: ProjectionChartPoint;
  readonly metric: ProjectionMetric;
  readonly monthlyBasis: MonthlyBasis;
}

const ProjectionPointDetail: FC<ProjectionPointDetailProps> = ({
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
  const capitalEarnedText =
    metric === "capital"
      ? formatCompactChartAmount(i18n, point.earnedInterest, 1, true)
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
                resolveEarnedToneClass(point.earnedInterest),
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

interface ProjectionChartYTicksProps {
  readonly yTicks: readonly ProjectionChartTick[];
  readonly metric: ProjectionMetric;
  readonly atScaleSide: boolean;
}

const ProjectionChartYTicks: FC<ProjectionChartYTicksProps> = ({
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

const ProjectionChartXLabels: FC<ProjectionChartXLabelsProps> = ({
  xLabels,
}) => {
  const i18n = useI18n();

  return (
    <>
      {xLabels.map((label) => {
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

interface ProjectionChartGuideProps {
  readonly x: number;
}

// decoupled from ProjectionChartSvg so scrubbing moves the fading guide without re-rendering curves
const ProjectionChartGuide: FC<ProjectionChartGuideProps> = ({ x }) => {
  const rawId = useId();
  const [guideColor] = useThemeColor(GUIDE_COLOR_VARIABLES);
  if (!guideColor || GUIDE_HEIGHT <= 0) return null;

  const gradientId = toSvgId("projection-chart-guide-grad", rawId);

  return (
    <View
      testID="projection-chart-guide"
      style={{
        left: x - 0.5,
        top: GUIDE_TOP_OFFSET,
        width: 1,
        height: GUIDE_HEIGHT,
      }}
      className="absolute"
    >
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
    </View>
  );
};

interface ProjectionChartReadoutProps {
  readonly anchorX: number;
  readonly plotWidth: number;
  readonly valueText: string;
  readonly dateText: string;
}

// isolate bubble layout measurement so readout width changes do not re-render the chart plot
const ProjectionChartReadout: FC<ProjectionChartReadoutProps> = ({
  anchorX,
  plotWidth,
  valueText,
  dateText,
}) => {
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

  return (
    <View
      testID="projection-chart-readout"
      onLayout={handleLayout}
      style={{
        left: bubblePos.left,
        bottom: READOUT_BOTTOM_OFFSET,
      }}
      className="absolute flex-row flex-nowrap items-center gap-2 rounded-xl bg-foreground px-3 py-1.5 shadow-md web:w-max"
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

interface ProjectionChartProps extends PropsWithChildren {
  readonly points: readonly ProjectionChartPoint[];
  readonly displayCurrency: CurrencyCode;
  readonly horizonMonths: number;
  readonly metric: ProjectionMetric;
  readonly monthlyBasis: MonthlyBasis;
  readonly onMetricChange: (metric: ProjectionMetric) => void;
  readonly onMonthlyBasisChange: (basis: MonthlyBasis) => void;
  readonly onHorizonChange: (months: HorizonPresetMonths) => void;
}

const ProjectionChartContent: FC<ProjectionChartProps> = ({
  points,
  displayCurrency,
  horizonMonths,
  metric,
  monthlyBasis,
  onMetricChange,
  onMonthlyBasisChange,
  onHorizonChange,
  children,
}) => {
  const i18n = useI18n();
  const { t, formatters } = i18n;
  const { width: viewportWidth, isCompact, isDesktop } = useViewportLayout();
  const pointDetailId = useId();
  const [scrubState, setScrubState] = useState<ProjectionScrubState | null>(
    null,
  );
  const [measuredPlotWidth, setMeasuredPlotWidth] = useState(0);

  const activeIndex =
    scrubState !== null &&
    scrubState.horizonMonths === horizonMonths &&
    scrubState.chartMetric === metric
      ? clampChartIndex(scrubState.index, points.length)
      : Math.max(0, points.length - 1);

  const handleScrubIndexChange = (nextIndex: number): void => {
    setScrubState((prev) => {
      if (
        prev !== null &&
        prev.horizonMonths === horizonMonths &&
        prev.chartMetric === metric &&
        prev.index === nextIndex
      ) {
        return prev;
      }
      return { horizonMonths, chartMetric: metric, index: nextIndex };
    });
  };

  const handlePlotLayout = (event: LayoutChangeEvent): void => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0 && nextWidth !== measuredPlotWidth) {
      setMeasuredPlotWidth(nextWidth);
    }
  };

  const plotWidth =
    measuredPlotWidth > 0
      ? measuredPlotWidth
      : Math.max(
          FALLBACK_MIN_PLOT_WIDTH,
          viewportWidth - MOBILE_PLOT_BLEED * 2,
        );
  const bleed = isCompact ? MOBILE_PLOT_BLEED : 0;

  const geometry = computeProjectionChartGeometry({
    points,
    plotWidth,
    bleed,
    formatTickLabel: (value, digits) =>
      formatCompactChartAmount(i18n, value, digits, false),
  });

  const activePoint = points[activeIndex];
  const activeCoord = geometry.primaryCoords[activeIndex];
  const activePlotX = activeCoord.x - geometry.bleed;
  const activePlotY = activeCoord.y;
  const atScaleSide = isActivePointOnScaleSide(
    activeIndex,
    points.length,
    metric,
  );
  const visibleXLabels = selectVisibleXLabels(geometry.xLabels);
  const hasHeroSlot = children !== undefined && children !== null;

  return (
    <View className="min-w-0">
      <View
        className={cn(
          hasHeroSlot && "relative isolate -mx-4 px-4 sm:mx-0 sm:px-0",
        )}
      >
        {hasHeroSlot && <ForecastBackdrop />}
        {children}

        <ProjectionSectionHeader
          metric={metric}
          onMetricChange={onMetricChange}
        />

        <View
          testID="projection-chart-plot"
          onLayout={handlePlotLayout}
          className="relative mt-2.5 h-60"
        >
          <View
            testID="projection-chart-art"
            pointerEvents="none"
            accessible
            accessibilityRole="image"
            accessibilityLabel={t("overview.chart.chartAccessibilityLabel")}
            className={cn("h-full overflow-hidden", isCompact && "-mx-4")}
          >
            <ProjectionChartSvg
              geometry={geometry}
              metric={metric}
              isDesktop={isDesktop}
            />
          </View>

          <View
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            aria-hidden
            className="absolute inset-0"
          >
            <ProjectionChartYTicks
              yTicks={geometry.yTicks}
              metric={metric}
              atScaleSide={atScaleSide}
            />

            <ProjectionChartGuide x={activePlotX} />

            <View
              testID="projection-chart-marker"
              style={{
                left: activePlotX - MARKER_RADIUS,
                top: activePlotY - MARKER_RADIUS,
              }}
              className="absolute size-5 items-center justify-center rounded-full bg-hero-border"
            >
              <View className="size-3 rounded-full border-2 border-hero-mid bg-foreground" />
            </View>

            <ProjectionChartReadout
              anchorX={activePlotX}
              plotWidth={geometry.plotWidth}
              valueText={formatters.formatCurrency(
                activePoint.primaryValue,
                displayCurrency,
                { maximumFractionDigits: 0 },
              )}
              dateText={formatMonthKeyLabel(i18n, activePoint.monthKey)}
            />

            <ProjectionChartXLabels xLabels={visibleXLabels} />
          </View>

          <ProjectionChartScrubber
            pointCount={points.length}
            activeIndex={activeIndex}
            plotWidth={geometry.plotWidth}
            inset={geometry.inset}
            onIndexChange={handleScrubIndexChange}
            accessibilityLabel={t("overview.chart.scrubberLabel")}
            valueText={formatScrubberValueText(
              i18n,
              activePoint,
              displayCurrency,
            )}
            describedById={pointDetailId}
          />
        </View>
      </View>

      <ProjectionChartControls
        horizonMonths={horizonMonths}
        metric={metric}
        monthlyBasis={monthlyBasis}
        onHorizonChange={onHorizonChange}
        onMonthlyBasisChange={onMonthlyBasisChange}
      />

      <ProjectionPointDetail
        id={pointDetailId}
        point={activePoint}
        metric={metric}
        monthlyBasis={monthlyBasis}
      />
    </View>
  );
};

export const ProjectionChart: FC<ProjectionChartProps> = (props) => {
  if (props.points.length === 0) return null;
  return <ProjectionChartContent {...props} />;
};
