import {
  createSavingsAccount,
  createTermDeposit,
} from "@/../tests/fixtures/instruments";
import { createWindowSize } from "@/../tests/mocks/window-dimensions";
import type {
  FilterCountsReadModel,
  PortfolioFilterKey,
  PortfolioInstrumentRow,
  PortfolioInstrumentsQueryParams,
  PortfolioInstrumentsReadModel,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import { PortfolioScreen } from "@/features/portfolio/components/screen";
import type { PortfolioModalState } from "@/features/portfolio/models/portfolio";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type { ReadModelStatus } from "@/features/read-model/models/status";
import { getI18n } from "@/i18n/i18n";
import { usePortfolioStore } from "@/store/portfolio";
import { useSettingsStore } from "@/store/settings";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import type { PropsWithChildren } from "react";

jest.mock("@rn-primitives/slot", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/rn-primitives")>(
      "@/../tests/mocks/rn-primitives",
    )
    .createSlotMock(),
);

jest.mock("@rn-primitives/alert-dialog", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/rn-primitives")>(
      "@/../tests/mocks/rn-primitives",
    )
    .createAlertDialogMock(),
);

jest.mock("@/ui/bottom-sheet-surface", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/sheet-modal")>(
      "@/../tests/mocks/sheet-modal",
    )
    .createBottomSheetSurfaceMock(),
);

jest.mock("@/ui/native-only-animated-view", () => ({
  NativeOnlyAnimatedView: ({ children }: PropsWithChildren) => <>{children}</>,
}));

const mockToastInfo = jest.fn();

jest.mock("@/ui/toast", () => ({
  toast: {
    info: (...args: unknown[]) => mockToastInfo(...args),
    success: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock("uniwind", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/uniwind")>(
      "@/../tests/mocks/uniwind",
    )
    .createUniwindMock(),
);

jest.mock("@/hooks/use-theme-color", () => ({
  useThemeColor: (vars: readonly string[]) => vars.map(() => "#cc6622"),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("lucide-react-native", () => ({
  AlertCircle: () => null,
  AlertTriangle: () => null,
  ArrowDownRight: () => null,
  ArrowLeftRight: () => null,
  ArrowRight: () => null,
  ArrowUpRight: () => null,
  CalendarClock: () => null,
  CheckCircle2: () => null,
  Info: () => null,
  Landmark: () => null,
  Pencil: () => null,
  PiggyBank: () => null,
  Plus: () => null,
  RotateCcw: () => null,
  Save: () => null,
  Search: () => null,
  SearchX: () => null,
  SlidersHorizontal: () => null,
  Upload: () => null,
  Wallet: () => null,
  X: () => null,
}));

interface MockQueryState<TData> {
  readonly data: TData | undefined;
  readonly isPending: boolean;
  readonly isFetching: boolean;
  readonly isError: boolean;
}

const mockReadModelState: {
  status: ReadModelStatus;
  summary: MockQueryState<PortfolioSummaryReadModel>;
  counts: MockQueryState<FilterCountsReadModel>;
  instruments: MockQueryState<PortfolioInstrumentsReadModel>;
  lastInstrumentsParams: PortfolioInstrumentsQueryParams | undefined;
  filterInstruments?: (
    params: PortfolioInstrumentsQueryParams | undefined,
  ) => MockQueryState<PortfolioInstrumentsReadModel>;
} = {
  status: "ready",
  summary: {
    data: undefined,
    isPending: true,
    isFetching: true,
    isError: false,
  },
  counts: {
    data: undefined,
    isPending: true,
    isFetching: true,
    isError: false,
  },
  instruments: {
    data: undefined,
    isPending: true,
    isFetching: true,
    isError: false,
  },
  lastInstrumentsParams: undefined,
};

jest.mock("@/features/read-model/hooks/use-read-model-status", () => ({
  useReadModelStatus: () => mockReadModelState.status,
}));

jest.mock("@/features/read-model/hooks/use-portfolio-summary", () => ({
  usePortfolioSummary: () => mockReadModelState.summary,
}));

jest.mock("@/features/read-model/hooks/use-filter-counts", () => ({
  useFilterCounts: () => mockReadModelState.counts,
}));

jest.mock("@/features/read-model/hooks/use-portfolio-instruments", () => ({
  usePortfolioInstruments: (params?: PortfolioInstrumentsQueryParams) => {
    mockReadModelState.lastInstrumentsParams = params;
    if (mockReadModelState.filterInstruments !== undefined) {
      return mockReadModelState.filterInstruments(params);
    }
    return mockReadModelState.instruments;
  },
}));

let lastModalState: PortfolioModalState = { kind: "closed" };

jest.mock("@/features/portfolio/components/modals", () => ({
  PortfolioModals: ({
    modalState,
  }: {
    readonly modalState: PortfolioModalState;
  }) => {
    lastModalState = modalState;
    return null;
  },
}));

const ANCHOR_DATE = "2026-10-01";

const ACTIVE_DEPOSIT = createTermDeposit({
  id: "inst-active-1",
  name: "Bank A Deposit",
  currency: "RUB",
  balance: 90_000,
  annualRate: 0.14,
  startDate: "2026-01-15",
  balanceAnchorDate: ANCHOR_DATE,
  maturityDate: "2027-01-15",
  capabilities: { replenishable: true, partialWithdrawalAllowed: false },
});

const PLANNED_DEPOSIT = createTermDeposit({
  id: "inst-planned-1",
  name: "Bank B Planned",
  currency: "USD",
  balance: 1_000,
  annualRate: 0.04,
  startDate: "2026-12-01",
  balanceAnchorDate: "2026-12-01",
  maturityDate: "2027-12-01",
});

const MATURED_DEPOSIT = createTermDeposit({
  id: "inst-matured-1",
  name: "Bank C Matured",
  currency: "RUB",
  balance: 50_000,
  annualRate: 0.12,
  startDate: "2025-01-01",
  balanceAnchorDate: "2025-06-01",
  maturityDate: "2026-06-01",
});

const ACTIVE_SAVINGS = createSavingsAccount({
  id: "inst-savings-1",
  name: "Bank D Savings",
  currency: "USD",
  balance: 1_000,
  annualRate: 0.04,
  balanceAnchorDate: ANCHOR_DATE,
  capabilities: { replenishable: true, partialWithdrawalAllowed: true },
});

const SAMPLE_RULE: CashFlowRule = {
  id: "cf-1",
  name: "Monthly top-up",
  direction: "contribution",
  amount: 20_000,
  targetInstrumentId: ACTIVE_DEPOSIT.id,
  schedule: {
    kind: "recurring",
    cadence: "monthly",
    startDate: ANCHOR_DATE,
    dayOfMonth: 10,
  },
};

const makeRow = (
  inst: ProjectionInstrument,
  status: "active" | "planned" | "matured",
  statusRank: number,
): PortfolioInstrumentRow => ({
  instrumentId: inst.id,
  name: inst.name ?? "",
  kind: inst.kind,
  status,
  statusRank,
  currency: inst.currency,
  annualRate: inst.annualRate,
  openingBalanceNative: inst.balance,
  openingBalanceDisplay:
    inst.currency === "USD" ? inst.balance * 90 : inst.balance,
  monthlyYieldNative: status === "active" ? 500 : 0,
  monthlyYieldDisplay: status === "active" ? 500 : 0,
  toDisplayMultiplier: inst.currency === "USD" ? 90 : 1,
  sparklinePoints: [inst.balance, inst.balance],
  sparklineTrend: "nominal",
  maturityDate: inst.kind === "term_deposit" ? inst.maturityDate : null,
  startDate: inst.startDate,
});

const ALL_ROWS: readonly PortfolioInstrumentRow[] = [
  makeRow(ACTIVE_DEPOSIT, "active", 0),
  makeRow(ACTIVE_SAVINGS, "active", 0),
  makeRow(PLANNED_DEPOSIT, "planned", 1),
  makeRow(MATURED_DEPOSIT, "matured", 2),
];

const FULL_SUMMARY: PortfolioSummaryReadModel = {
  displayCurrency: "RUB",
  totalActiveCapital: 180_000,
  monthlyPassiveIncome: 1_350,
  weightedNominalRate: 0.09,
  idleCapital: 0,
  perCurrencyRates: [
    {
      currency: "RUB",
      weightedRate: 0.14,
      totalBalanceNative: 90_000,
      activeCapitalShare: 0.5,
    },
    {
      currency: "USD",
      weightedRate: 0.04,
      totalBalanceNative: 1_000,
      activeCapitalShare: 0.5,
    },
  ],
};

const FULL_COUNTS: FilterCountsReadModel = {
  all: 4,
  deposits: 3,
  savings: 1,
  planned: 1,
};

const filterRows = (
  rows: readonly PortfolioInstrumentRow[],
  filter: PortfolioFilterKey = "all",
  search = "",
): readonly PortfolioInstrumentRow[] => {
  const q = search.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter === "deposits" && row.kind !== "term_deposit") return false;
    if (filter === "savings" && row.kind !== "savings_account") return false;
    if (filter === "planned" && row.status !== "planned") return false;
    if (q.length === 0) return true;
    return (
      row.name.toLowerCase().includes(q) ||
      row.currency.toLowerCase().includes(q)
    );
  });
};

const seedPopulatedStore = (): void => {
  usePortfolioStore.getState().replacePortfolio(
    {
      calculationAnchorDate: ANCHOR_DATE,
      horizonMonths: 12,
      instruments: [
        ACTIVE_DEPOSIT,
        ACTIVE_SAVINGS,
        PLANNED_DEPOSIT,
        MATURED_DEPOSIT,
      ],
      cashFlowRules: [SAMPLE_RULE],
    },
    { commitAsBaseline: true },
  );
};

const setReadyPopulatedQueries = (): void => {
  mockReadModelState.status = "ready";
  mockReadModelState.summary = {
    data: FULL_SUMMARY,
    isPending: false,
    isFetching: false,
    isError: false,
  };
  mockReadModelState.counts = {
    data: FULL_COUNTS,
    isPending: false,
    isFetching: false,
    isError: false,
  };
  mockReadModelState.filterInstruments = (params) => ({
    data: {
      displayCurrency: "RUB",
      rows: filterRows(ALL_ROWS, params?.filter, params?.search),
    },
    isPending: false,
    isFetching: false,
    isError: false,
  });
};

let mockWindowDimensions = createWindowSize({ scale: 2 });

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/window-dimensions")>(
      "@/../tests/mocks/window-dimensions",
    )
    .createWindowDimensionsMock(() => mockWindowDimensions),
);

describe("PortfolioScreen", () => {
  beforeEach(() => {
    mockToastInfo.mockReset();
    mockWindowDimensions = createWindowSize({ scale: 2 });
    lastModalState = { kind: "closed" };
    mockReadModelState.filterInstruments = undefined;
    mockReadModelState.lastInstrumentsParams = undefined;
    useSettingsStore.getState().setLocale("en");
    useSettingsStore.getState().setDisplayCurrency("RUB");
  });

  it("adapts header actions at 640px and preserves search, filter and open editor across resizes", async () => {
    seedPopulatedStore();
    setReadyPopulatedQueries();

    const { rerender } = await render(<PortfolioScreen />);

    // compact header (< 640): abbreviated Add with full accessible name, no wide Add Cash Flow header button
    expect(screen.getByLabelText("Add Instrument")).toBeTruthy();
    expect(screen.getAllByText("Add").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("Add Instrument")).toBeNull();

    // apply filter and search, and open an editor session
    await fireEvent.press(screen.getByText("Deposits (3)"));
    await fireEvent.changeText(
      screen.getByTestId("portfolio-search-input"),
      "Bank A",
    );
    await fireEvent.press(
      within(
        screen.getByTestId(`instrument-row-${ACTIVE_DEPOSIT.id}`),
      ).getByText("Edit"),
    );
    expect(lastModalState).toEqual({
      kind: "edit",
      instrumentId: ACTIVE_DEPOSIT.id,
    });

    // resize across 640 and 1024 desktop threshold
    mockWindowDimensions = createWindowSize({ width: 1280, scale: 2 });
    await rerender(<PortfolioScreen />);

    // wide header (>= 640): both full labels visible
    expect(screen.getByText("Add Instrument")).toBeTruthy();
    expect(screen.getByText("Add Cash Flow")).toBeTruthy();

    // search, active filter, and open editor state remain intact
    expect(screen.getByTestId("portfolio-search-input").props.value).toBe(
      "Bank A",
    );
    expect(mockReadModelState.lastInstrumentsParams).toEqual({
      filter: "deposits",
      search: "Bank A",
    });
    expect(lastModalState).toEqual({
      kind: "edit",
      instrumentId: ACTIVE_DEPOSIT.id,
    });
  });

  it("renders flat Active / Planned / Matured order and clears filters when the last match disappears", async () => {
    seedPopulatedStore();
    setReadyPopulatedQueries();

    const { rerender } = await render(<PortfolioScreen />);

    const renderedRows = screen.getAllByTestId(/^instrument-row-/);
    expect(renderedRows.map((n) => n.props.testID)).toEqual([
      "instrument-row-inst-active-1",
      "instrument-row-inst-savings-1",
      "instrument-row-inst-planned-1",
      "instrument-row-inst-matured-1",
    ]);

    // filter down to a single matching instrument
    await fireEvent.changeText(
      screen.getByTestId("portfolio-search-input"),
      "Bank A Deposit",
    );
    expect(screen.getAllByTestId(/^instrument-row-/)).toHaveLength(1);

    // simulate edit that renames the last matching instrument so it no longer matches
    mockReadModelState.filterInstruments = () => ({
      data: { displayCurrency: "RUB", rows: [] },
      isPending: false,
      isFetching: false,
      isError: false,
    });
    await rerender(<PortfolioScreen />);

    expect(screen.getByTestId("portfolio-no-matches-fallback")).toBeTruthy();
    // summary and cash flows remain visible independently of ledger filter
    expect(screen.getByTestId("portfolio-summary-strip")).toBeTruthy();
    expect(screen.getByTestId("cash-flows-section")).toBeTruthy();

    // clearing filters restores both filter and search
    setReadyPopulatedQueries();
    await fireEvent.press(screen.getByText("Clear filters"));
    expect(screen.getByTestId("portfolio-search-input").props.value).toBe("");
    expect(mockReadModelState.lastInstrumentsParams).toEqual({
      filter: "all",
      search: "",
    });
  });

  it("keeps zero summary above Add first instrument and keeps orphaned rules reachable when all instruments are removed", async () => {
    const prev = usePortfolioStore.getState().workingDraft;
    usePortfolioStore.setState({
      workingDraft: {
        ...prev,
        calculationAnchorDate: ANCHOR_DATE,
        instruments: [],
        cashFlowRules: [SAMPLE_RULE],
      },
    });
    setReadyPopulatedQueries();

    await render(<PortfolioScreen />);

    expect(screen.getByTestId("portfolio-summary-strip")).toBeTruthy();
    expect(screen.getByText("No active capital")).toBeTruthy();
    expect(screen.getByTestId("portfolio-empty-fallback")).toBeTruthy();
    expect(screen.getByText("Add first instrument")).toBeTruthy();
    expect(screen.getByText("Import JSON backup")).toBeTruthy();
    expect(screen.getByText("1 rule")).toBeTruthy();
    expect(screen.getByTestId("cash-flows-section")).toBeTruthy();
    expect(screen.getByText(/Missing target/)).toBeTruthy();
  });

  it("shows Import JSON backup feedback without mutating draft and renders empty state in Russian", async () => {
    const prev = usePortfolioStore.getState().workingDraft;
    usePortfolioStore.setState({
      workingDraft: {
        ...prev,
        calculationAnchorDate: ANCHOR_DATE,
        instruments: [],
        cashFlowRules: [],
      },
    });
    setReadyPopulatedQueries();

    const draftBefore = usePortfolioStore.getState().workingDraft;
    const { rerender } = await render(<PortfolioScreen />);

    const importButton = screen.getByRole("button", {
      name: "Import JSON backup",
    });
    await fireEvent.press(importButton);

    expect(mockToastInfo).toHaveBeenCalledTimes(1);
    expect(mockToastInfo).toHaveBeenCalledWith(
      "JSON backup import is coming soon with backup settings.",
    );
    expect(usePortfolioStore.getState().workingDraft).toBe(draftBefore);
    expect(lastModalState).toEqual({ kind: "closed" });

    await fireEvent.press(
      screen.getByRole("button", { name: "Add first instrument" }),
    );
    expect(lastModalState).toEqual({ kind: "create" });

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });
    await rerender(<PortfolioScreen />);

    const ru = getI18n("ru");
    expect(
      screen.getByText(ru.t("portfolio.empty.noInstrumentsTitle")),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: ru.t("portfolio.empty.addFirstInstrument"),
      }),
    ).toBeTruthy();

    const ruImportButton = screen.getByRole("button", {
      name: ru.t("backup.importButton"),
    });
    await fireEvent.press(ruImportButton);

    expect(mockToastInfo).toHaveBeenCalledTimes(2);
    expect(mockToastInfo).toHaveBeenLastCalledWith(
      "JSON backup import is coming soon with backup settings.",
    );
    expect(usePortfolioStore.getState().workingDraft).toBe(draftBefore);
  });

  it("handles pending, retained-snapshot refresh, stale-sync, and read-error transitions without false zeros, stale currency relabeling or draft mutation", async () => {
    seedPopulatedStore();
    const draftSnapshotBefore = usePortfolioStore.getState().workingDraft;

    // 1. Initial pending state shows loading placeholders instead of false zeros
    mockReadModelState.status = "ready";
    mockReadModelState.summary = {
      data: undefined,
      isPending: true,
      isFetching: true,
      isError: false,
    };
    mockReadModelState.counts = {
      data: undefined,
      isPending: true,
      isFetching: true,
      isError: false,
    };
    mockReadModelState.instruments = {
      data: undefined,
      isPending: true,
      isFetching: true,
      isError: false,
    };

    const { rerender } = await render(<PortfolioScreen />);

    expect(screen.getByTestId("portfolio-summary-loading")).toBeTruthy();
    expect(screen.queryByTestId("portfolio-summary-strip")).toBeNull();
    expect(screen.getByTestId("portfolio-loading-state")).toBeTruthy();

    // 2. Populated data loads in RUB, then live displayCurrency switches to USD while refresh is still in flight
    mockReadModelState.summary = {
      data: FULL_SUMMARY,
      isPending: false,
      isFetching: true,
      isError: false,
    };
    mockReadModelState.counts = {
      data: FULL_COUNTS,
      isPending: false,
      isFetching: false,
      isError: false,
    };
    mockReadModelState.instruments = {
      data: { displayCurrency: "RUB", rows: ALL_ROWS },
      isPending: false,
      isFetching: true,
      isError: false,
    };

    await act(() => {
      useSettingsStore.getState().setDisplayCurrency("USD");
    });
    await rerender(<PortfolioScreen />);

    // retained snapshot keeps RUB formatting (no stale USD relabeling of RUB numbers)
    expect(screen.getByText("180,000 RUB")).toBeTruthy();
    expect(screen.queryByText("180,000 USD")).toBeNull();

    // 3. Stale rows during async sync do not flash false NoMatchesFallback
    mockReadModelState.instruments = {
      data: {
        displayCurrency: "RUB",
        rows: [
          makeRow({ ...ACTIVE_DEPOSIT, id: "inst-stale-deleted" }, "active", 0),
        ],
      },
      isPending: false,
      isFetching: true,
      isError: false,
    };
    await rerender(<PortfolioScreen />);
    expect(screen.getByTestId("portfolio-loading-state")).toBeTruthy();
    expect(screen.queryByTestId("portfolio-no-matches-fallback")).toBeNull();

    // 4. Read failure without usable data shows localized error feedback and does not mutate workingDraft
    mockReadModelState.summary = {
      data: undefined,
      isPending: false,
      isFetching: false,
      isError: true,
    };
    mockReadModelState.counts = {
      data: undefined,
      isPending: false,
      isFetching: false,
      isError: true,
    };
    mockReadModelState.instruments = {
      data: undefined,
      isPending: false,
      isFetching: false,
      isError: true,
    };
    await rerender(<PortfolioScreen />);

    expect(screen.getByTestId("portfolio-error-banner")).toBeTruthy();
    expect(screen.getByTestId("portfolio-error-fallback")).toBeTruthy();
    expect(screen.queryByTestId("portfolio-summary-strip")).toBeNull();
    expect(usePortfolioStore.getState().workingDraft).toBe(draftSnapshotBefore);

    // 5. Recovery restores normal presentation
    setReadyPopulatedQueries();
    await rerender(<PortfolioScreen />);
    expect(screen.getByTestId("portfolio-summary-strip")).toBeTruthy();
    expect(screen.getByTestId("portfolio-instruments-ledger")).toBeTruthy();
  });

  it("clears instrument and cash-flow draft indicators on Save baseline and confirmed Revert while preserving active filters", async () => {
    seedPopulatedStore();
    setReadyPopulatedQueries();

    await render(<PortfolioScreen />);

    // apply filter and search before mutating draft
    await fireEvent.press(screen.getByText("Deposits (3)"));
    await fireEvent.changeText(
      screen.getByTestId("portfolio-search-input"),
      "Bank A",
    );

    await act(() => {
      usePortfolioStore
        .getState()
        .updateInstrument({ ...ACTIVE_DEPOSIT, balance: 110_000 });
      usePortfolioStore
        .getState()
        .updateCashFlowRule({ ...SAMPLE_RULE, amount: 25_000 });
    });

    expect(screen.getByText("Unsaved draft changes")).toBeTruthy();
    expect(
      within(
        screen.getByTestId(`instrument-row-${ACTIVE_DEPOSIT.id}`),
      ).getByText("Edited"),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId(`cash-flow-row-${SAMPLE_RULE.id}`)).getByText(
        "Edited",
      ),
    ).toBeTruthy();

    // Save baseline clears indicators while preserving active filter and search
    await fireEvent.press(screen.getByText("Save baseline"));

    expect(screen.queryByText("Unsaved draft changes")).toBeNull();
    expect(
      within(
        screen.getByTestId(`instrument-row-${ACTIVE_DEPOSIT.id}`),
      ).queryByText("Edited"),
    ).toBeNull();
    expect(
      within(screen.getByTestId(`cash-flow-row-${SAMPLE_RULE.id}`)).queryByText(
        "Edited",
      ),
    ).toBeNull();
    expect(screen.getByTestId("portfolio-search-input").props.value).toBe(
      "Bank A",
    );
    expect(mockReadModelState.lastInstrumentsParams).toEqual({
      filter: "deposits",
      search: "Bank A",
    });

    // Make another edit, then confirm Revert and verify filter and search remain intact
    await act(() => {
      usePortfolioStore
        .getState()
        .updateInstrument({ ...ACTIVE_DEPOSIT, balance: 125_000 });
    });
    expect(screen.getByText("Unsaved draft changes")).toBeTruthy();

    await fireEvent.press(screen.getByText("Revert"));
    await fireEvent.press(screen.getByText("Revert changes"));

    expect(screen.queryByText("Unsaved draft changes")).toBeNull();
    expect(
      within(
        screen.getByTestId(`instrument-row-${ACTIVE_DEPOSIT.id}`),
      ).queryByText("Edited"),
    ).toBeNull();
    expect(
      usePortfolioStore
        .getState()
        .workingDraft.instruments.find((item) => item.id === ACTIVE_DEPOSIT.id)
        ?.balance,
    ).toBe(110_000);
    expect(screen.getByTestId("portfolio-search-input").props.value).toBe(
      "Bank A",
    );
    expect(mockReadModelState.lastInstrumentsParams).toEqual({
      filter: "deposits",
      search: "Bank A",
    });
  });
});
