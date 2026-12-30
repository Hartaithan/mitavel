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
import { usePortfolioStore } from "@/store/portfolio";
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
  beforeEach(() => {
    useSettingsStore.getState().setLocale("en");
    usePortfolioStore.getState().replacePortfolio(
      {
        instruments: [INSTRUMENT, TARGET_SAVINGS],
        cashFlowRules: [],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 12,
      },
      { commitAsBaseline: true },
    );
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

  it("renders status badges, maturity details, long names and action eligibility for planned, matured and maturity-today rows", async () => {
    const longName =
      "Very Long Term Deposit Name For Anonymized Bank A Multi-Year Reserve";
    const activeMaturityToday = createTermDeposit({
      id: "inst-maturing-today",
      name: longName,
      currency: "RUB",
      balance: 300_000,
      annualRate: 0.16,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-10-01",
      maturityAction: { kind: "withdraw" },
    });
    const activeRow: PortfolioInstrumentRow = {
      ...ROW,
      instrumentId: activeMaturityToday.id,
      name: longName,
      status: "active",
      currency: "RUB",
      openingBalanceNative: 300_000,
      openingBalanceDisplay: 300_000,
      toDisplayMultiplier: 1,
      maturityDate: "2026-10-01",
    };

    const { rerender } = await render(
      <InstrumentCard
        instrument={activeMaturityToday}
        row={activeRow}
        displayCurrency="RUB"
        instrumentsById={
          new Map([[activeMaturityToday.id, activeMaturityToday]])
        }
        onEdit={jest.fn()}
        onOverride={jest.fn()}
      />,
    );

    expect(screen.getByText(longName)).toBeTruthy();
    expect(screen.getByText("Term Deposit")).toBeTruthy();
    expect(screen.getByText("Withdraw at maturity")).toBeTruthy();
    expect(screen.getByText("Override")).toBeTruthy();
    expect(screen.getByText("Edit")).toBeTruthy();

    const plannedSuccessor = createTermDeposit({
      id: "inst-planned-rollover",
      name: "Bank B Successor",
      currency: "RUB",
      balance: 50_000,
      annualRate: 0.145,
      startDate: "2027-01-15",
      balanceAnchorDate: "2027-01-15",
      maturityDate: "2028-01-15",
      maturityAction: { kind: "withdraw" },
    });
    const rolloverSource = createTermDeposit({
      id: "inst-rollover-source",
      name: "Bank B Source",
      currency: "RUB",
      balance: 400_000,
      annualRate: 0.15,
      startDate: "2026-01-15",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-01-15",
      maturityAction: {
        kind: "rollover",
        targetInstrumentId: plannedSuccessor.id,
      },
    });
    const plannedRow: PortfolioInstrumentRow = {
      ...ROW,
      instrumentId: plannedSuccessor.id,
      name: "Bank B Successor",
      status: "planned",
      statusRank: 1,
      currency: "RUB",
      openingBalanceNative: 50_000,
      openingBalanceDisplay: 50_000,
      monthlyYieldNative: 0,
      monthlyYieldDisplay: 0,
      toDisplayMultiplier: 1,
      startDate: "2027-01-15",
      maturityDate: "2028-01-15",
    };

    await rerender(
      <InstrumentCard
        instrument={plannedSuccessor}
        row={plannedRow}
        displayCurrency="RUB"
        instrumentsById={
          new Map<InstrumentId, ProjectionInstrument>([
            [plannedSuccessor.id, plannedSuccessor],
            [rolloverSource.id, rolloverSource],
          ])
        }
        rolloverSource={rolloverSource}
        onEdit={jest.fn()}
        onOverride={jest.fn()}
      />,
    );

    expect(screen.getByText("Term Deposit")).toBeTruthy();
    expect(screen.getByText("Planned")).toBeTruthy();
    expect(screen.getByText("Opening addition")).toBeTruthy();
    expect(screen.getByText("From Bank B Source")).toBeTruthy();
    expect(screen.queryByText("Override")).toBeNull();
    expect(screen.getByText("Edit")).toBeTruthy();

    const maturedDeposit = createTermDeposit({
      id: "inst-matured-1",
      name: "Bank C Old Deposit",
      currency: "RUB",
      balance: 200_000,
      annualRate: 0.11,
      startDate: "2025-01-01",
      balanceAnchorDate: "2025-06-01",
      maturityDate: "2026-01-01",
      maturityAction: {
        kind: "transfer",
        targetInstrumentId: TARGET_SAVINGS.id,
      },
    });
    const maturedRow: PortfolioInstrumentRow = {
      ...ROW,
      instrumentId: maturedDeposit.id,
      name: "Bank C Old Deposit",
      status: "matured",
      statusRank: 2,
      currency: "RUB",
      openingBalanceNative: 200_000,
      openingBalanceDisplay: 200_000,
      monthlyYieldNative: 0,
      monthlyYieldDisplay: 0,
      toDisplayMultiplier: 1,
      startDate: "2025-01-01",
      maturityDate: "2026-01-01",
    };

    await rerender(
      <InstrumentCard
        instrument={maturedDeposit}
        row={maturedRow}
        displayCurrency="RUB"
        instrumentsById={
          new Map<InstrumentId, ProjectionInstrument>([
            [maturedDeposit.id, maturedDeposit],
            [TARGET_SAVINGS.id, TARGET_SAVINGS],
          ])
        }
        onEdit={jest.fn()}
        onOverride={jest.fn()}
      />,
    );

    expect(screen.getByText("Term Deposit")).toBeTruthy();
    expect(screen.getByText("Matured")).toBeTruthy();
    expect(
      screen.getByText("Transfer to Unnamed Savings Account"),
    ).toBeTruthy();
    expect(screen.queryByText("Withdraw at maturity")).toBeNull();
    expect(screen.queryByText("Override")).toBeNull();
    expect(screen.getByText("Edit")).toBeTruthy();
  });

  it("renders New and Edited badges with warning highlights from store draft status and clears them on save", async () => {
    const newInstrument = createSavingsAccount({
      id: "inst-draft-new",
      name: "New Reserve",
      currency: "RUB",
      balance: 50_000,
      annualRate: 0.12,
      balanceAnchorDate: "2026-10-01",
    });
    const newRow: PortfolioInstrumentRow = {
      ...ROW,
      instrumentId: newInstrument.id,
      name: "New Reserve",
      kind: "savings_account",
      currency: "RUB",
      openingBalanceNative: 50_000,
      openingBalanceDisplay: 50_000,
      toDisplayMultiplier: 1,
      maturityDate: null,
    };

    const { rerender } = await render(
      <InstrumentCard
        instrument={INSTRUMENT}
        row={ROW}
        displayCurrency="RUB"
        instrumentsById={INSTRUMENTS_BY_ID}
        onEdit={jest.fn()}
        onOverride={jest.fn()}
      />,
    );

    expect(screen.queryByText("New")).toBeNull();
    expect(screen.queryByText("Edited")).toBeNull();
    expect(
      String(
        screen.getByTestId(`instrument-row-${INSTRUMENT.id}`).props.className,
      ),
    ).not.toContain("bg-warning-muted");

    await act(() => {
      usePortfolioStore
        .getState()
        .updateInstrument({ ...INSTRUMENT, balance: 15_000 });
    });

    expect(screen.getByText("Edited")).toBeTruthy();
    expect(
      String(
        screen.getByTestId(`instrument-row-${INSTRUMENT.id}`).props.className,
      ),
    ).toContain("bg-warning-muted");

    await act(() => {
      usePortfolioStore.getState().addInstrument(newInstrument);
    });
    await rerender(
      <InstrumentCard
        instrument={newInstrument}
        row={newRow}
        displayCurrency="RUB"
        instrumentsById={
          new Map<InstrumentId, ProjectionInstrument>([
            [newInstrument.id, newInstrument],
          ])
        }
        onEdit={jest.fn()}
        onOverride={jest.fn()}
      />,
    );

    expect(screen.getByText("New")).toBeTruthy();
    expect(
      String(
        screen.getByTestId(`instrument-row-${newInstrument.id}`).props
          .className,
      ),
    ).toContain("bg-warning-muted");

    await act(() => {
      usePortfolioStore.getState().saveDraftAsBaseline();
    });

    expect(screen.queryByText("New")).toBeNull();
    expect(screen.queryByText("Edited")).toBeNull();
    expect(
      String(
        screen.getByTestId(`instrument-row-${newInstrument.id}`).props
          .className,
      ),
    ).not.toContain("bg-warning-muted");
  });
});
