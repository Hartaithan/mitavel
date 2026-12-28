import { createWindowSize } from "@/../tests/mocks/window-dimensions";
import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import { PortfolioSummaryStrip } from "@/features/portfolio/components/portfolio-summary-strip";
import type { PortfolioLifecycleCounts } from "@/features/portfolio/models/portfolio";
import { computeAllocationDashArray } from "@/features/portfolio/utils/portfolio-summary";
import { useSettingsStore } from "@/store/settings";
import { act, render, screen } from "@testing-library/react-native";

let mockWindowDimensions = createWindowSize();

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/window-dimensions")>(
      "@/../tests/mocks/window-dimensions",
    )
    .createWindowDimensionsMock(() => mockWindowDimensions),
);

jest.mock("react-native-svg", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/react-native-svg")>(
      "@/../tests/mocks/react-native-svg",
    )
    .createReactNativeSvgMock(),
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

jest.mock("@/hooks/use-theme-color", () => ({
  useThemeColor: (vars: readonly string[]) => vars.map(() => "#cc6622"),
}));

const COUNTS_MIXED: PortfolioLifecycleCounts = {
  active: 3,
  planned: 1,
  matured: 0,
};

const SUMMARY_50_50_RUB: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 180_000,
  monthlyPassiveIncome: 1_350,
  weightedNominalRate: 0.09,
  idleCapital: 0,
  perCurrencyRates: [
    {
      currency: "RUB",
      weightedRate: 0.14,
      totalBalanceNative: 90_000,
      activeCapitalShare: 0.5,
    },
    {
      currency: "USD",
      weightedRate: 0.04,
      totalBalanceNative: 1_000,
      activeCapitalShare: 0.5,
    },
  ],
};

const SUMMARY_60_40_USD: PortfolioSummaryReadModel = {
  displayCurrency: "USD",
  totalActiveCapital: 2_500,
  monthlyPassiveIncome: 20,
  weightedNominalRate: 0.1,
  idleCapital: 500,
  perCurrencyRates: [
    {
      currency: "USD",
      weightedRate: 0.04,
      totalBalanceNative: 1_000,
      activeCapitalShare: 0.4,
    },
    {
      currency: "RUB",
      weightedRate: 0.14,
      totalBalanceNative: 90_000,
      activeCapitalShare: 0.6,
    },
  ],
};

const SUMMARY_SINGLE: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 500_000,
  monthlyPassiveIncome: 6_250,
  weightedNominalRate: 0.15,
  idleCapital: 0,
  perCurrencyRates: [
    {
      currency: "RUB",
      weightedRate: 0.15,
      totalBalanceNative: 500_000,
      activeCapitalShare: 1,
    },
  ],
};

const SUMMARY_ZERO: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 0,
  monthlyPassiveIncome: 0,
  weightedNominalRate: 0,
  idleCapital: 0,
  perCurrencyRates: [],
};

describe("PortfolioSummaryStrip", () => {
  afterEach(async () => {
    await act(() => {
      useSettingsStore.getState().setLocale("en");
    });
  });

  it("renders localized shares, native balances, ring geometry and hidden decorative SVG", async () => {
    await render(
      <PortfolioSummaryStrip
        summary={SUMMARY_50_50_RUB}
        counts={COUNTS_MIXED}
      />,
    );

    expect(screen.getByTestId("allocation-block")).toBeTruthy();
    const ring = screen.getByTestId("allocation-ring", {
      includeHiddenElements: true,
    });
    expect(ring.props.accessibilityElementsHidden).toBe(true);
    expect(ring.props.importantForAccessibility).toBe("no-hide-descendants");

    const arc = screen.getByTestId("allocation-ring-primary-arc", {
      includeHiddenElements: true,
    });
    expect(arc.props.strokeDasharray).toBe(computeAllocationDashArray(0.5));

    expect(screen.getByText("180,000 RUB")).toBeTruthy();
    expect(screen.getByTestId("allocation-legend-RUB")).toBeTruthy();
    expect(screen.getByTestId("allocation-legend-USD")).toBeTruthy();
    expect(screen.getByText("₽90,000")).toBeTruthy();
    expect(screen.getByText("$1,000")).toBeTruthy();
    expect(screen.getAllByText("50.0%")).toHaveLength(2);
    expect(screen.getByText("100% deployed")).toBeTruthy();

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    expect(screen.getAllByText("50,0%")).toHaveLength(2);
    expect(screen.getByText("Все размещено")).toBeTruthy();
  });

  it("keeps primary arc aligned with first currency and preserves native units on FX and display switch", async () => {
    await render(
      <PortfolioSummaryStrip
        summary={SUMMARY_60_40_USD}
        counts={COUNTS_MIXED}
      />,
    );

    const arc = screen.getByTestId("allocation-ring-primary-arc", {
      includeHiddenElements: true,
    });
    expect(arc.props.strokeDasharray).toBe(computeAllocationDashArray(0.4));
    expect(
      screen.getByTestId("allocation-dot-USD", { includeHiddenElements: true })
        .props.className,
    ).toContain("bg-primary");
    expect(
      screen.getByTestId("allocation-dot-RUB", { includeHiddenElements: true })
        .props.className,
    ).toContain("bg-chart-bar-muted-start");

    expect(screen.getByText("$1,000")).toBeTruthy();
    expect(screen.getByText("₽90,000")).toBeTruthy();
    expect(screen.getByText("40.0%")).toBeTruthy();
    expect(screen.getByText("60.0%")).toBeTruthy();
    expect(screen.getByText("Needs allocation")).toBeTruthy();
  });

  it("fills the ring for single-currency active capital", async () => {
    await render(
      <PortfolioSummaryStrip
        summary={SUMMARY_SINGLE}
        counts={{ active: 2, planned: 0, matured: 0 }}
      />,
    );

    const arc = screen.getByTestId("allocation-ring-primary-arc", {
      includeHiddenElements: true,
    });
    expect(arc.props.strokeDasharray).toBe(computeAllocationDashArray(1));
    expect(screen.getByText("100.0%")).toBeTruthy();
    expect(screen.queryByText("USD")).toBeNull();
  });

  it("omits allocation graphic and deployed copy when active capital is zero", async () => {
    await render(
      <PortfolioSummaryStrip
        summary={SUMMARY_ZERO}
        counts={{ active: 0, planned: 0, matured: 0 }}
      />,
    );

    expect(screen.queryByTestId("allocation-block")).toBeNull();
    expect(screen.queryByTestId("allocation-ring")).toBeNull();
    expect(screen.queryByText("100% deployed")).toBeNull();
    expect(screen.getByText("No active capital")).toBeTruthy();
  });

  it("uses mockup mobile copper glow geometry below desktop and desktop spec at 1024+", async () => {
    mockWindowDimensions = createWindowSize({ width: 390 });

    const { rerender } = await render(
      <PortfolioSummaryStrip
        summary={SUMMARY_50_50_RUB}
        counts={COUNTS_MIXED}
      />,
    );

    const mobileSvg = screen.getByTestId("summary-copper-glow-svg", {
      includeHiddenElements: true,
    });
    expect(mobileSvg.props.viewBox).toBe("0 0 100 156");
    expect(mobileSvg.props.preserveAspectRatio).toBe("none");

    mockWindowDimensions = createWindowSize({
      width: 1280,
      height: 800,
      scale: 2,
    });
    await rerender(
      <PortfolioSummaryStrip
        summary={SUMMARY_50_50_RUB}
        counts={COUNTS_MIXED}
      />,
    );

    const desktopSvg = screen.getByTestId("summary-copper-glow-svg", {
      includeHiddenElements: true,
    });
    expect(desktopSvg.props.viewBox).toBe("0 0 100 76");
    expect(desktopSvg.props.preserveAspectRatio).toBe("none");
  });
});
