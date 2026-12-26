import { InstrumentFormModal } from "@/features/instrument-editor/components/instrument-form-modal";
import { formatInstrumentDisplayName } from "@/features/portfolio/utils/instrument-labels";
import { getI18n } from "@/i18n/i18n";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { useSettingsStore } from "@/store/settings";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type * as React from "react";
import { createTermDeposit } from "../../../../tests/fixtures/instruments";

const mockAddInstrument = jest.fn();
const mockUpdateInstrument = jest.fn();
const mockRemoveInstrument = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();

let scheduledCallback: (() => void) | undefined;

const unnamedDeposit = createTermDeposit({
  id: "dep-unnamed",
  name: undefined,
  currency: "RUB",
});

let mockWorkingDraft: PortfolioSnapshot = {
  calculationAnchorDate: "2026-01-01",
  horizonMonths: 12,
  instruments: [unnamedDeposit],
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
  scheduleAfterDialogClose: (cb: () => void) => {
    scheduledCallback = cb;
  },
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

jest.mock("@rn-primitives/collapsible", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createCollapsibleMock(),
);

interface MockSelectFieldProps {
  readonly label: string;
}

jest.mock("@/features/form/components/form-select-field", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    FormSelectField: ({ label }: MockSelectFieldProps) => (
      <rn.View>
        <rn.Text>{label}</rn.Text>
      </rn.View>
    ),
  };
});

interface MockDateFieldProps {
  readonly label: string;
  readonly value: string;
}

jest.mock("@/features/form/components/form-date-field", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    FormDateField: ({ label, value }: MockDateFieldProps) => (
      <rn.View>
        <rn.Text>{label}</rn.Text>
        <rn.Text>{value}</rn.Text>
      </rn.View>
    ),
  };
});

interface MockSwitchFieldProps {
  readonly label: string;
}

jest.mock("@/features/form/components/form-switch-field", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    FormSwitchField: ({ label }: MockSwitchFieldProps) => (
      <rn.View>
        <rn.Text>{label}</rn.Text>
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
  scheduledCallback = undefined;
  mockWorkingDraft = {
    calculationAnchorDate: "2026-01-01",
    horizonMonths: 12,
    instruments: [unnamedDeposit],
    cashFlowRules: [],
  };
});

afterEach(() => {
  scheduledCallback = undefined;
});

describe("InstrumentFormModal", () => {
  it("formats deferred delete toast with a fresh coherent locale snapshot after locale switch", async () => {
    const onOpenChange = jest.fn();

    await render(
      <InstrumentFormModal
        open
        instrument={unnamedDeposit}
        onOpenChange={onOpenChange}
      />,
    );

    await fireEvent.press(screen.getByText("Delete Instrument"));
    await fireEvent.press(screen.getByText("Delete"));

    expect(scheduledCallback).toBeDefined();
    expect(mockRemoveInstrument).not.toHaveBeenCalled();

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    await act(() => {
      scheduledCallback?.();
    });

    const ruI18n = getI18n("ru");
    const expectedToast = ruI18n.t("portfolio.toast.instrumentDeleted", {
      name: formatInstrumentDisplayName(ruI18n, unnamedDeposit),
    });

    expect(mockRemoveInstrument).toHaveBeenCalledWith("dep-unnamed");
    expect(mockToastSuccess).toHaveBeenCalledWith(expectedToast);
    expect(mockToastError).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
