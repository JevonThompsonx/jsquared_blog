import { NextResponse } from "next/server";

import { confirmNewsletterSubscription } from "@/server/services/newsletter";

const MAX_TOKEN_LENGTH = 200;

// GET /api/newsletter/confirm?token=...
// Auth: Public (the token is the credential)
// Creates the Resend contact only after the emailed link is followed, then
// redirects to a human-readable result page.
export async function GET(request: Request): Promise<NextResponse> {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const status =
    token.length > 0 && token.length <= MAX_TOKEN_LENGTH
      ? await confirmNewsletterSubscription(token)
      : "invalid";

  const target = new URL("/newsletter/confirm", request.url);
  target.searchParams.set("status", status);

  return NextResponse.redirect(target, { status: 303 });
}
