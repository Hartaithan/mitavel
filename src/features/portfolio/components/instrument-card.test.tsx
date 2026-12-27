import {
  createSavingsAccount,
  createTermDeposit,
} from "@/../tests/fixtures/instruments";
import type { PortfolioInstrumentRow } from "@/database/models/repository";
import { InstrumentCard } from "@/features/portfolio/components/instrument-card";
import type {
  InstrumentId,
  ProjectionInstrument,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import type { Locale } from "@/i18n/models/locale";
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

const TARGET_SAVINGS: SavingsAccountInstrument = Object.freeze(
  createSavingsAccount({
    id: "inst-target-savings",
    currency: "USD",
    balance: 2_000,
    annualRate: 0.04,
    balanceAnchorDate: "2026-10-01",
  }),
);

const INSTRUMENT: TermDepositInstrument = Object.freeze(
  createTermDeposit({
    id: "inst-deposit-1",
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
    capabilities: { replenishable: true, partialWithdrawalAllowed: false },
  }),
);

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

type TextMatcher = string | RegExp;

const EXPECTED_LABELS: Readonly<Record<Locale, readonly TextMatcher[]>> = {
  en: [
    "Unnamed Term Deposit",
    "Term Deposit",
    "12.5% p.a.",
    "Matures Jan 15, 2027",
    "$10,000.00",
    "₽900,000 at FX 90",
    "+₽9,360/mo",
    "Transfers to Unnamed Savings Account",
    "Day 15 of month",
    "As of Oct 1, 2026",
    "Replenishable",
    "Override",
    "Edit",
  ],
  ru: [
    "Вклад без названия",
    "Вклад",
    "12,5% годовых",
    "Погашение 15 янв. 2027",
    /^10[\u00A0\u202F ]000,00[\u00A0\u202F ]\$$/,
    /^900[\u00A0\u202F ]000[\u00A0\u202F ]₽ по курсу 90$/,
    /^\+9[\u00A0\u202F ]360[\u00A0\u202F ]₽\/мес$/,
    "Перевод на Накопительный счет без названия",
    "15-го числа месяца",
    "На 1 окт. 2026",
    "Пополняемый",
    "Коррекция",
    "Изменить",
  ],
};

const expectCardLabelsForLocale = (locale: Locale): void => {
  for (const matcher of EXPECTED_LABELS[locale]) {
    expect(screen.getByText(matcher)).toBeTruthy();
  }
};

describe("InstrumentCard", () => {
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

    expect(screen.getByText("$10,000.00")).toBeTruthy();
    expect(screen.queryByText(/at FX/)).toBeNull();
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
