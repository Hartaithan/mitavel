import {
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
  type SheetSwipeState,
} from "./sheet-swipe-machine";

describe("clampSheetDragOffset", () => {
  it("clamps negative drag offsets to zero and preserves non-negative values", () => {
    expect(clampSheetDragOffset(-40)).toBe(0);
    expect(clampSheetDragOffset(0)).toBe(0);
    expect(clampSheetDragOffset(42)).toBe(42);
  });
});

describe("shouldDismissSheetSwipe", () => {
  it("requires strictly greater than distance threshold at low velocity", () => {
    expect(shouldDismissSheetSwipe(SHEET_DISMISS_DISTANCE_PX, 0)).toBe(false);
    expect(shouldDismissSheetSwipe(SHEET_DISMISS_DISTANCE_PX + 1, 0)).toBe(
      true,
    );
  });

  it("dismisses on fast downward flick when translation is positive", () => {
    expect(shouldDismissSheetSwipe(1, SHEET_DISMISS_VELOCITY_Y)).toBe(false);
    expect(shouldDismissSheetSwipe(1, SHEET_DISMISS_VELOCITY_Y + 1)).toBe(true);
  });

  it("never dismisses when translation is zero or negative regardless of velocity", () => {
    expect(shouldDismissSheetSwipe(0, SHEET_DISMISS_VELOCITY_Y + 500)).toBe(
      false,
    );
    expect(shouldDismissSheetSwipe(-20, SHEET_DISMISS_VELOCITY_Y + 500)).toBe(
      false,
    );
  });
});

describe("sheet swipe state machine", () => {
  it("transitions idle -> dragging -> idle when release is below dismiss threshold", () => {
    const started = beginSheetSwipe(INITIAL_SHEET_SWIPE_STATE);
    expect(started).toEqual({
      phase: "dragging",
      translateY: 0,
      hasRequestedClose: false,
    });

    const dragged = updateSheetSwipe(started, 50);
    expect(dragged).toEqual({
      phase: "dragging",
      translateY: 50,
      hasRequestedClose: false,
    });

    const ended = endSheetSwipe(dragged, 50, 200);
    expect(ended).toEqual({
      state: INITIAL_SHEET_SWIPE_STATE,
      shouldRequestClose: false,
    });
  });

  it("transitions idle -> dragging -> closing when drag distance exceeds threshold", () => {
    const started = beginSheetSwipe(INITIAL_SHEET_SWIPE_STATE);
    const dragged = updateSheetSwipe(started, SHEET_DISMISS_DISTANCE_PX + 15);
    const ended = endSheetSwipe(dragged, SHEET_DISMISS_DISTANCE_PX + 15, 100);

    expect(ended).toEqual({
      state: {
        phase: "closing",
        translateY: 0,
        hasRequestedClose: true,
      },
      shouldRequestClose: true,
    });
  });

  it("transitions idle -> dragging -> closing on fast downward flick", () => {
    const started = beginSheetSwipe(INITIAL_SHEET_SWIPE_STATE);
    const dragged = updateSheetSwipe(started, 24);
    const ended = endSheetSwipe(dragged, 24, SHEET_DISMISS_VELOCITY_Y + 120);

    expect(ended).toEqual({
      state: {
        phase: "closing",
        translateY: 0,
        hasRequestedClose: true,
      },
      shouldRequestClose: true,
    });
  });

  it("clamps upward drags to zero and does not dismiss even with high velocity", () => {
    const started = beginSheetSwipe(INITIAL_SHEET_SWIPE_STATE);
    const draggedUp = updateSheetSwipe(started, -90);
    expect(draggedUp.translateY).toBe(0);

    const ended = endSheetSwipe(
      draggedUp,
      -90,
      SHEET_DISMISS_VELOCITY_Y + 400,
    );
    expect(ended).toEqual({
      state: INITIAL_SHEET_SWIPE_STATE,
      shouldRequestClose: false,
    });
  });

  it("prevents duplicate close triggers and preserves hasRequestedClose in beginSheetSwipe", () => {
    const closingState: SheetSwipeState = {
      phase: "closing",
      translateY: 0,
      hasRequestedClose: true,
    };

    expect(beginSheetSwipe(closingState)).toBe(closingState);
    expect(updateSheetSwipe(closingState, 120)).toBe(closingState);
    expect(endSheetSwipe(closingState, 120, 1200)).toEqual({
      state: closingState,
      shouldRequestClose: false,
    });

    const alreadyRequestedDragging: SheetSwipeState = {
      phase: "dragging",
      translateY: 120,
      hasRequestedClose: true,
    };
    expect(beginSheetSwipe(alreadyRequestedDragging)).toBe(
      alreadyRequestedDragging,
    );
    expect(endSheetSwipe(alreadyRequestedDragging, 120, 1200)).toEqual({
      state: alreadyRequestedDragging,
      shouldRequestClose: false,
    });
  });

  it("recovers cleanly from dragging via cancelSheetSwipe and resets via resetSheetSwipe", () => {
    const dragging = updateSheetSwipe(
      beginSheetSwipe(INITIAL_SHEET_SWIPE_STATE),
      48,
    );

    expect(cancelSheetSwipe(dragging)).toEqual(INITIAL_SHEET_SWIPE_STATE);
    expect(cancelSheetSwipe(INITIAL_SHEET_SWIPE_STATE)).toBe(
      INITIAL_SHEET_SWIPE_STATE,
    );

    const closingState: SheetSwipeState = {
      phase: "closing",
      translateY: 0,
      hasRequestedClose: true,
    };
    expect(cancelSheetSwipe(closingState)).toBe(closingState);
    expect(resetSheetSwipe()).toEqual(INITIAL_SHEET_SWIPE_STATE);
  });
});
