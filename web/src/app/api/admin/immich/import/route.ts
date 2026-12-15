import { NextResponse } from "next/server";
import { z } from "zod";

import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import { requireAdminSession } from "@/lib/auth/session";
import {
  fetchImmichAssetPreview,
  ImmichUnavailableError,
} from "@/lib/immich/client";
import { saveLocalImage } from "@/lib/media/local-storage";

import { immichFailureResponse } from "../errors";

const importSchema = z.object({
  assetId: z.string().trim().uuid(),
});

// POST /api/admin/immich/import
// Body: { assetId: string }
// Response 201: { imageUrl, width, height, provider, publicId, ... } (same shape as the image upload route)
// Auth: Admin (WorkOS AuthKit)
// Copies the picked preview into local media so public pages never depend on Immich.
export async function POST(request: Request): Promise<NextResponse> {
  const session = await requireAdminSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(
    `admin-immich-import:${session.user.id}:${getClientIp(request)}`,
    20,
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
      { error: "Invalid request body" },
      { status: 400 },
    );
  }

  const parsed = importSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 },
    );
  }

  try {
    const preview = await fetchImmichAssetPreview(parsed.data.assetId);
    const file = new File(
      [new Uint8Array(preview.bytes)],
      `immich-${parsed.data.assetId}.webp`,
      { type: preview.contentType },
    );
    const saved = await saveLocalImage(file, { kind: "editorial" });
    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    if (error instanceof ImmichUnavailableError) {
      return immichFailureResponse(error);
    }

    console.error("[immich] import failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      code:
        error && typeof error === "object" && "code" in error
          ? String((error as NodeJS.ErrnoException).code)
          : null,
    });
    const code =
      error && typeof error === "object" && "code" in error
        ? String((error as NodeJS.ErrnoException).code)
        : "";
    const storageUnavailable = ["EACCES", "ENOSPC", "EROFS", "EMFILE"].includes(
      code,
    );
    return NextResponse.json(
      {
        error: storageUnavailable
          ? "Upload service unavailable"
          : "Import failed",
      },
      { status: storageUnavailable ? 503 : 500 },
    );
  }
}
