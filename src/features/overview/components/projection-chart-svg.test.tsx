import { ProjectionChartSvg } from "@/features/overview/components/projection-chart-svg";
import type {
  ProjectionChartGeometry,
  ProjectionChartPoint,
} from "@/features/overview/models/overview";
import { computeProjectionChartGeometry } from "@/features/overview/utils/chart-geometry";
import { render, screen } from "@testing-library/react-native";

const DEFAULT_THEME_COLORS: readonly string[] = [
  "#c67a3f",
  "#8b4f24",
  "#2c1c12",
  "#09090b",
  "#e09b5c",
  "#fafafa",
  "#a1a1aa",
  "#27272a",
  "#f59e0b",
];

let mockThemeColors: readonly string[] = DEFAULT_THEME_COLORS;

jest.mock("react-native-svg", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/react-native-svg")>(
      "@/../tests/mocks/react-native-svg",
    )
    .createReactNativeSvgMock(),
);

jest.mock("@/hooks/use-theme-color", () => ({
  useThemeColor: () => mockThemeColors,
}));

const createPoints = (): readonly ProjectionChartPoint[] => [
  {
    index: 0,
    monthIndex: 0,
    monthKey: "2026-01",
    primaryValue: 100_000,
    comparisonValue: 100_000,
    earnedInterest: 0,
    pulse: 0.32,
    pulseKind: "none",
    maturityEvents: [],
  },
  {
    index: 1,
    monthIndex: 1,
    monthKey: "2026-02",
    primaryValue: 105_000,
    comparisonValue: 102_000,
    earnedInterest: 3_000,
    pulse: 0.78,
    pulseKind: "planned",
    maturityEvents: [],
  },
  {
    index: 2,
    monthIndex: 2,
    monthKey: "2026-03",
    primaryValue: 112_000,
    comparisonValue: 104_000,
    earnedInterest: 8_000,
    pulse: 0.9,
    pulseKind: "urgent",
    maturityEvents: [],
  },
];

const createGeometry = (plotWidth = 600, bleed = 16): ProjectionChartGeometry =>
  computeProjectionChartGeometry({
    points: createPoints(),
    plotWidth,
    bleed,
    formatTickLabel: (value, digits) => value.toFixed(digits),
  });

describe("ProjectionChartSvg", () => {
  beforeEach(() => {
    mockThemeColors = DEFAULT_THEME_COLORS;
  });

  it("renders 1:1 viewBox, gradients, curves, event-only pulses, and mobile layout without desktop masks", async () => {
    const geometry = createGeometry(358, 16);

    await render(
      <ProjectionChartSvg
        geometry={geometry}
        metric="capital"
        isDesktop={false}
      />,
    );

    const svg = screen.getByTestId("projection-chart-svg");
    expect(svg.props.width).toBe(geometry.svgWidth);
    expect(svg.props.height).toBe(geometry.plotHeight);
    expect(svg.props.viewBox).toBe(
      `0 0 ${geometry.svgWidth} ${geometry.plotHeight}`,
    );
    expect(svg.props.accessible).toBeUndefined();

    const linearGradients = screen.getAllByTestId("svg-LinearGradient");
    expect(linearGradients).toHaveLength(2);
    const [areaGradient, lineGradient] = linearGradients;
    expect(lineGradient.props.gradientUnits).toBe("userSpaceOnUse");
    expect(lineGradient.props.x1).toBe(geometry.bleed);
    expect(lineGradient.props.x2).toBe(geometry.bleed + geometry.plotWidth);

    const stops = screen.getAllByTestId("svg-Stop");
    expect(stops).toHaveLength(7);
    for (const stop of stops) {
      expect(stop.props.offset).toMatch(/^\d+%$/);
      expect(typeof stop.props.stopOpacity).toBe("number");
    }

    expect(screen.queryByTestId("svg-Mask")).toBeNull();

    const area = screen.getByTestId("projection-chart-area");
    expect(area.props.d).toBe(geometry.primaryAreaPath);
    expect(area.props.fill).toBe(`url(#${String(areaGradient.props.id)})`);
    expect(area.props.opacity).toBe(1);
    expect(area.props.mask).toBeUndefined();

    const curves = screen.getByTestId("projection-chart-curves");
    expect(curves.props.mask).toBeUndefined();

    const gridLines = screen.getAllByTestId("svg-Line");
    expect(gridLines).toHaveLength(geometry.yTicks.length);
    for (const gridLine of gridLines) {
      expect(gridLine.props.stroke).toBe(DEFAULT_THEME_COLORS[7]);
      expect(gridLine.props.strokeWidth).toBe(0.7);
    }

    const comparisonLine = screen.getByTestId(
      "projection-chart-comparison-line",
    );
    expect(comparisonLine.props.d).toBe(geometry.comparisonLinePath);
    expect(comparisonLine.props.stroke).toBe(DEFAULT_THEME_COLORS[6]);
    expect(comparisonLine.props.strokeOpacity).toBe(0.85);
    expect(comparisonLine.props.strokeDasharray).toBe("4 4");

    const primaryLine = screen.getByTestId("projection-chart-primary-line");
    expect(primaryLine.props.d).toBe(geometry.primaryLinePath);
    expect(primaryLine.props.stroke).toBe(
      `url(#${String(lineGradient.props.id)})`,
    );
    expect(primaryLine.props.strokeWidth).toBe(2.25);

    // only maturity-event points (indices 1 and 2) render pulse bars; non-event index 0 is omitted
    const pulseGroup = screen.getByTestId("projection-chart-pulses");
    expect(pulseGroup.props.mask).toBeUndefined();
    const rects = screen.getAllByTestId("svg-Rect");
    expect(rects).toHaveLength(2);
    expect(rects.map((rect) => rect.props.fill)).toEqual([
      DEFAULT_THEME_COLORS[8],
      DEFAULT_THEME_COLORS[8],
    ]);
  });

  it("reduces area opacity to 0.42 in monthly mode", async () => {
    const geometry = createGeometry(358, 16);

    await render(
      <ProjectionChartSvg
        geometry={geometry}
        metric="monthly"
        isDesktop={false}
      />,
    );

    expect(screen.getByTestId("projection-chart-area").props.opacity).toBe(
      0.42,
    );
  });

  it("applies desktop area (12%) and plot (12px/36px) masks while keeping pulse bars unmasked", async () => {
    const geometry = createGeometry(600, 0);

    await render(
      <ProjectionChartSvg geometry={geometry} metric="capital" isDesktop />,
    );

    const masks = screen.getAllByTestId("svg-Mask");
    expect(masks).toHaveLength(2);
    const [areaMask, plotMask] = masks;
    expect(areaMask.props.maskUnits).toBe("userSpaceOnUse");
    expect(areaMask.props.width).toBe(600);
    expect(plotMask.props.maskUnits).toBe("userSpaceOnUse");
    expect(plotMask.props.width).toBe(600);

    expect(screen.getByTestId("projection-chart-area").props.mask).toBe(
      `url(#${String(areaMask.props.id)})`,
    );
    expect(screen.getByTestId("projection-chart-curves").props.mask).toBe(
      `url(#${String(plotMask.props.id)})`,
    );
    expect(
      screen.getByTestId("projection-chart-pulses").props.mask,
    ).toBeUndefined();

    const stops = screen.getAllByTestId("svg-Stop");
    for (const stop of stops) {
      expect(stop.props.offset).toMatch(/^\d+%$/);
      expect(typeof stop.props.stopOpacity).toBe("number");
    }

    // 7 base stops + 4 area mask stops + 6 plot mask stops = 17
    expect(stops).toHaveLength(17);
    const areaMaskStops = stops.slice(7, 11);
    expect(areaMaskStops.map((stop) => stop.props.offset)).toEqual([
      "0%",
      "12%",
      "88%",
      "100%",
    ]);
    expect(areaMaskStops.map((stop) => stop.props.stopColor)).toEqual([
      "#000000",
      "#ffffff",
      "#ffffff",
      "#000000",
    ]);

    // 12 / 600 = 2%, 36 / 600 = 6%
    const plotMaskStops = stops.slice(11, 17);
    expect(plotMaskStops.map((stop) => stop.props.offset)).toEqual([
      "0%",
      "2%",
      "6%",
      "94%",
      "98%",
      "100%",
    ]);
    expect(plotMaskStops.map((stop) => stop.props.stopColor)).toEqual([
      "#000000",
      "#999999",
      "#ffffff",
      "#ffffff",
      "#999999",
      "#000000",
    ]);
  });

  it("returns null when theme colors are incomplete or geometry has empty paths or width", async () => {
    const geometry = createGeometry(400, 0);
    mockThemeColors = DEFAULT_THEME_COLORS.map((color, index) =>
      index === 4 ? "" : color,
    );

    const { rerender } = await render(
      <ProjectionChartSvg
        geometry={geometry}
        metric="capital"
        isDesktop={false}
      />,
    );
    expect(screen.queryByTestId("projection-chart-svg")).toBeNull();

    mockThemeColors = DEFAULT_THEME_COLORS;
    const emptyGeometry = computeProjectionChartGeometry({
      points: [],
      plotWidth: 400,
      bleed: 0,
      formatTickLabel: (value) => String(value),
    });

    await rerender(
      <ProjectionChartSvg
        geometry={emptyGeometry}
        metric="capital"
        isDesktop={false}
      />,
    );
    expect(screen.queryByTestId("projection-chart-svg")).toBeNull();

    await rerender(
      <ProjectionChartSvg
        geometry={{ ...geometry, svgWidth: 0 }}
        metric="capital"
        isDesktop={false}
      />,
    );
    expect(screen.queryByTestId("projection-chart-svg")).toBeNull();
  });
});
