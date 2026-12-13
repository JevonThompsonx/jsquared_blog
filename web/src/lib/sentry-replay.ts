import * as Sentry from "@sentry/nextjs";

import { getBaseSentryClientOptions } from "@/lib/sentry-client";
import type { SessionReplayConfig } from "@/lib/observability";

/**
 * Initializes Sentry with Session Replay. Only imported on authenticated
 * surfaces (see instrumentation-client.ts), so Replay's code never reaches the
 * public bundle.
 */
export function initSentryWithReplay(replay: SessionReplayConfig): void {
  Sentry.init({
    ...getBaseSentryClientOptions(),

    // PRIV-03: masking is pinned explicitly so a future SDK default change
    // cannot silently unmask text, inputs, or media on authenticated pages.
    replaysSessionSampleRate: replay.replaysSessionSampleRate,
    replaysOnErrorSampleRate: replay.replaysOnErrorSampleRate,
    integrations: [
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
        maskAllInputs: true,
      }),
    ],
  });
}
