import {
  activateDormantInstruments,
  applyDeferredFirstDayAccruals,
  buildEngineResult,
  createDayContext,
  createHookContext,
  createMonthlySnapshot,
  createSimulationRuntime,
  executeDailyAccrualPhase,
  executeInterestPayoutPhase,
  executeMaturityTransitionPhase,
  executePayoutRoutingPhase,
  initializeFirstDayMinMonthlyBalances,
  resolveSimulationStartDate,
} from "@/features/projection-engine/engine/phases";
import { isPlainObject } from "@/features/projection-engine/engine/predicates";
import {
  assertValidHorizonMonths,
  MAX_HORIZON_MONTHS,
  MIN_ROLL_FORWARD_BASE_YEAR,
  validateInstrumentInvariants,
  validateInstrumentShape,
} from "@/features/projection-engine/engine/validation";
import type {
  AccrualEngineInput,
  AccrualEngineResult,
} from "@/features/projection-engine/models/simulation";
import {
  addDays,
  addMonths,
  assertCalendarDate,
  isLastDayOfMonth,
  parseCalendarDate,
} from "@/features/projection-engine/utils/calendar-date";
import { buildRoutingGraph } from "@/features/projection-engine/utils/routing";

// execute pure deterministic calendar-day accrual simulation
export const runAccrualEngine = (
  input: AccrualEngineInput,
): AccrualEngineResult => {
  // validate engine inputs and build routing graph
  if (!isPlainObject(input)) {
    throw new RangeError("AccrualEngineInput must be a non-null object.");
  }
  const calculationAnchorDate = assertCalendarDate(
    input.calculationAnchorDate,
    "calculationAnchorDate",
  );
  const horizonMonths = assertValidHorizonMonths(input.horizonMonths);
  if (!Array.isArray(input.instruments)) {
    throw new RangeError("AccrualEngineInput.instruments must be an array.");
  }

  const endDate = addMonths(calculationAnchorDate, horizonMonths);
  const lastSimulatedDate = addDays(endDate, -1);
  const { year: anchorYear } = parseCalendarDate(calculationAnchorDate);
  const minAllowedBalanceAnchorDate =
    anchorYear >= MIN_ROLL_FORWARD_BASE_YEAR
      ? addMonths(calculationAnchorDate, -MAX_HORIZON_MONTHS)
      : undefined;

  const validatedShapes = input.instruments.map(validateInstrumentShape);
  const { instrumentsById, cyclicInstrumentIds } =
    buildRoutingGraph(validatedShapes);
  const sortedInstruments = Array.from(instrumentsById.values());

  for (const instrument of sortedInstruments) {
    validateInstrumentInvariants({
      instrument,
      calculationAnchorDate,
      minAllowedBalanceAnchorDate,
    });
  }

  // initialize runtime state and simulation bounds
  const simulationStartDate = resolveSimulationStartDate(
    sortedInstruments,
    calculationAnchorDate,
  );
  const runtime = createSimulationRuntime({
    instrumentsById,
    cyclicInstrumentIds,
    sortedInstruments,
    simulationStartDate,
  });
  const hooks = input.hooks;

  // execute daily 6-phase loop
  for (
    let currentDate = simulationStartDate;
    currentDate <= lastSimulatedDate;
    currentDate = addDays(currentDate, 1)
  ) {
    const day = createDayContext(currentDate, calculationAnchorDate);
    activateDormantInstruments(runtime.states, day.date);

    // phase 1: daily_accrual
    const { minMonthlyActiveToday, deferredFirstDayAccruals } =
      executeDailyAccrualPhase(day, runtime);

    // phase 2: interest_payout and deferred day-1 accrual application
    const pendingPayouts = executeInterestPayoutPhase(day, runtime);
    applyDeferredFirstDayAccruals({
      deferredFirstDayAccruals,
      day,
      counters: runtime.counters,
    });

    // phase 3: payout_routing and 1st-of-month min_monthly_balance init
    executePayoutRoutingPhase({ day, pendingPayouts, runtime });
    initializeFirstDayMinMonthlyBalances({
      day,
      runtime,
      minMonthlyActiveToday,
    });

    // phase 4: maturity_transition
    executeMaturityTransitionPhase({
      day,
      runtime,
      onMaturityTransition: hooks?.onMaturityTransition,
    });

    // phase 5: scheduled_cash_flow
    if (hooks?.onScheduledCashFlow !== undefined) {
      hooks.onScheduledCashFlow(
        createHookContext({ day, phase: "scheduled_cash_flow", runtime }),
      );
    }

    // phase 6: tax_and_expense_outflow
    if (hooks?.onTaxAndExpenseOutflow !== undefined) {
      hooks.onTaxAndExpenseOutflow(
        createHookContext({ day, phase: "tax_and_expense_outflow", runtime }),
      );
    }

    // capture month-end and final-day snapshots inside projection window
    if (
      !day.isRollForward &&
      (isLastDayOfMonth(day.date) || day.date === lastSimulatedDate)
    ) {
      runtime.monthlySnapshots.push(
        createMonthlySnapshot(day.date, runtime.states),
      );
    }
  }

  // build final projection result
  return buildEngineResult({
    calculationAnchorDate,
    endDate,
    horizonMonths,
    runtime,
  });
};
