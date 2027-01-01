import type {
  ForecastSeriesRow,
  MaturityEventRow,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import { ForecastBackdrop } from "@/features/overview/components/forecast-backdrop";
import {
  ProjectionChartControls,
  ProjectionSectionHeader,
} from "@/features/overview/components/projection-chart-controls";
import {
  ProjectionChartGuide,
  ProjectionChartMarker,
  ProjectionChartReadout,
  ProjectionChartXLabels,
  ProjectionChartYTicks,
  ProjectionPointDetail,
} from "@/features/overview/components/projection-chart-overlays";
import { ProjectionChartScrubber } from "@/features/overview/components/projection-chart-scrubber";
import { ProjectionChartSvg } from "@/features/overview/components/projection-chart-svg";
import { MOBILE_PLOT_BLEED } from "@/features/overview/constants/horizons";
import type {
  HorizonPresetMonths,
  MonthlyBasis,
  ProjectionMetric,
} from "@/features/overview/models/overview";
import {
  clampChartIndex,
  computeProjectionChartGeometry,
  isActivePointOnScaleSide,
} from "@/features/overview/utils/chart-geometry";
import {
  formatCompactChartAmount,
  formatScrubberValueText,
} from "@/features/overview/utils/overview-format";
import {
  buildCapitalSeries,
  buildMonthlySeries,
} from "@/features/overview/utils/projection-series";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useI18n } from "@/i18n/hooks";
import { cn } from "@/utils/styles";
import { type FC, type PropsWithChildren, useId, useState } from "react";
import { type LayoutChangeEvent, View } from "react-native";

const FALLBACK_MIN_PLOT_WIDTH = 240;

interface ScrubCursorState {
  readonly key: string;
  readonly index: number | null;
}

interface ProjectionChartProps extends PropsWithChildren {
  readonly summary: PortfolioSummaryReadModel;
  readonly forecastRows: readonly ForecastSeriesRow[];
  readonly anchorDate: CalendarDate;
  readonly horizonMonths: number;
  readonly maturityEventsByMonth: ReadonlyMap<
    number,
    readonly MaturityEventRow[]
  >;
  readonly onHorizonChange: (months: HorizonPresetMonths) => void;
}

const ProjectionChartContent: FC<ProjectionChartProps> = ({
  summary,
  forecastRows,
  anchorDate,
  horizonMonths,
  maturityEventsByMonth,
  onHorizonChange,
  children,
}) => {
  const i18n = useI18n();
  const { width: viewportWidth, isCompact, isDesktop } = useViewportLayout();
  const pointDetailId = useId();
  const [metric, setMetric] = useState<ProjectionMetric>("capital");
  const [monthlyBasis, setMonthlyBasis] = useState<MonthlyBasis>("accrued");
  const [measuredPlotWidth, setMeasuredPlotWidth] = useState(0);

  const scrubResetKey = `${horizonMonths}:${metric}`;
  const [scrub, setScrub] = useState<ScrubCursorState>({
    key: scrubResetKey,
    index: null,
  });
  if (scrub.key !== scrubResetKey) {
    setScrub({ key: scrubResetKey, index: null });
  }

  const points =
    metric === "capital"
      ? buildCapitalSeries(
          summary,
          forecastRows,
          anchorDate,
          maturityEventsByMonth,
        )
      : buildMonthlySeries(forecastRows, monthlyBasis, maturityEventsByMonth);

  const activeIndex =
    scrub.key === scrubResetKey && scrub.index !== null
      ? clampChartIndex(scrub.index, points.length)
      : Math.max(0, points.length - 1);

  const handleScrubIndexChange = (nextIndex: number): void => {
    setScrub((prev) => {
      if (prev.key === scrubResetKey && prev.index === nextIndex) {
        return prev;
      }
      return { key: scrubResetKey, index: nextIndex };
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

        <ProjectionSectionHeader metric={metric} onMetricChange={setMetric} />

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
            accessibilityLabel={i18n.t(
              "overview.chart.chartAccessibilityLabel",
            )}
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

            <ProjectionChartMarker x={activePlotX} y={activePlotY} />

            <ProjectionChartReadout
              anchorX={activePlotX}
              plotWidth={geometry.plotWidth}
              value={activePoint.primaryValue}
              displayCurrency={summary.displayCurrency}
              monthKey={activePoint.monthKey}
            />

            <ProjectionChartXLabels xLabels={geometry.xLabels} />
          </View>

          <ProjectionChartScrubber
            pointCount={points.length}
            activeIndex={activeIndex}
            plotWidth={geometry.plotWidth}
            inset={geometry.inset}
            onIndexChange={handleScrubIndexChange}
            accessibilityLabel={i18n.t("overview.chart.scrubberLabel")}
            valueText={formatScrubberValueText(
              i18n,
              activePoint,
              summary.displayCurrency,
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
        onMonthlyBasisChange={setMonthlyBasis}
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
  if (props.forecastRows.length === 0) return null;
  return <ProjectionChartContent {...props} />;
};
