import { runValidatedAccrualEngine } from "@/features/projection-engine/engine/accrual-engine";
import {
  resolveInitialStatus,
  resolveSimulationStartDate,
} from "@/features/projection-engine/engine/phases";
import {
  type ValidatedNativeProjectionInput,
  validateNativeProjectionInput,
  validateProjectionInput,
} from "@/features/projection-engine/engine/portfolio-validation";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowEvent,
  CashFlowWarning,
} from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  MaturityEvent,
  MaturityWarning,
  PreAnchorMaturedDepositsResult,
} from "@/features/projection-engine/models/maturity";
import type {
  NativePortfolioProjectionInput,
  NativePortfolioProjectionResult,
  PortfolioProjectionInput,
  PortfolioProjectionResult,
  PortfolioWarning,
} from "@/features/projection-engine/models/portfolio-projection";
import type {
  AccrualEngineResult,
  InstrumentRuntimeState,
  InstrumentSnapshot,
  IntradayHooks,
} from "@/features/projection-engine/models/simulation";
import { addDays } from "@/features/projection-engine/utils/calendar-date";
import { createCashFlowScheduleHandler } from "@/features/projection-engine/utils/cash-flow-schedule";
import { createMaturityTransitionHandler } from "@/features/projection-engine/utils/maturity-transition";
import { collectPreAnchorMaturedDeposits } from "@/features/projection-engine/utils/maturity-validation";
import {
  aggregateNativePortfolioProjection,
  attachDisplayWithContext,
} from "@/features/projection-engine/utils/portfolio-aggregation";
import { compareIds } from "@/utils/collection";
import { normalizeZero } from "@/utils/number";

// increment when accrual math, rounding, or snapshot/event/warning schemas change
export const PROJECTION_ENGINE_VERSION = 1;

// map end-of-roll-forward runtime state to opening snapshot at calculationAnchorDate start
const toOpeningSnapshot = (
  state: InstrumentRuntimeState,
  calculationAnchorDate: CalendarDate,
): InstrumentSnapshot => ({
  id: state.instrument.id,
  status:
    state.status === "dormant" &&
    calculationAnchorDate >= state.instrument.startDate
      ? "active"
      : state.status,
  balance: normalizeZero(state.balance),
  unroundedAccrued: normalizeZero(state.unroundedAccrued),
});

// build opening snapshots directly when simulation starts on calculationAnchorDate
const buildDirectOpeningInstruments = (
  instruments: readonly ProjectionInstrument[],
  calculationAnchorDate: CalendarDate,
): readonly InstrumentSnapshot[] =>
  instruments.map((instrument) => ({
    id: instrument.id,
    status: resolveInitialStatus(instrument, calculationAnchorDate),
    balance: normalizeZero(instrument.balance),
    unroundedAccrued: 0,
  }));

interface RunSimulationResult {
  readonly accrualResult: AccrualEngineResult;
  readonly openingInstruments: readonly InstrumentSnapshot[];
  readonly maturityEvents: readonly MaturityEvent[];
  readonly maturityWarnings: readonly MaturityWarning[];
  readonly cashFlowEvents: readonly CashFlowEvent[];
  readonly cashFlowWarnings: readonly CashFlowWarning[];
}

interface OpeningCaptureHook {
  readonly onTaxAndExpenseOutflow: IntradayHooks["onTaxAndExpenseOutflow"];
  readonly getCapturedOpening: () => readonly InstrumentSnapshot[] | undefined;
}

// build intraday hook that captures post-roll-forward opening state at anchor
const createOpeningCaptureHook = (
  validated: ValidatedNativeProjectionInput,
): OpeningCaptureHook => {
  const simulationStartDate = resolveSimulationStartDate(
    validated.sortedInstruments,
    validated.calculationAnchorDate,
  );
  const lastRollForwardDate =
    simulationStartDate < validated.calculationAnchorDate
      ? addDays(validated.calculationAnchorDate, -1)
      : undefined;
  let capturedOpening: readonly InstrumentSnapshot[] | undefined;

  const onTaxAndExpenseOutflow: IntradayHooks["onTaxAndExpenseOutflow"] =
    lastRollForwardDate === undefined
      ? validated.onTaxAndExpenseOutflow
      : (context) => {
          validated.onTaxAndExpenseOutflow?.(context);
          if (context.date === lastRollForwardDate) {
            capturedOpening = context
              .getAllInstrumentStates()
              .map((s) =>
                toOpeningSnapshot(s, validated.calculationAnchorDate),
              );
          }
        };

  return {
    onTaxAndExpenseOutflow,
    getCapturedOpening: () => capturedOpening,
  };
};

// compose accrual engine with phase 4/5 handlers and capture opening state at anchor
const runSimulationWithOpeningCapture = (
  validated: ValidatedNativeProjectionInput,
): RunSimulationResult => {
  const maturityHandler = createMaturityTransitionHandler();
  const cashFlowHandler = createCashFlowScheduleHandler(
    validated.cashFlowRules,
  );
  const captureHook = createOpeningCaptureHook(validated);

  const accrualResult = runValidatedAccrualEngine({
    calculationAnchorDate: validated.calculationAnchorDate,
    horizonMonths: validated.horizonMonths,
    instrumentsById: validated.instrumentsById,
    cyclicInstrumentIds: validated.cyclicInstrumentIds,
    sortedInstruments: validated.sortedInstruments,
    hooks: {
      onMaturityTransition: maturityHandler.onMaturityTransition,
      onScheduledCashFlow: cashFlowHandler.onScheduledCashFlow,
      onTaxAndExpenseOutflow: captureHook.onTaxAndExpenseOutflow,
    },
  });

  return {
    accrualResult,
    openingInstruments:
      captureHook.getCapturedOpening() ??
      buildDirectOpeningInstruments(
        validated.sortedInstruments,
        validated.calculationAnchorDate,
      ),
    maturityEvents: maturityHandler.getEvents(),
    maturityWarnings: maturityHandler.getWarnings(),
    cashFlowEvents: cashFlowHandler.getEvents(),
    cashFlowWarnings: cashFlowHandler.getWarnings(),
  };
};

// evaluate pre-anchor matured deposits against post-roll-forward opening balances
const collectOpeningPreAnchorMatured = (
  validated: ValidatedNativeProjectionInput,
  openingInstruments: readonly InstrumentSnapshot[],
): PreAnchorMaturedDepositsResult => {
  const openingBalanceById = new Map<InstrumentId, number>(
    openingInstruments.map((snapshot) => [snapshot.id, snapshot.balance]),
  );
  const instrumentsWithOpeningBalance: ProjectionInstrument[] =
    validated.sortedInstruments.map((instrument) => ({
      ...instrument,
      balance: openingBalanceById.get(instrument.id) ?? instrument.balance,
    }));

  return collectPreAnchorMaturedDeposits(
    instrumentsWithOpeningBalance,
    validated.calculationAnchorDate,
  );
};

// extract primary source or rule identifier for deterministic warning sorting
const getWarningPrimaryId = (warning: PortfolioWarning): string => {
  if ("sourceInstrumentId" in warning) {
    return warning.sourceInstrumentId;
  }
  return warning.ruleId;
};

// extract optional target identifier for deterministic warning sorting
const getWarningTargetId = (warning: PortfolioWarning): string => {
  if ("targetInstrumentId" in warning) {
    return warning.targetInstrumentId;
  }
  return "";
};

// sort warnings by date, code, primary id, and target id for permutation invariance
const sortPortfolioWarnings = (
  warnings: readonly PortfolioWarning[],
): readonly PortfolioWarning[] =>
  [...warnings].sort((left, right) => {
    const dateOrder = compareIds(left.date, right.date);
    if (dateOrder !== 0) return dateOrder;

    const codeOrder = compareIds(left.code, right.code);
    if (codeOrder !== 0) return codeOrder;

    const primaryOrder = compareIds(
      getWarningPrimaryId(left),
      getWarningPrimaryId(right),
    );
    if (primaryOrder !== 0) return primaryOrder;

    return compareIds(getWarningTargetId(left), getWarningTargetId(right));
  });

// run native multi-currency portfolio projection on pre-validated inputs
const runValidatedNativeProjection = (
  validated: ValidatedNativeProjectionInput,
): NativePortfolioProjectionResult => {
  const sim = runSimulationWithOpeningCapture(validated);
  const preAnchor = collectOpeningPreAnchorMatured(
    validated,
    sim.openingInstruments,
  );
  const { accrualResult } = sim;
  const aggregated = aggregateNativePortfolioProjection({
    instruments: validated.sortedInstruments,
    accrualResult,
    openingInstruments: sim.openingInstruments,
    initialIdleByCurrency: preAnchor.idleByCurrency,
    maturityEvents: sim.maturityEvents,
    cashFlowEvents: sim.cashFlowEvents,
  });

  return {
    calculationAnchorDate: accrualResult.calculationAnchorDate,
    endDate: accrualResult.endDate,
    horizonMonths: accrualResult.horizonMonths,
    currencies: aggregated.currencies,
    openingSnapshot: aggregated.openingSnapshot,
    instruments: accrualResult.instruments,
    monthlySnapshots: aggregated.monthlySnapshots,
    events: {
      payouts: accrualResult.payoutEvents,
      maturities: sim.maturityEvents,
      cashFlows: sim.cashFlowEvents,
    },
    totalsByCurrency: aggregated.totalsByCurrency,
    warnings: sortPortfolioWarnings([
      ...preAnchor.warnings,
      ...accrualResult.warnings,
      ...sim.maturityWarnings,
      ...sim.cashFlowWarnings,
    ]),
  };
};

// run native multi-currency portfolio projection without display-currency FX conversion
export const runNativePortfolioProjection = (
  input: NativePortfolioProjectionInput,
): NativePortfolioProjectionResult => {
  const validated = validateNativeProjectionInput(input);
  return runValidatedNativeProjection(validated);
};

// run full multi-currency portfolio projection with rollovers, cash flows, and roll-forward
export const runPortfolioProjection = (
  input: PortfolioProjectionInput,
): PortfolioProjectionResult => {
  const validated = validateProjectionInput(input);
  const native = runValidatedNativeProjection(validated);
  const display = attachDisplayWithContext(native, {
    currencies: native.currencies,
    displayCurrency: validated.displayCurrency,
    converter: validated.converter,
  });

  return {
    calculationAnchorDate: native.calculationAnchorDate,
    endDate: native.endDate,
    horizonMonths: native.horizonMonths,
    displayCurrency: validated.displayCurrency,
    fxRates: validated.fxRates,
    openingSnapshot: display.openingSnapshot,
    instruments: native.instruments,
    monthlySnapshots: display.monthlySnapshots,
    events: native.events,
    totals: display.totals,
    warnings: native.warnings,
  };
};
