/**
 * Coalesce repeated calls (scroll, touchmove, resize) into one per animation
 * frame, keeping the most recent arguments. `cancel` drops a pending call,
 * which effect cleanups must use so an unmounted component cannot run.
 */
export type RafThrottled<Args extends unknown[]> = ((...args: Args) => void) & {
  cancel: () => void;
};

export function rafThrottle<Args extends unknown[]>(
  callback: (...args: Args) => void,
): RafThrottled<Args> {
  let frame: number | null = null;
  let pendingArgs: Args | null = null;

  const throttled = (...args: Args) => {
    pendingArgs = args;
    if (frame !== null) {
      return;
    }

    frame = requestAnimationFrame(() => {
      frame = null;
      const nextArgs = pendingArgs;
      pendingArgs = null;
      if (nextArgs) {
        callback(...nextArgs);
      }
    });
  };

  throttled.cancel = () => {
    if (frame !== null) {
      cancelAnimationFrame(frame);
    }
    frame = null;
    pendingArgs = null;
  };

  return throttled;
}
