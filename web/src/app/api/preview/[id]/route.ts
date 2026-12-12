import { NextResponse } from "next/server";
import { z } from "zod";

import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import {
  getPreviewCookieName,
  PREVIEW_COOKIE_MAX_AGE_SECONDS,
  validatePostPreviewToken,
} from "@/server/posts/preview";

export const runtime = "nodejs";

const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;

const paramsSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .regex(/^[a-zA-Z0-9_-]+$/),
});

const bodySchema = z.object({
  token: z.string().trim().min(1).max(200),
});

// Exchanges the fragment preview token for a short-lived HttpOnly cookie so the
// token never remains in the URL, history, or server request logs.
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const rateLimit = await checkRateLimit(
    `preview-exchange:${getClientIp(request)}`,
    RATE_LIMIT,
    RATE_WINDOW_MS,
  );
  if (!rateLimit.allowed) {
    return tooManyRequests(rateLimit);
  }

  const parsedParams = paramsSchema.safeParse(await context.params);
  if (!parsedParams.success) {
    return NextResponse.json({ error: "Invalid preview id" }, { status: 400 });
  }

  const parsedBody = bodySchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Invalid preview token" },
      { status: 400 },
    );
  }

  const { id } = parsedParams.data;
  const isValid = await validatePostPreviewToken(id, parsedBody.data.token);

  if (!isValid) {
    return NextResponse.json(
      { error: "Invalid or expired preview token" },
      { status: 401 },
    );
  }

  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(getPreviewCookieName(id), parsedBody.data.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: `/preview/${id}`,
    maxAge: PREVIEW_COOKIE_MAX_AGE_SECONDS,
  });

  return response;
}
