import { normalizeZero } from "@/utils/number";

const DECIMAL_INPUT_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
const POSITIVE_INT_PATTERN = /^\d+$/;

export interface NumberParseSuccess {
  readonly ok: true;
  readonly value: number;
}

export type NumberParseFailureReason = "empty" | "invalid";

export interface NumberParseFailure {
  readonly ok: false;
  readonly reason: NumberParseFailureReason;
}

export type NumberParseResult = NumberParseSuccess | NumberParseFailure;

export const parseDecimalInput = (raw: string): NumberParseResult => {
  const stripped = raw.replace(/\s+/g, "");
  if (stripped.length === 0) {
    return { ok: false, reason: "empty" };
  }

  const canonical = stripped.replace(/,/g, ".");
  if (!DECIMAL_INPUT_PATTERN.test(canonical)) {
    return { ok: false, reason: "invalid" };
  }

  const parsed = Number(canonical);
  if (!Number.isFinite(parsed)) {
    return { ok: false, reason: "invalid" };
  }

  return { ok: true, value: normalizeZero(parsed) };
};

export const parsePositiveIntInput = (raw: string): NumberParseResult => {
  const stripped = raw.replace(/\s+/g, "");
  if (stripped.length === 0) {
    return { ok: false, reason: "empty" };
  }

  if (!POSITIVE_INT_PATTERN.test(stripped)) {
    return { ok: false, reason: "invalid" };
  }

  const parsed = Number(stripped);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return { ok: false, reason: "invalid" };
  }

  return { ok: true, value: parsed };
};

export const shiftDecimalExponent = (
  value: number,
  exponentDelta: number,
): number => {
  if (value === 0) return 0;
  const [mantissa, exponent = "0"] = value.toString().split("e");
  return normalizeZero(
    Number(`${mantissa}e${Number(exponent) + exponentDelta}`),
  );
};

// format finite number as plain decimal string without scientific notation
export const formatPlainDecimal = (value: number): string => {
  if (!Number.isFinite(value)) return "";
  const normalized = normalizeZero(value);
  if (normalized === 0) return "0";

  const raw = String(normalized);
  const expMatch = /^(-?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/.exec(raw);
  if (expMatch === null) return raw;

  const sign = expMatch[1];
  const intDigits = expMatch[2];
  const fracDigits = expMatch[3] ?? "";
  const exponent = Number(expMatch[4]);
  const digits = `${intDigits}${fracDigits}`;
  const decimalPos = intDigits.length + exponent;

  if (decimalPos <= 0) {
    return `${sign}0.${"0".repeat(-decimalPos)}${digits}`;
  }
  if (decimalPos >= digits.length) {
    return `${sign}${digits}${"0".repeat(decimalPos - digits.length)}`;
  }
  return `${sign}${digits.slice(0, decimalPos)}.${digits.slice(decimalPos)}`;
};

export const formatRatioAsPercentInput = (ratio: number): string =>
  formatPlainDecimal(shiftDecimalExponent(ratio, 2));
