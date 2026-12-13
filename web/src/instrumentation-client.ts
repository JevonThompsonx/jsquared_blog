import * as Sentry from "@sentry/nextjs";

import { getSessionReplayConfig } from "@/lib/observability";

// Session Replay is only started on authenticated surfaces; the public shell
// keeps error and tracing capture without replay's recording overhead.
const replay =
  typeof window === "undefined"
    ? {
        enabled: false,
        replaysSessionSampleRate: 0,
        replaysOnErrorSampleRate: 0,
      }
    : getSessionReplayConfig(window.location.pathname);

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // SEC-1: do NOT send default PII (client IP / request headers) to Sentry.
  // Session Replay (below) is masked separately; this flag off avoids leaking
  // raw headers / cookies in addition to whatever the replay captures.
  sendDefaultPii: false,

  // 100% in dev so every trace shows up; 10% in production to stay within quota
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,

  // Session Replay: 0 on public pages (no recorder), 10% of authenticated
  // sessions, 100% of sessions that hit an error.
  // PRIV-03: masking is pinned explicitly so a future SDK default change cannot
  // silently unmask text, inputs, or media on authenticated pages.
  replaysSessionSampleRate: replay.replaysSessionSampleRate,
  replaysOnErrorSampleRate: replay.replaysOnErrorSampleRate,

  // Disable client reports (SDK telemetry about dropped events)
  sendClientReports: false,

  integrations: replay.enabled
    ? [
        Sentry.replayIntegration({
          maskAllText: true,
          blockAllMedia: true,
          maskAllInputs: true,
        }),
      ]
    : [],

  beforeSend(event) {
    if (event.request) {
      delete event.request.data;
      delete event.request.headers;
      delete event.request.cookies;
      delete event.request.query_string;
    }
    return event;
  },

  debug: false,
  enabled: process.env.NODE_ENV === "production",
});

// Hook into App Router navigation transitions so client-side navigations
// appear as spans in Sentry traces
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
