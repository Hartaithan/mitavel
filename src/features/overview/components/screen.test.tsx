import {
  createSavingsAccount,
  createTermDeposit,
} from "@/../tests/fixtures/instruments";
import { createWindowSize } from "@/../tests/mocks/window-dimensions";
import type {
  ForecastSeriesReadModel,
  ForecastSeriesRow,
  MaturityEventRow,
  MaturityEventsQueryParams,
  MaturityEventsReadModel,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import { OverviewScreen } from "@/features/overview/components/screen";
import {
  formatForecastRangeSubtitle,
  formatMonthKeyLabel,
} from "@/features/overview/utils/overview-format";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { InstrumentId } from "@/features/projection-engine/models/instrument";
import type { ReadModelStatus } from "@/features/read-model/models/status";
import { getI18n } from "@/i18n/i18n";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { usePortfolioStore } from "@/store/portfolio";
import { useSettingsStore } from "@/store/settings";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { PropsWithChildren } from "react";

const mockPush = jest.fn();
const mockToastInfo = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();

let mockWindowDimensions = createWindowSize({ width: 390 });

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/window-dimensions")>(
      "@/../tests/mocks/window-dimensions",
    )
    .createWindowDimensionsMock(() => mockWindowDimensions),
);

jest.mock("@/ui/toast", () => ({
  toast: {
    info: (...args: unknown[]) => mockToastInfo(...args),
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

jest.mock("@/utils/modal-close-scheduler", () => ({
  scheduleAfterDialogClose: (cb: () => void) => cb(),
}));

jest.mock("@/ui/sheet-modal", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { Pressable, Text, View } =
    jest.requireActual<typeof import("react-native")>("react-native");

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
    readonly onRequestClose?: () => void;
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
      onRequestClose,
      children,
    }: MockSheetModalProps) => {
      const [uncontrolledOpen, setUncontrolledOpen] =
        React.useState(defaultOpen);
      const isControlled = controlledOpen !== undefined;
      const open = isControlled ? controlledOpen : uncontrolledOpen;
      const setOpen = (nextOpen: boolean): void => {
        if (!nextOpen && onRequestClose !== undefined) {
          onRequestClose();
          return;
        }
        if (!isControlled) setUncontrolledOpen(nextOpen);
        onOpenChange?.(nextOpen);
      };

      return (
        <SheetContext.Provider value={{ open, setOpen }}>
          <View>
            {onRequestClose !== undefined && (
              <Pressable
                testID="sheet-request-close"
                onPress={() => onRequestClose()}
              />
            )}
            {children}
          </View>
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
        <Pressable
          onPress={(ev: unknown) => {
            setOpen(true);
            onPress?.(ev);
          }}
        >
          {children}
        </Pressable>
      );
    },
    SheetModalContent: ({ children, className }: MockChildrenProps) => {
      const { open } = React.useContext(SheetContext);
      if (!open) return null;
      return (
        <View testID="sheet-modal-content" className={className}>
          {children}
        </View>
      );
    },
    SheetModalHeader: ({ children }: MockChildrenProps) => (
      <View>{children}</View>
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
        <Pressable
          testID="sheet-modal-close"
          accessibilityLabel={accessibilityLabel}
          onPress={() => setOpen(false)}
        />
      );
    },
    SheetModalBody: ({ children }: MockChildrenProps) => (
      <View>{children}</View>
    ),
    SheetModalFooter: ({ children }: MockChildrenProps) => (
      <View>{children}</View>
    ),
  };
});

jest.mock("@/ui/bottom-sheet-surface", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/sheet-modal")>(
      "../../../../tests/mocks/sheet-modal",
    )
    .createBottomSheetSurfaceMock(),
);

jest.mock("@rn-primitives/slot", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createSlotMock(),
);

jest.mock("@rn-primitives/alert-dialog", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createAlertDialogMock(),
);

jest.mock("@/ui/native-only-animated-view", () => ({
  NativeOnlyAnimatedView: ({ children }: PropsWithChildren) => <>{children}</>,
}));

jest.mock("@/ui/keyboard-accessory", () => ({
  KeyboardAccessory: () => null,
}));

jest.mock("@/ui/collapsible", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/form-fields")>(
      "../../../../tests/mocks/form-fields",
    )
    .createCollapsibleMock(),
);

jest.mock("@/ui/switch", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/form-fields")>(
      "../../../../tests/mocks/form-fields",
    )
    .createSwitchMock(),
);

jest.mock("@/features/form/components/form-select-field", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/form-fields")>(
      "../../../../tests/mocks/form-fields",
    )
    .createFormSelectFieldMock(),
);

jest.mock("@/features/form/components/form-date-field", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/form-fields")>(
      "../../../../tests/mocks/form-fields",
    )
    .createFormDateFieldMock(),
);

jest.mock("uniwind", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/uniwind")>(
      "../../../../tests/mocks/uniwind",
    )
    .createUniwindMock(),
);

jest.mock("react-native-svg", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/react-native-svg")>(
      "@/../tests/mocks/react-native-svg",
    )
    .createReactNativeSvgMock(),
);

jest.mock("@/hooks/use-theme-color", () => ({
  useThemeColor: (vars: readonly string[]) => vars.map(() => "#c67a3f"),
}));

jest.mock("react-native-gesture-handler", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    usePanGesture: () => ({ kind: "pan" }),
    useTapGesture: () => ({ kind: "tap" }),
    useCompetingGestures: () => ({ kind: "competing" }),
    GestureDetector: ({ children }: PropsWithChildren) => (
      <rn.View testID="gesture-detector">{children}</rn.View>
    ),
  };
});

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("lucide-react-native", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/lucide")>(
      "../../../../tests/mocks/lucide",
    )
    .createLucideIconsMock(),
);

interface MockQueryState<TData> {
  readonly data: TData | undefined;
  readonly isError: boolean;
}

interface ForecastRowOptions {
  readonly openingCapital?: number;
  readonly monthlyContribution?: number;
  readonly monthlyAccrued?: number;
  readonly paidByMonth?: Readonly<Record<number, number>>;
  readonly endingIdleCapital?: number;
}

const formatTestMonthKey = (monthIndex: number): string => {
  const year = 2026 + Math.floor(monthIndex / 12);
  const month = String((monthIndex % 12) + 1).padStart(2, "0");
  return `${year}-${month}`;
};

const makeForecastRows = (
  horizonMonths: number,
  options: ForecastRowOptions = {},
): readonly ForecastSeriesRow[] => {
  const openingCapital = options.openingCapital ?? 1_000_000;
  const monthlyContribution = options.monthlyContribution ?? 10_000;
  const monthlyAccrued = options.monthlyAccrued ?? 12_500;
  const endingIdleCapital = options.endingIdleCapital ?? 0;

  return Array.from({ length: horizonMonths }, (_, idx) => {
    const monthIndex = idx + 1;
    const isLast = monthIndex === horizonMonths;
    const invested = openingCapital + monthIndex * monthlyContribution;
    const total = invested + monthIndex * monthlyAccrued;
    const idle = isLast ? endingIdleCapital : 0;
    const paid = options.paidByMonth?.[monthIndex] ?? monthlyAccrued;

    return {
      monthIndex,
      monthKey: formatTestMonthKey(monthIndex),
      activeBalanceDisplay: Math.max(0, total - idle),
      idleCapitalDisplay: idle,
      totalCapitalDisplay: total,
      investedCapitalDisplay: invested,
      netContributionsDisplay: monthlyContribution,
      paidInterestDisplay: paid,
      accruedInterestDisplay: monthlyAccrued,
      monthlyRunRateDisplay: monthlyAccrued,
      weightedRateDisplay: 0.15,
    };
  });
};

const DEFAULT_SUMMARY: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 900_000,
  monthlyPassiveIncome: 12_500,
  weightedNominalRate: 0.1,
  idleCapital: 100_000,
  perCurrencyRates: [
    {
      currency: "RUB",
      weightedRate: 0.15,
      totalBalanceNative: 450_000,
      activeCapitalShare: 0.5,
    },
    {
      currency: "USD",
      weightedRate: 0.05,
      totalBalanceNative: 5_000,
      activeCapitalShare: 0.5,
    },
  ],
};

interface MutableMockReadModelState {
  status: ReadModelStatus;
  summary: MockQueryState<PortfolioSummaryReadModel>;
  forecastOverride: MockQueryState<ForecastSeriesReadModel> | undefined;
  forecastOptions: ForecastRowOptions;
  maturities: MockQueryState<MaturityEventsReadModel>;
  lastForecastMonths: number | undefined;
  lastMaturityParams: MaturityEventsQueryParams | undefined;
}

const mockReadModelState: MutableMockReadModelState = {
  status: "ready",
  summary: { data: DEFAULT_SUMMARY, isError: false },
  forecastOverride: undefined,
  forecastOptions: {},
  maturities: {
    data: { displayCurrency: "RUB", rows: [] },
    isError: false,
  },
  lastForecastMonths: undefined,
  lastMaturityParams: undefined,
};

jest.mock("@/features/read-model/hooks/use-read-model-status", () => ({
  useReadModelStatus: () => mockReadModelState.status,
}));

jest.mock("@/features/read-model/hooks/use-portfolio-summary", () => ({
  usePortfolioSummary: () => mockReadModelState.summary,
}));

jest.mock("@/features/read-model/hooks/use-forecast-series", () => ({
  useForecastSeries: (months: number) => {
    mockReadModelState.lastForecastMonths = months;
    if (mockReadModelState.forecastOverride !== undefined) {
      return mockReadModelState.forecastOverride;
    }
    const summary = mockReadModelState.summary.data;
    const openingCapital = summary
      ? summary.totalActiveCapital + summary.idleCapital
      : 1_000_000;
    return {
      data: {
        displayCurrency: summary?.displayCurrency ?? "RUB",
        rows: makeForecastRows(months, {
          openingCapital,
          ...mockReadModelState.forecastOptions,
        }),
      },
      isError: false,
    };
  },
}));

jest.mock("@/features/read-model/hooks/use-maturity-events", () => ({
  useMaturityEvents: (params?: MaturityEventsQueryParams) => {
    mockReadModelState.lastMaturityParams = params;
    return mockReadModelState.maturities;
  },
}));

const ANCHOR_DATE = "2026-01-01" as CalendarDate;

const EMPTY_SNAPSHOT: PortfolioSnapshot = {
  calculationAnchorDate: ANCHOR_DATE,
  horizonMonths: 12,
  instruments: [],
  cashFlowRules: [],
};

const DEPOSIT_ONE = createTermDeposit({
  id: "dep-1",
  name: "Bank A Deposit",
  currency: "RUB",
  balance: 450_000,
  annualRate: 0.15,
  startDate: "2025-10-01",
  balanceAnchorDate: ANCHOR_DATE,
  maturityDate: "2026-06-15",
});

const SAVINGS_TWO = createSavingsAccount({
  id: "sav-2",
  name: "USD Reserve",
  currency: "USD",
  balance: 5_000,
  annualRate: 0.05,
  balanceAnchorDate: ANCHOR_DATE,
});

const makePopulatedSnapshot = (horizonMonths = 18): PortfolioSnapshot => ({
  calculationAnchorDate: ANCHOR_DATE,
  horizonMonths,
  instruments: [DEPOSIT_ONE, SAVINGS_TWO],
  cashFlowRules: [],
});

const makeMaturityEvent = (
  overrides: Partial<MaturityEventRow> = {},
): MaturityEventRow => ({
  id: 1,
  date: "2026-01-20" as CalendarDate,
  monthIndex: 1,
  instrumentId: "dep-1" as InstrumentId,
  instrumentName: "Bank A Deposit",
  currency: "RUB",
  actionKind: "withdraw",
  principalNative: 450_000,
  principalDisplay: 450_000,
  monthlyIncomeDeltaNative: -5_625,
  monthlyIncomeDeltaDisplay: -5_625,
  targetInstrumentId: null,
  ...overrides,
});

const resetPortfolioStore = (
  workingDraft: PortfolioSnapshot = EMPTY_SNAPSHOT,
  savedBaseline: PortfolioSnapshot = workingDraft,
): void => {
  usePortfolioStore.setState({
    workingDraft,
    savedBaseline,
    isDirty: workingDraft !== savedBaseline,
    storageUnavailable: false,
  });
};

const resetReadModelMocks = (): void => {
  mockReadModelState.status = "ready";
  mockReadModelState.summary = { data: DEFAULT_SUMMARY, isError: false };
  mockReadModelState.forecastOverride = undefined;
  mockReadModelState.forecastOptions = {};
  mockReadModelState.maturities = {
    data: { displayCurrency: "RUB", rows: [] },
    isError: false,
  };
  mockReadModelState.lastForecastMonths = undefined;
  mockReadModelState.lastMaturityParams = undefined;
};

const stepScrubber = async (
  direction: "increment" | "decrement",
  steps = 1,
): Promise<void> => {
  for (let i = 0; i < steps; i += 1) {
    await fireEvent(
      screen.getByTestId("projection-chart-scrubber"),
      "accessibilityAction",
      { nativeEvent: { actionName: direction } },
    );
  }
};

describe("OverviewScreen", () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockToastInfo.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
    mockWindowDimensions = createWindowSize({ width: 390 });
    const settings = useSettingsStore.getState();
    settings.setLocale("en");
    settings.setDisplayCurrency("RUB");
    settings.resetFxRates();
    resetPortfolioStore();
    resetReadModelMocks();
  });

  afterEach(async () => {
    await act(() => {
      const settings = useSettingsStore.getState();
      settings.setLocale("en");
      settings.setDisplayCurrency("RUB");
      settings.resetFxRates();
    });
  });

  it("renders onboarding empty state with actions and three capability highlights when empty", async () => {
    const en = getI18n("en");

    await render(<OverviewScreen />);

    expect(screen.getByText(en.t("nav.overview"))).toBeTruthy();
    expect(
      screen.getByText(en.t("overview.header.emptySubtitle")),
    ).toBeTruthy();
    expect(screen.getByTestId("overview-onboarding-empty-state")).toBeTruthy();
    expect(screen.getByText(en.t("overview.empty.title"))).toBeTruthy();
    expect(screen.getByText(en.t("overview.empty.description"))).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: en.t("overview.empty.addFirstInstrument"),
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: en.t("backup.importButton") }),
    ).toBeTruthy();

    expect(
      screen.getByText(en.t("overview.empty.highlights.taxAndInflationTitle")),
    ).toBeTruthy();
    expect(
      screen.getByText(
        en.t("overview.empty.highlights.taxAndInflationDescription"),
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(en.t("overview.empty.highlights.maturityAlertsTitle")),
    ).toBeTruthy();
    expect(
      screen.getByText(
        en.t("overview.empty.highlights.maturityAlertsDescription"),
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(en.t("overview.empty.highlights.expenseCoverageTitle")),
    ).toBeTruthy();
    expect(
      screen.getByText(
        en.t("overview.empty.highlights.expenseCoverageDescription"),
      ),
    ).toBeTruthy();

    expect(screen.queryByTestId("overview-layout-shell")).toBeNull();
    expect(screen.queryByText(en.t("draft.unsavedChanges"))).toBeNull();
  });

  it("creates the first instrument directly from Overview and transitions out of onboarding", async () => {
    const en = getI18n("en");

    await render(<OverviewScreen />);

    await fireEvent.press(
      screen.getByRole("button", {
        name: en.t("overview.empty.addFirstInstrument"),
      }),
    );

    expect(screen.getByText(en.t("portfolio.form.addTitle"))).toBeTruthy();

    await fireEvent.changeText(
      screen.getByPlaceholderText(en.t("portfolio.form.namePlaceholder")),
      "First Deposit",
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText(en.t("portfolio.form.balancePlaceholder")),
      "500000",
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText(en.t("portfolio.form.ratePlaceholder")),
      "18",
    );

    await fireEvent.press(
      screen.getByText(en.t("portfolio.form.createSubmit")),
    );

    const state = usePortfolioStore.getState();
    expect(state.workingDraft.instruments).toHaveLength(1);
    expect(state.workingDraft.instruments[0]?.name).toBe("First Deposit");
    expect(state.savedBaseline.instruments).toHaveLength(0);
    expect(state.isDirty).toBe(true);

    expect(mockToastSuccess).toHaveBeenCalledTimes(1);
    expect(mockToastSuccess).toHaveBeenCalledWith(
      en.t("portfolio.toast.instrumentCreated", { name: "First Deposit" }),
    );

    expect(screen.queryByText(en.t("portfolio.form.addTitle"))).toBeNull();
    expect(screen.queryByTestId("overview-onboarding-empty-state")).toBeNull();
    expect(
      screen.queryByText(en.t("overview.header.emptySubtitle")),
    ).toBeNull();
    expect(screen.getByTestId("overview-layout-shell")).toBeTruthy();
    expect(screen.getByTestId("overview-hero-total")).toBeTruthy();
    expect(screen.getByTestId("projection-chart-plot")).toBeTruthy();
    expect(screen.getByText(en.t("draft.unsavedChanges"))).toBeTruthy();
  });

  it("keeps onboarding visible and draft empty when dismissing the add modal without saving", async () => {
    const en = getI18n("en");

    await render(<OverviewScreen />);

    await fireEvent.press(
      screen.getByRole("button", {
        name: en.t("overview.empty.addFirstInstrument"),
      }),
    );
    expect(screen.getByText(en.t("portfolio.form.addTitle"))).toBeTruthy();

    await fireEvent.press(screen.getByText(en.t("common.cancel")));

    expect(screen.queryByText(en.t("portfolio.form.addTitle"))).toBeNull();
    expect(usePortfolioStore.getState().workingDraft.instruments).toHaveLength(
      0,
    );
    expect(screen.getByTestId("overview-onboarding-empty-state")).toBeTruthy();
  });

  it("emits the temporary backup-import info toast without mutating workingDraft", async () => {
    const en = getI18n("en");

    await render(<OverviewScreen />);

    await fireEvent.press(
      screen.getByRole("button", { name: en.t("backup.importButton") }),
    );

    expect(mockToastInfo).toHaveBeenCalledTimes(1);
    expect(mockToastInfo).toHaveBeenCalledWith(
      "JSON backup import is coming soon with backup settings.",
    );
    expect(usePortfolioStore.getState().workingDraft.instruments).toHaveLength(
      0,
    );
    expect(screen.getByTestId("overview-onboarding-empty-state")).toBeTruthy();
  });

  it("transitions out of onboarding when instruments are restored into workingDraft", async () => {
    const en = getI18n("en");
    const baselineWithDeposit: PortfolioSnapshot = {
      ...EMPTY_SNAPSHOT,
      instruments: [createTermDeposit({ id: "dep-1", name: "Bank A Deposit" })],
    };
    resetPortfolioStore(EMPTY_SNAPSHOT, baselineWithDeposit);

    await render(<OverviewScreen />);

    expect(screen.getByTestId("overview-onboarding-empty-state")).toBeTruthy();
    expect(screen.getByText(en.t("draft.unsavedChanges"))).toBeTruthy();

    await act(() => {
      usePortfolioStore.getState().revertDraftToBaseline();
    });

    expect(screen.queryByTestId("overview-onboarding-empty-state")).toBeNull();
    expect(screen.getByTestId("overview-layout-shell")).toBeTruthy();
    expect(screen.getByTestId("overview-hero-total")).toBeTruthy();
    expect(screen.queryByText(en.t("draft.unsavedChanges"))).toBeNull();
  });

  it("keeps WorkingDraftBar visible when the last instrument is removed from a saved baseline", async () => {
    const en = getI18n("en");
    const baselineWithDeposit: PortfolioSnapshot = {
      ...EMPTY_SNAPSHOT,
      instruments: [createTermDeposit({ id: "dep-1", name: "Bank A Deposit" })],
    };
    resetPortfolioStore(baselineWithDeposit, baselineWithDeposit);

    await render(<OverviewScreen />);

    expect(screen.queryByTestId("overview-onboarding-empty-state")).toBeNull();

    await act(() => {
      usePortfolioStore.getState().removeInstrument("dep-1");
    });

    expect(screen.getByTestId("overview-onboarding-empty-state")).toBeTruthy();
    expect(screen.getByText(en.t("draft.unsavedChanges"))).toBeTruthy();
    expect(
      screen.getByRole("button", { name: en.t("draft.revert") }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: en.t("draft.saveBaseline") }),
    ).toBeTruthy();
  });

  it("renders Russian onboarding copy, highlights, and accessible buttons when locale is ru", async () => {
    useSettingsStore.getState().setLocale("ru");
    const ru = getI18n("ru");

    await render(<OverviewScreen />);

    expect(screen.getByText(ru.t("nav.overview"))).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.header.emptySubtitle")),
    ).toBeTruthy();
    expect(screen.getByText(ru.t("overview.empty.title"))).toBeTruthy();
    expect(screen.getByText(ru.t("overview.empty.description"))).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: ru.t("overview.empty.addFirstInstrument"),
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: ru.t("backup.importButton") }),
    ).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.empty.highlights.taxAndInflationTitle")),
    ).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.empty.highlights.maturityAlertsTitle")),
    ).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.empty.highlights.expenseCoverageTitle")),
    ).toBeTruthy();
  });

  it("renders forecast header range subtitle, navigates to portfolio and maturities, and toggles urgent bell indicator", async () => {
    const en = getI18n("en");
    resetPortfolioStore(makePopulatedSnapshot(18));

    // idle capital > 0 shows urgent dot even without maturity events
    const { rerender } = await render(<OverviewScreen />);

    expect(
      screen.getByText(
        formatForecastRangeSubtitle(en, ANCHOR_DATE, formatTestMonthKey(18)),
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestId("overview-header-urgent-dot", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId("overview-header-search"));
    await fireEvent.press(screen.getByTestId("overview-header-maturities"));
    expect(mockPush).toHaveBeenNthCalledWith(1, "/portfolio");
    expect(mockPush).toHaveBeenNthCalledWith(2, "/maturities");

    // idle === 0 with unplanned withdraw maturity within 0..30 days keeps urgent dot
    mockReadModelState.summary = {
      data: { ...DEFAULT_SUMMARY, idleCapital: 0 },
      isError: false,
    };
    mockReadModelState.maturities = {
      data: {
        displayCurrency: "RUB",
        rows: [
          makeMaturityEvent({
            date: "2026-01-25" as CalendarDate,
            actionKind: "withdraw",
          }),
        ],
      },
      isError: false,
    };
    await rerender(<OverviewScreen />);
    expect(
      screen.getByTestId("overview-header-urgent-dot", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();

    // idle === 0 with rollover maturity within 30 days hides urgent dot
    mockReadModelState.maturities = {
      data: {
        displayCurrency: "RUB",
        rows: [
          makeMaturityEvent({
            date: "2026-01-25" as CalendarDate,
            actionKind: "rollover",
          }),
        ],
      },
      isError: false,
    };
    await rerender(<OverviewScreen />);
    expect(
      screen.queryByTestId("overview-header-urgent-dot", {
        includeHiddenElements: true,
      }),
    ).toBeNull();
  });

  it("renders hero KPIs with active plus idle balance, signed/zero income, and keeps hero invariant across horizon switches", async () => {
    const en = getI18n("en");
    resetPortfolioStore(makePopulatedSnapshot(18));

    const { rerender } = await render(<OverviewScreen />);

    expect(screen.getByText("2 instruments")).toBeTruthy();
    expect(screen.getByTestId("overview-hero-total")).toHaveTextContent(
      "1,000,000.00 RUB",
    );
    expect(screen.getByTestId("overview-hero-decimal")).toHaveTextContent(
      ".00",
    );
    expect(screen.getByTestId("overview-hero-currency")).toHaveTextContent(
      "RUB",
    );
    expect(
      screen.getByTestId("overview-hero-monthly-income"),
    ).toHaveTextContent("+₽12,500 / mo now");
    expect(screen.queryByText(en.t("draft.unsavedChanges"))).toBeNull();

    // switch horizon 18M -> 3Y
    await fireEvent.press(screen.getByTestId("projection-horizon-36"));

    expect(usePortfolioStore.getState().workingDraft.horizonMonths).toBe(36);
    expect(screen.getByText(en.t("draft.unsavedChanges"))).toBeTruthy();
    expect(
      screen.getByText(
        formatForecastRangeSubtitle(en, ANCHOR_DATE, formatTestMonthKey(36)),
      ),
    ).toBeTruthy();
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(36);
    expect(screen.getByText("Earned interest (3Y)")).toBeTruthy();

    // hero KPIs remain invariant across horizon changes
    expect(screen.getByTestId("overview-hero-total")).toHaveTextContent(
      "1,000,000.00 RUB",
    );
    expect(
      screen.getByTestId("overview-hero-monthly-income"),
    ).toHaveTextContent("+₽12,500 / mo now");
    expect(screen.getByText("2 instruments")).toBeTruthy();

    // zero monthly passive income renders without a + or - sign
    mockReadModelState.summary = {
      data: { ...DEFAULT_SUMMARY, monthlyPassiveIncome: 0 },
      isError: false,
    };
    await rerender(<OverviewScreen />);
    expect(
      screen.getByTestId("overview-hero-monthly-income"),
    ).toHaveTextContent("₽0 / mo now");
  });

  it("scrubs to maturity events excluding out-of-horizon events and resets scrub on draft revert and metric switches", async () => {
    resetPortfolioStore(makePopulatedSnapshot(18));
    mockReadModelState.maturities = {
      data: {
        displayCurrency: "RUB",
        rows: [
          makeMaturityEvent({
            id: 1,
            date: "2027-06-15" as CalendarDate,
            monthIndex: 17,
            instrumentName: "Bank A Deposit",
            actionKind: "withdraw",
          }),
          makeMaturityEvent({
            id: 2,
            date: "2028-03-15" as CalendarDate,
            monthIndex: 26,
            instrumentName: "Far Horizon Deposit",
            actionKind: "withdraw",
          }),
        ],
      },
      isError: false,
    };

    await render(<OverviewScreen />);

    // capital series has 19 points (index 0..18); out-of-horizon month 26 is excluded
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .max,
    ).toBe(18);
    expect(
      screen.getByTestId("projection-chart-point-detail"),
    ).toHaveTextContent("Regular accrual", { exact: false });

    // step back 1 from 18 -> 17 to inspect Bank A Deposit maturity
    await stepScrubber("decrement", 1);
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(17);
    expect(
      screen.getByTestId("projection-chart-point-detail"),
    ).toHaveTextContent("Bank A Deposit matures to idle", { exact: false });

    // switch Capital -> Monthly resets scrub to last Monthly index (17 for 18 rows)
    await fireEvent.press(screen.getByTestId("projection-metric-monthly"));
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(17);

    // returning to Capital without scrubbing in Monthly does not resurrect previous Capital index (17)
    await fireEvent.press(screen.getByTestId("projection-metric-capital"));
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(18);

    // scrub away in Monthly then switch back to Capital -> resets to last Capital index (18)
    await fireEvent.press(screen.getByTestId("projection-metric-monthly"));
    await stepScrubber("decrement", 3);
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(14);
    await fireEvent.press(screen.getByTestId("projection-metric-capital"));
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(18);

    // switch horizon to 36 (3Y), scrub away from end, then revert via WorkingDraftBar -> resets to 18
    await fireEvent.press(screen.getByTestId("projection-horizon-36"));
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(36);
    await stepScrubber("decrement", 10);
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(26);
    expect(
      screen.getByTestId("projection-chart-point-detail"),
    ).toHaveTextContent("Far Horizon Deposit matures to idle", {
      exact: false,
    });

    await fireEvent.press(screen.getByText("Revert"));
    await fireEvent.press(screen.getByText("Revert changes"));

    expect(usePortfolioStore.getState().workingDraft.horizonMonths).toBe(18);
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .now,
    ).toBe(18);
  });

  it("renders custom non-preset horizonMonths cleanly with no preset selected", async () => {
    resetPortfolioStore(makePopulatedSnapshot(24));

    await render(<OverviewScreen />);

    for (const months of [12, 18, 36, 60] as const) {
      expect(
        screen.getByTestId(`projection-horizon-${months}`).props
          .accessibilityState,
      ).toEqual({ selected: false });
    }
    expect(screen.getByText("Earned interest (24M)")).toBeTruthy();
    expect(
      screen.getByTestId("projection-chart-scrubber").props.accessibilityValue
        .max,
    ).toBe(24);
  });

  it("switches Monthly mode between Accrued and Paid including zero paid months and maturity lump sums", async () => {
    const en = getI18n("en");
    resetPortfolioStore(makePopulatedSnapshot(12));
    mockReadModelState.forecastOptions = {
      monthlyAccrued: 12_500,
      paidByMonth: {
        1: 0,
        2: 0,
        3: 0,
        4: 0,
        5: 0,
        6: 0,
        7: 0,
        8: 0,
        9: 0,
        10: 0,
        11: 0,
        12: 150_000,
      },
    };

    await render(<OverviewScreen />);

    await fireEvent.press(screen.getByTestId("projection-metric-monthly"));
    expect(
      screen.getByTestId("projection-basis-description"),
    ).toHaveTextContent(en.t("overview.chart.basisAccruedDescription"));
    expect(
      screen.getByTestId("projection-chart-readout-value", {
        includeHiddenElements: true,
      }),
    ).toHaveTextContent(
      en.formatters.formatCurrency(12_500, "RUB", {
        maximumFractionDigits: 0,
      }),
    );

    // switch to Paid -> last month (index 11, monthIndex 12) shows maturity lump sum 150,000
    await fireEvent.press(screen.getByTestId("projection-basis-paid"));
    expect(
      screen.getByTestId("projection-basis-description"),
    ).toHaveTextContent(en.t("overview.chart.basisPaidDescription"));
    expect(
      screen.getByTestId("projection-chart-readout-value", {
        includeHiddenElements: true,
      }),
    ).toHaveTextContent(
      en.formatters.formatCurrency(150_000, "RUB", {
        maximumFractionDigits: 0,
      }),
    );

    // scrub back to a zero-paid month (monthIndex 11) -> readout shows 0
    await stepScrubber("decrement", 1);
    expect(
      screen.getByTestId("projection-chart-readout-value", {
        includeHiddenElements: true,
      }),
    ).toHaveTextContent(
      en.formatters.formatCurrency(0, "RUB", { maximumFractionDigits: 0 }),
    );
  });

  it("opens and dismisses Effective Portfolio Yield sheet with Fisher breakdown, per-currency balances, and FX context without modifying draft", async () => {
    resetPortfolioStore(makePopulatedSnapshot(18));
    const draftBefore = usePortfolioStore.getState().workingDraft;

    await render(<OverviewScreen />);

    expect(screen.queryByText("Effective Portfolio Yield")).toBeNull();

    await fireEvent.press(screen.getByTestId("effective-yield-trigger"));

    expect(screen.getByText("Effective Portfolio Yield")).toBeTruthy();
    expect(screen.getByText("Weighted nominal yield")).toBeTruthy();
    expect(screen.getByText("After-tax (off)")).toBeTruthy();
    expect(screen.getByText("Real yield (off)")).toBeTruthy();
    expect(screen.getAllByText("10.00% p.a.")).toHaveLength(3);
    expect(screen.getByText(/Fisher equation:/)).toBeTruthy();
    expect(
      screen.getByText("Weighted by active balance · 1 USD = 90 RUB"),
    ).toBeTruthy();
    expect(screen.getByText("RUB · 50%")).toBeTruthy();
    expect(screen.getByText("₽450,000")).toBeTruthy();
    expect(screen.getByText("USD · 50%")).toBeTruthy();
    expect(screen.getByText("$5,000 · ₽450,000")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("sheet-modal-close"));

    expect(screen.queryByText("Effective Portfolio Yield")).toBeNull();
    expect(usePortfolioStore.getState().workingDraft).toBe(draftBefore);
  });

  it("renders horizon summary separating invested capital and earned interest and toggles idle-capital warning", async () => {
    resetPortfolioStore(makePopulatedSnapshot(12));
    mockReadModelState.forecastOptions = {
      openingCapital: 1_000_000,
      monthlyContribution: 10_000,
      monthlyAccrued: 15_000,
      endingIdleCapital: 250_000,
    };

    const { rerender } = await render(<OverviewScreen />);

    // invested = 1,000,000 + 12 * 10,000 = 1,120,000; earned = 12 * 15,000 = 180,000 (~16.1%)
    expect(screen.getByTestId("horizon-summary-invested")).toHaveTextContent(
      "₽1,120,000",
    );
    expect(screen.getByTestId("horizon-summary-opening-net")).toHaveTextContent(
      "Opening 1M · Net +120K",
    );
    expect(screen.getByTestId("horizon-summary-earned")).toHaveTextContent(
      "+₽180,000",
    );
    expect(screen.getByTestId("horizon-summary-earned-pct")).toHaveTextContent(
      "+16.1% on invested",
    );
    expect(screen.getByTestId("horizon-summary-idle-warning")).toBeTruthy();

    mockReadModelState.forecastOptions = {
      openingCapital: 1_000_000,
      monthlyContribution: 10_000,
      monthlyAccrued: 15_000,
      endingIdleCapital: 0,
    };
    await rerender(<OverviewScreen />);

    expect(screen.queryByTestId("horizon-summary-idle-warning")).toBeNull();
  });

  it("handles loading skeleton, error fallback variants with accessible header nav, stale-error banner, and maturity query failure", async () => {
    const en = getI18n("en");
    resetPortfolioStore(makePopulatedSnapshot(18));

    // 1. Loading skeleton while core queries are pending without data
    mockReadModelState.summary = { data: undefined, isError: false };
    mockReadModelState.forecastOverride = { data: undefined, isError: false };
    const { rerender } = await render(<OverviewScreen />);

    expect(screen.getByTestId("overview-loading-skeleton")).toBeTruthy();
    expect(screen.queryByTestId("overview-layout-shell")).toBeNull();

    // 2. Error fallback when readModelStatus === "error" with header nav still accessible
    mockReadModelState.status = "error";
    await rerender(<OverviewScreen />);

    expect(screen.getByTestId("overview-error-fallback")).toBeTruthy();
    expect(screen.getByText(en.t("overview.states.errorTitle"))).toBeTruthy();
    await fireEvent.press(screen.getByTestId("overview-header-search"));
    await fireEvent.press(screen.getByTestId("overview-header-maturities"));
    expect(mockPush).toHaveBeenNthCalledWith(1, "/portfolio");
    expect(mockPush).toHaveBeenNthCalledWith(2, "/maturities");

    // 3. Error fallback when core query fails without cached data
    mockReadModelState.status = "ready";
    mockReadModelState.summary = { data: undefined, isError: true };
    await rerender(<OverviewScreen />);
    expect(screen.getByTestId("overview-error-fallback")).toBeTruthy();

    // 4. Error fallback when forecast rows are empty
    mockReadModelState.summary = { data: DEFAULT_SUMMARY, isError: false };
    mockReadModelState.forecastOverride = {
      data: { displayCurrency: "RUB", rows: [] },
      isError: false,
    };
    await rerender(<OverviewScreen />);
    expect(screen.getByTestId("overview-error-fallback")).toBeTruthy();

    // 5. Stale-error banner preserves cached dashboard data
    mockReadModelState.forecastOverride = {
      data: { displayCurrency: "RUB", rows: makeForecastRows(18) },
      isError: true,
    };
    await rerender(<OverviewScreen />);

    expect(screen.getByTestId("overview-read-error-banner")).toBeTruthy();
    expect(
      screen.getByText(en.t("overview.states.staleDataBanner")),
    ).toBeTruthy();
    expect(screen.getByTestId("overview-layout-shell")).toBeTruthy();
    expect(screen.getByTestId("overview-hero-total")).toBeTruthy();

    // 6. Graceful degradation when only useMaturityEvents fails
    mockReadModelState.forecastOverride = undefined;
    mockReadModelState.maturities = { data: undefined, isError: true };
    await rerender(<OverviewScreen />);

    expect(screen.queryByTestId("overview-read-error-banner")).toBeNull();
    expect(screen.queryByTestId("overview-error-fallback")).toBeNull();
    expect(screen.getByTestId("overview-layout-shell")).toBeTruthy();
    expect(
      screen.getByTestId("projection-chart-point-detail"),
    ).toHaveTextContent(en.t("overview.chart.pointDetailNoEvents"), {
      exact: false,
    });
  });

  it("localizes non-empty Overview dashboard, effective yield sheet, and loading/error/stale states in ru", async () => {
    const ru = getI18n("ru");
    useSettingsStore.getState().setLocale("ru");
    resetPortfolioStore(makePopulatedSnapshot(18));

    const { rerender } = await render(<OverviewScreen />);

    expect(screen.getByText(ru.t("nav.overview"))).toBeTruthy();
    expect(
      screen.getByText(
        formatForecastRangeSubtitle(ru, ANCHOR_DATE, formatTestMonthKey(18)),
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.hero.totalPortfolioCurrent")),
    ).toBeTruthy();
    expect(screen.getByText(ru.t("overview.chart.title"))).toBeTruthy();
    expect(screen.getByText(ru.t("overview.chart.metricCapital"))).toBeTruthy();
    expect(screen.getByText(ru.t("overview.chart.metricMonthly"))).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.summary.investedCapital")),
    ).toBeTruthy();
    expect(
      screen.getByTestId("projection-chart-readout-date", {
        includeHiddenElements: true,
      }),
    ).toHaveTextContent(formatMonthKeyLabel(ru, formatTestMonthKey(18)));

    // open effective yield sheet in ru
    await fireEvent.press(screen.getByTestId("effective-yield-trigger"));
    expect(screen.getByText(ru.t("overview.yield.sheetTitle"))).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.yield.weightedNominalYield")),
    ).toBeTruthy();
    await fireEvent.press(screen.getByTestId("sheet-modal-close"));

    // stale-error banner in ru
    mockReadModelState.forecastOverride = {
      data: { displayCurrency: "RUB", rows: makeForecastRows(18) },
      isError: true,
    };
    await rerender(<OverviewScreen />);
    expect(
      screen.getByText(ru.t("overview.states.staleDataBanner")),
    ).toBeTruthy();

    // loading skeleton in ru
    mockReadModelState.summary = { data: undefined, isError: false };
    mockReadModelState.forecastOverride = { data: undefined, isError: false };
    await rerender(<OverviewScreen />);
    expect(
      screen.getByTestId("overview-loading-skeleton").props.accessibilityLabel,
    ).toBe(ru.t("overview.states.loadingLabel"));

    // error fallback in ru
    mockReadModelState.status = "error";
    await rerender(<OverviewScreen />);
    expect(screen.getByText(ru.t("overview.states.errorTitle"))).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.states.errorDescription")),
    ).toBeTruthy();
  });
});
