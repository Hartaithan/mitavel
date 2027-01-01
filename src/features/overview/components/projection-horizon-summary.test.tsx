import { ProjectionHorizonSummary } from "@/features/overview/components/projection-horizon-summary";
import type { ProjectionHorizonSummaryData } from "@/features/overview/models/overview";
import {
  formatCompactChartAmount,
  formatMonthKeyLabel,
} from "@/features/overview/utils/overview-format";
import { getI18n } from "@/i18n/i18n";
import { useSettingsStore } from "@/store/settings";
import { act, render, screen } from "@testing-library/react-native";
import * as React from "react";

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
  const react = jest.requireActual<typeof import("react")>("react");
  const { View } =
    jest.requireActual<typeof import("react-native")>("react-native");
  const MockView = View as React.ElementType;
  const createIcon = (name: string) => {
    const MockIcon = (props: Record<string, unknown>) =>
      react.createElement(MockView, { ...props, iconName: name });
    MockIcon.displayName = name;
    return MockIcon;
  };
  return {
    AlertCircle: createIcon("AlertCircle"),
    AlertTriangle: createIcon("AlertTriangle"),
    CheckCircle2: createIcon("CheckCircle2"),
    Info: createIcon("Info"),
  };
});

const createSummary = (
  overrides: Partial<ProjectionHorizonSummaryData> = {},
): ProjectionHorizonSummaryData => ({
  horizonMonths: 18,
  endMonthKey: "2027-07",
  openingCapitalDisplay: 1_000_000,
  endingCapitalDisplay: 1_325_000,
  investedCapitalDisplay: 1_150_000,
  netContributionsDisplay: 150_000,
  earnedInterestDisplay: 175_000,
  earnedPctOnInvested: 175_000 / 1_150_000,
  endingIdleCapitalDisplay: 0,
  hasIdleCapitalWarning: false,
  ...overrides,
});

describe("ProjectionHorizonSummary", () => {
  beforeEach(() => {
    useSettingsStore.getState().setLocale("en");
  });

  afterEach(async () => {
    await act(() => {
      useSettingsStore.getState().setLocale("en");
    });
  });

  it("renders positive summary headline, invested split, earned interest with preset and custom horizons", async () => {
    const en = getI18n("en");
    const summary = createSummary();

    const { rerender } = await render(
      <ProjectionHorizonSummary summary={summary} displayCurrency="RUB" />,
    );

    const endDate = formatMonthKeyLabel(en, "2027-07");
    const expectedEnding = en.formatters.formatCurrency(1_325_000, "RUB", {
      maximumFractionDigits: 0,
    });
    const expectedEarnedCompact = formatCompactChartAmount(
      en,
      175_000,
      1,
      true,
    );
    expect(screen.getByTestId("horizon-summary-headline")).toHaveTextContent(
      `By ${endDate}: ${expectedEnding} (${expectedEarnedCompact} earned)`,
    );
    expect(
      screen.getByTestId("horizon-summary-headline-earned").props.className,
    ).toContain("text-positive");

    const expectedInvested = en.formatters.formatCurrency(1_150_000, "RUB", {
      maximumFractionDigits: 0,
    });
    expect(screen.getByTestId("horizon-summary-invested")).toHaveTextContent(
      expectedInvested,
    );
    const expectedOpening = formatCompactChartAmount(en, 1_000_000, 1, false);
    const expectedNet = formatCompactChartAmount(en, 150_000, 1, true);
    expect(screen.getByTestId("horizon-summary-opening-net")).toHaveTextContent(
      `Opening ${expectedOpening} · Net ${expectedNet}`,
    );

    expect(screen.getByText("Earned interest (18M)")).toBeTruthy();
    const expectedEarnedFull = en.formatters.formatCurrency(175_000, "RUB", {
      maximumFractionDigits: 0,
      signed: true,
    });
    const earnedEl = screen.getByTestId("horizon-summary-earned");
    expect(earnedEl).toHaveTextContent(expectedEarnedFull);
    expect(earnedEl.props.className).toContain("text-positive");

    const expectedPct = en.formatters.formatPercent(175_000 / 1_150_000, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
      signed: true,
    });
    expect(screen.getByTestId("horizon-summary-earned-pct")).toHaveTextContent(
      `${expectedPct} on invested`,
    );
    expect(screen.queryByTestId("horizon-summary-idle-warning")).toBeNull();

    // custom non-preset horizon renders as 24M
    await rerender(
      <ProjectionHorizonSummary
        summary={createSummary({ horizonMonths: 24 })}
        displayCurrency="RUB"
      />,
    );
    expect(screen.getByText("Earned interest (24M)")).toBeTruthy();
  });

  it("formats negative net contributions without duplicate plus and omits percentage when earnedPctOnInvested is null", async () => {
    const en = getI18n("en");
    const summary = createSummary({
      openingCapitalDisplay: 200_000,
      investedCapitalDisplay: 0,
      netContributionsDisplay: -200_000,
      earnedInterestDisplay: -5_000,
      earnedPctOnInvested: null,
    });

    await render(
      <ProjectionHorizonSummary summary={summary} displayCurrency="USD" />,
    );

    const openingNet = screen.getByTestId("horizon-summary-opening-net");
    const expectedNegativeNet = formatCompactChartAmount(en, -200_000, 1, true);
    expect(expectedNegativeNet.startsWith("-")).toBe(true);
    expect(openingNet).toHaveTextContent(expectedNegativeNet, {
      exact: false,
    });
    expect(openingNet).not.toHaveTextContent("+-", { exact: false });

    expect(screen.queryByTestId("horizon-summary-earned-pct")).toBeNull();
    expect(
      screen.getByTestId("horizon-summary-earned").props.className,
    ).toContain("text-negative");
  });

  it("renders zero earned interest unsigned with secondary tone", async () => {
    const en = getI18n("en");
    const summary = createSummary({
      earnedInterestDisplay: 0,
      earnedPctOnInvested: 0,
    });

    await render(
      <ProjectionHorizonSummary summary={summary} displayCurrency="USD" />,
    );

    const zeroFull = en.formatters.formatCurrency(0, "USD", {
      maximumFractionDigits: 0,
      signed: true,
    });
    expect(zeroFull.includes("+")).toBe(false);

    const earnedEl = screen.getByTestId("horizon-summary-earned");
    expect(earnedEl).toHaveTextContent(zeroFull);
    expect(earnedEl.props.className).toContain("text-foreground-secondary");
    expect(
      screen.getByTestId("horizon-summary-headline-earned").props.className,
    ).toContain("text-foreground-secondary");
    expect(
      screen.getByTestId("horizon-summary-headline-earned"),
    ).not.toHaveTextContent("+", { exact: false });
  });

  it("renders warning banner when hasIdleCapitalWarning is true and hides it when false", async () => {
    const en = getI18n("en");
    const warningSummary = createSummary({
      endingIdleCapitalDisplay: 400_000,
      hasIdleCapitalWarning: true,
    });

    const { rerender } = await render(
      <ProjectionHorizonSummary
        summary={warningSummary}
        displayCurrency="RUB"
      />,
    );

    const banner = screen.getByTestId("horizon-summary-idle-warning");
    const expectedIdle = en.formatters.formatCurrency(400_000, "RUB", {
      maximumFractionDigits: 0,
    });
    const endDate = formatMonthKeyLabel(en, "2027-07");
    expect(banner).toHaveTextContent(
      en.t("overview.summary.idleWarning", {
        amount: expectedIdle,
        date: endDate,
      }),
    );

    await rerender(
      <ProjectionHorizonSummary
        summary={createSummary({ hasIdleCapitalWarning: false })}
        displayCurrency="RUB"
      />,
    );
    expect(screen.queryByTestId("horizon-summary-idle-warning")).toBeNull();
  });

  it("localizes copy and formatted values in ru", async () => {
    const ru = getI18n("ru");
    const summary = createSummary({
      endingIdleCapitalDisplay: 300_000,
      hasIdleCapitalWarning: true,
    });

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    await render(
      <ProjectionHorizonSummary summary={summary} displayCurrency="RUB" />,
    );

    expect(
      screen.getByText(ru.t("overview.summary.investedCapital")),
    ).toBeTruthy();
    expect(
      screen.getByText(
        ru.t("overview.summary.earnedInterest", {
          horizon: ru.t("overview.chart.horizons.18"),
        }),
      ),
    ).toBeTruthy();

    const endDate = formatMonthKeyLabel(ru, "2027-07");
    const expectedIdle = ru.formatters.formatCurrency(300_000, "RUB", {
      maximumFractionDigits: 0,
    });
    expect(
      screen.getByTestId("horizon-summary-idle-warning"),
    ).toHaveTextContent(
      ru.t("overview.summary.idleWarning", {
        amount: expectedIdle,
        date: endDate,
      }),
    );
  });
});
