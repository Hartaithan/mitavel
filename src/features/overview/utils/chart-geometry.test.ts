import {
  MOBILE_PLOT_BLEED,
  PLOT_HEIGHT,
  PLOT_POINT_INSET,
  PLOT_PULSE_BAR_WIDTH,
  PLOT_PULSE_MIN_HEIGHT,
  PLOT_X_LABEL_THINNING_WIDTH,
  PLOT_Y_TICK_FRACTIONS,
  PLOT_Y_TICK_THINNING_WIDTH,
  PULSE_NONE,
  PULSE_PLANNED,
  PULSE_URGENT,
} from "@/features/overview/constants/horizons";
import type { ProjectionChartPoint } from "@/features/overview/models/overview";
import {
  clampChartIndex,
  computeBubblePosition,
  computeProjectionChartGeometry,
  isActivePointOnScaleSide,
  xToChartIndex,
} from "@/features/overview/utils/chart-geometry";

const makePoint = (
  overrides: Partial<ProjectionChartPoint> & { readonly index: number },
): ProjectionChartPoint => ({
  monthIndex: overrides.index,
  monthKey: `2026-${String((overrides.index % 12) + 1).padStart(2, "0")}`,
  primaryValue: 1000 + overrides.index * 100,
  comparisonValue: 900 + overrides.index * 50,
  earnedInterest: overrides.index * 50,
  pulse: PULSE_NONE,
  pulseKind: "none",
  maturityEvents: [],
  ...overrides,
});

const defaultFormatTick = (value: number, digits: number): string =>
  value.toFixed(digits);

describe("clampChartIndex", () => {
  it("returns 0 when pointCount <= 1 or index is non-finite", () => {
    expect(clampChartIndex(5, 0)).toBe(0);
    expect(clampChartIndex(5, 1)).toBe(0);
    expect(clampChartIndex(Number.NaN, 5)).toBe(0);
    expect(clampChartIndex(Number.POSITIVE_INFINITY, 5)).toBe(0);
    expect(clampChartIndex(Number.NEGATIVE_INFINITY, 5)).toBe(0);
  });

  it("rounds and clamps out-of-bounds indices to [0, pointCount - 1]", () => {
    expect(clampChartIndex(-3, 5)).toBe(0);
    expect(clampChartIndex(1.6, 5)).toBe(2);
    expect(clampChartIndex(10, 5)).toBe(4);
  });
});

describe("xToChartIndex", () => {
  it("returns 0 for <= 1 points or non-positive usable width", () => {
    expect(xToChartIndex(100, 300, 10, 1)).toBe(0);
    expect(xToChartIndex(100, 300, 10, 0)).toBe(0);
    expect(xToChartIndex(100, 20, 10, 5)).toBe(0);
    expect(xToChartIndex(Number.NaN, 300, 10, 5)).toBe(0);
  });

  it("clamps negative and oversized X coordinates to endpoints", () => {
    expect(xToChartIndex(-50, 300, 10, 5)).toBe(0);
    expect(xToChartIndex(10, 300, 10, 5)).toBe(0);
    expect(xToChartIndex(150, 300, 10, 5)).toBe(2);
    expect(xToChartIndex(290, 300, 10, 5)).toBe(4);
    expect(xToChartIndex(999, 300, 10, 5)).toBe(4);
  });
});

describe("isActivePointOnScaleSide", () => {
  it("returns false when pointCount <= 0", () => {
    expect(isActivePointOnScaleSide(0, 0, "capital")).toBe(false);
    expect(isActivePointOnScaleSide(0, 0, "monthly")).toBe(false);
  });

  it("detects left-edge collision in capital mode and right-edge collision in monthly mode", () => {
    expect(isActivePointOnScaleSide(0, 6, "capital")).toBe(true);
    expect(isActivePointOnScaleSide(5, 6, "capital")).toBe(false);
    expect(isActivePointOnScaleSide(5, 6, "monthly")).toBe(true);
    expect(isActivePointOnScaleSide(0, 6, "monthly")).toBe(false);
  });
});

describe("computeBubblePosition", () => {
  it("centers on anchorX when space permits", () => {
    expect(computeBubblePosition(160, 320, 120)).toEqual({
      left: 100,
      anchorX: 160,
    });
  });

  it("clamps left to 0 and right to plotWidth - bubbleWidth on 320px viewports", () => {
    expect(computeBubblePosition(10, 320, 180)).toEqual({
      left: 0,
      anchorX: 10,
    });
    expect(computeBubblePosition(310, 320, 180)).toEqual({
      left: 140,
      anchorX: 310,
    });
  });

  it("clamps left to 0 when bubbleWidth exceeds plotWidth", () => {
    expect(computeBubblePosition(150, 120, 200)).toEqual({
      left: 0,
      anchorX: 150,
    });
  });
});

describe("computeProjectionChartGeometry", () => {
  it("returns safe empty geometry for empty points or zero plotWidth", () => {
    const empty = computeProjectionChartGeometry({
      points: [],
      plotWidth: 320,
      bleed: MOBILE_PLOT_BLEED,
      formatTickLabel: defaultFormatTick,
    });
    expect(empty.svgWidth).toBe(320 + MOBILE_PLOT_BLEED * 2);
    expect(empty.primaryCoords).toEqual([]);
    expect(empty.primaryLinePath).toBe("");
    expect(empty.primaryAreaPath).toBe("");
    expect(empty.yTicks).toEqual([]);
    expect(empty.xLabels).toEqual([]);
    expect(empty.pulseBars).toEqual([]);
    expect(empty.minValue).toBe(0);
    expect(empty.maxValue).toBe(0);

    const zeroWidth = computeProjectionChartGeometry({
      points: [makePoint({ index: 0 })],
      plotWidth: 0,
      bleed: 0,
      formatTickLabel: defaultFormatTick,
    });
    expect(zeroWidth.primaryLinePath).toBe("");
    expect(zeroWidth.yTicks).toEqual([]);
  });

  it("computes 1:1 svgWidth on mobile (bleed=16) and desktop (bleed=0) with horizontal overscan and closed area path", () => {
    const points = [
      makePoint({ index: 0, primaryValue: 1000, comparisonValue: 1000 }),
      makePoint({ index: 1, primaryValue: 1200, comparisonValue: 1050 }),
      makePoint({ index: 2, primaryValue: 1500, comparisonValue: 1100 }),
    ];

    const mobile = computeProjectionChartGeometry({
      points,
      plotWidth: 360,
      bleed: MOBILE_PLOT_BLEED,
      formatTickLabel: defaultFormatTick,
    });
    expect(mobile.svgWidth).toBe(360 + MOBILE_PLOT_BLEED * 2);
    expect(mobile.primaryCoords[0].x).toBe(
      MOBILE_PLOT_BLEED + PLOT_POINT_INSET,
    );
    expect(mobile.primaryCoords[2].x).toBe(
      MOBILE_PLOT_BLEED + 360 - PLOT_POINT_INSET,
    );
    expect(mobile.primaryLinePath.startsWith("M 0 ")).toBe(true);
    expect(mobile.primaryLinePath.endsWith(` H ${mobile.svgWidth}`)).toBe(true);
    expect(mobile.primaryLinePath.match(/M/g)).toHaveLength(1);
    expect(mobile.primaryAreaPath).toBe(
      `${mobile.primaryLinePath} V ${PLOT_HEIGHT} H 0 Z`,
    );

    const desktop = computeProjectionChartGeometry({
      points,
      plotWidth: 640,
      bleed: 0,
      formatTickLabel: defaultFormatTick,
    });
    expect(desktop.svgWidth).toBe(640);
    expect(desktop.primaryCoords[0].x).toBe(PLOT_POINT_INSET);
    expect(desktop.primaryCoords[2].x).toBe(640 - PLOT_POINT_INSET);
    expect(desktop.comparisonLinePath.startsWith("M 0 ")).toBe(true);
    expect(desktop.comparisonLinePath.endsWith(" H 640")).toBe(true);
  });

  it("handles zero-span fallback for all-zero and flat positive series", () => {
    const allZero = computeProjectionChartGeometry({
      points: [
        makePoint({ index: 0, primaryValue: 0, comparisonValue: 0 }),
        makePoint({ index: 1, primaryValue: 0, comparisonValue: 0 }),
      ],
      plotWidth: 400,
      bleed: 0,
      formatTickLabel: defaultFormatTick,
    });
    expect(allZero.minValue).toBe(0);
    expect(allZero.maxValue).toBe(100);

    const flatPositive = computeProjectionChartGeometry({
      points: [
        makePoint({ index: 0, primaryValue: 5000, comparisonValue: 5000 }),
        makePoint({ index: 1, primaryValue: 5000, comparisonValue: 5000 }),
      ],
      plotWidth: 400,
      bleed: 0,
      formatTickLabel: defaultFormatTick,
    });
    expect(flatPositive.minValue).toBe(0);
    expect(flatPositive.maxValue).toBe(6000);
  });

  it("escalates tick label precision when 0 decimals produce duplicate labels", () => {
    const seenDigits: number[] = [];
    const compactFormatter = (value: number, digits: number): string => {
      seenDigits.push(digits);
      return `${(value / 1_000_000).toFixed(digits)}M`;
    };

    const narrowRange = computeProjectionChartGeometry({
      points: [
        makePoint({
          index: 0,
          primaryValue: 1_000_000,
          comparisonValue: 1_000_000,
        }),
        makePoint({
          index: 1,
          primaryValue: 1_080_000,
          comparisonValue: 1_020_000,
        }),
      ],
      plotWidth: 400,
      bleed: 0,
      formatTickLabel: compactFormatter,
    });

    expect(narrowRange.yTicks).toHaveLength(PLOT_Y_TICK_FRACTIONS.length);
    const labels = narrowRange.yTicks.map((tick) => tick.label);
    expect(new Set(labels).size).toBe(PLOT_Y_TICK_FRACTIONS.length);
    expect(seenDigits).toContain(0);
    expect(seenDigits).toContain(2);
  });

  it("thins intermediate X labels below 540px while preserving first and last, and thins odd Y ticks below 320px", () => {
    const points = [0, 1, 2, 3, 4, 5].map((index) => makePoint({ index }));

    const narrow = computeProjectionChartGeometry({
      points,
      plotWidth: PLOT_Y_TICK_THINNING_WIDTH - 20,
      bleed: 0,
      formatTickLabel: defaultFormatTick,
    });
    expect(narrow.yTicks.map((tick) => tick.hiddenOnNarrow)).toEqual([
      false,
      true,
      false,
      true,
      false,
    ]);
    expect(narrow.xLabels[0].isFirst).toBe(true);
    expect(narrow.xLabels[0].hiddenOnCompact).toBe(false);
    expect(narrow.xLabels[5].isLast).toBe(true);
    expect(narrow.xLabels[5].hiddenOnCompact).toBe(false);
    expect(narrow.xLabels.map((label) => label.hiddenOnCompact)).toEqual([
      false,
      true,
      false,
      true,
      false,
      false,
    ]);

    const wide = computeProjectionChartGeometry({
      points,
      plotWidth: PLOT_X_LABEL_THINNING_WIDTH,
      bleed: 0,
      formatTickLabel: defaultFormatTick,
    });
    expect(wide.yTicks.every((tick) => !tick.hiddenOnNarrow)).toBe(true);
    expect(wide.xLabels.every((label) => !label.hiddenOnCompact)).toBe(true);
  });

  it("centers a single point safely without NaN or Infinity", () => {
    const single = computeProjectionChartGeometry({
      points: [
        makePoint({ index: 0, primaryValue: 2500, comparisonValue: 2000 }),
      ],
      plotWidth: 300,
      bleed: MOBILE_PLOT_BLEED,
      formatTickLabel: defaultFormatTick,
    });

    expect(single.primaryCoords).toHaveLength(1);
    expect(single.primaryCoords[0].x).toBe(MOBILE_PLOT_BLEED + 150);
    expect(Number.isFinite(single.primaryCoords[0].y)).toBe(true);
    expect(single.primaryLinePath).toBe(
      `M 0 ${single.primaryCoords[0].y} H ${single.svgWidth}`,
    );
    expect(single.primaryAreaPath).toBe(
      `${single.primaryLinePath} V ${PLOT_HEIGHT} H 0 Z`,
    );
    expect(single.xLabels[0]).toMatchObject({
      x: 150,
      isFirst: true,
      isLast: true,
      hiddenOnCompact: false,
    });
    expect(xToChartIndex(150, 300, PLOT_POINT_INSET, 1)).toBe(0);

    const desktopSingle = computeProjectionChartGeometry({
      points: [
        makePoint({ index: 0, primaryValue: 2500, comparisonValue: 2000 }),
      ],
      plotWidth: 640,
      bleed: 0,
      formatTickLabel: defaultFormatTick,
    });
    expect(desktopSingle.svgWidth).toBe(640);
    expect(desktopSingle.primaryCoords[0].x).toBe(320);
    expect(desktopSingle.primaryLinePath).toBe(
      `M 0 ${desktopSingle.primaryCoords[0].y} H 640`,
    );
  });

  it("sanitizes non-finite primary and comparison values without emitting NaN in paths", () => {
    const geometry = computeProjectionChartGeometry({
      points: [
        makePoint({ index: 0, primaryValue: 1000, comparisonValue: 900 }),
        makePoint({
          index: 1,
          primaryValue: Number.NaN,
          comparisonValue: Number.POSITIVE_INFINITY,
        }),
        makePoint({ index: 2, primaryValue: 2000, comparisonValue: 1500 }),
      ],
      plotWidth: 400,
      bleed: 0,
      formatTickLabel: defaultFormatTick,
    });

    for (const coord of [
      ...geometry.primaryCoords,
      ...geometry.comparisonCoords,
    ]) {
      expect(Number.isFinite(coord.x)).toBe(true);
      expect(Number.isFinite(coord.y)).toBe(true);
    }
    expect(geometry.primaryLinePath).not.toContain("NaN");
    expect(geometry.comparisonLinePath).not.toContain("NaN");
    expect(geometry.primaryAreaPath).not.toContain("NaN");
  });

  it("computes pulse bar heights, minimum baseline height, and pulseKind highlighting", () => {
    const points = [
      makePoint({ index: 0, pulse: 0, pulseKind: "none" }),
      makePoint({ index: 1, pulse: PULSE_NONE, pulseKind: "none" }),
      makePoint({ index: 2, pulse: PULSE_PLANNED, pulseKind: "planned" }),
      makePoint({ index: 3, pulse: PULSE_URGENT, pulseKind: "urgent" }),
    ];

    const geometry = computeProjectionChartGeometry({
      points,
      plotWidth: 400,
      bleed: 0,
      formatTickLabel: defaultFormatTick,
    });

    expect(geometry.pulseBars).toHaveLength(4);
    for (const bar of geometry.pulseBars) {
      expect(bar.width).toBe(PLOT_PULSE_BAR_WIDTH);
      expect(bar.height).toBeGreaterThanOrEqual(PLOT_PULSE_MIN_HEIGHT);
    }
    expect(geometry.pulseBars.map((bar) => bar.highlighted)).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });
});
