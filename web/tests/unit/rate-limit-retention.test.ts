import { afterEach, describe, expect, it, vi } from "vitest";

import { checkRateLimit } from "@/lib/rate-limit";

describe("rate limit counter retention", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("expires counters after their window instead of retaining them", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

    const key = "retention-test:198.51.100.7";
    const first = await checkRateLimit(key, 1, 60_000);
    const second = await checkRateLimit(key, 1, 60_000);

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(false);

    // One millisecond past the window the old entry is gone, so the key starts
    // fresh: the IP is not retained beyond the rate-limit window.
    vi.setSystemTime(new Date("2026-01-01T00:01:00.001Z"));

    const afterWindow = await checkRateLimit(key, 1, 60_000);
    expect(afterWindow.allowed).toBe(true);
    expect(afterWindow.remaining).toBe(0);
  });
});
