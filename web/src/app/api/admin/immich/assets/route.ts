import { NextResponse } from "next/server";
import { z } from "zod";

import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import { requireAdminSession } from "@/lib/auth/session";
import { searchImmichAssets } from "@/lib/immich/client";

import { immichFailureResponse } from "../errors";

const querySchema = z.object({
  albumId: z.string().trim().uuid(),
  cursor: z.string().trim().min(1).max(512).optional(),
});

// GET /api/admin/immich/assets?albumId=<uuid>&cursor=<cursor>
// Response: { assets: Array<{ id: string; type: string }>; nextCursor: string | null }
// Auth: Admin (WorkOS AuthKit)
export async function GET(request: Request): Promise<NextResponse> {
  const session = await requireAdminSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(
    `admin-immich-assets:${session.user.id}:${getClientIp(request)}`,
    60,
    60_000,
  );
  if (!rl.allowed) {
    return tooManyRequests(rl);
  }

  const url = new URL(request.url);
  const parsed = querySchema.safeParse({
    albumId: url.searchParams.get("albumId") ?? "",
    cursor: url.searchParams.get("cursor") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    return NextResponse.json(await searchImmichAssets(parsed.data));
  } catch (error) {
    return immichFailureResponse(error);
  }
}
