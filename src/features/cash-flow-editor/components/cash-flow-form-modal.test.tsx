import { CashFlowFormModal } from "@/features/cash-flow-editor/components/cash-flow-form-modal";
import { createCashFlowDisplay } from "@/features/portfolio/utils/cash-flow-display";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import { getI18n } from "@/i18n/i18n";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { useSettingsStore } from "@/store/settings";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react-native";
import * as React from "react";
import { createSavingsAccount } from "../../../../tests/fixtures/instruments";

interface MockAlertDialogContext {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

interface MockRootProps {
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly children?: React.ReactNode;
}

interface MockPressProps {
  readonly onPress?: (event: unknown) => void;
  readonly disabled?: boolean;
  readonly children?: React.ReactNode;
}

const mockAddCashFlowRule = jest.fn();
const mockUpdateCashFlowRule = jest.fn();
const mockRemoveCashFlowRule = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();
const mockScheduleAfterDialogClose = jest.fn((cb: () => void) => cb());

const replenishableSavings = createSavingsAccount({
  id: "sav-1",
  name: "Bank E Savings",
  currency: "RUB",
  capabilities: { replenishable: true, partialWithdrawalAllowed: true },
});

let mockWorkingDraft: PortfolioSnapshot = {
  calculationAnchorDate: "2026-01-01",
  horizonMonths: 12,
  instruments: [replenishableSavings],
  cashFlowRules: [],
};

jest.mock("@/hooks/use-portfolio", () => ({
  useCalculationAnchorDate: () => mockWorkingDraft.calculationAnchorDate,
  useInstruments: () => mockWorkingDraft.instruments,
  useWorkingDraft: () => mockWorkingDraft,
  usePortfolioActions: () => ({
    addCashFlowRule: mockAddCashFlowRule,
    updateCashFlowRule: mockUpdateCashFlowRule,
    removeCashFlowRule: mockRemoveCashFlowRule,
  }),
}));

jest.mock("@/ui/toast", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

jest.mock("@/utils/modal-close-scheduler", () => ({
  scheduleAfterDialogClose: (cb: () => void) =>
    mockScheduleAfterDialogClose(cb),
}));

jest.mock("@/ui/sheet-modal", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    SheetModal: ({
      onRequestClose,
      children,
    }: {
      readonly onRequestClose?: () => void;
      readonly children?: React.ReactNode;
    }) => (
      <rn.View>
        <rn.Pressable
          testID="sheet-request-close"
          onPress={() => onRequestClose?.()}
        />
        {children}
      </rn.View>
    ),
    SheetModalContent: ({
      children,
    }: {
      readonly children?: React.ReactNode;
    }) => <rn.View>{children}</rn.View>,
    SheetModalHeader: ({
      children,
    }: {
      readonly children?: React.ReactNode;
    }) => <rn.View>{children}</rn.View>,
    SheetModalTitle: ({
      children,
    }: {
      readonly children?: React.ReactNode;
    }) => <rn.Text>{children}</rn.Text>,
    SheetModalDescription: ({
      children,
    }: {
      readonly children?: React.ReactNode;
    }) => <rn.Text>{children}</rn.Text>,
    SheetModalClose: () => null,
    SheetModalBody: ({ children }: { readonly children?: React.ReactNode }) => (
      <rn.View>{children}</rn.View>
    ),
    SheetModalFooter: ({
      children,
    }: {
      readonly children?: React.ReactNode;
    }) => <rn.View>{children}</rn.View>,
  };
});

jest.mock("@rn-primitives/alert-dialog", () => {
  const react = jest.requireActual<typeof import("react")>("react");
  const rn = jest.requireActual<typeof import("react-native")>("react-native");

  const Ctx = react.createContext<MockAlertDialogContext | null>(null);

  const useRootContext = (): MockAlertDialogContext => {
    const value = react.useContext(Ctx);
    if (!value) throw new Error("Missing AlertDialogCtx");
    return value;
  };

  const Root = ({ open = false, onOpenChange, children }: MockRootProps) => (
    <Ctx.Provider
      value={{
        open,
        onOpenChange: (nextOpen) => onOpenChange?.(nextOpen),
      }}
    >
      {open && children}
    </Ctx.Provider>
  );

  const Portal = ({ children }: { readonly children?: React.ReactNode }) => (
    <>{children}</>
  );
  const Overlay = ({ children }: { readonly children?: React.ReactNode }) => (
    <rn.View>{children}</rn.View>
  );
  const Content = ({ children }: { readonly children?: React.ReactNode }) => (
    <rn.View>{children}</rn.View>
  );

  const DismissButton = ({
    onPress,
    disabled,
    children,
    ...props
  }: MockPressProps) => {
    const { onOpenChange } = useRootContext();
    return (
      <rn.Pressable
        role="button"
        disabled={disabled}
        onPress={(ev: unknown) => {
          if (disabled) return;
          onOpenChange(false);
          onPress?.(ev);
        }}
        {...props}
      >
        {children}
      </rn.Pressable>
    );
  };

  const Trigger = (props: Record<string, unknown>) => (
    <rn.Pressable {...props} />
  );
  const Title = (props: Record<string, unknown>) => (
    <rn.Text role="heading" {...props} />
  );
  const Description = (props: Record<string, unknown>) => (
    <rn.Text {...props} />
  );

  return {
    Root,
    Trigger,
    Portal,
    Overlay,
    Content,
    Action: DismissButton,
    Cancel: DismissButton,
    Title,
    Description,
    useRootContext,
  };
});

jest.mock("@/ui/bottom-sheet-surface", () => {
  const zIndex = jest.requireActual<typeof import("@/constants/z-index")>(
    "@/constants/z-index",
  );
  return {
    BOTTOM_SHEET_SURFACE_CLASS: "bottom-sheet-surface",
    SHEET_BACKDROP_CLASS: "absolute inset-0 bg-black/60",
    SHEET_BACKDROP_ENTERING: {},
    SHEET_BACKDROP_EXITING: {},
    getBottomSheetLayerZIndex: (layer: keyof typeof zIndex.Z_INDEX) =>
      zIndex.Z_INDEX[layer],
    NativeOverlayWindow: ({
      children,
    }: {
      readonly children?: React.ReactNode;
    }) => <>{children}</>,
    NativeSheetContainer: ({
      children,
    }: {
      readonly children?: React.ReactNode;
    }) => <>{children}</>,
  };
});

jest.mock("@/ui/native-only-animated-view", () => ({
  NativeOnlyAnimatedView: ({
    children,
  }: {
    readonly children?: React.ReactNode;
  }) => <>{children}</>,
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: { readonly children?: React.ReactNode }) => children,
}));

jest.mock("@rn-primitives/toggle-group", () => {
  const react = jest.requireActual<typeof import("react")>("react");
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  const Ctx = react.createContext<{
    readonly value?: string;
    readonly onValueChange?: (val: string) => void;
  }>({});
  return {
    Root: ({
      value,
      onValueChange,
      children,
    }: {
      readonly value?: string;
      readonly onValueChange?: (val: string) => void;
      readonly children?: React.ReactNode;
    }) => (
      <Ctx.Provider value={{ value, onValueChange }}>
        <rn.View>{children}</rn.View>
      </Ctx.Provider>
    ),
    Item: ({
      value,
      children,
    }: {
      readonly value: string;
      readonly children?: React.ReactNode;
    }) => {
      const ctx = react.useContext(Ctx);
      return (
        <rn.Pressable role="button" onPress={() => ctx.onValueChange?.(value)}>
          {children}
        </rn.Pressable>
      );
    },
    useRootContext: () => react.useContext(Ctx),
    utils: {
      getIsSelected: (rootValue: string | undefined, itemValue: string) =>
        rootValue === itemValue,
    },
  };
});

jest.mock("@/features/form/components/form-select-field", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    FormSelectField: ({
      label,
      options,
      onValueChange,
      error,
    }: {
      readonly label: string;
      readonly options: {
        readonly items: readonly {
          readonly value: string;
          readonly label?: string;
          readonly labelKey?: string;
        }[];
      };
      readonly onValueChange: (val: string) => void;
      readonly error?: { readonly key: string };
    }) => (
      <rn.View>
        <rn.Text>{label}</rn.Text>
        {options.items.map((item) => (
          <rn.Pressable
            key={item.value}
            onPress={() => onValueChange(item.value)}
          >
            <rn.Text>{item.label ?? item.labelKey}</rn.Text>
          </rn.Pressable>
        ))}
        {error !== undefined && <rn.Text>{error.key}</rn.Text>}
      </rn.View>
    ),
  };
});

jest.mock("@/features/form/components/form-date-field", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    FormDateField: ({
      label,
      value,
    }: {
      readonly label: string;
      readonly value: string;
    }) => (
      <rn.View>
        <rn.Text>{label}</rn.Text>
        <rn.Text>{value}</rn.Text>
      </rn.View>
    ),
  };
});

jest.mock("@/ui/keyboard-accessory", () => ({
  KeyboardAccessory: () => null,
}));

jest.mock("uniwind", () => ({
  withUniwind: (Component: React.ComponentType<unknown>) => Component,
}));

jest.mock("lucide-react-native", () => ({
  AlertCircle: () => null,
  AlertTriangle: () => null,
  CheckCircle2: () => null,
  Info: () => null,
  Trash2: () => null,
}));

const existingRule: CashFlowRule = {
  id: "cf-1",
  name: "Salary transfer",
  direction: "contribution",
  targetInstrumentId: "sav-1",
  amount: 25_000,
  schedule: {
    kind: "recurring",
    cadence: "monthly",
    startDate: "2026-01-01",
  },
};

beforeEach(() => {
  jest.clearAllMocks();
  mockScheduleAfterDialogClose.mockImplementation((cb) => cb());
  useSettingsStore.getState().setLocale("en");
  mockWorkingDraft = {
    calculationAnchorDate: "2026-01-01",
    horizonMonths: 12,
    instruments: [replenishableSavings],
    cashFlowRules: [existingRule],
  };
});

afterEach(async () => {
  await cleanup();
  useSettingsStore.getState().setLocale("en");
  mockScheduleAfterDialogClose.mockImplementation((cb) => cb());
});

describe("CashFlowFormModal", () => {
  it("enforces dismiss priority: active dialog first, discard prompt when dirty, immediate close when clean", async () => {
    const onClose = jest.fn();

    await render(
      <CashFlowFormModal open rule={existingRule} onClose={onClose} />,
    );

    // clean form closes immediately on requestClose
    await fireEvent.press(screen.getByTestId("sheet-request-close"));
    expect(onClose).toHaveBeenCalledTimes(1);
    onClose.mockClear();

    // open delete dialog -> requestClose dismisses only the dialog
    await fireEvent.press(screen.getByText("Delete Rule"));
    expect(screen.getByText("Delete Cash Flow Rule?")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("sheet-request-close"));
    expect(screen.queryByText("Delete Cash Flow Rule?")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    // make draft dirty -> requestClose opens discard prompt
    await fireEvent.changeText(
      screen.getByDisplayValue("Salary transfer"),
      "Updated salary",
    );
    await fireEvent.press(screen.getByTestId("sheet-request-close"));
    expect(screen.getByText("Discard unsaved changes?")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();

    // canceling discard keeps modal open
    await fireEvent.press(screen.getByText("Keep editing"));
    expect(screen.queryByText("Discard unsaved changes?")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    // confirming discard closes modal
    await fireEvent.press(screen.getByTestId("sheet-request-close"));
    await fireEvent.press(screen.getByText("Discard"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("deletes a rule with a missing target by bypassing form validation", async () => {
    const orphanedRule: CashFlowRule = {
      id: "cf-orphan",
      name: "Orphan rule",
      direction: "contribution",
      targetInstrumentId: "deleted-inst",
      amount: 10_000,
      schedule: { kind: "one_off", date: "2026-03-01" },
    };
    mockWorkingDraft = {
      ...mockWorkingDraft,
      cashFlowRules: [orphanedRule],
    };
    const onClose = jest.fn();

    await render(
      <CashFlowFormModal open rule={orphanedRule} onClose={onClose} />,
    );

    // missing target warning is shown inline
    expect(
      screen.getByText("Selected target instrument no longer exists."),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText("Delete Rule"));
    await fireEvent.press(screen.getByText("Delete"));

    expect(mockRemoveCashFlowRule).toHaveBeenCalledWith("cf-orphan");
    expect(mockToastSuccess).toHaveBeenCalledWith("Deleted Orphan rule");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("submits valid edits, emits success toast, and closes modal", async () => {
    const onClose = jest.fn();

    await render(
      <CashFlowFormModal open rule={existingRule} onClose={onClose} />,
    );

    await fireEvent.changeText(screen.getByDisplayValue("25000"), "30000");
    await fireEvent.press(screen.getByText("Save Changes"));

    expect(mockUpdateCashFlowRule).toHaveBeenCalledWith({
      ...existingRule,
      amount: 30_000,
    });
    expect(mockToastSuccess).toHaveBeenCalledWith("Updated Salary transfer");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps validation errors inline without mutating store or emitting toast", async () => {
    const onClose = jest.fn();

    await render(<CashFlowFormModal open onClose={onClose} />);

    await fireEvent.press(screen.getByText("Create Rule"));

    expect(mockAddCashFlowRule).not.toHaveBeenCalled();
    expect(mockToastSuccess).not.toHaveBeenCalled();
    expect(mockToastError).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText("Enter an amount.")).toBeTruthy();
  });

  it("handles unexpected RangeError on save by emitting error toast and keeping modal open", async () => {
    mockUpdateCashFlowRule.mockImplementation(() => {
      throw new RangeError("Unexpected engine invariant error");
    });
    const onClose = jest.fn();

    await render(
      <CashFlowFormModal open rule={existingRule} onClose={onClose} />,
    );

    await fireEvent.press(screen.getByText("Save Changes"));

    expect(mockUpdateCashFlowRule).toHaveBeenCalledTimes(1);
    expect(mockToastError).toHaveBeenCalledWith(
      "Could not save cash flow rule. Please review your inputs.",
    );
    expect(mockToastSuccess).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("formats deferred delete toast with current locale after locale switch", async () => {
    let deferredCallback: (() => void) | undefined;
    mockScheduleAfterDialogClose.mockImplementation((cb) => {
      deferredCallback = cb;
    });

    const unnamedRule: CashFlowRule = {
      id: "cf-unnamed",
      direction: "contribution",
      targetInstrumentId: "sav-1",
      amount: 5_000,
      schedule: { kind: "one_off", date: "2026-04-01" },
    };
    mockWorkingDraft = {
      ...mockWorkingDraft,
      cashFlowRules: [unnamedRule],
    };
    const onClose = jest.fn();

    await render(
      <CashFlowFormModal open rule={unnamedRule} onClose={onClose} />,
    );

    await fireEvent.press(screen.getByText("Delete Rule"));
    await fireEvent.press(screen.getByText("Delete"));

    expect(mockRemoveCashFlowRule).not.toHaveBeenCalled();
    expect(deferredCallback).toBeDefined();

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    await act(() => {
      deferredCallback?.();
    });

    const ruI18n = getI18n("ru");
    const expectedName = createCashFlowDisplay(ruI18n).displayName(unnamedRule);
    expect(mockRemoveCashFlowRule).toHaveBeenCalledWith("cf-unnamed");
    expect(mockToastSuccess).toHaveBeenCalledWith(
      ruI18n.t("cashFlows.toast.deleted", { name: expectedName }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
