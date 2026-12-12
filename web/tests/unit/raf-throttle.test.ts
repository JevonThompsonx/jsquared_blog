import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { rafThrottle } from "@/lib/raf-throttle";

let pendingFrames: FrameRequestCallback[];

beforeEach(() => {
  pendingFrames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    pendingFrames.push(callback);
    return pendingFrames.length;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    pendingFrames[id - 1] = () => undefined;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function flushFrame(): void {
  const callbacks = pendingFrames;
  pendingFrames = [];
  for (const callback of callbacks) {
    callback(0);
  }
}

describe("rafThrottle", () => {
  it("runs at most once per frame with the latest arguments", () => {
    const spy = vi.fn();
    const throttled = rafThrottle(spy);

    throttled("a");
    throttled("b");
    throttled("c");

    expect(spy).not.toHaveBeenCalled();
    flushFrame();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith("c");
  });

  it("schedules a new frame for calls after the frame ran", () => {
    const spy = vi.fn();
    const throttled = rafThrottle(spy);

    throttled(1);
    flushFrame();
    throttled(2);
    flushFrame();

    expect(spy).toHaveBeenNthCalledWith(1, 1);
    expect(spy).toHaveBeenNthCalledWith(2, 2);
  });

  it("drops the pending call when cancelled", () => {
    const spy = vi.fn();
    const throttled = rafThrottle(spy);

    throttled("stale");
    throttled.cancel();
    flushFrame();

    expect(spy).not.toHaveBeenCalled();
  });
});
