import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import path from "node:path";

import { SENTRY_DATA_COLLECTION } from "@/lib/sentry-privacy";

// SEC-1 regression guard. Sentry 11 collects user info, cookies, headers,
// request bodies and database values unless `dataCollection` turns them off, so
// every live entry point must pass the shared restrictive settings.
//
// The three live entry points (verified via instrumentation wiring):
//   - web/sentry.server.config.ts  (imported by src/instrumentation.ts, nodejs runtime)
//   - web/sentry.edge.config.ts     (imported by src/instrumentation.ts, edge runtime)
//   - web/src/instrumentation-client.ts (self-initialises the client SDK, with
//     shared options in src/lib/sentry-client.ts and Replay in sentry-replay.ts)

const FILES_TO_SCAN = [
  "sentry.server.config.ts",
  "sentry.edge.config.ts",
  "src/lib/sentry-client.ts",
];

const ROOT = path.resolve(__dirname, "..", "..");

function readSource(relPath: string): string {
  const abs = path.join(ROOT, relPath);
  if (!existsSync(abs)) {
    throw new Error(
      `Expected Sentry config at ${abs} is missing — entry point moved?`,
    );
  }
  return readFileSync(abs, "utf8");
}

describe("Sentry data collection regression (SEC-1)", () => {
  it.each(FILES_TO_SCAN)("passes the restrictive settings in %s", (file) => {
    const source = readSource(file);
    expect(source).toMatch(/dataCollection\s*:\s*SENTRY_DATA_COLLECTION/);
    // Sentry 11 ignores this option, so relying on it would collect everything.
    expect(source).not.toMatch(/sendDefaultPii\s*:/);
  });

  it("collects no reader data in any category", () => {
    expect(SENTRY_DATA_COLLECTION).toEqual({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
      frameContextLines: 5,
    });
  });

  it("keeps local variable capture disabled on the server", () => {
    const source = readSource("sentry.server.config.ts");

    expect(source).not.toMatch(/includeLocalVariables\s*:\s*true/);
    expect(source).toMatch(/includeLocalVariables\s*:\s*false/);
  });

  it("masks text, inputs and media in session replay", () => {
    const source = readSource("src/lib/sentry-replay.ts");

    expect(source).toMatch(/replayIntegration\(\{/);
    expect(source).toMatch(/maskAllInputs\s*:\s*true/);
    expect(source).toMatch(/maskAllText\s*:\s*true/);
    expect(source).toMatch(/blockAllMedia\s*:\s*true/);
  });
});
