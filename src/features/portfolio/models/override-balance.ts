import type { InstrumentFormError } from "@/features/portfolio/models/instrument-form";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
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

export type FallbackSourceNameResolver = (
  instrument: ProjectionInstrument,
) => string;

export interface ComputeSimulatedBalanceParams {
  readonly snapshot: PortfolioSnapshot;
  readonly instrumentId: InstrumentId;
  readonly targetDate: CalendarDate;
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
  readonly fallbackSourceName?: FallbackSourceNameResolver;
}

export interface OverrideAnchorDateBounds {
  readonly minDate: CalendarDate;
  readonly maxDate: CalendarDate;
}

export interface BalanceOverrideFieldErrors {
  readonly actualBalance?: InstrumentFormError;
  readonly balanceAnchorDate?: InstrumentFormError;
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
