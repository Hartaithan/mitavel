import { createWindowSize } from "@/../tests/mocks/window-dimensions";
import type { MaturityEventRow } from "@/database/models/repository";
import { ProjectionChart } from "@/features/overview/components/projection-chart";
import { PLOT_SCALE_TICK_SHIFT } from "@/features/overview/constants/horizons";
import type { ProjectionChartPoint } from "@/features/overview/models/overview";
import { formatMonthKeyLabel } from "@/features/overview/utils/overview-format";
import { getI18n } from "@/i18n/i18n";
import { useSettingsStore } from "@/store/settings";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as React from "react";

let mockWindowDimensions = createWindowSize({ width: 390 });

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/window-dimensions")>(
      "@/../tests/mocks/window-dimensions",
    )
    .createWindowDimensionsMock(() => mockWindowDimensions),
);

jest.mock("@rn-primitives/slot", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/rn-primitives")>(
      "@/../tests/mocks/rn-primitives",
    )
    .createSlotMock(),
);

jest.mock("uniwind", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/uniwind")>(
      "@/../tests/mocks/uniwind",
    )
    .createUniwindMock(),
);

jest.mock("react-native-svg", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/react-native-svg")>(
      "@/../tests/mocks/react-native-svg",
    )
    .createReactNativeSvgMock(),
);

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
  "#52525b",
];

jest.mock("@/hooks/use-theme-color", () => ({
  useThemeColor: () => DEFAULT_THEME_COLORS,
}));

interface MockGestureDetectorProps {
  readonly children?: React.ReactNode;
}

jest.mock("react-native-gesture-handler", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    usePanGesture: () => ({ kind: "pan" }),
    useTapGesture: () => ({ kind: "tap" }),
    useCompetingGestures: () => ({ kind: "competing" }),
    GestureDetector: ({ children }: MockGestureDetectorProps) => (
      <rn.View testID="gesture-detector">{children}</rn.View>
    ),
  };
});

const createMaturityEvent = (
  overrides: Partial<MaturityEventRow> = {},
): MaturityEventRow => ({
  id: 1,
  instrumentId: "dep-1",
  instrumentName: "Bank B Deposit",
  currency: "RUB",
  date: "2026-03-15",
  monthIndex: 2,
  actionKind: "withdraw",
  principalNative: 500_000,
  principalDisplay: 500_000,
  monthlyIncomeDeltaNative: -6_500,
  monthlyIncomeDeltaDisplay: -6_500,
  targetInstrumentId: null,
  ...overrides,
});

const formatTestMonthKey = (idx: number): string => {
  const year = 2026 + Math.floor(idx / 12);
  const month = String((idx % 12) + 1).padStart(2, "0");
  return `${year}-${month}`;
};

const createCapitalPoints = (count = 5): readonly ProjectionChartPoint[] =>
  Array.from({ length: count }, (_, idx) => {
    const maturityEvents: readonly MaturityEventRow[] =
      idx === 2
        ? [createMaturityEvent()]
        : idx === 3
          ? [
              createMaturityEvent({
                instrumentId: "dep-2",
                instrumentName: "Bank C Term",
                actionKind: "rollover",
                monthIndex: 3,
              }),
              createMaturityEvent({
                instrumentId: "dep-3",
                instrumentName: "Bank F USD Deposit",
                actionKind: "transfer",
                monthIndex: 3,
              }),
            ]
          : [];

    return {
      index: idx,
      monthIndex: idx,
      monthKey: formatTestMonthKey(idx),
      primaryValue: 1_000_000 + idx * 50_000,
      comparisonValue: 1_000_000 + idx * 20_000,
      earnedInterest: idx * 30_000,
      pulse: maturityEvents.length > 0 ? 0.9 : 0.32,
      pulseKind: maturityEvents.length > 0 ? "urgent" : "none",
      maturityEvents,
    };
  });

const createMonthlyPoints = (count = 4): readonly ProjectionChartPoint[] =>
  Array.from({ length: count }, (_, idx) => ({
    index: idx,
    monthIndex: idx + 1,
    monthKey: formatTestMonthKey(idx),
    primaryValue: 14_000 + idx * 1_500,
    comparisonValue: 10_000 + idx * 2_500,
    earnedInterest: 14_000 + idx * 1_500,
    pulse: 0.32,
    pulseKind: "none",
    maturityEvents: [],
  }));

const stepScrubber = async (
  direction: "increment" | "decrement",
  steps = 1,
): Promise<void> => {
  for (let i = 0; i < steps; i += 1) {
    await fireEvent(
      screen.getByTestId("projection-chart-scrubber"),
      "accessibilityAction",
      { nativeEvent: { actionName: direction } },
    );
  }
};

describe("ProjectionChart", () => {
  beforeEach(() => {
    mockWindowDimensions = createWindowSize({ width: 390 });
    useSettingsStore.getState().setLocale("en");
  });

  afterEach(async () => {
    await act(() => {
      useSettingsStore.getState().setLocale("en");
    });
  });

  it("returns null when points array is empty", async () => {
    await render(
      <ProjectionChart
        points={[]}
        displayCurrency="RUB"
        horizonMonths={18}
        metric="capital"
        monthlyBasis="accrued"
        onMetricChange={jest.fn()}
        onMonthlyBasisChange={jest.fn()}
        onHorizonChange={jest.fn()}
      />,
    );

    expect(screen.queryByTestId("projection-chart-plot")).toBeNull();
  });

  it("renders Capital mode default with last point active, legend visible, and left Y-tick shifting at index 0", async () => {
    const en = getI18n("en");
    const points = createCapitalPoints(5);

    await render(
      <ProjectionChart
        points={points}
        displayCurrency="RUB"
        horizonMonths={18}
        metric="capital"
        monthlyBasis="accrued"
        onMetricChange={jest.fn()}
        onMonthlyBasisChange={jest.fn()}
        onHorizonChange={jest.fn()}
      />,
    );

    expect(screen.getByText("Projection")).toBeTruthy();
    expect(screen.getByText("Total")).toBeTruthy();
    expect(screen.getByText("Invested")).toBeTruthy();
    expect(screen.queryByTestId("projection-basis-accrued")).toBeNull();
    expect(screen.queryByTestId("projection-basis-description")).toBeNull();

    const scrubber = screen.getByTestId("projection-chart-scrubber");
    expect(scrubber.props.accessibilityValue.now).toBe(4);
    expect(scrubber.props.accessibilityValue.max).toBe(4);

    const chartArt = screen.getByTestId("projection-chart-art");
    expect(chartArt.props.accessible).toBe(true);
    expect(chartArt.props.accessibilityRole).toBe("image");
    expect(chartArt.props.accessibilityLabel).toBe(
      en.t("overview.chart.chartAccessibilityLabel"),
    );

    const readout = screen.getByTestId("projection-chart-readout", {
      includeHiddenElements: true,
    });
    expect(String(readout.props.className)).toContain("flex-nowrap");
    expect(String(readout.props.className)).toContain("web:w-max");

    const expectedEndValue = en.formatters.formatCurrency(1_200_000, "RUB", {
      maximumFractionDigits: 0,
    });
    const readoutValue = screen.getByTestId("projection-chart-readout-value", {
      includeHiddenElements: true,
    });
    const readoutDate = screen.getByTestId("projection-chart-readout-date", {
      includeHiddenElements: true,
    });
    expect(readoutValue).toHaveTextContent(expectedEndValue);
    expect(String(readoutValue.props.className)).toContain("whitespace-nowrap");
    expect(readoutDate).toHaveTextContent(formatMonthKeyLabel(en, "2026-05"));
    expect(String(readoutDate.props.className)).toContain("whitespace-nowrap");

    const guideLeftBefore = screen.getByTestId("projection-chart-guide", {
      includeHiddenElements: true,
    }).props.style.left as number;
    const yTick0Before = screen.getByTestId("projection-chart-ytick-0", {
      includeHiddenElements: true,
    });
    expect(yTick0Before.props.style.left).toBe(0);
    expect(yTick0Before.props.style.right).toBeUndefined();

    // scrub back to index 0 -> guide moves left and left ticks shift inward by PLOT_SCALE_TICK_SHIFT
    await stepScrubber("decrement", 4);

    const guideLeftAfter = screen.getByTestId("projection-chart-guide", {
      includeHiddenElements: true,
    }).props.style.left as number;
    expect(guideLeftAfter).toBeLessThan(guideLeftBefore);

    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(0);
    const yTick0After = screen.getByTestId("projection-chart-ytick-0", {
      includeHiddenElements: true,
    });
    expect(yTick0After.props.style.left).toBe(PLOT_SCALE_TICK_SHIFT);
    expect(
      screen.getByTestId("projection-chart-point-detail"),
    ).toHaveTextContent("Starting portfolio", { exact: false });
  });

  it("renders Monthly mode with Accrued/Paid switch, description, and right Y-tick shifting", async () => {
    const onMonthlyBasisChange = jest.fn();
    const points = createMonthlyPoints(4);

    const { rerender } = await render(
      <ProjectionChart
        points={points}
        displayCurrency="RUB"
        horizonMonths={18}
        metric="monthly"
        monthlyBasis="accrued"
        onMetricChange={jest.fn()}
        onMonthlyBasisChange={onMonthlyBasisChange}
        onHorizonChange={jest.fn()}
      />,
    );

    expect(screen.getByTestId("projection-basis-accrued")).toBeTruthy();
    expect(screen.getByTestId("projection-basis-paid")).toBeTruthy();
    expect(
      screen.getByTestId("projection-basis-description"),
    ).toHaveTextContent("Accrued: smoothed monthly earned run-rate");

    // monthly ticks sit on right edge and start shifted at last point (index 3)
    const yTick0Initial = screen.getByTestId("projection-chart-ytick-0", {
      includeHiddenElements: true,
    });
    expect(yTick0Initial.props.style.right).toBe(PLOT_SCALE_TICK_SHIFT);
    expect(yTick0Initial.props.style.left).toBeUndefined();

    // scrub to index 0 -> right ticks unshift to 0
    await stepScrubber("decrement", 3);
    const yTick0Scrubbed = screen.getByTestId("projection-chart-ytick-0", {
      includeHiddenElements: true,
    });
    expect(yTick0Scrubbed.props.style.right).toBe(0);

    await fireEvent.press(screen.getByTestId("projection-basis-paid"));
    expect(onMonthlyBasisChange).toHaveBeenCalledWith("paid");

    await rerender(
      <ProjectionChart
        points={points}
        displayCurrency="RUB"
        horizonMonths={18}
        metric="monthly"
        monthlyBasis="paid"
        onMetricChange={jest.fn()}
        onMonthlyBasisChange={onMonthlyBasisChange}
        onHorizonChange={jest.fn()}
      />,
    );
    expect(
      screen.getByTestId("projection-basis-description"),
    ).toHaveTextContent("Paid: actual cash payouts (incl. maturity lump sums)");
  });

  it("handles horizon preset presses, custom horizon with no active preset, and scrub resets on horizon/metric changes", async () => {
    const onHorizonChange = jest.fn();
    const onMetricChange = jest.fn();
    const capitalPoints = createCapitalPoints(5);
    const shortCapitalPoints = createCapitalPoints(3);
    const monthlyPoints = createMonthlyPoints(4);

    const { rerender } = await render(
      <ProjectionChart
        points={capitalPoints}
        displayCurrency="RUB"
        horizonMonths={24}
        metric="capital"
        monthlyBasis="accrued"
        onMetricChange={onMetricChange}
        onMonthlyBasisChange={jest.fn()}
        onHorizonChange={onHorizonChange}
      />,
    );

    for (const months of [12, 18, 36, 60] as const) {
      const btn = screen.getByTestId(`projection-horizon-${months}`);
      expect(btn.props.accessibilityState).toEqual({ selected: false });
      expect(btn.props["aria-pressed"]).toBe(false);
      await fireEvent.press(btn);
    }
    expect(onHorizonChange.mock.calls).toEqual([[12], [18], [36], [60]]);

    // scrub to index 3, then shrink horizon to 12 with 3 points -> resets to last index (2) cleanly
    await stepScrubber("decrement", 1);
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(3);

    await rerender(
      <ProjectionChart
        points={shortCapitalPoints}
        displayCurrency="RUB"
        horizonMonths={12}
        metric="capital"
        monthlyBasis="accrued"
        onMetricChange={onMetricChange}
        onMonthlyBasisChange={jest.fn()}
        onHorizonChange={onHorizonChange}
      />,
    );
    expect(
      screen.getByTestId("projection-horizon-12").props.accessibilityState,
    ).toEqual({ selected: true });
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(2);

    // scrub to index 0, then switch Capital -> Monthly -> resets to new last index (3)
    await stepScrubber("decrement", 2);
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(0);

    await fireEvent.press(screen.getByTestId("projection-metric-monthly"));
    expect(onMetricChange).toHaveBeenCalledWith("monthly");

    await rerender(
      <ProjectionChart
        points={monthlyPoints}
        displayCurrency="RUB"
        horizonMonths={12}
        metric="monthly"
        monthlyBasis="accrued"
        onMetricChange={onMetricChange}
        onMonthlyBasisChange={jest.fn()}
        onHorizonChange={onHorizonChange}
      />,
    );
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(3);
  });

  it("updates readout, scrubber valueText, and point-detail when scrubbing across single and multiple maturity events", async () => {
    const en = getI18n("en");
    const points = createCapitalPoints(5);

    await render(
      <ProjectionChart
        points={points}
        displayCurrency="RUB"
        horizonMonths={18}
        metric="capital"
        monthlyBasis="accrued"
        onMetricChange={jest.fn()}
        onMonthlyBasisChange={jest.fn()}
        onHorizonChange={jest.fn()}
      />,
    );

    // step back from 4 -> 3 (2 maturity events: Bank C Term +1 more)
    await stepScrubber("decrement", 1);
    const expectedMarValue = en.formatters.formatCurrency(1_150_000, "RUB", {
      maximumFractionDigits: 0,
    });
    expect(
      screen.getByTestId("projection-chart-readout-value", {
        includeHiddenElements: true,
      }),
    ).toHaveTextContent(expectedMarValue);
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .text,
    ).toContain(expectedMarValue);
    expect(
      screen.getByTestId("projection-chart-point-detail"),
    ).toHaveTextContent("Bank C Term rolls over +1 more", { exact: false });

    // step back from 3 -> 2 (1 maturity event: Bank B Deposit matures to idle)
    await stepScrubber("decrement", 1);
    const expectedFebValue = en.formatters.formatCurrency(1_100_000, "RUB", {
      maximumFractionDigits: 0,
    });
    expect(
      screen.getByTestId("projection-chart-readout-value", {
        includeHiddenElements: true,
      }),
    ).toHaveTextContent(expectedFebValue);
    expect(
      screen.getByTestId("projection-chart-point-detail"),
    ).toHaveTextContent("Bank B Deposit matures to idle", { exact: false });
  });

  it("thins odd Y-ticks and compacts X-labels on narrow plot layout", async () => {
    const points = createCapitalPoints(13);

    await render(
      <ProjectionChart
        points={points}
        displayCurrency="RUB"
        horizonMonths={12}
        metric="capital"
        monthlyBasis="accrued"
        onMetricChange={jest.fn()}
        onMonthlyBasisChange={jest.fn()}
        onHorizonChange={jest.fn()}
      />,
    );

    await fireEvent(screen.getByTestId("projection-chart-plot"), "layout", {
      nativeEvent: { layout: { width: 300, height: 240 } },
    });

    // narrow plot (< 320px) hides odd Y-ticks 1 and 3
    expect(
      screen.getByTestId("projection-chart-ytick-0", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
    expect(
      screen.queryByTestId("projection-chart-ytick-1", {
        includeHiddenElements: true,
      }),
    ).toBeNull();
    expect(
      screen.getByTestId("projection-chart-ytick-2", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
    expect(
      screen.queryByTestId("projection-chart-ytick-3", {
        includeHiddenElements: true,
      }),
    ).toBeNull();
    expect(
      screen.getByTestId("projection-chart-ytick-4", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();

    // endpoints remain visible while crowded intermediate labels are pruned
    expect(
      screen.getByTestId("projection-chart-xlabel-0", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
    expect(
      screen.getByTestId("projection-chart-xlabel-12", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
    expect(
      screen.queryByTestId("projection-chart-xlabel-1", {
        includeHiddenElements: true,
      }),
    ).toBeNull();
  });

  it("renders a 1-point Monthly chart cleanly without NaN coordinates", async () => {
    const singlePoint = createMonthlyPoints(1);

    await render(
      <ProjectionChart
        points={singlePoint}
        displayCurrency="USD"
        horizonMonths={1}
        metric="monthly"
        monthlyBasis="accrued"
        onMetricChange={jest.fn()}
        onMonthlyBasisChange={jest.fn()}
        onHorizonChange={jest.fn()}
      />,
    );

    const marker = screen.getByTestId("projection-chart-marker", {
      includeHiddenElements: true,
    });
    expect(Number.isFinite(marker.props.style.left)).toBe(true);
    expect(Number.isFinite(marker.props.style.top)).toBe(true);

    const singleXLabel = screen.getByTestId("projection-chart-xlabel-0", {
      includeHiddenElements: true,
    });
    expect(Number.isFinite(singleXLabel.props.style.left)).toBe(true);

    const scrubber = screen.getByTestId("projection-chart-scrubber");
    expect(scrubber.props.accessibilityValue.min).toBe(0);
    expect(scrubber.props.accessibilityValue.max).toBe(0);
    expect(scrubber.props.accessibilityValue.now).toBe(0);
  });

  it("localizes headings, controls, legend, and point detail in ru", async () => {
    const ru = getI18n("ru");
    const points = createCapitalPoints(5);

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    await render(
      <ProjectionChart
        points={points}
        displayCurrency="RUB"
        horizonMonths={18}
        metric="capital"
        monthlyBasis="accrued"
        onMetricChange={jest.fn()}
        onMonthlyBasisChange={jest.fn()}
        onHorizonChange={jest.fn()}
      />,
    );

    expect(screen.getByText(ru.t("overview.chart.title"))).toBeTruthy();
    expect(screen.getByText(ru.t("overview.chart.metricCapital"))).toBeTruthy();
    expect(screen.getByText(ru.t("overview.chart.metricMonthly"))).toBeTruthy();
    expect(screen.getByText(ru.t("overview.chart.horizons.18"))).toBeTruthy();
    expect(screen.getByText(ru.t("overview.chart.legendTotal"))).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.chart.legendInvested")),
    ).toBeTruthy();
    expect(
      screen.getByTestId("projection-chart-point-detail"),
    ).toHaveTextContent(ru.t("overview.chart.pointDetailNoEvents"), {
      exact: false,
    });
  });
});
