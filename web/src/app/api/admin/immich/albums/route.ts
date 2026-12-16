import { NextResponse } from "next/server";

import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import { requireAdminSession } from "@/lib/auth/session";
import {
  listImmichAlbumShareUrls,
  listImmichAlbums,
} from "@/lib/immich/client";

import { immichFailureResponse } from "../errors";

// GET /api/admin/immich/albums
// Response: { albums: Array<{ id: string; albumName: string; assetCount: number; hasSharedLink: boolean; shareUrl: string | null }> }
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
    // Share links are an enhancement: a key without `sharedLink.read` must
    // still get the album list, just without auto-filled URLs.
    const [albumsResult, shareUrlsResult] = await Promise.allSettled([
      listImmichAlbums(),
      listImmichAlbumShareUrls(),
    ]);
    if (albumsResult.status === "rejected") {
      throw albumsResult.reason;
    }
    const shareUrls =
      shareUrlsResult.status === "fulfilled"
        ? shareUrlsResult.value
        : new Map<string, string>();

    return NextResponse.json({
      albums: albumsResult.value.map((album) => ({
        ...album,
        shareUrl: shareUrls.get(album.id) ?? null,
      })),
    });
  } catch (error) {
    return immichFailureResponse(error);
  }
}
