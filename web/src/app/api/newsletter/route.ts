import { NextResponse } from "next/server";

import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import { subscribeToNewsletterSchema } from "@/server/forms/newsletter";
import {
  isNewsletterConfigured,
  requestNewsletterConfirmation,
} from "@/server/services/newsletter";

// POST /api/newsletter
// Body: { email: string, firstName?: string, lastName?: string, source?: string }
// Response: { status: "pending" } | { status: "skipped", reason: "missing-config" }
// Auth: Public
// Double opt-in: this only records consent and emails a confirmation link. The
// Resend contact is created when that link is followed (GET /api/newsletter/confirm).
export async function POST(request: Request): Promise<NextResponse> {
  const rl = await checkRateLimit(
    `newsletter:${getClientIp(request)}`,
    5,
    60_000,
  );
  if (!rl.allowed) {
    return tooManyRequests(rl);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  const parse = subscribeToNewsletterSchema.safeParse(payload);
  if (!parse.success) {
    return NextResponse.json(
      { error: "Invalid newsletter signup request" },
      { status: 400 },
    );
  }

  if (!isNewsletterConfigured()) {
    return NextResponse.json(
      {
        status: "skipped",
        reason: "missing-config",
      },
      { status: 202 },
    );
  }

  try {
    const result = await requestNewsletterConfirmation(parse.data);

    if (result.status === "skipped") {
      return NextResponse.json(result, { status: 202 });
    }

    if (result.status !== "pending") {
      console.error(
        "[newsletter] Unexpected confirmation request result",
        result,
      );
      return NextResponse.json(
        { error: "Failed to subscribe" },
        { status: 500 },
      );
    }

    // Same answer for new, pending and already-confirmed addresses so the
    // endpoint cannot be used to enumerate subscribers.
    return NextResponse.json({ status: "pending" }, { status: 201 });
  } catch (error) {
    console.error(
      "[newsletter] Failed to request subscription confirmation",
      error,
    );
    return NextResponse.json({ error: "Failed to subscribe" }, { status: 500 });
  }
}
