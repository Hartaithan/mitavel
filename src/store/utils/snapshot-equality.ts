import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { isPlainObject } from "@/utils/guards";

type PlainRecord = Readonly<Record<string, unknown>>;

const areArraysEqual = (
  left: readonly unknown[],
  right: readonly unknown[],
): boolean => {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (!areValuesEqual(left[index], right[index])) return false;
  }
  return true;
};

// treat omitted properties and explicit undefined values identically
const areObjectsEqual = (left: PlainRecord, right: PlainRecord): boolean => {
  for (const key of Object.keys(left)) {
    const leftValue = left[key];
    if (leftValue === undefined) {
      if (Object.hasOwn(right, key) && right[key] !== undefined) return false;
      continue;
    }
    if (!Object.hasOwn(right, key)) return false;
    if (!areValuesEqual(leftValue, right[key])) return false;
  }

  for (const key of Object.keys(right)) {
    if (right[key] === undefined) continue;
    if (!Object.hasOwn(left, key)) return false;
  }

  return true;
};

const areValuesEqual = (left: unknown, right: unknown): boolean => {
  if (left === right || (Number.isNaN(left) && Number.isNaN(right))) {
    return true;
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right)) return false;
    return areArraysEqual(left, right);
  }
  if (!isPlainObject(left) || !isPlainObject(right)) return false;
  return areObjectsEqual(left, right);
};

export const arePortfolioSnapshotsEqual = (
  left: PortfolioSnapshot,
  right: PortfolioSnapshot,
): boolean => areValuesEqual(left, right);
