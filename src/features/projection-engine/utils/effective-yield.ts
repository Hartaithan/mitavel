import { assertFiniteNumber } from "@/utils/number";

export type InflationBasis = "off" | "official" | "personal";

export interface EffectiveYieldInput {
  readonly nominalAnnualRate: number;
  readonly afterTaxEnabled: boolean;
  readonly taxDragRatio?: number;
  readonly inflationBasis: InflationBasis;
  readonly officialInflationRate?: number;
  readonly personalInflationRate?: number;
}

export interface EffectiveYieldResult {
  readonly nominalAnnualRate: number;
  readonly afterTaxAnnualRate: number;
  readonly realAnnualRate: number;
}

// validate a finite rate greater than or equal to zero
const assertNonNegativeFiniteRate = (value: number, label: string): number => {
  assertFiniteNumber(value, label);
  if (value < 0) {
    throw new RangeError(`${label} must be a finite number >= 0.`);
  }
  return value;
};

// validate a finite ratio within [0, 1]
const assertUnitIntervalRatio = (value: number, label: string): number => {
  assertFiniteNumber(value, label);
  if (value < 0 || value > 1) {
    throw new RangeError(`${label} must be a finite number in [0, 1].`);
  }
  return value;
};

// resolve the active inflation rate for the selected basis
const selectActiveInflationRate = (
  basis: InflationBasis,
  officialRate: number,
  personalRate: number,
): number => {
  if (basis === "official") return officialRate;
  if (basis === "personal") return personalRate;
  return 0;
};

// apply tax drag when after-tax calculation is enabled
const computeAfterTaxRate = (
  nominalAnnualRate: number,
  afterTaxEnabled: boolean,
  taxDragRatio: number,
): number => {
  if (!afterTaxEnabled) return nominalAnnualRate;
  return nominalAnnualRate * (1 - taxDragRatio);
};

// apply fisher equation to adjust after-tax yield for inflation
const computeRealRate = (
  afterTaxAnnualRate: number,
  activeInflationRate: number,
): number => {
  if (activeInflationRate <= 0) return afterTaxAnnualRate;
  return (1 + afterTaxAnnualRate) / (1 + activeInflationRate) - 1;
};

// compute nominal, after-tax, and real annual yield rates
export const computeEffectiveYield = (
  input: EffectiveYieldInput,
): EffectiveYieldResult => {
  const nominalAnnualRate = assertNonNegativeFiniteRate(
    input.nominalAnnualRate,
    "nominalAnnualRate",
  );
  const taxDragRatio = assertUnitIntervalRatio(
    input.taxDragRatio ?? 0,
    "taxDragRatio",
  );
  const officialInflationRate = assertNonNegativeFiniteRate(
    input.officialInflationRate ?? 0,
    "officialInflationRate",
  );
  const personalInflationRate = assertNonNegativeFiniteRate(
    input.personalInflationRate ?? 0,
    "personalInflationRate",
  );

  const afterTaxAnnualRate = computeAfterTaxRate(
    nominalAnnualRate,
    input.afterTaxEnabled,
    taxDragRatio,
  );
  const activeInflationRate = selectActiveInflationRate(
    input.inflationBasis,
    officialInflationRate,
    personalInflationRate,
  );
  const realAnnualRate = computeRealRate(
    afterTaxAnnualRate,
    activeInflationRate,
  );

  return {
    nominalAnnualRate,
    afterTaxAnnualRate,
    realAnnualRate,
  };
};
