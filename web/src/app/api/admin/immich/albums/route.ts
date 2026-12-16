import { NextResponse } from "next/server";

import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import { requireAdminSession } from "@/lib/auth/session";
import { listImmichAlbums } from "@/lib/immich/client";

import { immichFailureResponse } from "../errors";

// GET /api/admin/immich/albums
// Response: { albums: Array<{ id: string; albumName: string; assetCount: number; hasSharedLink: boolean }> }
// Auth: Admin (WorkOS AuthKit)
export async function GET(request: Request): Promise<NextResponse> {
  const session = await requireAdminSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(
    `admin-immich-albums:${session.user.id}:${getClientIp(request)}`,
    60,
    60_000,
  );
  if (!rl.allowed) {
    return tooManyRequests(rl);
  }

  try {
    return NextResponse.json({ albums: await listImmichAlbums() });
  } catch (error) {
    return immichFailureResponse(error);
  }
}
