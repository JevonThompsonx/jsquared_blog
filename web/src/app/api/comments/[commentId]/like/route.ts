import { NextResponse } from "next/server";
import { z } from "zod";

import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import { captureException } from "@/lib/sentry";
import { rejectCrossSiteMutation } from "@/lib/auth/csrf";
import { getRequestPublicUser } from "@/server/auth/public-users";
import { commentExists, toggleCommentLikeRecord } from "@/server/dal/comments";

const commentIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);

export async function POST(
  request: Request,
  context: { params: Promise<{ commentId: string }> },
): Promise<NextResponse> {
  const crossSite = rejectCrossSiteMutation(request);
  if (crossSite) return crossSite;

  const params = await context.params;
  const parsedCommentId = commentIdSchema.safeParse(params.commentId);
  if (!parsedCommentId.success) {
    return NextResponse.json({ error: "Invalid comment ID" }, { status: 400 });
  }
  const commentId = parsedCommentId.data;

  // IP gate before the Supabase auth round-trip: malformed bearer tokens must
  // not buy unlimited auth lookups.
  const ipRl = await checkRateLimit(
    `like-ip:${getClientIp(request)}`,
    60,
    60_000,
  );
  if (!ipRl.allowed) return tooManyRequests(ipRl);

  const publicUser = await getRequestPublicUser(request);
  if (!publicUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 30 like toggles per minute per authenticated user and IP
  const rl = await checkRateLimit(
    `like:${publicUser.id}:${getClientIp(request)}`,
    30,
    60_000,
  );
  if (!rl.allowed) return tooManyRequests(rl);

  try {
    if (!(await commentExists(commentId))) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    const result = await toggleCommentLikeRecord(commentId, publicUser.id);
    return NextResponse.json(result, { status: result.liked ? 201 : 200 });
  } catch (error) {
    console.error("[comment like] failed to toggle comment like", {
      commentId,
      userId: publicUser.id,
      error,
    });
    captureException(error, {
      route: "comment-like",
      commentId,
      userId: publicUser.id,
    });
    return NextResponse.json(
      { error: "Failed to update comment like" },
      { status: 500 },
    );
  }
}
