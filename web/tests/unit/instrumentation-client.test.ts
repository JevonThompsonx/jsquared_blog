// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  close: vi.fn(async () => true),
  captureRouterTransitionStart: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => sentry);
vi.mock("@/lib/sentry-client", () => ({
  getBaseSentryClientOptions: () => ({}),
}));

const allow = (errorMonitoring: boolean) => ({
  analytics: false,
  embeds: false,
  errorMonitoring,
});

describe("browser error monitoring", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    window.localStorage.clear();
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://key@example.test/1");
  });

  it("stays off until the reader allows it", async () => {
    const { saveConsent } = await import("@/lib/consent-store");
    const { onRouterTransitionStart } =
      await import("@/instrumentation-client");

    onRouterTransitionStart("/map", "push");
    expect(sentry.init).not.toHaveBeenCalled();
    expect(sentry.captureRouterTransitionStart).not.toHaveBeenCalled();

    saveConsent(allow(true));
    await vi.waitFor(() => expect(sentry.init).toHaveBeenCalledTimes(1));
  });

  it("stops when consent is withdrawn in another tab", async () => {
    const { saveConsent } = await import("@/lib/consent-store");
    const { onRouterTransitionStart } =
      await import("@/instrumentation-client");
    saveConsent(allow(true));
    await vi.waitFor(() => {
      onRouterTransitionStart("/map", "push");
      expect(sentry.captureRouterTransitionStart).toHaveBeenCalled();
    });
    sentry.captureRouterTransitionStart.mockClear();

    window.localStorage.clear();
    window.dispatchEvent(new StorageEvent("storage", { key: null }));

    expect(sentry.close).toHaveBeenCalled();
    onRouterTransitionStart("/", "push");
    expect(sentry.captureRouterTransitionStart).not.toHaveBeenCalled();
  });
});
