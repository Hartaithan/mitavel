import {
  canInitializeMinMonthlyState,
  isAlreadyMatured,
  isEligibleForDailyAccrual,
  isMaturingOnDate,
  isMinMonthlySavings,
  shouldDeferFirstDayAccrual,
} from "@/features/projection-engine/engine/predicates";
import { assertNonNegativeFinite } from "@/features/projection-engine/engine/validation";
import type {
  ApplyDeferredFirstDayAccrualsParams,
  BuildEngineResultParams,
  CreateHookContextParams,
  CreateSimulationRuntimeParams,
  DailyAccrualPhaseResult,
  DayContext,
  DeferredAccrual,
  ExecuteMaturityTransitionPhaseParams,
  ExecutePayoutRoutingPhaseParams,
  GetRequiredMutableStateParams,
  InitializeFirstDayMinMonthlyBalancesParams,
  InternalMinMonthlyState,
  MutableInstrumentState,
  PendingPayout,
  RecordInWindowPayoutParams,
  RecordMinMonthlyActiveDayParams,
  SettlePriorMonthMinBalanceParams,
  SimulationRuntime,
} from "@/features/projection-engine/models/accrual-engine";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  AccrualEngineResult,
  InstrumentFinalState,
  InstrumentLifecycleStatus,
  InstrumentRuntimeState,
  IntradayHookContext,
  MinMonthlyBalanceState,
  MonthlySnapshot,
} from "@/features/projection-engine/models/simulation";
import {
  daysInYear,
  toMonthKey,
  toValidatedDayParts,
} from "@/features/projection-engine/utils/calendar-date";
import { shouldPayoutOnValidatedDay } from "@/features/projection-engine/utils/payout-schedule";
import { resolveInterestRouting } from "@/features/projection-engine/utils/routing";
import { roundToCurrencyMinorUnits } from "@/utils/currency";
import { normalizeZero } from "@/utils/number";

// resolve earliest simulation start date across instruments and calculationAnchorDate
export const resolveSimulationStartDate = (
  instruments: readonly ProjectionInstrument[],
  calculationAnchorDate: CalendarDate,
): CalendarDate => {
  let earliest = calculationAnchorDate;
  for (const instrument of instruments) {
    if (instrument.balanceAnchorDate < earliest) {
      earliest = instrument.balanceAnchorDate;
    }
  }
  return earliest;
};

// determine initial lifecycle status at simulationStartDate
export const resolveInitialStatus = (
  instrument: ProjectionInstrument,
  simulationStartDate: CalendarDate,
): InstrumentLifecycleStatus => {
  if (isAlreadyMatured(instrument, simulationStartDate)) {
    return "matured";
  }
  if (simulationStartDate < instrument.startDate) {
    return "dormant";
  }
  return "active";
};

// initialize simulation runtime state, maps, and output collectors
export const createSimulationRuntime = ({
  instrumentsById,
  cyclicInstrumentIds,
  sortedInstruments,
  simulationStartDate,
}: CreateSimulationRuntimeParams): SimulationRuntime => {
  const states: MutableInstrumentState[] = sortedInstruments.map(
    (instrument) => ({
      instrument,
      status: resolveInitialStatus(instrument, simulationStartDate),
      balance: normalizeZero(instrument.balance),
      unroundedAccrued: 0,
      totalAccrued: 0,
      totalPaid: 0,
    }),
  );

  const stateById = new Map<InstrumentId, MutableInstrumentState>();
  for (const state of states) {
    stateById.set(state.instrument.id, state);
  }

  return {
    instrumentsById,
    cyclicInstrumentIds,
    states,
    stateById,
    counters: {
      totalAccrued: 0,
      totalPaid: 0,
      totalRouted: 0,
      totalWithdrawn: 0,
    },
    payoutEvents: [],
    warnings: [],
    monthlySnapshots: [],
  };
};

// build per-day calendar and roll-forward context
export const createDayContext = (
  date: CalendarDate,
  calculationAnchorDate: CalendarDate,
): DayContext => {
  const dayParts = toValidatedDayParts(date);
  const year = Number(dayParts.date.slice(0, 4));
  return {
    ...dayParts,
    year,
    monthKey: toMonthKey(dayParts.date),
    yearDays: daysInYear(year),
    isRollForward: dayParts.date < calculationAnchorDate,
  };
};

// look up mutable state or throw RangeError when id is unknown
const getRequiredMutableState = ({
  stateById,
  id,
  action,
}: GetRequiredMutableStateParams): MutableInstrumentState => {
  const target = stateById.get(id);
  if (!target) {
    throw new RangeError(`Cannot ${action} unknown instrument "${id}".`);
  }
  return target;
};

// convert internal min-monthly state into readonly public view
const toReadonlyMinMonthlyState = (
  state: InternalMinMonthlyState,
): MinMonthlyBalanceState => ({
  monthKey: state.monthKey,
  minBalance: state.minBalance,
  activeDaysInMonth: state.activeDaysInMonth,
});

// build readonly hook view of mutable instrument state
const toReadonlyRuntimeState = (
  state: MutableInstrumentState,
): InstrumentRuntimeState => {
  const base: InstrumentRuntimeState = {
    instrument: state.instrument,
    status: state.status,
    balance: state.balance,
    unroundedAccrued: normalizeZero(state.unroundedAccrued),
  };
  if (state.minMonthlyState === undefined) {
    return base;
  }
  return {
    ...base,
    minMonthlyState: toReadonlyMinMonthlyState(state.minMonthlyState),
  };
};

// create intraday hook context for phases 4, 5, and 6
export const createHookContext = ({
  day,
  phase,
  runtime,
}: CreateHookContextParams): IntradayHookContext => ({
  date: day.date,
  phase,
  isRollForward: day.isRollForward,
  getInstrumentState: (id) => {
    const target = runtime.stateById.get(id);
    return target ? toReadonlyRuntimeState(target) : undefined;
  },
  getAllInstrumentStates: () => runtime.states.map(toReadonlyRuntimeState),
  creditBalance: (id, amount) => {
    const target = getRequiredMutableState({
      stateById: runtime.stateById,
      id,
      action: "credit",
    });
    const validAmount = assertNonNegativeFinite(amount, "credit amount");
    target.balance = normalizeZero(target.balance + validAmount);
  },
  debitBalance: (id, amount) => {
    const target = getRequiredMutableState({
      stateById: runtime.stateById,
      id,
      action: "debit",
    });
    const validAmount = assertNonNegativeFinite(amount, "debit amount");
    if (validAmount > target.balance) {
      throw new RangeError(
        `Cannot debit ${validAmount} from instrument "${id}" with balance ${target.balance}.`,
      );
    }
    target.balance = normalizeZero(target.balance - validAmount);
    if (target.minMonthlyState !== undefined) {
      target.minMonthlyState.minBalance = Math.min(
        target.minMonthlyState.minBalance,
        target.balance,
      );
    }
  },
});

// activate dormant instruments on or after their startDate
export const activateDormantInstruments = (
  states: readonly MutableInstrumentState[],
  date: CalendarDate,
): void => {
  for (const state of states) {
    if (state.status === "dormant" && date >= state.instrument.startDate) {
      state.status = "active";
    }
  }
};

// record an active day for a min_monthly_balance savings account
const recordMinMonthlyActiveDay = ({
  state,
  day,
  minMonthlyActiveToday,
}: RecordMinMonthlyActiveDayParams): void => {
  if (day.isFirstDay) {
    minMonthlyActiveToday.add(state.instrument.id);
    return;
  }

  const windowDelta = day.isRollForward ? 0 : 1;
  if (
    state.minMonthlyState === undefined ||
    state.minMonthlyState.monthKey !== day.monthKey
  ) {
    state.minMonthlyState = {
      monthKey: day.monthKey,
      year: day.year,
      minBalance: state.balance,
      activeDaysInMonth: 1,
      windowActiveDaysInMonth: windowDelta,
    };
    return;
  }

  state.minMonthlyState.activeDaysInMonth += 1;
  state.minMonthlyState.windowActiveDaysInMonth += windowDelta;
};

// run phase 1: accrue daily interest and track min_monthly_balance active days
export const executeDailyAccrualPhase = (
  day: DayContext,
  runtime: SimulationRuntime,
): DailyAccrualPhaseResult => {
  const minMonthlyActiveToday = new Set<InstrumentId>();
  const deferredFirstDayAccruals: DeferredAccrual[] = [];

  for (const state of runtime.states) {
    if (!isEligibleForDailyAccrual(state, day.date)) continue;

    // track min_monthly_balance active days without adding daily fractional interest
    if (isMinMonthlySavings(state.instrument)) {
      recordMinMonthlyActiveDay({ state, day, minMonthlyActiveToday });
      continue;
    }

    // compute daily interest and defer day-1 accrual when paying first_day_of_month
    const dailyInterest =
      (state.balance * state.instrument.annualRate) / day.yearDays;
    if (shouldDeferFirstDayAccrual(state.instrument, day)) {
      deferredFirstDayAccruals.push({ state, dailyInterest });
      continue;
    }

    // accumulate accrued interest into runtime state and in-window totals
    state.unroundedAccrued += dailyInterest;
    if (!day.isRollForward) {
      state.totalAccrued += dailyInterest;
      runtime.counters.totalAccrued += dailyInterest;
    }
  }

  return { minMonthlyActiveToday, deferredFirstDayAccruals };
};

// settle completed prior month interest for min_monthly_balance accounts
const settlePriorMonthMinBalance = ({
  state,
  day,
  counters,
}: SettlePriorMonthMinBalanceParams): void => {
  if (!isMinMonthlySavings(state.instrument)) return;
  if (state.minMonthlyState === undefined) return;
  if (state.minMonthlyState.monthKey === day.monthKey) return;

  const priorMonth = state.minMonthlyState;
  const priorYearDays = daysInYear(priorMonth.year);

  // add full prior month settlement to unroundedAccrued
  if (priorMonth.activeDaysInMonth > 0) {
    const settledInterest =
      priorMonth.minBalance *
      state.instrument.annualRate *
      (priorMonth.activeDaysInMonth / priorYearDays);
    state.unroundedAccrued += settledInterest;
  }

  // attribute only in-window active days to totalAccrued
  if (priorMonth.windowActiveDaysInMonth > 0) {
    const windowAccrued =
      priorMonth.minBalance *
      state.instrument.annualRate *
      (priorMonth.windowActiveDaysInMonth / priorYearDays);
    state.totalAccrued += windowAccrued;
    counters.totalAccrued += windowAccrued;
  }

  state.minMonthlyState = undefined;
};

// run phase 2: settle min_monthly_balance prior month and collect rounded payouts
export const executeInterestPayoutPhase = (
  day: DayContext,
  runtime: SimulationRuntime,
): PendingPayout[] => {
  const pendingPayouts: PendingPayout[] = [];

  for (const state of runtime.states) {
    const { instrument } = state;
    if (state.status !== "active") continue;
    if (day.date < instrument.balanceAnchorDate) continue;

    // check schedule and maturity payout boundary
    const { shouldPay, isMaturityPayout } = shouldPayoutOnValidatedDay(
      day,
      instrument,
    );
    if (!shouldPay) continue;

    // settle prior month for min_monthly_balance before rounding
    settlePriorMonthMinBalance({ state, day, counters: runtime.counters });
    if (state.unroundedAccrued <= 0) continue;

    // round accrued interest and skip zero payouts to carry forward sub-minor remainder
    const roundedAmount = roundToCurrencyMinorUnits(
      state.unroundedAccrued,
      instrument.currency,
    );
    if (roundedAmount <= 0) continue;

    const unroundedAmount = state.unroundedAccrued;
    state.unroundedAccrued = 0;
    pendingPayouts.push({
      sourceState: state,
      amount: roundedAmount,
      unroundedAmount,
      isMaturityPayout,
    });
  }

  return pendingPayouts;
};

// apply deferred day-1 accruals for first_day_of_month instruments after phase 2
export const applyDeferredFirstDayAccruals = ({
  deferredFirstDayAccruals,
  day,
  counters,
}: ApplyDeferredFirstDayAccrualsParams): void => {
  for (const { state, dailyInterest } of deferredFirstDayAccruals) {
    state.unroundedAccrued += dailyInterest;
    if (!day.isRollForward) {
      state.totalAccrued += dailyInterest;
      counters.totalAccrued += dailyInterest;
    }
  }
};

// record in-window payout event and update totals
const recordInWindowPayout = ({
  date,
  payout,
  resolution,
  runtime,
}: RecordInWindowPayoutParams): void => {
  const { sourceState, amount, unroundedAmount, isMaturityPayout } = payout;
  const source = sourceState.instrument;

  sourceState.totalPaid = roundToCurrencyMinorUnits(
    sourceState.totalPaid + amount,
    source.currency,
  );
  runtime.counters.totalPaid = normalizeZero(
    runtime.counters.totalPaid + amount,
  );

  if (resolution.outcome === "transfer") {
    runtime.counters.totalRouted = normalizeZero(
      runtime.counters.totalRouted + amount,
    );
    runtime.payoutEvents.push({
      date,
      sourceInstrumentId: source.id,
      currency: source.currency,
      amount,
      unroundedAmount,
      routingOutcome: "transfer",
      targetInstrumentId: resolution.targetInstrumentId,
      isMaturityPayout,
    });
    return;
  }

  if (
    resolution.outcome === "withdraw" ||
    resolution.outcome === "withdraw_fallback"
  ) {
    runtime.counters.totalWithdrawn = normalizeZero(
      runtime.counters.totalWithdrawn + amount,
    );
  }

  runtime.payoutEvents.push({
    date,
    sourceInstrumentId: source.id,
    currency: source.currency,
    amount,
    unroundedAmount,
    routingOutcome: resolution.outcome,
    isMaturityPayout,
  });
};

// run phase 3: resolve interest routing, mutate balances, and record in-window events
export const executePayoutRoutingPhase = ({
  day,
  pendingPayouts,
  runtime,
}: ExecutePayoutRoutingPhaseParams): void => {
  for (const payout of pendingPayouts) {
    const { sourceState, amount } = payout;
    const resolution = resolveInterestRouting({
      source: sourceState.instrument,
      payoutDate: day.date,
      amount,
      instrumentsById: runtime.instrumentsById,
      cyclicInstrumentIds: runtime.cyclicInstrumentIds,
    });

    // apply balance changes for capitalize and anchored transfer targets
    if (resolution.outcome === "capitalize") {
      sourceState.balance = normalizeZero(sourceState.balance + amount);
    } else if (resolution.outcome === "transfer") {
      const targetState = runtime.stateById.get(resolution.targetInstrumentId);
      if (
        targetState !== undefined &&
        day.date >= targetState.instrument.balanceAnchorDate
      ) {
        targetState.balance = normalizeZero(targetState.balance + amount);
      }
    } else if (
      resolution.outcome === "withdraw_fallback" &&
      !day.isRollForward
    ) {
      runtime.warnings.push(resolution.warning);
    }

    // record payout events and totals only inside projection window
    if (!day.isRollForward) {
      recordInWindowPayout({ date: day.date, payout, resolution, runtime });
    }
  }
};

// initialize first-of-month min_monthly_balance state after phase 3
export const initializeFirstDayMinMonthlyBalances = ({
  day,
  runtime,
  minMonthlyActiveToday,
}: InitializeFirstDayMinMonthlyBalancesParams): void => {
  if (!day.isFirstDay) return;

  for (const state of runtime.states) {
    if (!canInitializeMinMonthlyState(state, day.date)) continue;

    const activeToday = minMonthlyActiveToday.has(state.instrument.id) ? 1 : 0;
    state.minMonthlyState = {
      monthKey: day.monthKey,
      year: day.year,
      minBalance: state.balance,
      activeDaysInMonth: activeToday,
      windowActiveDaysInMonth: day.isRollForward ? 0 : activeToday,
    };
  }
};

// run phase 4: transition maturing term deposits to matured and invoke hook
export const executeMaturityTransitionPhase = ({
  day,
  runtime,
  onMaturityTransition,
}: ExecuteMaturityTransitionPhaseParams): void => {
  // mark maturing term deposits matured before invoking hook
  const maturedInstrumentIds: InstrumentId[] = [];
  for (const state of runtime.states) {
    if (isMaturingOnDate(state, day.date)) {
      state.status = "matured";
      maturedInstrumentIds.push(state.instrument.id);
    }
  }

  if (maturedInstrumentIds.length > 0 && onMaturityTransition !== undefined) {
    onMaturityTransition(
      createHookContext({ day, phase: "maturity_transition", runtime }),
      maturedInstrumentIds,
    );
  }
};

// capture monthly snapshot of all instruments in deterministic order
export const createMonthlySnapshot = (
  date: CalendarDate,
  states: readonly MutableInstrumentState[],
): MonthlySnapshot => ({
  date,
  instruments: states.map((state) => ({
    id: state.instrument.id,
    status: state.status,
    balance: state.balance,
    unroundedAccrued: normalizeZero(state.unroundedAccrued),
  })),
});

// build final projection result from runtime state
export const buildEngineResult = ({
  calculationAnchorDate,
  endDate,
  horizonMonths,
  runtime,
}: BuildEngineResultParams): AccrualEngineResult => {
  const instruments: InstrumentFinalState[] = runtime.states.map((state) => ({
    id: state.instrument.id,
    status: state.status,
    balance: state.balance,
    unroundedAccrued: normalizeZero(state.unroundedAccrued),
    totalAccrued: normalizeZero(state.totalAccrued),
    totalPaid: state.totalPaid,
  }));

  return {
    calculationAnchorDate,
    endDate,
    horizonMonths,
    instruments,
    monthlySnapshots: runtime.monthlySnapshots,
    payoutEvents: runtime.payoutEvents,
    totals: {
      totalAccrued: normalizeZero(runtime.counters.totalAccrued),
      totalPaid: runtime.counters.totalPaid,
      totalRouted: runtime.counters.totalRouted,
      totalWithdrawn: runtime.counters.totalWithdrawn,
    },
    warnings: runtime.warnings,
  };
};
