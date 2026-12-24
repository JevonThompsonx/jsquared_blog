import * as Sentry from "@sentry/nextjs";

import { SENTRY_DATA_COLLECTION } from "@/lib/sentry-privacy";

type ClientInitOptions = NonNullable<Parameters<typeof Sentry.init>[0]>;

/**
 * Options shared by every client init. Session Replay is deliberately absent:
 * it is added by the lazily imported module in `sentry-replay.ts` so its code
 * stays out of the public shell.
 */
export function getBaseSentryClientOptions(): Omit<
  ClientInitOptions,
  "integrations" | "replaysSessionSampleRate" | "replaysOnErrorSampleRate"
> {
  return {
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

    // SEC-1: do NOT send default PII (client IP / request headers) to Sentry.
    dataCollection: SENTRY_DATA_COLLECTION,

    // 100% in dev so every trace shows up; 10% in production to stay within quota
    tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,

    // Disable client reports (SDK telemetry about dropped events)
    sendClientReports: false,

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
  };
}
