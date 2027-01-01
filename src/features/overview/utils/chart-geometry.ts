import { scaleLinear } from "d3-scale";
import { curveMonotoneX, line } from "d3-shape";

import {
  PLOT_HEIGHT,
  PLOT_PAD_BOTTOM,
  PLOT_PAD_TOP,
  PLOT_POINT_INSET,
  PLOT_PULSE_BAR_WIDTH,
  PLOT_PULSE_BASELINE_OFFSET,
  PLOT_PULSE_MAX_HEIGHT,
  PLOT_PULSE_MIN_HEIGHT,
  PLOT_X_LABEL_THINNING_WIDTH,
  PLOT_Y_TICK_FRACTIONS,
  PLOT_Y_TICK_THINNING_WIDTH,
} from "@/features/overview/constants/horizons";
import type {
  ProjectionBubblePosition,
  ProjectionChartCoordinate,
  ProjectionChartGeometry,
  ProjectionChartGeometryInput,
  ProjectionChartPoint,
  ProjectionChartPulseBar,
  ProjectionChartTick,
  ProjectionChartXLabel,
  ProjectionMetric,
} from "@/features/overview/models/overview";

interface ChartYDomain {
  readonly minValue: number;
  readonly maxValue: number;
}

const ZERO_SPAN_EPSILON = 1e-9;
const DOMAIN_PADDING_RATIO = 0.12;
const FLAT_POSITIVE_HEADROOM = 1.2;
const ALL_ZERO_MAX_FALLBACK = 100;
const TICK_PRECISION_CANDIDATES = [0, 1, 2] as const;

const curveLineGenerator = line<ProjectionChartCoordinate>()
  .x((point) => point.x)
  .y((point) => point.y)
  .curve(curveMonotoneX);

// compute padded y-axis domain with safe fallbacks for flat or all-zero series
const computeYDomain = (
  points: readonly ProjectionChartPoint[],
): ChartYDomain => {
  const values: number[] = [];
  for (const point of points) {
    if (Number.isFinite(point.primaryValue)) values.push(point.primaryValue);
    if (Number.isFinite(point.comparisonValue)) {
      values.push(point.comparisonValue);
    }
  }

  if (values.length === 0) {
    return { minValue: 0, maxValue: ALL_ZERO_MAX_FALLBACK };
  }

  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);

  if (rawMax - rawMin <= ZERO_SPAN_EPSILON) {
    if (rawMax > 0) {
      return {
        minValue: 0,
        maxValue: Math.max(rawMax * FLAT_POSITIVE_HEADROOM, 1),
      };
    }
    return { minValue: 0, maxValue: ALL_ZERO_MAX_FALLBACK };
  }

  const span = rawMax - rawMin;
  return {
    minValue: Math.max(0, rawMin - span * DOMAIN_PADDING_RATIO),
    maxValue: rawMax + span * DOMAIN_PADDING_RATIO,
  };
};

const sanitizePlotValue = (value: number, fallback: number): number =>
  Number.isFinite(value) ? value : fallback;

const buildExtendedLinePath = (
  coords: readonly ProjectionChartCoordinate[],
  svgWidth: number,
): string => {
  if (coords.length === 0) return "";
  const first = coords[0];
  if (coords.length === 1) {
    return `M 0 ${first.y} H ${svgWidth}`;
  }

  const rawCurve = curveLineGenerator(coords) ?? "";
  if (!rawCurve.startsWith("M")) {
    return `M 0 ${first.y} H ${svgWidth}`;
  }

  // strip leading MoveTo so the horizontal overscan connects seamlessly into the curve
  const curveBody = rawCurve.replace(/^M[^A-Za-z]+/, "");
  return `M 0 ${first.y} H ${first.x}${curveBody} H ${svgWidth}`;
};

// close an overscan line path (spanning x = 0..svgWidth) along the bottom edge
const buildExtendedAreaPath = (linePath: string, plotHeight: number): string =>
  linePath === "" ? "" : `${linePath} V ${plotHeight} H 0 Z`;

// escalate compact tick decimals (0 -> 1 -> 2) until all tick labels are distinct
const resolveDistinctTickLabels = (
  tickValues: readonly number[],
  formatTickLabel: ProjectionChartGeometryInput["formatTickLabel"],
): readonly string[] => {
  let labels: string[] = [];

  for (const digits of TICK_PRECISION_CANDIDATES) {
    labels = tickValues.map((value) => formatTickLabel(value, digits));
    if (new Set(labels).size === labels.length) {
      return labels;
    }
  }

  return labels;
};

export const clampChartIndex = (index: number, pointCount: number): number => {
  if (pointCount <= 1 || !Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(pointCount - 1, Math.round(index)));
};

// map plot-local x coordinate back to the nearest clamped real point index
export const xToChartIndex = (
  x: number,
  plotWidth: number,
  inset: number,
  pointCount: number,
): number => {
  if (pointCount <= 1 || !Number.isFinite(x)) return 0;
  const usableWidth = plotWidth - inset * 2;
  if (usableWidth <= 0) return 0;

  const ratio = Math.max(0, Math.min(1, (x - inset) / usableWidth));
  return clampChartIndex(ratio * (pointCount - 1), pointCount);
};

// capital ticks sit on the left edge (index 0); monthly ticks sit on the right edge (last index)
export const isActivePointOnScaleSide = (
  activeIndex: number,
  pointCount: number,
  metric: ProjectionMetric,
): boolean => {
  if (pointCount <= 0) return false;
  if (metric === "capital") return activeIndex === 0;
  return activeIndex === pointCount - 1;
};

// center readout bubble on anchorX while clamping within [0, plotWidth - bubbleWidth]
export const computeBubblePosition = (
  anchorX: number,
  plotWidth: number,
  bubbleWidth: number,
): ProjectionBubblePosition => {
  const safePlotWidth = Math.max(0, plotWidth);
  const safeBubbleWidth = Math.max(0, bubbleWidth);
  const maxLeft = Math.max(0, safePlotWidth - safeBubbleWidth);
  const left = Math.max(0, Math.min(maxLeft, anchorX - safeBubbleWidth / 2));
  return { left, anchorX };
};

// compute 1:1 logical pixel svg geometry, curves, ticks, thinned labels, and pulse bars
export const computeProjectionChartGeometry = (
  input: ProjectionChartGeometryInput,
): ProjectionChartGeometry => {
  const plotWidth = Math.max(0, input.plotWidth);
  const bleed = Math.max(0, input.bleed);
  const svgWidth = plotWidth + bleed * 2;
  const inset = PLOT_POINT_INSET;
  const plotHeight = PLOT_HEIGHT;

  if (input.points.length === 0 || plotWidth <= 0) {
    return {
      svgWidth,
      plotWidth,
      plotHeight,
      bleed,
      inset,
      minValue: 0,
      maxValue: 0,
      primaryCoords: [],
      comparisonCoords: [],
      primaryLinePath: "",
      primaryAreaPath: "",
      comparisonLinePath: "",
      yTicks: [],
      xLabels: [],
      pulseBars: [],
    };
  }

  const { points, formatTickLabel } = input;
  const { minValue, maxValue } = computeYDomain(points);

  const xStart = bleed + inset;
  const xEnd = bleed + Math.max(inset, plotWidth - inset);
  const xScale =
    points.length > 1
      ? scaleLinear()
          .domain([0, points.length - 1])
          .range([xStart, xEnd])
      : null;
  const toX = (index: number): number =>
    xScale ? xScale(index) : bleed + plotWidth / 2;

  const plotInnerHeight = plotHeight - PLOT_PAD_TOP - PLOT_PAD_BOTTOM;
  const yScale = scaleLinear()
    .domain([minValue, maxValue])
    .range([PLOT_PAD_TOP + plotInnerHeight, PLOT_PAD_TOP]);

  const primaryCoords: ProjectionChartCoordinate[] = [];
  const comparisonCoords: ProjectionChartCoordinate[] = [];
  const xLabels: ProjectionChartXLabel[] = [];
  const pulseBars: ProjectionChartPulseBar[] = [];

  const isCompactX =
    plotWidth < PLOT_X_LABEL_THINNING_WIDTH && points.length > 2;
  const pulseBaselineY =
    PLOT_PAD_TOP + plotInnerHeight + PLOT_PULSE_BASELINE_OFFSET;

  for (let i = 0; i < points.length; i += 1) {
    const point = points[i];
    const svgX = toX(i);

    primaryCoords.push({
      x: svgX,
      y: yScale(sanitizePlotValue(point.primaryValue, minValue)),
    });
    comparisonCoords.push({
      x: svgX,
      y: yScale(sanitizePlotValue(point.comparisonValue, minValue)),
    });

    const isFirst = i === 0;
    const isLast = i === points.length - 1;
    xLabels.push({
      index: i,
      monthKey: point.monthKey,
      x: svgX - bleed,
      hiddenOnCompact: isCompactX && !isFirst && !isLast && i % 2 === 1,
      isFirst,
      isLast,
    });

    const pulseHeight = Math.max(
      PLOT_PULSE_MIN_HEIGHT,
      Math.round(point.pulse * PLOT_PULSE_MAX_HEIGHT),
    );
    pulseBars.push({
      index: i,
      x: svgX - PLOT_PULSE_BAR_WIDTH / 2,
      y: pulseBaselineY - pulseHeight,
      width: PLOT_PULSE_BAR_WIDTH,
      height: pulseHeight,
      highlighted: point.pulseKind !== "none",
    });
  }

  const primaryLinePath = buildExtendedLinePath(primaryCoords, svgWidth);
  const primaryAreaPath = buildExtendedAreaPath(primaryLinePath, plotHeight);
  const comparisonLinePath = buildExtendedLinePath(comparisonCoords, svgWidth);

  const tickValues = PLOT_Y_TICK_FRACTIONS.map(
    (fraction) => minValue + (maxValue - minValue) * fraction,
  );
  const tickLabels = resolveDistinctTickLabels(tickValues, formatTickLabel);
  const isNarrowY = plotWidth < PLOT_Y_TICK_THINNING_WIDTH;

  const yTicks: ProjectionChartTick[] = tickValues.map((value, tickIndex) => ({
    value,
    y: yScale(value),
    label: tickLabels[tickIndex],
    hiddenOnNarrow: isNarrowY && tickIndex % 2 === 1,
  }));

  return {
    svgWidth,
    plotWidth,
    plotHeight,
    bleed,
    inset,
    minValue,
    maxValue,
    primaryCoords,
    comparisonCoords,
    primaryLinePath,
    primaryAreaPath,
    comparisonLinePath,
    yTicks,
    xLabels,
    pulseBars,
  };
};
