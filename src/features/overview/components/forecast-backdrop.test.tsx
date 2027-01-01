import { createWindowSize } from "@/../tests/mocks/window-dimensions";
import { ForecastBackdrop } from "@/features/overview/components/forecast-backdrop";
import { render, screen } from "@testing-library/react-native";

let mockWindowDimensions = createWindowSize({ width: 390 });

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/window-dimensions")>(
      "@/../tests/mocks/window-dimensions",
    )
    .createWindowDimensionsMock(() => mockWindowDimensions),
);

let mockThemeColors: readonly string[] = [
  "#101010",
  "#2a1d14",
  "#4d2f18",
  "#09090b",
];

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

describe("ForecastBackdrop", () => {
  beforeEach(() => {
    mockWindowDimensions = createWindowSize({ width: 390 });
    mockThemeColors = ["#101010", "#2a1d14", "#4d2f18", "#09090b"];
  });

  it("renders decorative hidden mobile SVG without edge mask, with wired gradients and resolved stop colors", async () => {
    await render(<ForecastBackdrop />);

    const wrapper = screen.getByTestId("forecast-backdrop", {
      includeHiddenElements: true,
    });
    expect(wrapper.props.pointerEvents).toBe("none");
    expect(wrapper.props.importantForAccessibility).toBe("no-hide-descendants");
    expect(wrapper.props.accessibilityElementsHidden).toBe(true);
    expect(wrapper.props["aria-hidden"]).toBe(true);

    const svg = screen.getByTestId("forecast-backdrop-svg", {
      includeHiddenElements: true,
    });
    expect(svg.props.viewBox).toBe("0 0 640 1000");
    expect(svg.props.preserveAspectRatio).toBe("none");

    const linearGradients = screen.getAllByTestId("svg-LinearGradient", {
      includeHiddenElements: true,
    });
    expect(linearGradients).toHaveLength(2);

    const radialGradient = screen.getByTestId("svg-RadialGradient", {
      includeHiddenElements: true,
    });
    expect(radialGradient.props.cx).toBe(467);
    expect(radialGradient.props.cy).toBe(800);
    expect(radialGradient.props.fx).toBe(467);
    expect(radialGradient.props.fy).toBe(800);
    expect(radialGradient.props.r).toBe(670);

    const stops = screen.getAllByTestId("svg-Stop", {
      includeHiddenElements: true,
    });
    expect(stops).toHaveLength(7);
    for (const stop of stops) {
      expect(stop.props.offset).toMatch(/^\d+%$/);
    }
    expect(stops.map((stop) => stop.props.stopColor)).toEqual([
      "#101010",
      "#101010",
      "#4d2f18",
      "#2a1d14",
      "#2a1d14",
      "#09090b",
      "#09090b",
    ]);

    expect(
      screen.queryByTestId("svg-Mask", { includeHiddenElements: true }),
    ).toBeNull();

    const layers = screen.getByTestId("forecast-backdrop-layers", {
      includeHiddenElements: true,
    });
    expect(layers.props.mask).toBeUndefined();

    const rects = screen.getAllByTestId("svg-Rect", {
      includeHiddenElements: true,
    });
    expect(rects).toHaveLength(3);
    expect(rects.map((rect) => rect.props.fill)).toEqual([
      `url(#${String(linearGradients[0]?.props.id)})`,
      `url(#${String(radialGradient.props.id)})`,
      `url(#${String(linearGradients[1]?.props.id)})`,
    ]);
  });

  it("applies horizontal 12% edge-fade SVG mask on desktop viewports", async () => {
    mockWindowDimensions = createWindowSize({ width: 1280, height: 800 });

    await render(<ForecastBackdrop />);

    const mask = screen.getByTestId("svg-Mask", {
      includeHiddenElements: true,
    });
    expect(mask.props.maskUnits).toBe("userSpaceOnUse");
    expect(mask.props.width).toBe(640);
    expect(mask.props.height).toBe(1000);

    const layers = screen.getByTestId("forecast-backdrop-layers", {
      includeHiddenElements: true,
    });
    expect(layers.props.mask).toBe(`url(#${String(mask.props.id)})`);

    const linearGradients = screen.getAllByTestId("svg-LinearGradient", {
      includeHiddenElements: true,
    });
    expect(linearGradients).toHaveLength(3);
    const maskGradient = linearGradients[2];

    const rects = screen.getAllByTestId("svg-Rect", {
      includeHiddenElements: true,
    });
    expect(rects[0]?.props.fill).toBe(
      `url(#${String(maskGradient?.props.id)})`,
    );

    const stops = screen.getAllByTestId("svg-Stop", {
      includeHiddenElements: true,
    });
    expect(stops).toHaveLength(11);
    const maskStops = stops.slice(7);
    expect(maskStops.map((stop) => stop.props.offset)).toEqual([
      "0%",
      "12%",
      "88%",
      "100%",
    ]);
    expect(maskStops.map((stop) => stop.props.stopColor)).toEqual([
      "#000000",
      "#ffffff",
      "#ffffff",
      "#000000",
    ]);
  });

  it("returns null when theme colors are empty or incomplete", async () => {
    mockThemeColors = ["", "", "", ""];
    const { rerender } = await render(<ForecastBackdrop />);

    expect(
      screen.queryByTestId("forecast-backdrop", {
        includeHiddenElements: true,
      }),
    ).toBeNull();

    mockThemeColors = ["#101010", "#2a1d14", "", "#09090b"];
    await rerender(<ForecastBackdrop />);

    expect(
      screen.queryByTestId("forecast-backdrop", {
        includeHiddenElements: true,
      }),
    ).toBeNull();
  });
});
