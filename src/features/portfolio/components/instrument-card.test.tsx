import type { PortfolioInstrumentRow } from "@/database/models/repository";
import { InstrumentCard } from "@/features/portfolio/components/instrument-card";
import { createInstrumentLabels } from "@/features/portfolio/utils/instrument-labels";
import type {
  InstrumentId,
  ProjectionInstrument,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import { getI18n } from "@/i18n/i18n";
import type { Locale } from "@/i18n/models/locale";
import { useSettingsStore } from "@/store/settings";
import { act, cleanup, render, screen } from "@testing-library/react-native";
import * as React from "react";

interface MockSlotProps {
  readonly children?: React.ReactNode;
}

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: MockSlotProps) => children,
}));

jest.mock("uniwind", () => ({
  withUniwind: (Component: React.ComponentType<unknown>) => Component,
}));

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  CalendarClock: () => null,
  Landmark: () => null,
  Pencil: () => null,
  PiggyBank: () => null,
  SlidersHorizontal: () => null,
}));

jest.mock("@/features/portfolio/components/instrument-sparkline", () => ({
  InstrumentSparkline: () => null,
}));

const TARGET_SAVINGS: SavingsAccountInstrument =
  Object.freeze<SavingsAccountInstrument>({
    id: "inst-target-savings",
    kind: "savings_account",
    name: undefined,
    currency: "USD",
    balance: 2_000,
    annualRate: 0.04,
    startDate: "2026-01-01",
    balanceAnchorDate: "2026-10-01",
    accrualBasis: "daily_balance",
    payoutSchedule: { kind: "first_day_of_month" },
    interestRouting: { kind: "capitalize" },
    capabilities: {
      replenishable: true,
      partialWithdrawalAllowed: true,
    },
  });

const INSTRUMENT: TermDepositInstrument = Object.freeze<TermDepositInstrument>({
  id: "inst-deposit-1",
  kind: "term_deposit",
  name: undefined,
  currency: "USD",
  balance: 10_000,
  annualRate: 0.125,
  startDate: "2026-01-15",
  balanceAnchorDate: "2026-10-01",
  maturityDate: "2027-01-15",
  payoutSchedule: { kind: "day_of_month", day: 15 },
  interestRouting: {
    kind: "transfer",
    targetInstrumentId: TARGET_SAVINGS.id,
  },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: false,
  },
});

const ROW: PortfolioInstrumentRow = Object.freeze<PortfolioInstrumentRow>({
  instrumentId: INSTRUMENT.id,
  name: "",
  kind: "term_deposit",
  status: "active",
  statusRank: 0,
  currency: "USD",
  annualRate: 0.125,
  openingBalanceNative: 10_000,
  openingBalanceDisplay: 900_000,
  monthlyYieldNative: 104,
  monthlyYieldDisplay: 9_360,
  toDisplayMultiplier: 90,
  sparklinePoints: [10_000, 10_104, 10_208],
  sparklineTrend: "positive",
  maturityDate: "2027-01-15",
  startDate: "2026-01-15",
});

const INSTRUMENTS_BY_ID: ReadonlyMap<InstrumentId, ProjectionInstrument> =
  new Map<InstrumentId, ProjectionInstrument>([
    [INSTRUMENT.id, INSTRUMENT],
    [TARGET_SAVINGS.id, TARGET_SAVINGS],
  ]);

const expectCardLabelsForLocale = (locale: Locale): void => {
  const i18n = getI18n(locale);
  const labels = createInstrumentLabels(i18n);
  const formattedRate = i18n.formatters.formatNumber(
    INSTRUMENT.annualRate * 100,
    { minimumFractionDigits: 1, maximumFractionDigits: 2 },
  );

  expect(screen.getByText(labels.displayName(INSTRUMENT))).toBeTruthy();
  expect(
    screen.getByText(labels.badgeLabel(INSTRUMENT, ROW.status)),
  ).toBeTruthy();
  expect(
    screen.getByText(
      `${formattedRate}% ${i18n.t("portfolio.summary.ratePerAnnumUnit")}`,
    ),
  ).toBeTruthy();
  expect(
    screen.getByText(labels.lifecycleLabel(INSTRUMENT, ROW.status)),
  ).toBeTruthy();
  expect(
    screen.getByText(
      i18n.t("portfolio.card.fxEquivalent", {
        amount: i18n.formatters.formatCurrency(
          ROW.openingBalanceDisplay,
          "RUB",
          { maximumFractionDigits: 0 },
        ),
        rate: i18n.formatters.formatNumber(ROW.toDisplayMultiplier, {
          maximumFractionDigits: 4,
        }),
      }),
    ),
  ).toBeTruthy();
  expect(
    screen.getByText(
      i18n.t("portfolio.card.monthlyYield", {
        amount: i18n.formatters.formatCurrency(ROW.monthlyYieldDisplay, "RUB", {
          maximumFractionDigits: 0,
          signed: true,
        }),
      }),
    ),
  ).toBeTruthy();
  expect(
    screen.getByText(labels.routingLabel(INSTRUMENT, INSTRUMENTS_BY_ID)),
  ).toBeTruthy();
  expect(screen.getByText(labels.scheduleSummary(INSTRUMENT))).toBeTruthy();
  expect(
    screen.getByText(
      i18n.t("portfolio.card.balanceAnchor", {
        date: i18n.formatters.formatCalendarDate(INSTRUMENT.balanceAnchorDate),
      }),
    ),
  ).toBeTruthy();
  expect(
    screen.getByText(i18n.t("portfolio.card.capabilities.replenishable")),
  ).toBeTruthy();
  expect(
    screen.getByText(i18n.t("portfolio.card.actions.override")),
  ).toBeTruthy();
  expect(screen.getByText(i18n.t("portfolio.card.actions.edit"))).toBeTruthy();
};

describe("InstrumentCard", () => {
  const initialLocale = useSettingsStore.getState().locale;
  const initialDisplayCurrency = useSettingsStore.getState().displayCurrency;

  beforeEach(() => {
    useSettingsStore.getState().setLocale("en");
  });

  afterEach(async () => {
    await cleanup();
    useSettingsStore.getState().setLocale(initialLocale);
    useSettingsStore.getState().setDisplayCurrency(initialDisplayCurrency);
    useSettingsStore.getState().resetFxRates();
  });

  it("updates rendered localized labels on locale switch with unchanged prop references", async () => {
    await render(
      <InstrumentCard
        instrument={INSTRUMENT}
        row={ROW}
        displayCurrency="RUB"
        instrumentsById={INSTRUMENTS_BY_ID}
        onEdit={jest.fn()}
        onOverride={jest.fn()}
      />,
    );

    expectCardLabelsForLocale("en");

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    expectCardLabelsForLocale("ru");

    await act(() => {
      useSettingsStore.getState().setLocale("en");
    });

    expectCardLabelsForLocale("en");
  });

  it("renders native balance without FX equivalent when displayCurrency matches instrument currency", async () => {
    const enI18n = getI18n("en");

    await render(
      <InstrumentCard
        instrument={INSTRUMENT}
        row={ROW}
        displayCurrency="USD"
        instrumentsById={INSTRUMENTS_BY_ID}
        onEdit={jest.fn()}
        onOverride={jest.fn()}
      />,
    );

    expect(
      screen.getByText(
        enI18n.formatters.formatCurrency(
          ROW.openingBalanceNative,
          INSTRUMENT.currency,
        ),
      ),
    ).toBeTruthy();
    expect(
      screen.queryByText(
        enI18n.t("portfolio.card.fxEquivalent", {
          amount: enI18n.formatters.formatCurrency(
            ROW.openingBalanceDisplay,
            "USD",
            { maximumFractionDigits: 0 },
          ),
          rate: enI18n.formatters.formatNumber(ROW.toDisplayMultiplier, {
            maximumFractionDigits: 4,
          }),
        }),
      ),
    ).toBeNull();
  });

  it("does not re-render when displayCurrency and fxRates change in settings store", async () => {
    const onRender = jest.fn();

    await render(
      <React.Profiler id="instrument-card" onRender={onRender}>
        <InstrumentCard
          instrument={INSTRUMENT}
          row={ROW}
          displayCurrency="RUB"
          instrumentsById={INSTRUMENTS_BY_ID}
          onEdit={jest.fn()}
          onOverride={jest.fn()}
        />
      </React.Profiler>,
    );

    const initialRenderCount = onRender.mock.calls.length;
    expect(initialRenderCount).toBeGreaterThan(0);

    const nextCurrency =
      useSettingsStore.getState().displayCurrency === "USD" ? "RUB" : "USD";
    const previousFxRates = useSettingsStore.getState().fxRates;

    await act(() => {
      useSettingsStore.getState().setDisplayCurrency(nextCurrency);
      useSettingsStore.getState().setFxRate("USD", "RUB", 95);
    });

    expect(useSettingsStore.getState().displayCurrency).toBe(nextCurrency);
    expect(useSettingsStore.getState().fxRates).not.toBe(previousFxRates);
    expect(onRender).toHaveBeenCalledTimes(initialRenderCount);
  });
});
