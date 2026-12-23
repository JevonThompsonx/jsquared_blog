import type { captureRouterTransitionStart } from "@sentry/nextjs";

import { getSessionReplayConfig } from "@/lib/observability";
import { hasConsent, subscribeToConsent } from "@/lib/consent-store";

type RouterTransitionStart = typeof captureRouterTransitionStart;

let reportTransition: RouterTransitionStart | null = null;
let stopReporting: (() => void) | null = null;
let started = false;

/**
 * Starts browser error monitoring once, and only with the reader's consent.
 * The SDK is imported on demand so readers who decline never download it here.
 */
async function startMonitoring(): Promise<void> {
  if (started) return;
  started = true;

  // Session Replay is only started on authenticated surfaces; the public shell
  // keeps error and tracing capture without Replay's recording overhead.
  const replay = getSessionReplayConfig(window.location.pathname);
  const Sentry = await import("@sentry/nextjs");

  if (replay.enabled) {
    const { initSentryWithReplay } = await import("@/lib/sentry-replay");
    initSentryWithReplay(replay);
  } else {
    const { getBaseSentryClientOptions } = await import("@/lib/sentry-client");
    Sentry.init({
      ...getBaseSentryClientOptions(),
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0,
      integrations: [],
    });
  }

  reportTransition = Sentry.captureRouterTransitionStart;
  stopReporting = () => {
    reportTransition = null;
    void Sentry.close();
  };
  // The reader may have changed their mind while the SDK was loading.
  if (!hasConsent("errorMonitoring")) stopReporting();
}

// Production currently ships without a DSN; there is nothing to start then.
if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_SENTRY_DSN) {
  const syncWithConsent = () => {
    if (hasConsent("errorMonitoring")) {
      startMonitoring().catch(() => {
        // The SDK failed to load. Reading goes on, and a later choice retries.
        started = false;
      });
    } else {
      // The tab where consent was withdrawn reloads; other open tabs stop here.
      stopReporting?.();
    }
  };
  syncWithConsent();
  subscribeToConsent(syncWithConsent);
}

// App Router navigations appear as spans in Sentry traces once it is running.
export const onRouterTransitionStart: RouterTransitionStart = (...args) =>
  reportTransition?.(...args);
