import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { isPlainObject } from "@/utils/guards";

const FNV_OFFSET_BASIS_64 = 0xcbf29ce484222325n;
const FNV_PRIME_64 = 0x100000001b3n;
const FNV_MASK_64 = 0xffffffffffffffffn;

const serializeCanonical = (value: unknown): string => {
  if (value === null) return "null";
  if (typeof value === "number") {
    if (value === 0) return "0";
    return Number.isNaN(value) ? "NaN" : String(value);
  }
  if (typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => {
      if (item === undefined) return "null";
      return serializeCanonical(item);
    });
    return `[${items.join(",")}]`;
  }
  if (isPlainObject(value)) {
    const entries = Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${serializeCanonical(value[key])}`);
    return `{${entries.join(",")}}`;
  }
  return String(value);
};

const hashFnv1a64 = (input: string): string => {
  let hash = FNV_OFFSET_BASIS_64;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= BigInt(input.charCodeAt(index));
    hash = (hash * FNV_PRIME_64) & FNV_MASK_64;
  }
  return hash.toString(16).padStart(16, "0");
};

// hash simulation inputs only, excluding horizonMonths
export const computeSimulationHash = (snapshot: PortfolioSnapshot): string =>
  hashFnv1a64(
    serializeCanonical({
      instruments: snapshot.instruments,
      cashFlowRules: snapshot.cashFlowRules,
      calculationAnchorDate: snapshot.calculationAnchorDate,
    }),
  );
