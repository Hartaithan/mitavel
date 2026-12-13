import {
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import {
  assertValidHorizonMonths,
  MAX_HORIZON_MONTHS,
  MIN_ROLL_FORWARD_BASE_YEAR,
  validateInstrumentInvariants,
  validateInstrumentShape,
} from "@/features/projection-engine/engine/validation";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type { PortfolioProjectionInput } from "@/features/projection-engine/models/portfolio-projection";
import type { IntradayHooks } from "@/features/projection-engine/models/simulation";
import {
  addMonths,
  assertCalendarDate,
  parseCalendarDate,
} from "@/features/projection-engine/utils/calendar-date";
import { assertValidMaturityActions } from "@/features/projection-engine/utils/maturity-validation";
import { buildRoutingGraph } from "@/features/projection-engine/utils/routing";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import { assertCurrencyCode } from "@/utils/currency";
import { createCurrencyConverter } from "@/utils/currency-converter";
import { isPlainObject } from "@/utils/guards";

export interface ValidatedProjectionInput {
  readonly sortedInstruments: readonly ProjectionInstrument[];
  readonly cashFlowRules: readonly CashFlowRule[];
  readonly calculationAnchorDate: CalendarDate;
  readonly horizonMonths: number;
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
  readonly onTaxAndExpenseOutflow?: IntradayHooks["onTaxAndExpenseOutflow"];
}

interface ResolvedDisplayConfig {
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
}

// validate instrument shapes, unique ids, invariants, and maturity actions
const validateAndSortInstruments = (
  rawInstruments: unknown,
  calculationAnchorDate: CalendarDate,
): readonly ProjectionInstrument[] => {
  if (!Array.isArray(rawInstruments)) {
    throw new RangeError(
      "PortfolioProjectionInput.instruments must be an array.",
    );
  }
  const { year: anchorYear } = parseCalendarDate(calculationAnchorDate);
  const minAllowedBalanceAnchorDate =
    anchorYear >= MIN_ROLL_FORWARD_BASE_YEAR
      ? addMonths(calculationAnchorDate, -MAX_HORIZON_MONTHS)
      : undefined;
  const validatedShapes = rawInstruments.map(validateInstrumentShape);
  const { instrumentsById } = buildRoutingGraph(validatedShapes);
  const sortedInstruments = Array.from(instrumentsById.values());

  for (const instrument of sortedInstruments) {
    validateInstrumentInvariants({
      instrument,
      calculationAnchorDate,
      minAllowedBalanceAnchorDate,
    });
  }
  assertValidMaturityActions(sortedInstruments);
  return sortedInstruments;
};

// validate displayCurrency and fxRates with default fallbacks
const resolveDisplayConfig = (
  input: PortfolioProjectionInput,
): ResolvedDisplayConfig => {
  const rawDisplayCurrency =
    input.displayCurrency === undefined
      ? DEFAULT_DISPLAY_CURRENCY
      : input.displayCurrency;
  const displayCurrency = assertCurrencyCode(
    rawDisplayCurrency,
    "displayCurrency",
  );
  const rawFxRates =
    input.fxRates === undefined ? DEFAULT_FX_RATES : input.fxRates;
  const converter = createCurrencyConverter(rawFxRates);
  return { displayCurrency, fxRates: converter.fxRates };
};

// validate top-level projection inputs and apply currency/fx/rule defaults
export const validateProjectionInput = (
  input: PortfolioProjectionInput,
): ValidatedProjectionInput => {
  if (!isPlainObject(input)) {
    throw new RangeError("PortfolioProjectionInput must be a non-null object.");
  }
  const calculationAnchorDate = assertCalendarDate(
    input.calculationAnchorDate,
    "calculationAnchorDate",
  );
  const horizonMonths = assertValidHorizonMonths(input.horizonMonths);
  const { displayCurrency, fxRates } = resolveDisplayConfig(input);
  const cashFlowRules =
    input.cashFlowRules === undefined ? [] : input.cashFlowRules;
  if (!Array.isArray(cashFlowRules)) {
    throw new RangeError(
      "PortfolioProjectionInput.cashFlowRules must be an array.",
    );
  }
  if (
    input.onTaxAndExpenseOutflow !== undefined &&
    typeof input.onTaxAndExpenseOutflow !== "function"
  ) {
    throw new RangeError(
      "PortfolioProjectionInput.onTaxAndExpenseOutflow must be a function.",
    );
  }
  return {
    sortedInstruments: validateAndSortInstruments(
      input.instruments,
      calculationAnchorDate,
    ),
    cashFlowRules,
    calculationAnchorDate,
    horizonMonths,
    displayCurrency,
    fxRates,
    onTaxAndExpenseOutflow: input.onTaxAndExpenseOutflow,
  };
};
