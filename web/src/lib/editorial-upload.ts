import { compressEditorialImage } from "@/lib/editorial-image";

type EditorialUploadResponse = {
  imageUrl?: string;
  width?: number | null;
  height?: number | null;
  error?: string;
};

export type EditorialImageUpload = {
  imageUrl: string;
  width: number | null;
  height: number | null;
};

function parseDimension(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : null;
}

function parseUploadResponse(value: unknown): EditorialUploadResponse {
  if (typeof value !== "object" || value === null) {
    return {};
  }

  const record = value as Record<string, unknown>;
  return {
    imageUrl: typeof record.imageUrl === "string" ? record.imageUrl : undefined,
    width: parseDimension(record.width),
    height: parseDimension(record.height),
    error: typeof record.error === "string" ? record.error : undefined,
  };
}

/** Image files from a paste/drop transfer, ignoring everything else. */
export function getImageFilesFromDataTransfer(
  data: Pick<DataTransfer, "files"> | null | undefined,
): File[] {
  return Array.from(data?.files ?? []).filter((file) =>
    file.type.startsWith("image/"),
  );
}

/**
 * The one upload path for editorial images: compress with the shared pipeline
 * (T4.1), then POST to the admin upload route. Used by the file picker and by
 * paste/drag-drop.
 */
export async function uploadEditorialImage(
  file: File,
): Promise<EditorialImageUpload> {
  const compressed = await compressEditorialImage(file);

  const body = new FormData();
  body.append("file", compressed);

  const response = await fetch("/api/admin/uploads/images", {
    method: "POST",
    body,
  });
  const payload = parseUploadResponse(await response.json().catch(() => null));

  if (!response.ok || !payload.imageUrl) {
    throw new Error(payload.error ?? "Upload failed");
  }

  return {
    imageUrl: payload.imageUrl,
    width: payload.width ?? null,
    height: payload.height ?? null,
  };
}
