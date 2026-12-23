const SHEET_DISMISS_DISTANCE_PX = 80;
const SHEET_DISMISS_VELOCITY_Y = 800;

type SheetSwipePhase = "idle" | "dragging" | "closing";

interface SheetSwipeState {
  readonly phase: SheetSwipePhase;
  readonly translateY: number;
  readonly hasRequestedClose: boolean;
}

interface SheetSwipeEndResult {
  readonly state: SheetSwipeState;
  readonly shouldRequestClose: boolean;
}

const INITIAL_SHEET_SWIPE_STATE: SheetSwipeState = {
  phase: "idle",
  translateY: 0,
  hasRequestedClose: false,
};

const clampSheetDragOffset = (translationY: number): number => {
  "worklet";
  return Math.max(0, translationY);
};

const shouldDismissSheetSwipe = (
  translationY: number,
  velocityY: number,
): boolean => {
  "worklet";
  return (
    translationY > SHEET_DISMISS_DISTANCE_PX ||
    (translationY > 0 && velocityY > SHEET_DISMISS_VELOCITY_Y)
  );
};

const beginSheetSwipe = (state: SheetSwipeState): SheetSwipeState => {
  "worklet";
  if (state.phase === "closing" || state.hasRequestedClose) return state;
  return {
    phase: "dragging",
    translateY: state.translateY,
    hasRequestedClose: false,
  };
};

const updateSheetSwipe = (
  state: SheetSwipeState,
  translationY: number,
): SheetSwipeState => {
  "worklet";
  if (state.phase !== "dragging") return state;
  return {
    phase: "dragging",
    translateY: clampSheetDragOffset(translationY),
    hasRequestedClose: state.hasRequestedClose,
  };
};

const endSheetSwipe = (
  state: SheetSwipeState,
  translationY: number,
  velocityY: number,
): SheetSwipeEndResult => {
  "worklet";
  if (state.phase !== "dragging") {
    return { state, shouldRequestClose: false };
  }

  const offset = clampSheetDragOffset(translationY);
  if (shouldDismissSheetSwipe(offset, velocityY)) {
    if (state.hasRequestedClose) {
      return { state, shouldRequestClose: false };
    }
    return {
      state: { phase: "closing", translateY: 0, hasRequestedClose: true },
      shouldRequestClose: true,
    };
  }

  return {
    state: INITIAL_SHEET_SWIPE_STATE,
    shouldRequestClose: false,
  };
};

const cancelSheetSwipe = (state: SheetSwipeState): SheetSwipeState => {
  "worklet";
  if (state.phase !== "dragging") return state;
  return INITIAL_SHEET_SWIPE_STATE;
};

const resetSheetSwipe = (): SheetSwipeState => {
  "worklet";
  return INITIAL_SHEET_SWIPE_STATE;
};

export {
  beginSheetSwipe,
  cancelSheetSwipe,
  clampSheetDragOffset,
  endSheetSwipe,
  INITIAL_SHEET_SWIPE_STATE,
  resetSheetSwipe,
  SHEET_DISMISS_DISTANCE_PX,
  SHEET_DISMISS_VELOCITY_Y,
  shouldDismissSheetSwipe,
  updateSheetSwipe,
  type SheetSwipeEndResult,
  type SheetSwipePhase,
  type SheetSwipeState,
};
