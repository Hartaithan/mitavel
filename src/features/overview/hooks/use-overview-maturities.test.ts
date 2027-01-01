import type {
  MaturityEventRow,
  MaturityEventsReadModel,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import { useOverviewMaturities } from "@/features/overview/hooks/use-overview-maturities";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { InstrumentId } from "@/features/projection-engine/models/instrument";
import { useMaturityEvents } from "@/features/read-model/hooks/use-maturity-events";
import {
  useCalculationAnchorDate,
  useHorizonMonths,
} from "@/hooks/use-portfolio";
import { renderHook } from "@testing-library/react-native";

jest.mock("@/features/read-model/hooks/use-maturity-events");
jest.mock("@/hooks/use-portfolio");

const mockUseMaturityEvents = jest.mocked(useMaturityEvents);
const mockUseCalculationAnchorDate = jest.mocked(useCalculationAnchorDate);
const mockUseHorizonMonths = jest.mocked(useHorizonMonths);

const makeEvent = (
  overrides?: Partial<MaturityEventRow>,
): MaturityEventRow => ({
  id: 1,
  date: "2026-02-20" as CalendarDate,
  monthIndex: 1,
  instrumentId: "inst-1" as InstrumentId,
  instrumentName: "Bank A Deposit",
  currency: "RUB",
  actionKind: "withdraw",
  principalNative: 500_000,
  principalDisplay: 500_000,
  monthlyIncomeDeltaNative: -6_250,
  monthlyIncomeDeltaDisplay: -6_250,
  targetInstrumentId: null,
  ...overrides,
});

const makeSummary = (idleCapital = 0): PortfolioSummaryReadModel => ({
  displayCurrency: "RUB",
  totalActiveCapital: 1_000_000,
  monthlyPassiveIncome: 12_500,
  weightedNominalRate: 0.15,
  idleCapital,
  perCurrencyRates: [],
});

describe("useOverviewMaturities", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseCalculationAnchorDate.mockReturnValue("2026-02-01" as CalendarDate);
    mockUseHorizonMonths.mockReturnValue(1);
  });

  it("extends February 1-month query to 30 days, groups chart events by month, and flags urgent maturities", async () => {
    const urgentEvent = makeEvent();
    const outOfHorizonEvent = makeEvent({
      id: 2,
      date: "2026-03-02" as CalendarDate,
      monthIndex: 2,
      actionKind: "rollover",
    });
    const maturityData: MaturityEventsReadModel = {
      displayCurrency: "RUB",
      rows: [urgentEvent, outOfHorizonEvent],
    };
    mockUseMaturityEvents.mockReturnValue({
      data: maturityData,
      isError: false,
    } as never);

    const { result } = await renderHook(() => useOverviewMaturities());

    expect(mockUseMaturityEvents).toHaveBeenCalledWith({
      upToDate: "2026-03-03",
    });
    expect(result.current.hasUrgentMaturity).toBe(true);
    expect(result.current.byMonth.get(1)).toEqual([urgentEvent]);
    expect(result.current.byMonth.has(2)).toBe(false);
  });

  it("uses chartHorizonMonths override to preserve events matching placeholder forecast rows", async () => {
    mockUseHorizonMonths.mockReturnValue(12);
    const lateEvent = makeEvent({
      id: 3,
      date: "2027-05-15" as CalendarDate,
      monthIndex: 15,
      actionKind: "rollover",
    });
    mockUseMaturityEvents.mockReturnValue({
      data: { displayCurrency: "RUB", rows: [lateEvent] },
      isError: false,
    } as never);

    const { result } = await renderHook(() =>
      useOverviewMaturities(makeSummary(0), 18),
    );

    expect(result.current.byMonth.get(15)).toEqual([lateEvent]);
    expect(result.current.hasUrgentMaturity).toBe(false);
  });

  it("flags urgent bell when idleCapital is positive even without urgent maturity events", async () => {
    mockUseMaturityEvents.mockReturnValue({
      data: { displayCurrency: "RUB", rows: [] },
      isError: false,
    } as never);

    const { result } = await renderHook(() =>
      useOverviewMaturities(makeSummary(50_000)),
    );

    expect(result.current.hasUrgentMaturity).toBe(true);
    expect(result.current.byMonth.size).toBe(0);
  });

  it("degrades safely to empty buckets when maturity query fails", async () => {
    mockUseMaturityEvents.mockReturnValue({
      data: undefined,
      isError: true,
    } as never);

    const { result } = await renderHook(() => useOverviewMaturities());

    expect(result.current.hasUrgentMaturity).toBe(false);
    expect(result.current.byMonth.size).toBe(0);
  });
});
