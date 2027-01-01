import { ProjectionChartScrubber } from "@/features/overview/components/projection-chart-scrubber";
import {
  clampIndex,
  resolveNextScrubIndex,
  SCRUBBER_ACCESSIBILITY_ACTIONS,
  SCRUBBER_PAN_ACTIVE_OFFSET_X,
  SCRUBBER_PAN_FAIL_OFFSET_Y,
  stepIndex,
  xToPointIndex,
} from "@/features/overview/components/projection-chart-scrubber.shared";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as React from "react";

interface MockPanEvent {
  readonly x: number;
}

interface MockTapEndEvent {
  readonly x: number;
  readonly canceled: boolean;
}

type MockOffsetValue = number | [number, number];

interface MockPanConfig {
  readonly enabled?: boolean;
  readonly activeOffsetX?: MockOffsetValue;
  readonly failOffsetY?: MockOffsetValue;
  readonly runOnJS?: boolean;
  readonly onActivate?: (event: MockPanEvent) => void;
  readonly onUpdate?: (event: MockPanEvent) => void;
}

interface MockTapConfig {
  readonly enabled?: boolean;
  readonly runOnJS?: boolean;
  readonly onDeactivate?: (event: MockTapEndEvent) => void;
}

interface MockPanGesture {
  readonly kind: "pan";
  config: MockPanConfig;
}

interface MockTapGesture {
  readonly kind: "tap";
  config: MockTapConfig;
}

type MockSingleGesture = MockPanGesture | MockTapGesture;

interface MockCompetingGesture {
  readonly kind: "competing";
  readonly gestures: readonly MockSingleGesture[];
}

interface MockGestureDetectorProps {
  readonly gesture: MockCompetingGesture;
  readonly children?: React.ReactNode;
}

interface MockGestureState {
  lastPan: MockPanGesture | null;
  lastTap: MockTapGesture | null;
  lastCompeting: MockCompetingGesture | null;
  lastDetectorGesture: MockCompetingGesture | null;
}

const mockGestureState: MockGestureState = {
  lastPan: null,
  lastTap: null,
  lastCompeting: null,
  lastDetectorGesture: null,
};

jest.mock("react-native-gesture-handler", () => {
  const react = jest.requireActual<typeof import("react")>("react");
  const rn = jest.requireActual<typeof import("react-native")>("react-native");

  return {
    usePanGesture: (config: MockPanConfig): MockPanGesture => {
      const ref = react.useRef<MockPanGesture | null>(null);
      if (!ref.current) {
        ref.current = { kind: "pan", config };
      } else {
        ref.current.config = config;
      }
      mockGestureState.lastPan = ref.current;
      return ref.current;
    },
    useTapGesture: (config: MockTapConfig): MockTapGesture => {
      const ref = react.useRef<MockTapGesture | null>(null);
      if (!ref.current) {
        ref.current = { kind: "tap", config };
      } else {
        ref.current.config = config;
      }
      mockGestureState.lastTap = ref.current;
      return ref.current;
    },
    useCompetingGestures: (
      ...gestures: MockSingleGesture[]
    ): MockCompetingGesture => {
      const composed: MockCompetingGesture = { kind: "competing", gestures };
      mockGestureState.lastCompeting = composed;
      return composed;
    },
    GestureDetector: ({ gesture, children }: MockGestureDetectorProps) => {
      mockGestureState.lastDetectorGesture = gesture;
      return <rn.View testID="gesture-detector">{children}</rn.View>;
    },
  };
});

beforeEach(() => {
  mockGestureState.lastPan = null;
  mockGestureState.lastTap = null;
  mockGestureState.lastCompeting = null;
  mockGestureState.lastDetectorGesture = null;
});

describe("projection-chart-scrubber shared helpers", () => {
  it("clamps indices to valid bounds and handles degenerate counts", () => {
    expect(clampIndex(-5, 5)).toBe(0);
    expect(clampIndex(2.6, 5)).toBe(3);
    expect(clampIndex(12, 5)).toBe(4);
    expect(clampIndex(Number.NaN, 5)).toBe(0);
    expect(clampIndex(3, 1)).toBe(0);
    expect(clampIndex(3, 0)).toBe(0);
  });

  it("maps plot-local X coordinates to clamped point indices", () => {
    // plotWidth=220, inset=10 -> usableWidth=200 across 5 points (step=50)
    expect(xToPointIndex(-20, 220, 10, 5)).toBe(0);
    expect(xToPointIndex(10, 220, 10, 5)).toBe(0);
    expect(xToPointIndex(60, 220, 10, 5)).toBe(1);
    expect(xToPointIndex(110, 220, 10, 5)).toBe(2);
    expect(xToPointIndex(160, 220, 10, 5)).toBe(3);
    expect(xToPointIndex(210, 220, 10, 5)).toBe(4);
    expect(xToPointIndex(400, 220, 10, 5)).toBe(4);
    expect(xToPointIndex(110, 220, 10, 1)).toBe(0);
  });

  it("steps index up or down with boundary clamping", () => {
    expect(stepIndex(0, "decrement", 5)).toBe(0);
    expect(stepIndex(0, "increment", 5)).toBe(1);
    expect(stepIndex(4, "increment", 5)).toBe(4);
    expect(stepIndex(4, "decrement", 5)).toBe(3);
    expect(stepIndex(0, "increment", 1)).toBe(0);
  });

  it("resolves next scrub index or returns null when unchanged or single-point", () => {
    expect(resolveNextScrubIndex(2, 2, 5)).toBeNull();
    expect(resolveNextScrubIndex(-3, 0, 5)).toBeNull();
    expect(resolveNextScrubIndex(9, 4, 5)).toBeNull();
    expect(resolveNextScrubIndex(3, 1, 5)).toBe(3);
    expect(resolveNextScrubIndex(9, 1, 5)).toBe(4);
    expect(resolveNextScrubIndex(1, 0, 1)).toBeNull();
  });
});

describe("ProjectionChartScrubber (native)", () => {
  it("composes pan and tap via useCompetingGestures with expected offsets and runOnJS", async () => {
    await render(
      <ProjectionChartScrubber
        pointCount={5}
        activeIndex={2}
        plotWidth={220}
        inset={10}
        onIndexChange={jest.fn()}
        accessibilityLabel="Forecast scrubber"
        valueText="Mar 2026: $12,000"
      />,
    );

    expect(mockGestureState.lastPan).not.toBeNull();
    expect(mockGestureState.lastTap).not.toBeNull();
    expect(mockGestureState.lastPan?.config.enabled).toBe(true);
    expect(mockGestureState.lastPan?.config.activeOffsetX).toEqual(
      SCRUBBER_PAN_ACTIVE_OFFSET_X,
    );
    expect(mockGestureState.lastPan?.config.failOffsetY).toEqual(
      SCRUBBER_PAN_FAIL_OFFSET_Y,
    );
    expect(mockGestureState.lastPan?.config.runOnJS).toBe(true);

    expect(mockGestureState.lastTap?.config.enabled).toBe(true);
    expect(mockGestureState.lastTap?.config.runOnJS).toBe(true);

    expect(mockGestureState.lastCompeting?.gestures).toEqual([
      mockGestureState.lastPan,
      mockGestureState.lastTap,
    ]);
    expect(mockGestureState.lastDetectorGesture).toBe(
      mockGestureState.lastCompeting,
    );
  });

  it("maps pan activate/update X coordinates, clamps out-of-range X, and skips unchanged index", async () => {
    const onIndexChange = jest.fn();

    await render(
      <ProjectionChartScrubber
        pointCount={5}
        activeIndex={2}
        plotWidth={220}
        inset={10}
        onIndexChange={onIndexChange}
        accessibilityLabel="Forecast scrubber"
        valueText="Mar 2026: $12,000"
      />,
    );

    const pan = mockGestureState.lastPan;
    expect(pan).not.toBeNull();

    await act(() => {
      // x=110 maps to activeIndex 2 -> no-op
      pan?.config.onActivate?.({ x: 110 });
      // x=60 maps to index 1
      pan?.config.onActivate?.({ x: 60 });
      // negative x clamps to 0
      pan?.config.onUpdate?.({ x: -40 });
      // oversized x clamps to 4
      pan?.config.onUpdate?.({ x: 500 });
      // unchanged index 2 -> no-op
      pan?.config.onUpdate?.({ x: 112 });
    });

    expect(onIndexChange.mock.calls).toEqual([[1], [0], [4]]);
  });

  it("handles tap deactivation for non-canceled taps and ignores canceled taps", async () => {
    const onIndexChange = jest.fn();

    await render(
      <ProjectionChartScrubber
        pointCount={5}
        activeIndex={1}
        plotWidth={220}
        inset={10}
        onIndexChange={onIndexChange}
        accessibilityLabel="Forecast scrubber"
        valueText="Feb 2026: $11,000"
      />,
    );

    const tap = mockGestureState.lastTap;
    expect(tap).not.toBeNull();

    await act(() => {
      tap?.config.onDeactivate?.({ x: 160, canceled: true });
      // x=60 maps to activeIndex 1 -> no-op
      tap?.config.onDeactivate?.({ x: 60, canceled: false });
      tap?.config.onDeactivate?.({ x: 160, canceled: false });
      tap?.config.onDeactivate?.({ x: -10, canceled: false });
      tap?.config.onDeactivate?.({ x: 999, canceled: false });
    });

    expect(onIndexChange.mock.calls).toEqual([[3], [0], [4]]);
  });

  it("exposes adjustable accessibility semantics and handles increment/decrement actions with clamping", async () => {
    const onIndexChange = jest.fn();

    const { rerender } = await render(
      <ProjectionChartScrubber
        pointCount={5}
        activeIndex={2}
        plotWidth={220}
        inset={10}
        onIndexChange={onIndexChange}
        accessibilityLabel="Forecast scrubber"
        valueText="Mar 2026: $12,000"
      />,
    );

    const scrubber = screen.getByTestId("projection-chart-scrubber");
    expect(scrubber.props.accessible).toBe(true);
    expect(scrubber.props.accessibilityRole).toBe("adjustable");
    expect(scrubber.props.accessibilityLabel).toBe("Forecast scrubber");
    expect(scrubber.props.accessibilityValue).toEqual({
      min: 0,
      max: 4,
      now: 2,
      text: "Mar 2026: $12,000",
    });
    expect(scrubber.props.accessibilityActions).toEqual(
      SCRUBBER_ACCESSIBILITY_ACTIONS,
    );

    await fireEvent(scrubber, "accessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    await fireEvent(scrubber, "accessibilityAction", {
      nativeEvent: { actionName: "decrement" },
    });
    await fireEvent(scrubber, "accessibilityAction", {
      nativeEvent: { actionName: "magicTap" },
    });

    expect(onIndexChange.mock.calls).toEqual([[3], [1]]);

    onIndexChange.mockClear();
    await rerender(
      <ProjectionChartScrubber
        pointCount={5}
        activeIndex={0}
        plotWidth={220}
        inset={10}
        onIndexChange={onIndexChange}
        accessibilityLabel="Forecast scrubber"
        valueText="Jan 2026: $10,000"
      />,
    );
    await fireEvent(
      screen.getByTestId("projection-chart-scrubber"),
      "accessibilityAction",
      { nativeEvent: { actionName: "decrement" } },
    );
    expect(onIndexChange).not.toHaveBeenCalled();

    await rerender(
      <ProjectionChartScrubber
        pointCount={5}
        activeIndex={4}
        plotWidth={220}
        inset={10}
        onIndexChange={onIndexChange}
        accessibilityLabel="Forecast scrubber"
        valueText="May 2026: $14,000"
      />,
    );
    await fireEvent(
      screen.getByTestId("projection-chart-scrubber"),
      "accessibilityAction",
      { nativeEvent: { actionName: "increment" } },
    );
    expect(onIndexChange).not.toHaveBeenCalled();
  });

  it("disables gestures, omits accessibilityActions, and ignores interactions for a 1-point chart", async () => {
    const onIndexChange = jest.fn();

    await render(
      <ProjectionChartScrubber
        pointCount={1}
        activeIndex={0}
        plotWidth={220}
        inset={10}
        onIndexChange={onIndexChange}
        accessibilityLabel="Forecast scrubber"
        valueText="Jan 2026: $10,000"
      />,
    );

    expect(mockGestureState.lastPan?.config.enabled).toBe(false);
    expect(mockGestureState.lastTap?.config.enabled).toBe(false);

    const scrubber = screen.getByTestId("projection-chart-scrubber");
    expect(scrubber.props.accessibilityActions).toBeUndefined();
    expect(scrubber.props.accessibilityValue).toEqual({
      min: 0,
      max: 0,
      now: 0,
      text: "Jan 2026: $10,000",
    });

    await act(() => {
      mockGestureState.lastPan?.config.onActivate?.({ x: 160 });
      mockGestureState.lastPan?.config.onUpdate?.({ x: 200 });
      mockGestureState.lastTap?.config.onDeactivate?.({
        x: 160,
        canceled: false,
      });
    });

    await fireEvent(scrubber, "accessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    await fireEvent(scrubber, "accessibilityAction", {
      nativeEvent: { actionName: "decrement" },
    });

    expect(onIndexChange).not.toHaveBeenCalled();
  });
});
