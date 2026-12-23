import { scheduleAfterDialogClose } from "@/utils/modal-close-scheduler.web";

const originalRequestAnimationFrame = globalThis.requestAnimationFrame;

afterEach(() => {
  globalThis.requestAnimationFrame = originalRequestAnimationFrame;
});

describe("scheduleAfterDialogClose (web)", () => {
  it("defers callback by one requestAnimationFrame when available", () => {
    let scheduledFrame: FrameRequestCallback | undefined;
    globalThis.requestAnimationFrame = jest.fn((cb: FrameRequestCallback) => {
      scheduledFrame = cb;
      return 1;
    });

    const callback = jest.fn();
    scheduleAfterDialogClose(callback);

    expect(globalThis.requestAnimationFrame).toHaveBeenCalledTimes(1);
    expect(callback).not.toHaveBeenCalled();

    scheduledFrame?.(16);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("executes callback immediately when requestAnimationFrame is unavailable", () => {
    Object.defineProperty(globalThis, "requestAnimationFrame", {
      configurable: true,
      writable: true,
      value: undefined,
    });

    const callback = jest.fn();
    scheduleAfterDialogClose(callback);

    expect(callback).toHaveBeenCalledTimes(1);
  });
});
