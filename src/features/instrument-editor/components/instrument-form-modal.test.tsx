import { InstrumentFormModal } from "@/features/instrument-editor/components/instrument-form-modal";
import { createInstrumentLabels } from "@/features/portfolio/utils/instrument-labels";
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
import { createTermDeposit } from "../../../../tests/fixtures/instruments";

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

interface MockChildrenProps {
  readonly children?: React.ReactNode;
}

interface MockSheetModalProps {
  readonly onRequestClose?: () => void;
  readonly children?: React.ReactNode;
}

interface MockToggleContext {
  readonly value?: string;
  readonly onValueChange?: (val: string) => void;
}

interface MockToggleRootProps extends MockToggleContext {
  readonly children?: React.ReactNode;
}

interface MockToggleItemProps {
  readonly value: string;
  readonly children?: React.ReactNode;
}

interface MockCollapsibleProps {
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly children?: React.ReactNode;
}

interface MockSelectFieldProps {
  readonly label: string;
}

interface MockDateFieldProps {
  readonly label: string;
  readonly value: string;
}

interface MockSwitchFieldProps {
  readonly label: string;
}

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

jest.mock("@/ui/sheet-modal", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    SheetModal: ({ onRequestClose, children }: MockSheetModalProps) => (
      <rn.View>
        <rn.Pressable
          testID="sheet-request-close"
          onPress={() => onRequestClose?.()}
        />
        {children}
      </rn.View>
    ),
    SheetModalContent: ({ children }: MockChildrenProps) => (
      <rn.View>{children}</rn.View>
    ),
    SheetModalHeader: ({ children }: MockChildrenProps) => (
      <rn.View>{children}</rn.View>
    ),
    SheetModalTitle: ({ children }: MockChildrenProps) => (
      <rn.Text>{children}</rn.Text>
    ),
    SheetModalDescription: ({ children }: MockChildrenProps) => (
      <rn.Text>{children}</rn.Text>
    ),
    SheetModalClose: () => null,
    SheetModalBody: ({ children }: MockChildrenProps) => (
      <rn.View>{children}</rn.View>
    ),
    SheetModalFooter: ({ children }: MockChildrenProps) => (
      <rn.View>{children}</rn.View>
    ),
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

  const Portal = ({ children }: MockChildrenProps) => <>{children}</>;
  const Overlay = ({ children }: MockChildrenProps) => (
    <rn.View>{children}</rn.View>
  );
  const Content = ({ children }: MockChildrenProps) => (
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
    NativeOverlayWindow: ({ children }: MockChildrenProps) => <>{children}</>,
    NativeSheetContainer: ({ children }: MockChildrenProps) => <>{children}</>,
  };
});

jest.mock("@/ui/native-only-animated-view", () => ({
  NativeOnlyAnimatedView: ({ children }: MockChildrenProps) => <>{children}</>,
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: MockChildrenProps) => children,
}));

jest.mock("@rn-primitives/toggle-group", () => {
  const react = jest.requireActual<typeof import("react")>("react");
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  const Ctx = react.createContext<MockToggleContext>({});
  return {
    Root: ({ value, onValueChange, children }: MockToggleRootProps) => (
      <Ctx.Provider value={{ value, onValueChange }}>
        <rn.View>{children}</rn.View>
      </Ctx.Provider>
    ),
    Item: ({ value, children }: MockToggleItemProps) => {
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

jest.mock("@rn-primitives/collapsible", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    Root: ({ children }: MockCollapsibleProps) => <rn.View>{children}</rn.View>,
    Trigger: ({ children }: MockChildrenProps) => <rn.View>{children}</rn.View>,
    Content: ({ children }: MockChildrenProps) => <rn.View>{children}</rn.View>,
  };
});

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

jest.mock("uniwind", () => ({
  withUniwind: (Component: React.ComponentType<unknown>) => Component,
}));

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
  jest.clearAllMocks();
  scheduledCallback = undefined;
  useSettingsStore.getState().setLocale("en");
  mockWorkingDraft = {
    calculationAnchorDate: "2026-01-01",
    horizonMonths: 12,
    instruments: [unnamedDeposit],
    cashFlowRules: [],
  };
});

afterEach(async () => {
  await cleanup();
  scheduledCallback = undefined;
  useSettingsStore.getState().setLocale("en");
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
    const ruLabels = createInstrumentLabels(ruI18n);
    const expectedToast = ruI18n.t("portfolio.toast.instrumentDeleted", {
      name: ruLabels.displayName(unnamedDeposit),
    });

    expect(mockRemoveInstrument).toHaveBeenCalledWith("dep-unnamed");
    expect(mockToastSuccess).toHaveBeenCalledWith(expectedToast);
    expect(mockToastError).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
