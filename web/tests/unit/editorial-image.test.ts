// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";

vi.mock("browser-image-compression", () => ({
  default: vi.fn(),
}));

import imageCompression from "browser-image-compression";
import {
  compressEditorialImage,
  EDITORIAL_IMAGE_MAX_DIMENSION,
  EDITORIAL_IMAGE_MAX_SIZE_MB,
} from "@/lib/editorial-image";

describe("compressEditorialImage", () => {
  it("uses one webp pipeline with the documented caps", async () => {
    const compressed = new Blob([new Uint8Array([1, 2, 3])], {
      type: "image/webp",
    });
    vi.mocked(imageCompression).mockResolvedValue(compressed as never);

    const file = new File([new Uint8Array([1, 2])], "trail-photo.png", {
      type: "image/png",
    });
    const result = await compressEditorialImage(file);

    expect(imageCompression).toHaveBeenCalledWith(file, {
      maxSizeMB: EDITORIAL_IMAGE_MAX_SIZE_MB,
      maxWidthOrHeight: EDITORIAL_IMAGE_MAX_DIMENSION,
      useWebWorker: false,
      fileType: "image/webp",
      initialQuality: 0.85,
    });
    expect(result.name).toBe("trail-photo.webp");
    expect(result.type).toBe("image/webp");
  });
});
