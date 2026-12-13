import { isTermDeposit } from "@/features/projection-engine/engine/predicates";
import type {
  InstrumentId,
  ProjectionInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  MaturityEvent,
  MaturityFallbackReason,
  MaturityTransitionHandler,
  MaturityWarning,
  TargetedMaturityActionKind,
  WithdrawMaturityAction,
} from "@/features/projection-engine/models/maturity";
import type {
  InstrumentRuntimeState,
  IntradayHookContext,
} from "@/features/projection-engine/models/simulation";
import { roundToCurrencyMinorUnits } from "@/utils/currency";

const DEFAULT_MATURITY_ACTION: WithdrawMaturityAction = { kind: "withdraw" };

// compare two ascii instrument ids for deterministic ordering
const compareIds = (left: InstrumentId, right: InstrumentId): number => {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
};

interface TargetAvailabilitySuccess {
  readonly available: true;
  readonly targetState: InstrumentRuntimeState;
}

interface TargetAvailabilityFailure {
  readonly available: false;
  readonly reason: MaturityFallbackReason;
  readonly message: string;
}

type TargetAvailabilityResult =
  TargetAvailabilitySuccess | TargetAvailabilityFailure;

interface CheckTargetAvailabilityParams {
  readonly source: TermDepositInstrument;
  readonly targetId: InstrumentId;
  readonly actionKind: TargetedMaturityActionKind;
  readonly context: IntradayHookContext;
}

// check runtime availability constraints for rollover or transfer target
const checkTargetAvailability = (
  params: CheckTargetAvailabilityParams,
): TargetAvailabilityResult => {
  const { source, targetId, actionKind, context } = params;
  const targetState = context.getInstrumentState(targetId);
  if (targetState === undefined) {
    return {
      available: false,
      reason: "missing_target",
      message: `Maturity ${actionKind} target "${targetId}" for "${source.id}" was not found and fell back to withdraw.`,
    };
  }

  const target = targetState.instrument;
  if (target.id === source.id) {
    return {
      available: false,
      reason: "self_target",
      message: `Maturity ${actionKind} from "${source.id}" to itself fell back to withdraw.`,
    };
  }

  if (target.currency !== source.currency) {
    return {
      available: false,
      reason: "currency_mismatch",
      message: `Cross-currency maturity ${actionKind} from "${source.id}" (${source.currency}) to "${target.id}" (${target.currency}) fell back to withdraw.`,
    };
  }

  if (actionKind === "rollover") {
    if (target.startDate !== context.date) {
      return {
        available: false,
        reason: "rollover_start_date_mismatch",
        message: `Maturity rollover target "${target.id}" startDate (${target.startDate}) does not match ${context.date} and fell back to withdraw.`,
      };
    }
  }

  if (actionKind === "transfer") {
    if (!target.capabilities.replenishable) {
      return {
        available: false,
        reason: "target_not_replenishable",
        message: `Maturity transfer target "${target.id}" is not replenishable and fell back to withdraw.`,
      };
    }
  }

  if (targetState.status === "dormant") {
    return {
      available: false,
      reason: "target_dormant",
      message: `Maturity ${actionKind} target "${target.id}" is dormant on ${context.date} and fell back to withdraw.`,
    };
  }

  if (isTermDeposit(target)) {
    if (target.maturityDate === context.date) {
      return {
        available: false,
        reason: "target_maturing_same_day",
        message: `Maturity ${actionKind} target "${target.id}" matures on ${context.date} and fell back to withdraw.`,
      };
    }
  }

  if (targetState.status === "matured") {
    return {
      available: false,
      reason: "target_matured",
      message: `Maturity ${actionKind} target "${target.id}" is already matured on ${context.date} and fell back to withdraw.`,
    };
  }

  return { available: true, targetState };
};

interface RecordFallbackParams {
  readonly context: IntradayHookContext;
  readonly source: TermDepositInstrument;
  readonly targetInstrumentId: InstrumentId;
  readonly actionKind: TargetedMaturityActionKind;
  readonly totalPrincipal: number;
  readonly failure: TargetAvailabilityFailure;
  readonly events: MaturityEvent[];
  readonly warnings: MaturityWarning[];
}

// record withdraw fallback event and warning outside roll-forward
const recordFallback = (params: RecordFallbackParams): void => {
  const {
    context,
    source,
    targetInstrumentId,
    actionKind,
    totalPrincipal,
    failure,
    events,
    warnings,
  } = params;

  if (context.isRollForward) return;

  events.push({
    date: context.date,
    sourceInstrumentId: source.id,
    currency: source.currency,
    actionKind,
    outcome: "withdraw_fallback",
    targetInstrumentId,
    totalPrincipal,
    movedAmount: 0,
    withdrawnAmount: totalPrincipal,
  });

  warnings.push({
    code: "maturity_fallback_to_withdraw",
    date: context.date,
    sourceInstrumentId: source.id,
    targetInstrumentId,
    actionKind,
    reason: failure.reason,
    amount: totalPrincipal,
    currency: source.currency,
    message: failure.message,
  });
};

interface ExecuteWithdrawParams {
  readonly context: IntradayHookContext;
  readonly source: TermDepositInstrument;
  readonly totalPrincipal: number;
  readonly events: MaturityEvent[];
}

// record withdraw maturity event outside roll-forward
const executeWithdraw = (params: ExecuteWithdrawParams): void => {
  const { context, source, totalPrincipal, events } = params;
  if (context.isRollForward) return;
  events.push({
    date: context.date,
    sourceInstrumentId: source.id,
    currency: source.currency,
    actionKind: "withdraw",
    outcome: "withdraw",
    totalPrincipal,
    movedAmount: 0,
    withdrawnAmount: totalPrincipal,
  });
};

interface ExecuteTransferParams {
  readonly context: IntradayHookContext;
  readonly source: TermDepositInstrument;
  readonly target: ProjectionInstrument;
  readonly totalPrincipal: number;
  readonly events: MaturityEvent[];
}

// credit transfer target when anchored and record transfer event
const executeTransfer = (params: ExecuteTransferParams): void => {
  const { context, source, target, totalPrincipal, events } = params;

  if (context.date >= target.balanceAnchorDate) {
    context.creditBalance(target.id, totalPrincipal);
  }
  if (context.isRollForward) return;

  events.push({
    date: context.date,
    sourceInstrumentId: source.id,
    currency: source.currency,
    actionKind: "transfer",
    outcome: "transfer",
    targetInstrumentId: target.id,
    totalPrincipal,
    movedAmount: totalPrincipal,
    withdrawnAmount: 0,
  });
};

interface ResolveRolloverAmountParams {
  readonly context: IntradayHookContext;
  readonly source: TermDepositInstrument;
  readonly targetId: InstrumentId;
  readonly totalPrincipal: number;
  readonly requestedRolloverAmount?: number;
  readonly warnings: MaturityWarning[];
}

interface ResolvedRolloverAmount {
  readonly appliedAmount: number;
  readonly withdrawnAmount: number;
}

// resolve applied and withdrawn amounts for rollover and emit clamping warning if exceeded
const resolveRolloverAmount = (
  params: ResolveRolloverAmountParams,
): ResolvedRolloverAmount => {
  const {
    context,
    source,
    targetId,
    totalPrincipal,
    requestedRolloverAmount,
    warnings,
  } = params;

  if (requestedRolloverAmount === undefined) {
    return { appliedAmount: totalPrincipal, withdrawnAmount: 0 };
  }

  const roundedRequested = roundToCurrencyMinorUnits(
    requestedRolloverAmount,
    source.currency,
  );

  if (roundedRequested <= totalPrincipal) {
    const withdrawnAmount = roundToCurrencyMinorUnits(
      totalPrincipal - roundedRequested,
      source.currency,
    );
    return { appliedAmount: roundedRequested, withdrawnAmount };
  }

  if (!context.isRollForward) {
    warnings.push({
      code: "maturity_rollover_amount_clamped",
      date: context.date,
      sourceInstrumentId: source.id,
      currency: source.currency,
      targetInstrumentId: targetId,
      requestedAmount: roundedRequested,
      appliedAmount: totalPrincipal,
      message: `Rollover amount ${roundedRequested} for "${source.id}" exceeded principal ${totalPrincipal} and was clamped to ${totalPrincipal}.`,
    });
  }

  return { appliedAmount: totalPrincipal, withdrawnAmount: 0 };
};

interface ExecuteRolloverParams {
  readonly context: IntradayHookContext;
  readonly source: TermDepositInstrument;
  readonly target: ProjectionInstrument;
  readonly totalPrincipal: number;
  readonly requestedRolloverAmount?: number;
  readonly events: MaturityEvent[];
  readonly warnings: MaturityWarning[];
}

// credit rollover target when anchored and record rollover event
const executeRollover = (params: ExecuteRolloverParams): void => {
  const {
    context,
    source,
    target,
    totalPrincipal,
    requestedRolloverAmount,
    events,
    warnings,
  } = params;

  const { appliedAmount, withdrawnAmount } = resolveRolloverAmount({
    context,
    source,
    targetId: target.id,
    totalPrincipal,
    requestedRolloverAmount,
    warnings,
  });

  if (context.date >= target.balanceAnchorDate) {
    context.creditBalance(target.id, appliedAmount);
  }
  if (context.isRollForward) {
    return;
  }

  events.push({
    date: context.date,
    sourceInstrumentId: source.id,
    currency: source.currency,
    actionKind: "rollover",
    outcome: "rollover",
    targetInstrumentId: target.id,
    totalPrincipal,
    movedAmount: appliedAmount,
    withdrawnAmount,
  });
};

interface ProcessMaturedDepositParams {
  readonly context: IntradayHookContext;
  readonly sourceId: InstrumentId;
  readonly events: MaturityEvent[];
  readonly warnings: MaturityWarning[];
}

// process maturity transition for a single matured term deposit
const processMaturedDeposit = (params: ProcessMaturedDepositParams): void => {
  const { context, sourceId, events, warnings } = params;
  const sourceState = context.getInstrumentState(sourceId);
  if (sourceState === undefined) return;
  if (!isTermDeposit(sourceState.instrument)) return;

  const source = sourceState.instrument;
  // guard against mutating a source before its balanceAnchorDate during roll-forward
  if (context.date < source.balanceAnchorDate) return;

  const totalPrincipal = roundToCurrencyMinorUnits(
    sourceState.balance,
    source.currency,
  );
  if (totalPrincipal <= 0) return;

  context.debitBalance(source.id, totalPrincipal);

  const action = source.maturityAction ?? DEFAULT_MATURITY_ACTION;
  if (action.kind === "withdraw") {
    executeWithdraw({ context, source, totalPrincipal, events });
    return;
  }

  const availability = checkTargetAvailability({
    source,
    targetId: action.targetInstrumentId,
    actionKind: action.kind,
    context,
  });
  if (!availability.available) {
    recordFallback({
      context,
      source,
      targetInstrumentId: action.targetInstrumentId,
      actionKind: action.kind,
      totalPrincipal,
      failure: availability,
      events,
      warnings,
    });
    return;
  }

  const target = availability.targetState.instrument;

  if (action.kind === "transfer") {
    executeTransfer({ context, source, target, totalPrincipal, events });
    return;
  }

  executeRollover({
    context,
    source,
    target,
    totalPrincipal,
    requestedRolloverAmount: action.amount,
    events,
    warnings,
  });
};

// create phase 4 maturity transition hook handler with event and warning collectors
export const createMaturityTransitionHandler =
  (): MaturityTransitionHandler => {
    const events: MaturityEvent[] = [];
    const warnings: MaturityWarning[] = [];

    const onMaturityTransition: MaturityTransitionHandler["onMaturityTransition"] =
      (context, maturedInstrumentIds) => {
        const sortedIds = [...maturedInstrumentIds].sort(compareIds);
        for (const sourceId of sortedIds) {
          processMaturedDeposit({ context, sourceId, events, warnings });
        }
      };

    return {
      onMaturityTransition,
      getEvents: () => [...events],
      getWarnings: () => [...warnings],
    };
  };
