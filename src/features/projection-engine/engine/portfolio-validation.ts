import {
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import {
  assertValidHorizonMonths,
  validateAndBuildInstrumentGraph,
  validateCoreEngineInput,
  type ValidatedCoreEngineInput,
} from "@/features/projection-engine/engine/validation";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type {
  NativePortfolioProjectionInput,
  PortfolioProjectionInput,
} from "@/features/projection-engine/models/portfolio-projection";
import type { IntradayHooks } from "@/features/projection-engine/models/simulation";
import { assertCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import { assertValidMaturityActions } from "@/features/projection-engine/utils/maturity-validation";
import type {
  CurrencyCode,
  CurrencyConverter,
  FxRateTable,
} from "@/models/currency";
import { assertCurrencyCode } from "@/utils/currency";
import { createCurrencyConverter } from "@/utils/currency-converter";
import { isPlainObject } from "@/utils/guards";

export interface DisplayConfigInput {
  readonly displayCurrency?: CurrencyCode;
  readonly fxRates?: FxRateTable;
}

export interface ResolvedDisplayConfig {
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
  readonly converter: CurrencyConverter;
}

export interface ValidatedNativeProjectionInput extends ValidatedCoreEngineInput {
  readonly cashFlowRules: readonly CashFlowRule[];
  readonly onTaxAndExpenseOutflow?: IntradayHooks["onTaxAndExpenseOutflow"];
}

export interface ValidatedProjectionInput
  extends ValidatedNativeProjectionInput, ResolvedDisplayConfig {}

interface ValidatedPortfolioRulesAndHooks {
  readonly cashFlowRules: readonly CashFlowRule[];
  readonly onTaxAndExpenseOutflow?: IntradayHooks["onTaxAndExpenseOutflow"];
}

// validate optional cash-flow rules and phase-6 outflow hook
const validatePortfolioRulesAndHooks = (
  rawCashFlowRules: unknown,
  rawOnTaxAndExpenseOutflow: IntradayHooks["onTaxAndExpenseOutflow"],
): ValidatedPortfolioRulesAndHooks => {
  const cashFlowRules = rawCashFlowRules === undefined ? [] : rawCashFlowRules;
  if (!Array.isArray(cashFlowRules)) {
    throw new RangeError(
      "PortfolioProjectionInput.cashFlowRules must be an array.",
    );
  }
  if (
    rawOnTaxAndExpenseOutflow !== undefined &&
    typeof rawOnTaxAndExpenseOutflow !== "function"
  ) {
    throw new RangeError(
      "PortfolioProjectionInput.onTaxAndExpenseOutflow must be a function.",
    );
  }
  return {
    cashFlowRules,
    onTaxAndExpenseOutflow: rawOnTaxAndExpenseOutflow,
  };
};

// validate displayCurrency and fxRates with default fallbacks
export const resolveDisplayConfig = (
  input: DisplayConfigInput,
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
  return { displayCurrency, fxRates: converter.fxRates, converter };
};

// validate top-level native projection inputs and apply cash-flow rule defaults
export const validateNativeProjectionInput = (
  input: NativePortfolioProjectionInput,
): ValidatedNativeProjectionInput => {
  const core = validateCoreEngineInput(input, "PortfolioProjectionInput");
  const { cashFlowRules, onTaxAndExpenseOutflow } =
    validatePortfolioRulesAndHooks(
      input.cashFlowRules,
      input.onTaxAndExpenseOutflow,
    );
  assertValidMaturityActions(core.sortedInstruments);
  return {
    ...core,
    cashFlowRules,
    onTaxAndExpenseOutflow,
  };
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
  const displayConfig = resolveDisplayConfig(input);
  const { cashFlowRules, onTaxAndExpenseOutflow } =
    validatePortfolioRulesAndHooks(
      input.cashFlowRules,
      input.onTaxAndExpenseOutflow,
    );
  const graph = validateAndBuildInstrumentGraph(
    input.instruments,
    calculationAnchorDate,
    "PortfolioProjectionInput",
  );
  assertValidMaturityActions(graph.sortedInstruments);
  return {
    ...graph,
    calculationAnchorDate,
    horizonMonths,
    cashFlowRules,
    onTaxAndExpenseOutflow,
    ...displayConfig,
  };
};
