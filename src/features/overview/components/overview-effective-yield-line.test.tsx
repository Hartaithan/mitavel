import { createWindowSize } from "@/../tests/mocks/window-dimensions";
import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import { OverviewEffectiveYieldLine } from "@/features/overview/components/overview-effective-yield-line";
import { useSettingsStore } from "@/store/settings";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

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

jest.mock("lucide-react-native", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/lucide")>(
      "@/../tests/mocks/lucide",
    )
    .createLucideIconsMock(),
);

const MULTI_CURRENCY_SUMMARY: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 1_450_000,
  monthlyPassiveIncome: 15_100,
  weightedNominalRate: 0.125,
  idleCapital: 0,
  perCurrencyRates: [
    {
      currency: "RUB",
      weightedRate: 0.165,
      totalBalanceNative: 1_000_000,
      activeCapitalShare: 0.69,
    },
    {
      currency: "USD",
      weightedRate: 0.045,
      totalBalanceNative: 5_000,
      activeCapitalShare: 0.31,
    },
  ],
};

const ZERO_CAPITAL_SUMMARY: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 0,
  monthlyPassiveIncome: 0,
  weightedNominalRate: 0,
  idleCapital: 0,
  perCurrencyRates: [],
};

describe("OverviewEffectiveYieldLine", () => {
  beforeEach(async () => {
    mockWindowDimensions = createWindowSize({ width: 390 });
    await act(() => {
      useSettingsStore.getState().setLocale("en");
    });
  });

  afterEach(async () => {
    await act(() => {
      useSettingsStore.getState().setLocale("en");
    });
  });

  it("renders mobile single-button layout with parenthesized currency rates and fires onOpenSheet", async () => {
    const onOpenSheet = jest.fn();

    await render(
      <OverviewEffectiveYieldLine
        summary={MULTI_CURRENCY_SUMMARY}
        onOpenSheet={onOpenSheet}
      />,
    );

    const trigger = screen.getByTestId("effective-yield-trigger");
    expect(trigger.props.accessibilityRole).toBe("button");
    expect(trigger.props.accessibilityLabel).toBe(
      "Open effective portfolio yield breakdown",
    );
    expect(trigger.props.className).toContain("min-h-11");

    expect(screen.getByText("12.50% nominal")).toBeTruthy();
    expect(screen.getByText("(RUB 16.5% · USD 4.5%)")).toBeTruthy();

    await fireEvent.press(trigger);
    expect(onOpenSheet).toHaveBeenCalledTimes(1);
  });

  it("renders desktop split layout without parentheses and fires onOpenSheet", async () => {
    mockWindowDimensions = createWindowSize({ width: 1280, height: 800 });
    const onOpenSheet = jest.fn();

    await render(
      <OverviewEffectiveYieldLine
        summary={MULTI_CURRENCY_SUMMARY}
        onOpenSheet={onOpenSheet}
      />,
    );

    const trigger = screen.getByTestId("effective-yield-trigger");
    expect(trigger.props.accessibilityRole).toBe("button");
    expect(trigger.props.className).not.toContain("min-h-11");

    expect(screen.getByText("12.50% nominal")).toBeTruthy();
    expect(screen.getByText("RUB 16.5% · USD 4.5%")).toBeTruthy();
    expect(screen.queryByText("(RUB 16.5% · USD 4.5%)")).toBeNull();

    await fireEvent.press(trigger);
    expect(onOpenSheet).toHaveBeenCalledTimes(1);
  });

  it("omits currency list and displays 0.00% when active capital is zero", async () => {
    const onOpenSheet = jest.fn();

    await render(
      <OverviewEffectiveYieldLine
        summary={ZERO_CAPITAL_SUMMARY}
        onOpenSheet={onOpenSheet}
      />,
    );

    expect(screen.getByText("0.00% nominal")).toBeTruthy();
    expect(screen.queryByText(/RUB|USD/)).toBeNull();

    await fireEvent.press(screen.getByTestId("effective-yield-trigger"));
    expect(onOpenSheet).toHaveBeenCalledTimes(1);
  });

  it("keeps desktop icon-only trigger hit target at least 32x32px when active capital is zero", async () => {
    mockWindowDimensions = createWindowSize({ width: 1280, height: 800 });
    const onOpenSheet = jest.fn();

    await render(
      <OverviewEffectiveYieldLine
        summary={ZERO_CAPITAL_SUMMARY}
        onOpenSheet={onOpenSheet}
      />,
    );

    const trigger = screen.getByTestId("effective-yield-trigger");
    expect(trigger.props.className).toContain("min-h-8");
    expect(trigger.props.className).toContain("min-w-8");
    expect(screen.getByText("0.00% nominal")).toBeTruthy();
    expect(screen.queryByText(/RUB|USD/)).toBeNull();

    await fireEvent.press(trigger);
    expect(onOpenSheet).toHaveBeenCalledTimes(1);
  });

  it("localizes yield line copy in en and ru", async () => {
    const onOpenSheet = jest.fn();

    await render(
      <OverviewEffectiveYieldLine
        summary={MULTI_CURRENCY_SUMMARY}
        onOpenSheet={onOpenSheet}
      />,
    );

    expect(screen.getByText("12.50% nominal")).toBeTruthy();
    expect(screen.getByText("(RUB 16.5% · USD 4.5%)")).toBeTruthy();

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    expect(screen.getByText("12,50% номинал.")).toBeTruthy();
    expect(screen.getByText("(RUB 16,5% · USD 4,5%)")).toBeTruthy();
    expect(
      screen.getByTestId("effective-yield-trigger").props.accessibilityLabel,
    ).toBe("Открыть детали эффективной доходности портфеля");
  });
});
