import type { ScrubberStepDirection } from "@/features/overview/models/overview";
import {
  clampChartIndex,
  xToChartIndex,
} from "@/features/overview/utils/chart-geometry";
import type { AccessibilityActionInfo } from "react-native";

export const clampIndex = clampChartIndex;

export const xToPointIndex = xToChartIndex;

export const SCRUBBER_PAN_ACTIVE_OFFSET_X: [number, number] = [-6, 6];

export const SCRUBBER_PAN_FAIL_OFFSET_Y: [number, number] = [-12, 12];

export const SCRUBBER_ACCESSIBILITY_ACTIONS: readonly AccessibilityActionInfo[] =
  [{ name: "increment" }, { name: "decrement" }];

export const stepIndex = (
  current: number,
  direction: ScrubberStepDirection,
  pointCount: number,
): number => {
  if (pointCount <= 1) return 0;
  const base = clampIndex(current, pointCount);
  return clampIndex(base + (direction === "increment" ? 1 : -1), pointCount);
};

export const resolveNextScrubIndex = (
  nextIndex: number,
  activeIndex: number,
  pointCount: number,
): number | null => {
  if (pointCount <= 1) return null;
  const clampedNext = clampIndex(nextIndex, pointCount);
  const clampedActive = clampIndex(activeIndex, pointCount);
  return clampedNext === clampedActive ? null : clampedNext;
};
