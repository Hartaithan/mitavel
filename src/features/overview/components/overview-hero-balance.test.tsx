import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import { OverviewHeroBalance } from "@/features/overview/components/overview-hero-balance";
import { getI18n } from "@/i18n/i18n";
import { useSettingsStore } from "@/store/settings";
import { Text } from "@/ui/text";
import { act, render, screen } from "@testing-library/react-native";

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

jest.mock("lucide-react-native", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } =
    jest.requireActual<typeof import("react-native")>("react-native");
  const MockView = View as React.ElementType;
  const createIcon = (name: string) => {
    const MockIcon = (props: Record<string, unknown>) =>
      React.createElement(MockView, { ...props, iconName: name });
    MockIcon.displayName = name;
    return MockIcon;
  };
  return {
    ArrowUpRight: createIcon("ArrowUpRight"),
    ArrowDownRight: createIcon("ArrowDownRight"),
  };
});

const createSummary = (
  overrides: Partial<PortfolioSummaryReadModel> = {},
): PortfolioSummaryReadModel => ({
  displayCurrency: "RUB",
  totalActiveCapital: 1_250_000.5,
  monthlyPassiveIncome: 18_450,
  weightedNominalRate: 0.16,
  idleCapital: 50_000.25,
  perCurrencyRates: [],
  ...overrides,
});

describe("OverviewHeroBalance", () => {
  beforeEach(() => {
    useSettingsStore.getState().setLocale("en");
  });

  afterEach(async () => {
    await act(() => {
      useSettingsStore.getState().setLocale("en");
    });
  });

  it("sums active and idle capital into separated integer, decimal, and currency code parts", async () => {
    const summary = createSummary();

    await render(<OverviewHeroBalance summary={summary} instrumentCount={3} />);

    expect(screen.getByTestId("overview-hero-total")).toHaveTextContent(
      "1,300,000.75 RUB",
    );
    const decimalText = screen.getByTestId("overview-hero-decimal");
    expect(decimalText).toHaveTextContent(".75");
    expect(decimalText.props.className).toContain("text-foreground");
    expect(decimalText.props.className).not.toContain("text-hero-decimal");
    expect(screen.getByTestId("overview-hero-currency")).toHaveTextContent(
      "RUB",
    );
    expect(screen.getByText("3 instruments")).toBeTruthy();
  });

  it("formats signed positive, unsigned zero, near-zero, and negative monthly income with matching tone and icon", async () => {
    const en = getI18n("en");
    const { rerender } = await render(
      <OverviewHeroBalance
        summary={createSummary({ monthlyPassiveIncome: 18_450 })}
        instrumentCount={1}
      />,
    );

    const positiveText = screen.getByTestId("overview-hero-monthly-income");
    const positiveIcon = screen.getByTestId("overview-hero-monthly-icon", {
      includeHiddenElements: true,
    });
    const positiveAmount = en.formatters.formatCurrency(18_450, "RUB", {
      maximumFractionDigits: 0,
      signed: true,
    });
    expect(positiveAmount.startsWith("+")).toBe(true);
    expect(positiveText).toHaveTextContent(
      en.t("overview.hero.monthlyIncomeNow", { amount: positiveAmount }),
    );
    expect(positiveText.props.className).toContain("text-positive");
    expect(positiveIcon.props.iconName).toBe("ArrowUpRight");
    expect(screen.getByText("1 instrument")).toBeTruthy();

    const zeroAmount = en.formatters.formatCurrency(0, "RUB", {
      maximumFractionDigits: 0,
      signed: true,
    });
    expect(zeroAmount.includes("+")).toBe(false);

    for (const nearZeroAmount of [0, 0.2, -0.2]) {
      await rerender(
        <OverviewHeroBalance
          summary={createSummary({ monthlyPassiveIncome: nearZeroAmount })}
          instrumentCount={1}
        />,
      );

      const zeroText = screen.getByTestId("overview-hero-monthly-income");
      const zeroIcon = screen.getByTestId("overview-hero-monthly-icon", {
        includeHiddenElements: true,
      });
      expect(zeroText).toHaveTextContent(
        en.t("overview.hero.monthlyIncomeNow", { amount: zeroAmount }),
      );
      expect(zeroText.props.className).toContain("text-foreground-secondary");
      expect(zeroIcon.props.iconName).toBe("ArrowUpRight");
    }

    await rerender(
      <OverviewHeroBalance
        summary={createSummary({ monthlyPassiveIncome: -4_200 })}
        instrumentCount={1}
      />,
    );

    const negativeText = screen.getByTestId("overview-hero-monthly-income");
    const negativeIcon = screen.getByTestId("overview-hero-monthly-icon", {
      includeHiddenElements: true,
    });
    const negativeAmount = en.formatters.formatCurrency(-4_200, "RUB", {
      maximumFractionDigits: 0,
      signed: true,
    });
    expect(negativeText).toHaveTextContent(
      en.t("overview.hero.monthlyIncomeNow", { amount: negativeAmount }),
    );
    expect(negativeText.props.className).toContain("text-negative");
    expect(negativeIcon.props.iconName).toBe("ArrowDownRight");
  });

  it("renders children slot alongside monthly income", async () => {
    await render(
      <OverviewHeroBalance summary={createSummary()} instrumentCount={2}>
        <Text testID="yield-slot">16.00% nominal</Text>
      </OverviewHeroBalance>,
    );

    expect(screen.getByTestId("yield-slot")).toHaveTextContent(
      "16.00% nominal",
    );
  });

  it("localizes copy, pluralization, and decimal formatting in ru", async () => {
    const ru = getI18n("ru");
    const summary = createSummary({
      displayCurrency: "USD",
      totalActiveCapital: 10_000,
      idleCapital: 500.4,
      monthlyPassiveIncome: 120,
    });

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    await render(<OverviewHeroBalance summary={summary} instrumentCount={5} />);

    expect(
      screen.getByText(ru.t("overview.hero.totalPortfolioCurrent")),
    ).toBeTruthy();
    expect(screen.getByText("5 инструментов")).toBeTruthy();
    expect(screen.getByTestId("overview-hero-decimal")).toHaveTextContent(
      ",40",
    );
    expect(screen.getByTestId("overview-hero-currency")).toHaveTextContent(
      "USD",
    );

    const expectedMonthly = ru.formatters.formatCurrency(120, "USD", {
      maximumFractionDigits: 0,
      signed: true,
    });
    expect(
      screen.getByTestId("overview-hero-monthly-income"),
    ).toHaveTextContent(
      ru.t("overview.hero.monthlyIncomeNow", { amount: expectedMonthly }),
    );
  });
});
