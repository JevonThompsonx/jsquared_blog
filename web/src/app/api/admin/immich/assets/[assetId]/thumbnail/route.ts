import { NextResponse } from "next/server";
import { z } from "zod";

import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import { requireAdminSession } from "@/lib/auth/session";
import { fetchImmichAssetPreview } from "@/lib/immich/client";

import { immichFailureResponse } from "../../../errors";

const assetIdSchema = z.string().trim().uuid();

// GET /api/admin/immich/assets/[assetId]/thumbnail
// Response: the preview image bytes (image/*)
// Auth: Admin (WorkOS AuthKit) - private photos never become public by id.
export async function GET(
  request: Request,
  context: { params: Promise<{ assetId: string }> },
): Promise<NextResponse> {
  const session = await requireAdminSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(
    `admin-immich-thumbnail:${session.user.id}:${getClientIp(request)}`,
    120,
    60_000,
  );
  if (!rl.allowed) {
    return tooManyRequests(rl);
  }

  const parsed = assetIdSchema.safeParse((await context.params).assetId);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid asset id" }, { status: 400 });
  }

  try {
    const preview = await fetchImmichAssetPreview(parsed.data);
    return new NextResponse(new Uint8Array(preview.bytes), {
      status: 200,
      headers: {
        "Content-Type": preview.contentType,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return immichFailureResponse(error);
  }
}
