import { createSavingsAccount } from "@/../tests/fixtures/instruments";
import { DraftStatusBadge } from "@/features/draft-controls/components/draft-status-badge";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import { usePortfolioStore } from "@/store/portfolio";
import { useSettingsStore } from "@/store/settings";
import { act, render, screen } from "@testing-library/react-native";

jest.mock("@rn-primitives/slot", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createSlotMock(),
);

const BASELINE_INSTRUMENT = createSavingsAccount({
  id: "inst-baseline",
  name: "Baseline Savings",
  balance: 100_000,
});

const NEW_INSTRUMENT = createSavingsAccount({
  id: "inst-new",
  name: "New Savings",
  balance: 50_000,
});

const BASELINE_RULE: CashFlowRule = {
  id: "cf-baseline",
  name: "Monthly top-up",
  direction: "contribution",
  amount: 10_000,
  targetInstrumentId: BASELINE_INSTRUMENT.id,
  schedule: { kind: "one_off", date: "2026-11-01" },
};

const NEW_RULE: CashFlowRule = {
  id: "cf-new",
  name: "Bonus top-up",
  direction: "contribution",
  amount: 20_000,
  targetInstrumentId: BASELINE_INSTRUMENT.id,
  schedule: { kind: "one_off", date: "2026-12-01" },
};

describe("DraftStatusBadge", () => {
  beforeEach(() => {
    useSettingsStore.getState().setLocale("en");
    usePortfolioStore.getState().replacePortfolio(
      {
        instruments: [BASELINE_INSTRUMENT],
        cashFlowRules: [BASELINE_RULE],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 12,
      },
      { commitAsBaseline: true },
    );
  });

  it("renders nothing for unchanged instrument and cash-flow rule", async () => {
    const { toJSON, rerender } = await render(
      <DraftStatusBadge kind="instrument" id={BASELINE_INSTRUMENT.id} />,
    );
    expect(toJSON()).toBeNull();

    await rerender(<DraftStatusBadge kind="cash_flow" id={BASELINE_RULE.id} />);
    expect(toJSON()).toBeNull();
  });

  it("renders localized New and Edited badges for instruments and cash-flow rules in English", async () => {
    await act(() => {
      usePortfolioStore.getState().addInstrument(NEW_INSTRUMENT);
      usePortfolioStore
        .getState()
        .updateInstrument({ ...BASELINE_INSTRUMENT, balance: 150_000 });
      usePortfolioStore.getState().addCashFlowRule(NEW_RULE);
      usePortfolioStore
        .getState()
        .updateCashFlowRule({ ...BASELINE_RULE, amount: 15_000 });
    });

    const { rerender } = await render(
      <DraftStatusBadge kind="instrument" id={NEW_INSTRUMENT.id} />,
    );
    expect(screen.getByText("New")).toBeTruthy();

    await rerender(
      <DraftStatusBadge kind="instrument" id={BASELINE_INSTRUMENT.id} />,
    );
    expect(screen.getByText("Edited")).toBeTruthy();

    await rerender(<DraftStatusBadge kind="cash_flow" id={NEW_RULE.id} />);
    expect(screen.getByText("New")).toBeTruthy();

    await rerender(<DraftStatusBadge kind="cash_flow" id={BASELINE_RULE.id} />);
    expect(screen.getByText("Edited")).toBeTruthy();
  });

  it("renders localized New and Edited badges in Russian", async () => {
    useSettingsStore.getState().setLocale("ru");
    await act(() => {
      usePortfolioStore.getState().addInstrument(NEW_INSTRUMENT);
      usePortfolioStore
        .getState()
        .updateCashFlowRule({ ...BASELINE_RULE, amount: 15_000 });
    });

    const { rerender } = await render(
      <DraftStatusBadge kind="instrument" id={NEW_INSTRUMENT.id} />,
    );
    expect(screen.getByText("Новый")).toBeTruthy();

    await rerender(<DraftStatusBadge kind="cash_flow" id={BASELINE_RULE.id} />);
    expect(screen.getByText("Изменен")).toBeTruthy();
  });
});
