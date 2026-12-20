import type { FormError } from "@/features/form/models/form";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { PortfolioSnapshot } from "@/store/models/portfolio";

export interface ExactSimulatedBalanceResult {
  readonly kind: "exact";
  readonly balance: number;
}

export interface ApproximateSimulatedBalanceResult {
  readonly kind: "approximate";
  readonly balance: number;
  readonly excludedSourceNames: readonly string[];
}

export interface UnavailableBeforeAnchorResult {
  readonly kind: "unavailable_before_anchor";
}

export type SimulatedBalanceResult =
  | ExactSimulatedBalanceResult
  | ApproximateSimulatedBalanceResult
  | UnavailableBeforeAnchorResult;

export interface OverrideDeltaPreview {
  readonly actualBalance: number;
  readonly delta: number;
}

export type FallbackSourceNameResolver = (
  instrument: ProjectionInstrument,
) => string;

export interface ComputeSimulatedBalanceParams {
  readonly snapshot: PortfolioSnapshot;
  readonly instrumentId: InstrumentId;
  readonly targetDate: CalendarDate;
  readonly fallbackSourceName?: FallbackSourceNameResolver;
}

export interface OverrideAnchorDateBounds {
  readonly minDate: CalendarDate;
  readonly maxDate: CalendarDate;
}

export interface BalanceOverrideFieldErrors {
  readonly actualBalance?: FormError;
  readonly balanceAnchorDate?: FormError;
}

export interface ValidateBalanceOverrideParams {
  readonly instrument: ProjectionInstrument;
  readonly calculationAnchorDate: CalendarDate;
  readonly actualBalanceInput: string;
  readonly balanceAnchorDate: string;
}

export interface BalanceOverrideValidationSuccess {
  readonly ok: true;
  readonly balance: number;
  readonly balanceAnchorDate: CalendarDate;
}

export interface BalanceOverrideValidationFailure {
  readonly ok: false;
  readonly fieldErrors: BalanceOverrideFieldErrors;
}

export type BalanceOverrideValidationResult =
  BalanceOverrideValidationSuccess | BalanceOverrideValidationFailure;
