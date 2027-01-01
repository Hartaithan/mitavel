import { createWindowSize } from "@/../tests/mocks/window-dimensions";
import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import { EffectiveYieldSheet } from "@/features/overview/components/effective-yield-sheet";
import { OverviewEffectiveYieldLine } from "@/features/overview/components/overview-effective-yield-line";
import { usePortfolioStore } from "@/store/portfolio";
import { useSettingsStore } from "@/store/settings";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Pressable } from "react-native";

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

const SUMMARY_RUB: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 180_000,
  monthlyPassiveIncome: 1_500,
  weightedNominalRate: 0.1,
  idleCapital: 0,
  perCurrencyRates: [
    {
      currency: "RUB",
      weightedRate: 0.15,
      totalBalanceNative: 90_000,
      activeCapitalShare: 0.5,
    },
    {
      currency: "USD",
      weightedRate: 0.05,
      totalBalanceNative: 1_000,
      activeCapitalShare: 0.5,
    },
  ],
};

const SUMMARY_USD: PortfolioSummaryReadModel = {
  displayCurrency: "USD",
  totalActiveCapital: 2_000,
  monthlyPassiveIncome: 16.67,
  weightedNominalRate: 0.1,
  idleCapital: 0,
  perCurrencyRates: [
    {
      currency: "USD",
      weightedRate: 0.05,
      totalBalanceNative: 1_000,
      activeCapitalShare: 0.5,
    },
    {
      currency: "RUB",
      weightedRate: 0.15,
      totalBalanceNative: 90_000,
      activeCapitalShare: 0.5,
    },
  ],
};

const SUMMARY_SINGLE_RUB: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 500_000,
  monthlyPassiveIncome: 6_250,
  weightedNominalRate: 0.15,
  idleCapital: 0,
  perCurrencyRates: [
    {
      currency: "RUB",
      weightedRate: 0.15,
      totalBalanceNative: 500_000,
      activeCapitalShare: 1,
    },
  ],
};

const SUMMARY_ZERO: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 0,
  monthlyPassiveIncome: 0,
  weightedNominalRate: 0,
  idleCapital: 0,
  perCurrencyRates: [],
};

const renderAndOpenSheet = async (
  summary: PortfolioSummaryReadModel,
): Promise<void> => {
  await render(
    <EffectiveYieldSheet summary={summary}>
      <Pressable testID="yield-sheet-trigger" />
    </EffectiveYieldSheet>,
  );
  await fireEvent.press(screen.getByTestId("yield-sheet-trigger"));
};

describe("EffectiveYieldSheet", () => {
  beforeEach(async () => {
    mockWindowDimensions = createWindowSize({ width: 390 });
    await act(() => {
      const settings = useSettingsStore.getState();
      settings.setLocale("en");
      settings.resetFxRates();
    });
  });

  afterEach(async () => {
    await act(() => {
      const settings = useSettingsStore.getState();
      settings.setLocale("en");
      settings.resetFxRates();
    });
  });

  it("does not mount sheet content until triggered and applies desktop width class when open", async () => {
    await render(
      <EffectiveYieldSheet summary={SUMMARY_RUB}>
        <Pressable testID="yield-sheet-trigger" />
      </EffectiveYieldSheet>,
    );

    expect(screen.queryByTestId("sheet-modal-content")).toBeNull();
    expect(screen.queryByText("Effective Portfolio Yield")).toBeNull();
    expect(screen.queryByText("Weighted nominal yield")).toBeNull();

    await fireEvent.press(screen.getByTestId("yield-sheet-trigger"));

    const content = screen.getByTestId("sheet-modal-content");
    expect(content.props.className).toContain("lg:max-w-md");
    expect(content.props.className).not.toContain("sm:max-w-md");
    expect(screen.getByText("Effective Portfolio Yield")).toBeTruthy();
  });

  it("renders Fisher breakdown, generic Fisher note, converted per-currency balances and RUB FX context", async () => {
    await renderAndOpenSheet(SUMMARY_RUB);

    expect(screen.getByText("Effective Portfolio Yield")).toBeTruthy();
    expect(
      screen.getByText("Annual rates weighted by active balance"),
    ).toBeTruthy();
    expect(screen.getByText("Weighted nominal yield")).toBeTruthy();
    expect(screen.getByText("After-tax (off)")).toBeTruthy();
    expect(screen.getByText("Real yield (off)")).toBeTruthy();
    expect(screen.getAllByText("10.00% p.a.")).toHaveLength(3);

    const fisherNote = screen.getByText(/Fisher equation:/);
    expect(fisherNote).toBeTruthy();
    expect(screen.queryByText(/6\.8%|12\.5%/)).toBeNull();

    expect(screen.getByText("Nominal yield by currency")).toBeTruthy();
    expect(
      screen.getByText("Weighted by active balance · 1 USD = 90 RUB"),
    ).toBeTruthy();

    expect(screen.getByText("RUB · 50%")).toBeTruthy();
    expect(screen.getByText("₽90,000")).toBeTruthy();
    expect(screen.getByText("15.0% p.a.")).toBeTruthy();

    expect(screen.getByText("USD · 50%")).toBeTruthy();
    expect(screen.getByText("$1,000 · ₽90,000")).toBeTruthy();
    expect(screen.getByText("5.0% p.a.")).toBeTruthy();
  });

  it("formats FX context and converted balances for USD display currency", async () => {
    await renderAndOpenSheet(SUMMARY_USD);

    expect(
      screen.getByText("Weighted by active balance · 1 RUB = 0.0111 USD"),
    ).toBeTruthy();
    expect(screen.getByText("$1,000")).toBeTruthy();
    expect(screen.getByText("₽90,000 · $1,000")).toBeTruthy();
  });

  it("omits FX pairs in subtitle for a single-currency active portfolio", async () => {
    await renderAndOpenSheet(SUMMARY_SINGLE_RUB);

    expect(screen.getByText("Weighted by active balance")).toBeTruthy();
    expect(screen.queryByText(/1 USD =|1 RUB =/)).toBeNull();
    expect(screen.getByText("RUB · 100%")).toBeTruthy();
    expect(screen.getByText("₽500,000")).toBeTruthy();
    expect(screen.getByText("15.0% p.a.")).toBeTruthy();
  });

  it("updates FX context and converted balances when manual FX rate changes", async () => {
    await renderAndOpenSheet(SUMMARY_RUB);

    expect(
      screen.getByText("Weighted by active balance · 1 USD = 90 RUB"),
    ).toBeTruthy();
    expect(screen.getByText("$1,000 · ₽90,000")).toBeTruthy();

    await act(() => {
      useSettingsStore.getState().setFxRate("USD", "RUB", 100);
    });

    expect(
      screen.getByText("Weighted by active balance · 1 USD = 100 RUB"),
    ).toBeTruthy();
    expect(screen.getByText("$1,000 · ₽100,000")).toBeTruthy();
  });

  it("handles zero active capital without division by zero or currency rows", async () => {
    await renderAndOpenSheet(SUMMARY_ZERO);

    expect(screen.getAllByText("0.00% p.a.")).toHaveLength(3);
    expect(screen.getByText("Weighted by active balance")).toBeTruthy();
    expect(
      screen.getByText("No active capital at the forecast anchor date."),
    ).toBeTruthy();
    expect(screen.queryByText(/RUB ·|USD ·/)).toBeNull();
  });

  it("opens from OverviewEffectiveYieldLine and dismisses cleanly without mutating workingDraft", async () => {
    const initialDraft = usePortfolioStore.getState().workingDraft;

    await render(<OverviewEffectiveYieldLine summary={SUMMARY_RUB} />);

    expect(screen.queryByText("Effective Portfolio Yield")).toBeNull();

    await fireEvent.press(screen.getByTestId("effective-yield-trigger"));
    expect(screen.getByText("Effective Portfolio Yield")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("sheet-modal-close"));
    expect(screen.queryByText("Effective Portfolio Yield")).toBeNull();
    expect(screen.getByTestId("effective-yield-trigger")).toBeTruthy();
    expect(usePortfolioStore.getState().workingDraft).toBe(initialDraft);
  });

  it("localizes sheet content in en and ru", async () => {
    await renderAndOpenSheet(SUMMARY_RUB);

    expect(screen.getByText("Effective Portfolio Yield")).toBeTruthy();
    expect(screen.getByText("After-tax (off)")).toBeTruthy();

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    expect(screen.getByText("Эффективная доходность портфеля")).toBeTruthy();
    expect(
      screen.getByText("Годовые ставки, взвешенные по активному балансу"),
    ).toBeTruthy();
    expect(screen.getByText("Средневзвешенная номинальная")).toBeTruthy();
    expect(screen.getByText("После налога (выкл.)")).toBeTruthy();
    expect(screen.getByText("Реальная доходность (выкл.)")).toBeTruthy();
    expect(screen.getAllByText("10,00% годовых")).toHaveLength(3);
    expect(screen.getByText("Номинальная доходность по валютам")).toBeTruthy();
    expect(
      screen.getByText("Взвешено по активному балансу · 1 USD = 90 RUB"),
    ).toBeTruthy();
    expect(
      screen.getByTestId("sheet-modal-close").props.accessibilityLabel,
    ).toBe("Закрыть");
  });
});
