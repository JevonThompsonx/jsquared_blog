import * as Sentry from "@sentry/nextjs";

import { getSessionReplayConfig } from "@/lib/observability";
import { getBaseSentryClientOptions } from "@/lib/sentry-client";

// Session Replay is only started on authenticated surfaces; the public shell
// keeps error and tracing capture without Replay's recording overhead.
const replay =
  typeof window === "undefined"
    ? {
        enabled: false,
        replaysSessionSampleRate: 0,
        replaysOnErrorSampleRate: 0,
      }
    : getSessionReplayConfig(window.location.pathname);

if (replay.enabled) {
  // Load Replay's code and integration only where it is actually used, so the
  // public bundle stays free of the recorder.
  void import("@/lib/sentry-replay").then(({ initSentryWithReplay }) => {
    initSentryWithReplay(replay);
  });
} else {
  Sentry.init({
    ...getBaseSentryClientOptions(),
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    integrations: [],
  });
}

// Hook into App Router navigation transitions so client-side navigations
// appear as spans in Sentry traces
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
