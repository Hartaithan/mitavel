import { InstrumentFormModal } from "@/features/instrument-editor/components/instrument-form-modal";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type * as React from "react";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

const mockAddInstrument = jest.fn();
const mockUpdateInstrument = jest.fn();
const mockRemoveInstrument = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();

const baseDeposit = createTermDeposit({
  id: "dep-1",
  name: "Bank A Deposit",
  currency: "RUB",
  balance: 100_000,
  annualRate: 0.16,
  startDate: "2026-01-01",
  balanceAnchorDate: "2026-01-01",
  maturityDate: "2026-12-01",
});

const plannedDeposit = createTermDeposit({
  id: "dep-planned",
  name: "Planned Successor",
  currency: "RUB",
  balance: 25_000,
  annualRate: 0.15,
  startDate: "2026-12-01",
  balanceAnchorDate: "2026-12-01",
  maturityDate: "2027-12-01",
});

const replenishableSavings = createSavingsAccount({
  id: "sav-1",
  name: "Bank E Savings",
  currency: "RUB",
  balance: 50_000,
  annualRate: 0.12,
  startDate: "2026-01-01",
  balanceAnchorDate: "2026-01-01",
  capabilities: { replenishable: true, partialWithdrawalAllowed: true },
});

let mockWorkingDraft: PortfolioSnapshot = {
  calculationAnchorDate: "2026-01-01",
  horizonMonths: 12,
  instruments: [baseDeposit, plannedDeposit, replenishableSavings],
  cashFlowRules: [],
};

jest.mock("@/hooks/use-currency", () => ({
  useDisplayCurrency: () => "RUB",
}));

jest.mock("@/hooks/use-portfolio", () => ({
  useCalculationAnchorDate: () => mockWorkingDraft.calculationAnchorDate,
  useInstruments: () => mockWorkingDraft.instruments,
  useWorkingDraft: () => mockWorkingDraft,
  usePortfolioActions: () => ({
    addInstrument: mockAddInstrument,
    updateInstrument: mockUpdateInstrument,
    removeInstrument: mockRemoveInstrument,
  }),
}));

jest.mock("@/ui/toast", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

jest.mock("@/utils/modal-close-scheduler", () => ({
  scheduleAfterDialogClose: (cb: () => void) => cb(),
}));

jest.mock("@/ui/sheet-modal", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/sheet-modal")>(
      "../../../../tests/mocks/sheet-modal",
    )
    .createSheetModalMock(),
);

jest.mock("@rn-primitives/alert-dialog", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createAlertDialogMock(),
);

jest.mock("@/ui/bottom-sheet-surface", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/sheet-modal")>(
      "../../../../tests/mocks/sheet-modal",
    )
    .createBottomSheetSurfaceMock(),
);

interface MockChildrenProps {
  readonly children?: React.ReactNode;
}

jest.mock("@/ui/native-only-animated-view", () => ({
  NativeOnlyAnimatedView: ({ children }: MockChildrenProps) => <>{children}</>,
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("@rn-primitives/slot", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createSlotMock(),
);

jest.mock("@rn-primitives/toggle-group", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createToggleGroupMock(),
);

interface MockCollapsibleProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly children?: React.ReactNode;
}

interface MockCollapsibleTriggerProps {
  readonly children?: React.ReactNode;
}

interface MockCollapsibleContentProps {
  readonly children?: React.ReactNode;
}

jest.mock("@/ui/collapsible", () => {
  const react = jest.requireActual<typeof import("react")>("react");
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  const Ctx = react.createContext<{ open: boolean; toggle: () => void }>({
    open: false,
    toggle: () => {},
  });
  return {
    Collapsible: ({ open, onOpenChange, children }: MockCollapsibleProps) => (
      <Ctx.Provider value={{ open, toggle: () => onOpenChange(!open) }}>
        <rn.View>{children}</rn.View>
      </Ctx.Provider>
    ),
    CollapsibleTrigger: ({ children }: MockCollapsibleTriggerProps) => {
      const { toggle } = react.useContext(Ctx);
      return <rn.Pressable onPress={toggle}>{children}</rn.Pressable>;
    },
    CollapsibleContent: ({ children }: MockCollapsibleContentProps) => {
      const { open } = react.useContext(Ctx);
      return open ? <rn.View>{children}</rn.View> : null;
    },
  };
});

interface MockSwitchProps {
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
}

jest.mock("@/ui/switch", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    Switch: ({ checked, onCheckedChange }: MockSwitchProps) => (
      <rn.Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked }}
        onPress={() => onCheckedChange(!checked)}
      />
    ),
  };
});

interface MockSelectOptionItem {
  readonly value: string;
  readonly label?: string;
  readonly labelKey?: string;
}

interface MockSelectOptions {
  readonly items: readonly MockSelectOptionItem[];
}

interface MockSelectFieldProps {
  readonly label: string;
  readonly options: MockSelectOptions;
  readonly onValueChange: (val: string) => void;
  readonly description?: string;
  readonly error?: { readonly key: string };
}

jest.mock("@/features/form/components/form-select-field", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    FormSelectField: ({
      label,
      options,
      onValueChange,
      description,
      error,
    }: MockSelectFieldProps) => (
      <rn.View>
        <rn.Text>{label}</rn.Text>
        {options.items.map((item) => (
          <rn.Pressable
            key={`${label}-${item.value}`}
            onPress={() => onValueChange(item.value)}
          >
            <rn.Text>{item.label ?? item.labelKey}</rn.Text>
          </rn.Pressable>
        ))}
        {description !== undefined && <rn.Text>{description}</rn.Text>}
        {error !== undefined && <rn.Text>{error.key}</rn.Text>}
      </rn.View>
    ),
  };
});

interface MockDateFieldProps {
  readonly label: string;
  readonly value: string;
  readonly disabled?: boolean;
  readonly description?: string;
}

jest.mock("@/features/form/components/form-date-field", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    FormDateField: ({
      label,
      value,
      disabled,
      description,
    }: MockDateFieldProps) => (
      <rn.View>
        <rn.Text>{label}</rn.Text>
        <rn.Text>{value}</rn.Text>
        {disabled && <rn.Text>{`${label}:disabled`}</rn.Text>}
        {description !== undefined && <rn.Text>{description}</rn.Text>}
      </rn.View>
    ),
  };
});

jest.mock("@/ui/keyboard-accessory", () => ({
  KeyboardAccessory: () => null,
}));

jest.mock("uniwind", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/uniwind")>(
      "../../../../tests/mocks/uniwind",
    )
    .createUniwindMock(),
);

jest.mock("lucide-react-native", () => ({
  AlertCircle: () => null,
  AlertTriangle: () => null,
  CheckCircle2: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
  Info: () => null,
  Trash2: () => null,
}));

beforeEach(() => {
  mockAddInstrument.mockReset();
  mockUpdateInstrument.mockReset();
  mockRemoveInstrument.mockReset();
  mockToastSuccess.mockReset();
  mockToastError.mockReset();
  mockWorkingDraft = {
    calculationAnchorDate: "2026-01-01",
    horizonMonths: 12,
    instruments: [baseDeposit, plannedDeposit, replenishableSavings],
    cashFlowRules: [],
  };
});

describe("InstrumentFormModal", () => {
  it("renders draft submit labels, omits delete in create mode, and shows edit-only delete inside the body", async () => {
    const onOpenChange = jest.fn();

    const { rerender } = await render(
      <InstrumentFormModal open onOpenChange={onOpenChange} />,
    );

    expect(screen.getByText("Add to draft")).toBeTruthy();
    expect(screen.queryByText("Delete Instrument")).toBeNull();
    expect(screen.getByText("At maturity")).toBeTruthy();

    await rerender(
      <InstrumentFormModal
        open
        instrument={baseDeposit}
        onOpenChange={onOpenChange}
      />,
    );

    expect(screen.getByText("Apply to draft")).toBeTruthy();
    expect(screen.getByText("Delete Instrument")).toBeTruthy();
  });

  it("shows Planned badge and locked anchor date explanation for planned instruments", async () => {
    await render(
      <InstrumentFormModal
        open
        instrument={plannedDeposit}
        onOpenChange={jest.fn()}
      />,
    );

    expect(screen.getByText("Planned")).toBeTruthy();
    expect(screen.getByText("Opening addition (RUB)")).toBeTruthy();
    expect(screen.getByText("Balance anchor date:disabled")).toBeTruthy();
    expect(
      screen.getByText(
        "Locked to the start date. The opening balance takes effect on Dec 1, 2026, plus any rollover received.",
      ),
    ).toBeTruthy();
  });

  it("switches between Term Deposit and Savings layouts including At maturity and Payouts & Rules groups", async () => {
    await render(
      <InstrumentFormModal
        open
        instrument={baseDeposit}
        onOpenChange={jest.fn()}
      />,
    );

    // term deposit shows At maturity outside Payouts & Rules
    expect(screen.getByText("At maturity")).toBeTruthy();
    expect(screen.getByText("Withdraw · Dec 1, 2026")).toBeTruthy();

    // expand Payouts & Rules for term deposit
    await fireEvent.press(screen.getByText("Payouts & Rules"));
    expect(screen.getByText("How interest accrues")).toBeTruthy();
    expect(screen.getByText("On the daily balance")).toBeTruthy();
    expect(screen.getByText("When interest is paid")).toBeTruthy();
    expect(screen.getByText("Replenishable")).toBeTruthy();
    expect(screen.getByText("Partial withdrawal")).toBeTruthy();

    // select day_of_month and transfer routing to verify conditional fields
    await fireEvent.press(
      screen.getByText("portfolio.form.rules.payoutOptions.dayOfMonth"),
    );
    expect(screen.getByText("Payout day (1-31)")).toBeTruthy();

    await fireEvent.press(
      screen.getByText("portfolio.form.rules.routingOptions.transfer"),
    );
    expect(screen.getByText("Interest recipient")).toBeTruthy();

    // switch maturity action to rollover -> shows Successor and Rollover amount
    await fireEvent.press(
      screen.getByText("portfolio.form.rules.maturityOptions.rollover"),
    );
    expect(screen.getByText("Successor")).toBeTruthy();
    expect(screen.getByText("Rollover amount (RUB, optional)")).toBeTruthy();

    // convert to Savings -> hides At maturity, shows perpetual note and accrual basis select
    await fireEvent.press(screen.getByText("Savings"));
    expect(screen.queryByText("At maturity")).toBeNull();
    expect(
      screen.getByText("Perpetual account. No maturity date."),
    ).toBeTruthy();
    expect(screen.getByText("Accrual basis")).toBeTruthy();

    // switching to min monthly balance replaces payout schedule with explanation
    await fireEvent.press(
      screen.getByText("portfolio.form.rules.accrualOptions.minMonthlyBalance"),
    );
    expect(
      screen.getByText("Paid on the 1st of each month for this accrual basis."),
    ).toBeTruthy();
    expect(screen.queryByText("Payout schedule")).toBeNull();
  });

  it("guards dirty cancel and shows referenced deletion warning", async () => {
    const dependentDeposit: ProjectionInstrument = createTermDeposit({
      id: "dep-ref",
      name: "Linked Deposit",
      currency: "RUB",
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-1" },
    });
    mockWorkingDraft = {
      ...mockWorkingDraft,
      instruments: [baseDeposit, replenishableSavings, dependentDeposit],
    };

    const onOpenChange = jest.fn();
    await render(
      <InstrumentFormModal
        open
        instrument={replenishableSavings}
        onOpenChange={onOpenChange}
      />,
    );

    // dirty edit -> requestClose opens discard confirmation
    await fireEvent.changeText(
      screen.getByDisplayValue("Bank E Savings"),
      "Renamed Savings",
    );
    await fireEvent.press(screen.getByTestId("sheet-request-close"));
    expect(screen.getByText("Discard unsaved changes?")).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText("Keep editing"));
    expect(screen.queryByText("Discard unsaved changes?")).toBeNull();

    // open delete dialog -> shows reference warning
    await fireEvent.press(screen.getByText("Delete Instrument"));
    expect(screen.getByText("Delete Instrument?")).toBeTruthy();
    expect(
      screen.getByText("- Interest routing from Linked Deposit"),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText("Delete"));
    expect(mockRemoveInstrument).toHaveBeenCalledWith("sav-1");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
