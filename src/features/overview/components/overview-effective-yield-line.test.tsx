import { createWindowSize } from "@/../tests/mocks/window-dimensions";
import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import { OverviewEffectiveYieldLine } from "@/features/overview/components/overview-effective-yield-line";
import { useSettingsStore } from "@/store/settings";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

let mockWindowDimensions = createWindowSize({ width: 390 });

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/window-dimensions")>(
      "@/../tests/mocks/window-dimensions",
    )
    .createWindowDimensionsMock(() => mockWindowDimensions),
);

jest.mock("@/ui/sheet-modal", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const {
    Pressable: RNPressable,
    Text,
    View: RNView,
  } = jest.requireActual<typeof import("react-native")>("react-native");

  interface MockSheetContextValue {
    readonly open: boolean;
    readonly setOpen: (open: boolean) => void;
  }

  const SheetContext = React.createContext<MockSheetContextValue>({
    open: false,
    setOpen: () => undefined,
  });

  interface MockSheetModalProps {
    readonly open?: boolean;
    readonly defaultOpen?: boolean;
    readonly onOpenChange?: (open: boolean) => void;
    readonly children?: React.ReactNode;
  }

  interface MockTriggerChildProps {
    readonly onPress?: (event: unknown) => void;
  }

  interface MockTriggerProps {
    readonly asChild?: boolean;
    readonly onPress?: (event: unknown) => void;
    readonly children?: React.ReactNode;
  }

  interface MockChildrenProps {
    readonly children?: React.ReactNode;
    readonly className?: string;
  }

  interface MockCloseProps {
    readonly accessibilityLabel?: string;
  }

  return {
    SheetModal: ({
      open: controlledOpen,
      defaultOpen = false,
      onOpenChange,
      children,
    }: MockSheetModalProps) => {
      const [uncontrolledOpen, setUncontrolledOpen] =
        React.useState(defaultOpen);
      const isControlled = controlledOpen !== undefined;
      const open = isControlled ? controlledOpen : uncontrolledOpen;
      const setOpen = (nextOpen: boolean): void => {
        if (!isControlled) setUncontrolledOpen(nextOpen);
        onOpenChange?.(nextOpen);
      };

      return (
        <SheetContext.Provider value={{ open, setOpen }}>
          <RNView>{children}</RNView>
        </SheetContext.Provider>
      );
    },
    SheetModalTrigger: ({ asChild, onPress, children }: MockTriggerProps) => {
      const { setOpen } = React.useContext(SheetContext);
      if (asChild && React.isValidElement<MockTriggerChildProps>(children)) {
        const childOnPress = children.props.onPress;
        return React.cloneElement(children, {
          onPress: (ev: unknown) => {
            setOpen(true);
            childOnPress?.(ev);
            onPress?.(ev);
          },
        });
      }
      return (
        <RNPressable
          onPress={(ev: unknown) => {
            setOpen(true);
            onPress?.(ev);
          }}
        >
          {children}
        </RNPressable>
      );
    },
    SheetModalContent: ({ children, className }: MockChildrenProps) => {
      const { open } = React.useContext(SheetContext);
      if (!open) return null;
      return (
        <RNView testID="sheet-modal-content" className={className}>
          {children}
        </RNView>
      );
    },
    SheetModalHeader: ({ children }: MockChildrenProps) => (
      <RNView>{children}</RNView>
    ),
    SheetModalTitle: ({ children }: MockChildrenProps) => (
      <Text>{children}</Text>
    ),
    SheetModalDescription: ({ children }: MockChildrenProps) => (
      <Text>{children}</Text>
    ),
    SheetModalClose: ({ accessibilityLabel }: MockCloseProps) => {
      const { setOpen } = React.useContext(SheetContext);
      return (
        <RNPressable
          testID="sheet-modal-close"
          accessibilityLabel={accessibilityLabel}
          onPress={() => setOpen(false)}
        />
      );
    },
    SheetModalBody: ({ children }: MockChildrenProps) => (
      <RNView>{children}</RNView>
    ),
  };
});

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

jest.mock("lucide-react-native", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/lucide")>(
      "@/../tests/mocks/lucide",
    )
    .createLucideIconsMock(),
);

const MULTI_CURRENCY_SUMMARY: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 1_450_000,
  monthlyPassiveIncome: 15_100,
  weightedNominalRate: 0.125,
  idleCapital: 0,
  perCurrencyRates: [
    {
      currency: "RUB",
      weightedRate: 0.165,
      totalBalanceNative: 1_000_000,
      activeCapitalShare: 0.69,
    },
    {
      currency: "USD",
      weightedRate: 0.045,
      totalBalanceNative: 5_000,
      activeCapitalShare: 0.31,
    },
  ],
};

const ZERO_CAPITAL_SUMMARY: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 0,
  monthlyPassiveIncome: 0,
  weightedNominalRate: 0,
  idleCapital: 0,
  perCurrencyRates: [],
};

describe("OverviewEffectiveYieldLine", () => {
  beforeEach(async () => {
    mockWindowDimensions = createWindowSize({ width: 390 });
    await act(() => {
      useSettingsStore.getState().setLocale("en");
    });
  });

  afterEach(async () => {
    await act(() => {
      useSettingsStore.getState().setLocale("en");
    });
  });

  it("renders mobile single-button layout with parenthesized currency rates and opens uncontrolled yield sheet", async () => {
    await render(
      <OverviewEffectiveYieldLine summary={MULTI_CURRENCY_SUMMARY} />,
    );

    const trigger = screen.getByTestId("effective-yield-trigger");
    expect(trigger.props.accessibilityRole).toBe("button");
    expect(trigger.props.accessibilityLabel).toBe(
      "Open effective portfolio yield breakdown",
    );
    expect(trigger.props.className).toContain("min-h-11");

    expect(screen.getByText("12.50% nominal")).toBeTruthy();
    expect(screen.getByText("(RUB 16.5% · USD 4.5%)")).toBeTruthy();
    expect(screen.queryByText("Effective Portfolio Yield")).toBeNull();

    await fireEvent.press(trigger);
    expect(screen.getByText("Effective Portfolio Yield")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("sheet-modal-close"));
    expect(screen.queryByText("Effective Portfolio Yield")).toBeNull();
  });

  it("renders desktop split layout without parentheses and opens uncontrolled yield sheet", async () => {
    mockWindowDimensions = createWindowSize({ width: 1280, height: 800 });

    await render(
      <OverviewEffectiveYieldLine summary={MULTI_CURRENCY_SUMMARY} />,
    );

    const trigger = screen.getByTestId("effective-yield-trigger");
    expect(trigger.props.accessibilityRole).toBe("button");
    expect(trigger.props.className).not.toContain("min-h-11");

    expect(screen.getByText("12.50% nominal")).toBeTruthy();
    expect(screen.getByText("RUB 16.5% · USD 4.5%")).toBeTruthy();
    expect(screen.queryByText("(RUB 16.5% · USD 4.5%)")).toBeNull();
    expect(screen.queryByText("Effective Portfolio Yield")).toBeNull();

    await fireEvent.press(trigger);
    expect(screen.getByText("Effective Portfolio Yield")).toBeTruthy();
  });

  it("omits currency list and displays 0.00% when active capital is zero", async () => {
    await render(<OverviewEffectiveYieldLine summary={ZERO_CAPITAL_SUMMARY} />);

    expect(screen.getByText("0.00% nominal")).toBeTruthy();
    expect(screen.queryByText(/RUB|USD/)).toBeNull();

    await fireEvent.press(screen.getByTestId("effective-yield-trigger"));
    expect(screen.getByText("Effective Portfolio Yield")).toBeTruthy();
  });

  it("keeps desktop icon-only trigger hit target at least 32x32px when active capital is zero", async () => {
    mockWindowDimensions = createWindowSize({ width: 1280, height: 800 });

    await render(<OverviewEffectiveYieldLine summary={ZERO_CAPITAL_SUMMARY} />);

    const trigger = screen.getByTestId("effective-yield-trigger");
    expect(trigger.props.className).toContain("min-h-8");
    expect(trigger.props.className).toContain("min-w-8");
    expect(screen.getByText("0.00% nominal")).toBeTruthy();
    expect(screen.queryByText(/RUB|USD/)).toBeNull();

    await fireEvent.press(trigger);
    expect(screen.getByText("Effective Portfolio Yield")).toBeTruthy();
  });

  it("localizes yield line copy in en and ru", async () => {
    await render(
      <OverviewEffectiveYieldLine summary={MULTI_CURRENCY_SUMMARY} />,
    );

    expect(screen.getByText("12.50% nominal")).toBeTruthy();
    expect(screen.getByText("(RUB 16.5% · USD 4.5%)")).toBeTruthy();

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    expect(screen.getByText("12,50% номинал.")).toBeTruthy();
    expect(screen.getByText("(RUB 16,5% · USD 4,5%)")).toBeTruthy();
    expect(
      screen.getByTestId("effective-yield-trigger").props.accessibilityLabel,
    ).toBe("Открыть детали эффективной доходности портфеля");
  });
});
