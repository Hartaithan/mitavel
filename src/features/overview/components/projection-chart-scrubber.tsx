import {
  clampIndex,
  resolveNextScrubIndex,
  SCRUBBER_ACCESSIBILITY_ACTIONS,
  SCRUBBER_PAN_ACTIVE_OFFSET_X,
  SCRUBBER_PAN_FAIL_OFFSET_Y,
  stepIndex,
  xToPointIndex,
} from "@/features/overview/components/projection-chart-scrubber.shared";
import type { ProjectionChartScrubberProps } from "@/features/overview/models/overview";
import type { FC } from "react";
import { type AccessibilityActionEvent, View } from "react-native";
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from "react-native-gesture-handler";

export const ProjectionChartScrubber: FC<ProjectionChartScrubberProps> = ({
  pointCount,
  activeIndex,
  plotWidth,
  inset,
  onIndexChange,
  accessibilityLabel,
  valueText,
  describedById,
}) => {
  void describedById;

  const isInteractive = pointCount > 1 && plotWidth > 0;
  const clampedActiveIndex = clampIndex(activeIndex, pointCount);

  const handleScrubAtX = (x: number): void => {
    if (!isInteractive) return;
    const next = resolveNextScrubIndex(
      xToPointIndex(x, plotWidth, inset, pointCount),
      clampedActiveIndex,
      pointCount,
    );
    if (next !== null) onIndexChange(next);
  };

  const panGesture = usePanGesture({
    enabled: isInteractive,
    activeOffsetX: SCRUBBER_PAN_ACTIVE_OFFSET_X,
    failOffsetY: SCRUBBER_PAN_FAIL_OFFSET_Y,
    runOnJS: true,
    onActivate: (event) => handleScrubAtX(event.x),
    onUpdate: (event) => handleScrubAtX(event.x),
  });

  const tapGesture = useTapGesture({
    enabled: isInteractive,
    runOnJS: true,
    onDeactivate: (event) => {
      if (!event.canceled) handleScrubAtX(event.x);
    },
  });

  const scrubberGesture = useCompetingGestures(panGesture, tapGesture);

  const handleAccessibilityAction = (event: AccessibilityActionEvent): void => {
    if (pointCount <= 1) return;
    const actionName = event.nativeEvent.actionName;
    if (actionName !== "increment" && actionName !== "decrement") return;
    const next = resolveNextScrubIndex(
      stepIndex(clampedActiveIndex, actionName, pointCount),
      clampedActiveIndex,
      pointCount,
    );
    if (next !== null) onIndexChange(next);
  };

  return (
    <GestureDetector gesture={scrubberGesture}>
      <View
        testID="projection-chart-scrubber"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{
          min: 0,
          max: Math.max(0, pointCount - 1),
          now: clampedActiveIndex,
          text: valueText,
        }}
        accessibilityActions={
          pointCount > 1 ? SCRUBBER_ACCESSIBILITY_ACTIONS : undefined
        }
        onAccessibilityAction={handleAccessibilityAction}
        className="absolute inset-0"
      />
    </GestureDetector>
  );
};
