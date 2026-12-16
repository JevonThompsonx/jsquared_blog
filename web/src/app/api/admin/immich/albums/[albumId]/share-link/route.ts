import { NextResponse } from "next/server";
import { z } from "zod";

import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import { requireAdminSession } from "@/lib/auth/session";
import { createImmichAlbumShareLink } from "@/lib/immich/client";

import { immichFailureResponse } from "../../../errors";

const albumIdSchema = z.string().trim().uuid();

// POST /api/admin/immich/albums/<albumId>/share-link
// Response: { shareUrl: string }
// Auth: Admin (WorkOS AuthKit). Creates a public Immich share link for the
// album; it is a write to Immich, so the rate limit is tighter than reads.
export async function POST(
  request: Request,
  context: { params: Promise<{ albumId: string }> },
): Promise<NextResponse> {
  const session = await requireAdminSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(
    `admin-immich-share-link:${session.user.id}:${getClientIp(request)}`,
    10,
    60_000,
  );
  if (!rl.allowed) {
    return tooManyRequests(rl);
  }

  const { albumId } = await context.params;
  if (!albumIdSchema.safeParse(albumId).success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    return NextResponse.json({
      shareUrl: await createImmichAlbumShareLink(albumId),
    });
  } catch (error) {
    return immichFailureResponse(error);
  }
}
