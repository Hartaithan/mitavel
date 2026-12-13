// normalize negative zero to positive zero
export const normalizeZero = (value: number): number =>
  Object.is(value, -0) || value === 0 ? 0 : value;

// validate that value is a finite number or throw RangeError
export const assertFiniteNumber = (
  value: unknown,
  label = "number",
): number => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new RangeError(
      `Invalid ${label}: ${String(value)}. Must be a finite number.`,
    );
  }
  return value;
};
