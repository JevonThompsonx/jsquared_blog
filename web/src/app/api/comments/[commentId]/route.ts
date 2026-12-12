import { NextResponse } from "next/server";
import { z } from "zod";

import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import { captureException } from "@/lib/sentry";
import { rejectCrossSiteMutation } from "@/lib/auth/csrf";
import { getRequestPublicUser } from "@/server/auth/public-users";
import { deleteCommentRecord } from "@/server/dal/comments";

const commentIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);

export async function DELETE(
  request: Request,
  context: { params: Promise<{ commentId: string }> },
): Promise<NextResponse> {
  const { commentId: rawCommentId } = await context.params;
  const parseId = commentIdSchema.safeParse(rawCommentId);
  if (!parseId.success) {
    return NextResponse.json({ error: "Invalid comment ID" }, { status: 400 });
  }
  const commentId = parseId.data;

  const crossSite = rejectCrossSiteMutation(request);
  if (crossSite) return crossSite;

  // IP gate before the Supabase auth round-trip: malformed bearer tokens must
  // not buy unlimited auth lookups.
  const ipRl = await checkRateLimit(
    `comment-delete-ip:${getClientIp(request)}`,
    60,
    60_000,
  );
  if (!ipRl.allowed) return tooManyRequests(ipRl);

  const publicUser = await getRequestPublicUser(request);
  if (!publicUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(
    `comment-delete:${publicUser.id}:${getClientIp(request)}`,
    20,
    60_000,
  );
  if (!rl.allowed) {
    return tooManyRequests(rl);
  }

  try {
    const deleted = await deleteCommentRecord(commentId, publicUser.id);
    if (!deleted) {
      return NextResponse.json({ error: "Comment not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[comment delete] failed to delete comment", {
      commentId,
      userId: publicUser.id,
      error,
    });
    captureException(error, {
      route: "comment-delete",
      commentId,
      userId: publicUser.id,
    });
    return NextResponse.json(
      { error: "Failed to delete comment" },
      { status: 500 },
    );
  }
}
