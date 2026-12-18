import type {
  CalendarDate,
  ValidatedDayParts,
} from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  InstrumentLifecycleStatus,
  InterestPayoutEvent,
  IntradayHooks,
  IntradayPhase,
  MonthlySnapshot,
  ResolvedInterestRouting,
  SimulationWarning,
} from "@/features/projection-engine/models/simulation";

export interface InternalMinMonthlyState {
  readonly monthKey: string;
  readonly year: number;
  minBalance: number;
  activeDaysInMonth: number;
  windowActiveDaysInMonth: number;
}

export interface MutableInstrumentState {
  readonly instrument: ProjectionInstrument;
  status: InstrumentLifecycleStatus;
  balance: number;
  unroundedAccrued: number;
  totalAccrued: number;
  totalPaid: number;
  minMonthlyState?: InternalMinMonthlyState;
}

export interface DeferredAccrual {
  readonly state: MutableInstrumentState;
  readonly dailyInterest: number;
}

export interface PendingPayout {
  readonly sourceState: MutableInstrumentState;
  readonly amount: number;
  readonly unroundedAmount: number;
  readonly isMaturityPayout: boolean;
}

export interface SimulationCounters {
  totalAccrued: number;
  totalPaid: number;
  totalRouted: number;
  totalWithdrawn: number;
}

export interface DayContext extends ValidatedDayParts {
  readonly year: number;
  readonly monthKey: string;
  readonly yearDays: 365 | 366;
  readonly isRollForward: boolean;
}

export interface ValidatedInstrumentGraph {
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly cyclicInstrumentIds: ReadonlySet<InstrumentId>;
  readonly sortedInstruments: readonly ProjectionInstrument[];
}

export interface ValidatedAccrualEngineParams extends ValidatedInstrumentGraph {
  readonly calculationAnchorDate: CalendarDate;
  readonly horizonMonths: number;
  readonly hooks?: IntradayHooks;
}

export interface SimulationRuntime {
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly cyclicInstrumentIds: ReadonlySet<InstrumentId>;
  readonly states: readonly MutableInstrumentState[];
  readonly stateById: ReadonlyMap<InstrumentId, MutableInstrumentState>;
  readonly counters: SimulationCounters;
  readonly payoutEvents: InterestPayoutEvent[];
  readonly warnings: SimulationWarning[];
  readonly monthlySnapshots: MonthlySnapshot[];
}

export interface DailyAccrualPhaseResult {
  readonly minMonthlyActiveToday: ReadonlySet<InstrumentId>;
  readonly deferredFirstDayAccruals: readonly DeferredAccrual[];
}

export interface ValidateInstrumentInvariantsParams {
  readonly instrument: ProjectionInstrument;
  readonly calculationAnchorDate: CalendarDate;
  readonly minAllowedBalanceAnchorDate: CalendarDate | undefined;
}

export interface ValidateInstrumentDateInvariantsParams {
  readonly instrument: ProjectionInstrument;
  readonly calculationAnchorDate: CalendarDate;
  readonly minAllowedBalanceAnchorDate: CalendarDate | undefined;
}

export interface CreateSimulationRuntimeParams {
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly cyclicInstrumentIds: ReadonlySet<InstrumentId>;
  readonly sortedInstruments: readonly ProjectionInstrument[];
  readonly simulationStartDate: CalendarDate;
}

export interface GetRequiredMutableStateParams {
  readonly stateById: ReadonlyMap<InstrumentId, MutableInstrumentState>;
  readonly id: InstrumentId;
  readonly action: "credit" | "debit";
}

export interface CreateHookContextParams {
  readonly day: DayContext;
  readonly phase: IntradayPhase;
  readonly runtime: SimulationRuntime;
}

export interface RecordMinMonthlyActiveDayParams {
  readonly state: MutableInstrumentState;
  readonly day: DayContext;
  readonly minMonthlyActiveToday: Set<InstrumentId>;
}

export interface SettlePriorMonthMinBalanceParams {
  readonly state: MutableInstrumentState;
  readonly day: DayContext;
  readonly counters: SimulationCounters;
}

export interface ApplyDeferredFirstDayAccrualsParams {
  readonly deferredFirstDayAccruals: readonly DeferredAccrual[];
  readonly day: DayContext;
  readonly counters: SimulationCounters;
}

export interface RecordInWindowPayoutParams {
  readonly date: CalendarDate;
  readonly payout: PendingPayout;
  readonly resolution: ResolvedInterestRouting;
  readonly runtime: SimulationRuntime;
}

export interface ExecutePayoutRoutingPhaseParams {
  readonly day: DayContext;
  readonly pendingPayouts: readonly PendingPayout[];
  readonly runtime: SimulationRuntime;
}

export interface InitializeFirstDayMinMonthlyBalancesParams {
  readonly day: DayContext;
  readonly runtime: SimulationRuntime;
  readonly minMonthlyActiveToday: ReadonlySet<InstrumentId>;
}

export interface ExecuteMaturityTransitionPhaseParams {
  readonly day: DayContext;
  readonly runtime: SimulationRuntime;
  readonly onMaturityTransition: IntradayHooks["onMaturityTransition"];
}

export interface BuildEngineResultParams {
  readonly calculationAnchorDate: CalendarDate;
  readonly endDate: CalendarDate;
  readonly horizonMonths: number;
  readonly runtime: SimulationRuntime;
}
