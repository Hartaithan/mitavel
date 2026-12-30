import {
  createSavingsAccount,
  createTermDeposit,
} from "@/../tests/fixtures/instruments";
import { CashFlowsSection } from "@/features/portfolio/components/cash-flows-section";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import { usePortfolioStore } from "@/store/portfolio";
import { useSettingsStore } from "@/store/settings";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";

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
  ArrowDownRight: () => null,
  ArrowLeftRight: () => null,
  ArrowUpRight: () => null,
  Pencil: () => null,
  Plus: () => null,
}));

const ANCHOR_DATE = "2026-10-01";

const ELIGIBLE_SAVINGS = createSavingsAccount({
  id: "inst-sav-rub",
  name: "Bank E Savings",
  currency: "RUB",
  balance: 100_000,
  annualRate: 0.122,
  capabilities: { replenishable: true, partialWithdrawalAllowed: true },
});

const LOCKED_DEPOSIT = createTermDeposit({
  id: "inst-dep-locked",
  name: "Bank A Fixed",
  currency: "USD",
  balance: 5_000,
  annualRate: 0.05,
  startDate: "2026-01-01",
  balanceAnchorDate: ANCHOR_DATE,
  maturityDate: "2027-01-01",
  capabilities: { replenishable: false, partialWithdrawalAllowed: false },
});

const RULE_ONE_OFF_WITHDRAWAL: CashFlowRule = {
  id: "cf-one-off",
  name: "Vacation",
  direction: "withdrawal",
  amount: 25_000,
  targetInstrumentId: ELIGIBLE_SAVINGS.id,
  schedule: { kind: "one_off", date: "2026-12-01" },
};

const RULE_RECURRING_CONTRIBUTION: CashFlowRule = {
  id: "cf-monthly",
  name: "Salary top-up",
  direction: "contribution",
  amount: 30_000,
  targetInstrumentId: ELIGIBLE_SAVINGS.id,
  schedule: {
    kind: "recurring",
    cadence: "monthly",
    startDate: "2026-10-01",
    dayOfMonth: 15,
  },
};

const RULE_ORPHANED: CashFlowRule = {
  id: "cf-orphan",
  name: "Orphaned transfer",
  direction: "contribution",
  amount: 10_000,
  targetInstrumentId: "inst-deleted",
  schedule: { kind: "one_off", date: "2026-11-01" },
};

const RULE_INCOMPATIBLE: CashFlowRule = {
  id: "cf-incompatible",
  name: "Blocked top-up",
  direction: "contribution",
  amount: 500,
  targetInstrumentId: LOCKED_DEPOSIT.id,
  schedule: { kind: "one_off", date: "2026-11-15" },
};

describe("CashFlowsSection", () => {
  beforeEach(() => {
    useSettingsStore.getState().setLocale("en");
    usePortfolioStore.getState().replacePortfolio(
      {
        instruments: [ELIGIBLE_SAVINGS, LOCKED_DEPOSIT],
        cashFlowRules: [
          RULE_ONE_OFF_WITHDRAWAL,
          RULE_RECURRING_CONTRIBUTION,
          RULE_ORPHANED,
          RULE_INCOMPATIBLE,
        ],
        calculationAnchorDate: ANCHOR_DATE,
        horizonMonths: 12,
      },
      { commitAsBaseline: true },
    );
  });

  it("renders stable rule order, separate Schedule and Account lines, signed native amounts and warnings", async () => {
    const onAddCashFlow = jest.fn();
    const onEditCashFlow = jest.fn();
    const instruments: readonly ProjectionInstrument[] = [
      ELIGIBLE_SAVINGS,
      LOCKED_DEPOSIT,
    ];
    const instrumentsById = new Map<InstrumentId, ProjectionInstrument>(
      instruments.map((item) => [item.id, item]),
    );

    await render(
      <CashFlowsSection
        instruments={instruments}
        instrumentsById={instrumentsById}
        cashFlowRules={[
          RULE_ONE_OFF_WITHDRAWAL,
          RULE_ORPHANED,
          RULE_INCOMPATIBLE,
          RULE_RECURRING_CONTRIBUTION,
        ]}
        calculationAnchorDate={ANCHOR_DATE}
        onAddCashFlow={onAddCashFlow}
        onEditCashFlow={onEditCashFlow}
      />,
    );

    expect(screen.getByText("Cash Flow Rules (4)")).toBeTruthy();
    expect(screen.getByText("Recurring and one-off cash flows")).toBeTruthy();

    const rows = screen.getAllByTestId(/^cash-flow-row-/);
    expect(rows.map((node) => node.props.testID)).toEqual([
      "cash-flow-row-cf-monthly",
      "cash-flow-row-cf-incompatible",
      "cash-flow-row-cf-orphan",
      "cash-flow-row-cf-one-off",
    ]);

    expect(screen.getAllByText(/Schedule:/)).toHaveLength(4);
    expect(screen.getAllByText(/Account:/)).toHaveLength(4);
    expect(screen.getByText("+₽30,000.00")).toBeTruthy();
    expect(screen.getByText("-₽25,000.00")).toBeTruthy();
    expect(screen.getByText("+$500.00")).toBeTruthy();
    expect(screen.getByText("+10,000")).toBeTruthy();

    expect(screen.getAllByText(/Bank E Savings \(RUB\) · 12\.2%/)).toHaveLength(
      2,
    );
    expect(screen.getByText(/Missing target/)).toBeTruthy();
    expect(screen.getByText(/Not replenishable/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Add Cash Flow"));
    expect(onAddCashFlow).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByLabelText("Edit Orphaned transfer"));
    expect(onEditCashFlow).toHaveBeenCalledWith(RULE_ORPHANED);
  });

  it("distinguishes empty rules with eligible targets vs no eligible targets", async () => {
    const onAddCashFlow = jest.fn();
    const { rerender } = await render(
      <CashFlowsSection
        instruments={[ELIGIBLE_SAVINGS]}
        instrumentsById={new Map([[ELIGIBLE_SAVINGS.id, ELIGIBLE_SAVINGS]])}
        cashFlowRules={[]}
        calculationAnchorDate={ANCHOR_DATE}
        onAddCashFlow={onAddCashFlow}
        onEditCashFlow={jest.fn()}
      />,
    );

    expect(screen.getByText("No cash flow rules yet")).toBeTruthy();
    expect(screen.getByText("Add Cash Flow")).toBeTruthy();

    await rerender(
      <CashFlowsSection
        instruments={[LOCKED_DEPOSIT]}
        instrumentsById={new Map([[LOCKED_DEPOSIT.id, LOCKED_DEPOSIT]])}
        cashFlowRules={[]}
        calculationAnchorDate={ANCHOR_DATE}
        onAddCashFlow={onAddCashFlow}
        onEditCashFlow={jest.fn()}
      />,
    );

    expect(screen.getByText("No eligible instruments")).toBeTruthy();
    expect(screen.queryByText("Add Cash Flow")).toBeNull();
  });

  it("keeps orphaned rule editable when no instruments exist", async () => {
    const onEditCashFlow = jest.fn();
    await render(
      <CashFlowsSection
        instruments={[]}
        instrumentsById={new Map()}
        cashFlowRules={[RULE_ORPHANED]}
        calculationAnchorDate={ANCHOR_DATE}
        onAddCashFlow={jest.fn()}
        onEditCashFlow={onEditCashFlow}
      />,
    );

    expect(screen.getByText("Cash Flow Rules (1)")).toBeTruthy();
    expect(screen.getByText(/Missing target/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Edit Orphaned transfer"));
    expect(onEditCashFlow).toHaveBeenCalledWith(RULE_ORPHANED);
  });

  it("renders New and Edited badges with draft highlights and preserves target-warning precedence", async () => {
    const newRule: CashFlowRule = {
      id: "cf-new-valid",
      name: "Bonus deposit",
      direction: "contribution",
      amount: 15_000,
      targetInstrumentId: ELIGIBLE_SAVINGS.id,
      schedule: { kind: "one_off", date: "2026-12-15" },
    };
    const editedRule: CashFlowRule = {
      ...RULE_RECURRING_CONTRIBUTION,
      amount: 35_000,
    };
    const editedIncompatibleRule: CashFlowRule = {
      ...RULE_INCOMPATIBLE,
      amount: 750,
    };

    usePortfolioStore.getState().replacePortfolio(
      {
        instruments: [ELIGIBLE_SAVINGS, LOCKED_DEPOSIT],
        cashFlowRules: [
          RULE_ONE_OFF_WITHDRAWAL,
          RULE_RECURRING_CONTRIBUTION,
          RULE_INCOMPATIBLE,
        ],
        calculationAnchorDate: ANCHOR_DATE,
        horizonMonths: 12,
      },
      { commitAsBaseline: true },
    );

    await act(() => {
      usePortfolioStore.getState().addCashFlowRule(newRule);
      usePortfolioStore.getState().updateCashFlowRule(editedRule);
      usePortfolioStore.getState().updateCashFlowRule(editedIncompatibleRule);
    });

    const instruments: readonly ProjectionInstrument[] = [
      ELIGIBLE_SAVINGS,
      LOCKED_DEPOSIT,
    ];
    const instrumentsById = new Map<InstrumentId, ProjectionInstrument>(
      instruments.map((item) => [item.id, item]),
    );

    await render(
      <CashFlowsSection
        instruments={instruments}
        instrumentsById={instrumentsById}
        cashFlowRules={[
          RULE_ONE_OFF_WITHDRAWAL,
          editedRule,
          newRule,
          editedIncompatibleRule,
        ]}
        calculationAnchorDate={ANCHOR_DATE}
        onAddCashFlow={jest.fn()}
        onEditCashFlow={jest.fn()}
      />,
    );

    const newRow = screen.getByTestId(`cash-flow-row-${newRule.id}`);
    expect(within(newRow).getByText("New")).toBeTruthy();
    expect(String(newRow.props.className)).toContain("bg-warning-muted/20");

    const editedRow = screen.getByTestId(`cash-flow-row-${editedRule.id}`);
    expect(within(editedRow).getByText("Edited")).toBeTruthy();
    expect(String(editedRow.props.className)).toContain("bg-warning-muted/20");

    const unchangedRow = screen.getByTestId(
      `cash-flow-row-${RULE_ONE_OFF_WITHDRAWAL.id}`,
    );
    expect(within(unchangedRow).queryByText("New")).toBeNull();
    expect(within(unchangedRow).queryByText("Edited")).toBeNull();
    expect(String(unchangedRow.props.className)).not.toContain(
      "bg-warning-muted/20",
    );

    // target-issue row keeps its Edited badge without applying competing draft highlight container
    const incompatibleRow = screen.getByTestId(
      `cash-flow-row-${editedIncompatibleRule.id}`,
    );
    expect(within(incompatibleRow).getByText("Edited")).toBeTruthy();
    expect(within(incompatibleRow).getByText(/Not replenishable/)).toBeTruthy();
    expect(String(incompatibleRow.props.className)).not.toContain(
      "bg-warning-muted/20",
    );
  });
});
