// reject non-finite rates and total deflation (-100% or lower)
export const assertValidInflationRate = (inflationRate: number): void => {
  if (!Number.isFinite(inflationRate) || inflationRate <= -1) {
    throw new RangeError(`Invalid inflationRate: ${inflationRate}`);
  }
};

// compound annual inflation across elapsed months: (1 + r)^(m / 12)
export const computeInflationFactor = (
  monthIndex: number,
  inflationRate: number,
): number => {
  if (inflationRate === 0) return 1;
  return Math.pow(1 + inflationRate, monthIndex / 12);
};

// deflate nominal display value to opening purchasing power
export const discountByInflation = (
  value: number,
  monthIndex: number,
  inflationRate: number,
): number => value / computeInflationFactor(monthIndex, inflationRate);

// inflate baseline monthly amount to nominal value at monthIndex
export const indexByInflation = (
  value: number,
  monthIndex: number,
  inflationRate: number,
): number => value * computeInflationFactor(monthIndex, inflationRate);
