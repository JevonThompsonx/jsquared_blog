import { describe, expect, it } from "vitest";

import {
  getSessionReplayConfig,
  shouldEnableSessionReplay,
} from "@/lib/observability";

describe("Sentry Session Replay gating", () => {
  it("disables replay with zero sampling on public pages", () => {
    for (const pathname of ["/", "/posts/first-adventure", "/map", "/login"]) {
      expect(getSessionReplayConfig(pathname)).toEqual({
        enabled: false,
        replaysSessionSampleRate: 0,
        replaysOnErrorSampleRate: 0,
      });
    }
  });

  it("enables replay on authenticated surfaces", () => {
    for (const pathname of [
      "/admin",
      "/admin/posts/new",
      "/account",
      "/preview/abc123",
    ]) {
      expect(getSessionReplayConfig(pathname)).toEqual({
        enabled: true,
        replaysSessionSampleRate: 0.1,
        replaysOnErrorSampleRate: 1,
      });
    }
  });

  it("does not treat lookalike prefixes as authenticated surfaces", () => {
    for (const pathname of ["/administrator", "/accounts", "/previews"]) {
      expect(shouldEnableSessionReplay(pathname)).toBe(false);
    }
  });
});
