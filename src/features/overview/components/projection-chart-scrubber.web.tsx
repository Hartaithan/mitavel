import {
  clampIndex,
  resolveNextScrubIndex,
} from "@/features/overview/components/projection-chart-scrubber.shared";
import type { ProjectionChartScrubberProps } from "@/features/overview/models/overview";
import type { ChangeEvent, CSSProperties, FC } from "react";
import { View } from "react-native";

interface ScrubberInputStyle extends CSSProperties {
  readonly "--scrubber-thumb-width": string;
}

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
  void plotWidth;

  const clampedActiveIndex = clampIndex(activeIndex, pointCount);
  const maxIndex = Math.max(0, pointCount - 1);
  const thumbWidthPx = Math.max(0, inset * 2);
  const inputStyle: ScrubberInputStyle = {
    "--scrubber-thumb-width": `${thumbWidthPx}px`,
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    if (pointCount <= 1) return;
    const rawValue = event.currentTarget?.value ?? event.target?.value;
    if (rawValue === undefined || rawValue === "") return;
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const next = resolveNextScrubIndex(parsed, clampedActiveIndex, pointCount);
    if (next !== null) onIndexChange(next);
  };

  return (
    <View
      testID="projection-chart-scrubber"
      className="mitavel-chart-scrubber-wrap absolute inset-0"
    >
      <input
        type="range"
        min={0}
        max={maxIndex}
        step={1}
        value={clampedActiveIndex}
        disabled={pointCount <= 1}
        onChange={handleChange}
        aria-label={accessibilityLabel}
        aria-valuetext={valueText}
        aria-describedby={describedById}
        style={inputStyle}
        className="mitavel-chart-scrubber absolute inset-0 m-0 size-full cursor-crosshair touch-pan-y appearance-none opacity-0 outline-none disabled:cursor-default"
      />
    </View>
  );
};
