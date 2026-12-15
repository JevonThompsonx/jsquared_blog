import { NextResponse } from "next/server";

import { ImmichUnavailableError } from "@/lib/immich/client";

/**
 * Map an Immich failure to a safe admin response. The upstream URL, key and
 * body never reach the client or the log.
 */
export function immichFailureResponse(error: unknown): NextResponse {
  if (error instanceof ImmichUnavailableError) {
    if (error.reason === "unconfigured") {
      return NextResponse.json(
        { error: "Immich is not configured" },
        { status: 503 },
      );
    }

    if (error.reason === "unsupported") {
      return NextResponse.json(
        { error: "Immich returned an unsupported image" },
        { status: 502 },
      );
    }

    console.error("[immich] request failed", {
      reason: error.reason,
      status: error.status ?? null,
    });
    return NextResponse.json(
      { error: "Immich is unavailable" },
      { status: 502 },
    );
  }

  console.error("[immich] request failed unexpectedly", {
    errorName: error instanceof Error ? error.name : "UnknownError",
  });
  return NextResponse.json({ error: "Immich is unavailable" }, { status: 502 });
}
