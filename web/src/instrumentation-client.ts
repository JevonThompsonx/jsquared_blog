import * as Sentry from "@sentry/nextjs";

import { shouldEnableSessionReplay } from "@/lib/observability";

// Session Replay is only started on authenticated surfaces; the public shell
// keeps error and tracing capture without replay's recording overhead.
const enableSessionReplay =
  typeof window !== "undefined" &&
  shouldEnableSessionReplay(window.location.pathname);

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // SEC-1: do NOT send default PII (client IP / request headers) to Sentry.
  // Session Replay (below) is masked separately; this flag off avoids leaking
  // raw headers / cookies in addition to whatever the replay captures.
  sendDefaultPii: false,

  // 100% in dev so every trace shows up; 10% in production to stay within quota
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,

  // Session Replay: record 10% of all sessions, 100% of sessions that hit an error
  replaysSessionSampleRate: enableSessionReplay ? 0.1 : 0,
  replaysOnErrorSampleRate: enableSessionReplay ? 1.0 : 0,

  // Structured logs forwarded to Sentry's Logs product
  enableLogs: true,

  // Disable client reports (SDK telemetry about dropped events)
  sendClientReports: false,

  integrations: enableSessionReplay
    ? [
        // Replay is privacy-first: never capture form values, visible text or
        // media that could contain emails or personal details (SEC-1 / T2.2).
        Sentry.replayIntegration({
          maskAllInputs: true,
          maskAllText: true,
          blockAllMedia: true,
        }),
      ]
    : [],

  debug: false,
  enabled: process.env.NODE_ENV === "production",
});

// Hook into App Router navigation transitions so client-side navigations
// appear as spans in Sentry traces
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
