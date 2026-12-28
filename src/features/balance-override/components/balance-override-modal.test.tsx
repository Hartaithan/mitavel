import { BalanceOverrideModal } from "@/features/balance-override/components/balance-override-modal";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { createTermDeposit } from "../../../../tests/fixtures/instruments";

const mockOverrideInstrumentBalance = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();

const deposit = createTermDeposit({
  id: "dep-override",
  name: "Bank A Deposit",
  currency: "RUB",
  balance: 100_000,
  annualRate: 0.16,
  startDate: "2026-01-01",
  balanceAnchorDate: "2026-01-01",
  maturityDate: "2026-12-01",
});

const mockWorkingDraft: PortfolioSnapshot = {
  calculationAnchorDate: "2026-01-01",
  horizonMonths: 12,
  instruments: [deposit],
  cashFlowRules: [],
};

jest.mock("@/hooks/use-portfolio", () => ({
  useCalculationAnchorDate: () => mockWorkingDraft.calculationAnchorDate,
  useWorkingDraft: () => mockWorkingDraft,
  usePortfolioActions: () => ({
    overrideInstrumentBalance: mockOverrideInstrumentBalance,
  }),
}));

jest.mock("@/ui/toast", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

jest.mock("@/ui/sheet-modal", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/sheet-modal")>(
      "../../../../tests/mocks/sheet-modal",
    )
    .createSheetModalMock(),
);

jest.mock("@rn-primitives/slot", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createSlotMock(),
);

interface MockDateFieldProps {
  readonly label: string;
  readonly value: string;
  readonly error?: { readonly key: string };
}

jest.mock("@/features/form/components/form-date-field", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    FormDateField: ({ label, value, error }: MockDateFieldProps) => (
      <rn.View>
        <rn.Text>{label}</rn.Text>
        <rn.Text>{value}</rn.Text>
        {error !== undefined && <rn.Text>{error.key}</rn.Text>}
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
  Info: () => null,
}));

beforeEach(() => {
  mockOverrideInstrumentBalance.mockReset();
  mockToastSuccess.mockReset();
  mockToastError.mockReset();
});

describe("BalanceOverrideModal", () => {
  it("keeps invalid input inline without mutating draft and closes cleanly on cancel", async () => {
    const onOpenChange = jest.fn();

    await render(
      <BalanceOverrideModal
        open
        instrument={deposit}
        onOpenChange={onOpenChange}
      />,
    );

    expect(screen.getByText("Bank A Deposit · 16.0% p.a.")).toBeTruthy();

    // submit empty input -> inline error, no draft mutation
    await fireEvent.press(screen.getByText("Apply Override"));
    expect(screen.getByText("Enter a balance.")).toBeTruthy();
    expect(mockOverrideInstrumentBalance).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();

    // cancel closes without calling overrideInstrumentBalance
    await fireEvent.press(screen.getByText("Cancel"));
    expect(mockOverrideInstrumentBalance).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("updates only balance and balanceAnchorDate on valid submit", async () => {
    const onOpenChange = jest.fn();

    await render(
      <BalanceOverrideModal
        open
        instrument={deposit}
        onOpenChange={onOpenChange}
      />,
    );

    await fireEvent.changeText(screen.getByPlaceholderText("0"), "105250.5");
    await fireEvent.press(screen.getByText("Apply Override"));

    expect(mockOverrideInstrumentBalance).toHaveBeenCalledTimes(1);
    expect(mockOverrideInstrumentBalance).toHaveBeenCalledWith(
      "dep-override",
      105_250.5,
      "2026-01-01",
    );
    expect(mockToastSuccess).toHaveBeenCalledWith(
      "Updated balance for Bank A Deposit",
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
