import { createWindowSize } from "@/../tests/mocks/window-dimensions";
import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import { EffectiveYieldSheet } from "@/features/overview/components/effective-yield-sheet";
import { OverviewEffectiveYieldLine } from "@/features/overview/components/overview-effective-yield-line";
import { usePortfolioStore } from "@/store/portfolio";
import { useSettingsStore } from "@/store/settings";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState, type FC } from "react";
import { View } from "react-native";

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
    Pressable,
    Text,
    View: RNView,
  } = jest.requireActual<typeof import("react-native")>("react-native");

  const CloseContext = React.createContext<(() => void) | undefined>(undefined);

  interface MockSheetModalProps {
    readonly onOpenChange?: (open: boolean) => void;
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
    SheetModal: ({ onOpenChange, children }: MockSheetModalProps) => (
      <CloseContext.Provider value={() => onOpenChange?.(false)}>
        <RNView>{children}</RNView>
      </CloseContext.Provider>
    ),
    SheetModalContent: ({ children, className }: MockChildrenProps) => (
      <RNView testID="sheet-modal-content" className={className}>
        {children}
      </RNView>
    ),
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
      const close = React.useContext(CloseContext);
      return (
        <Pressable
          testID="sheet-modal-close"
          accessibilityLabel={accessibilityLabel}
          onPress={() => close?.()}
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

interface InteractiveOverviewHarnessProps {
  readonly summary: PortfolioSummaryReadModel;
}

const InteractiveOverviewHarness: FC<InteractiveOverviewHarnessProps> = ({
  summary,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <View>
      <OverviewEffectiveYieldLine
        summary={summary}
        onOpenSheet={() => setOpen(true)}
      />
      <EffectiveYieldSheet
        open={open}
        onOpenChange={setOpen}
        summary={summary}
      />
    </View>
  );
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

  it("does not render sheet body when open is false", async () => {
    await render(
      <EffectiveYieldSheet
        open={false}
        onOpenChange={jest.fn()}
        summary={SUMMARY_RUB}
      />,
    );

    const content = screen.getByTestId("sheet-modal-content");
    expect(content.props.className).toContain("lg:max-w-md");
    expect(content.props.className).not.toContain("sm:max-w-md");
    expect(screen.queryByText("Effective Portfolio Yield")).toBeNull();
    expect(screen.queryByText("Weighted nominal yield")).toBeNull();
  });

  it("renders Fisher breakdown, generic Fisher note, converted per-currency balances and RUB FX context", async () => {
    await render(
      <EffectiveYieldSheet
        open
        onOpenChange={jest.fn()}
        summary={SUMMARY_RUB}
      />,
    );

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
    await render(
      <EffectiveYieldSheet
        open
        onOpenChange={jest.fn()}
        summary={SUMMARY_USD}
      />,
    );

    expect(
      screen.getByText("Weighted by active balance · 1 RUB = 0.0111 USD"),
    ).toBeTruthy();
    expect(screen.getByText("$1,000")).toBeTruthy();
    expect(screen.getByText("₽90,000 · $1,000")).toBeTruthy();
  });

  it("omits FX pairs in subtitle for a single-currency active portfolio", async () => {
    await render(
      <EffectiveYieldSheet
        open
        onOpenChange={jest.fn()}
        summary={SUMMARY_SINGLE_RUB}
      />,
    );

    expect(screen.getByText("Weighted by active balance")).toBeTruthy();
    expect(screen.queryByText(/1 USD =|1 RUB =/)).toBeNull();
    expect(screen.getByText("RUB · 100%")).toBeTruthy();
    expect(screen.getByText("₽500,000")).toBeTruthy();
    expect(screen.getByText("15.0% p.a.")).toBeTruthy();
  });

  it("updates FX context and converted balances when manual FX rate changes", async () => {
    await render(
      <EffectiveYieldSheet
        open
        onOpenChange={jest.fn()}
        summary={SUMMARY_RUB}
      />,
    );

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
    await render(
      <EffectiveYieldSheet
        open
        onOpenChange={jest.fn()}
        summary={SUMMARY_ZERO}
      />,
    );

    expect(screen.getAllByText("0.00% p.a.")).toHaveLength(3);
    expect(screen.getByText("Weighted by active balance")).toBeTruthy();
    expect(
      screen.getByText("No active capital at the forecast anchor date."),
    ).toBeTruthy();
    expect(screen.queryByText(/RUB ·|USD ·/)).toBeNull();
  });

  it("opens from OverviewEffectiveYieldLine and dismisses cleanly without mutating workingDraft", async () => {
    const initialDraft = usePortfolioStore.getState().workingDraft;

    await render(<InteractiveOverviewHarness summary={SUMMARY_RUB} />);

    expect(screen.queryByText("Effective Portfolio Yield")).toBeNull();

    await fireEvent.press(screen.getByTestId("effective-yield-trigger"));
    expect(screen.getByText("Effective Portfolio Yield")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("sheet-modal-close"));
    expect(screen.queryByText("Effective Portfolio Yield")).toBeNull();
    expect(screen.getByTestId("effective-yield-trigger")).toBeTruthy();
    expect(usePortfolioStore.getState().workingDraft).toBe(initialDraft);
  });

  it("localizes sheet content in en and ru", async () => {
    await render(
      <EffectiveYieldSheet
        open
        onOpenChange={jest.fn()}
        summary={SUMMARY_RUB}
      />,
    );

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
