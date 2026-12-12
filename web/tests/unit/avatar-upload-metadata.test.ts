import { createHash } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/cloudinary/server", () => ({
  getCloudinaryConfig: () => ({
    cloudName: "demo",
    apiKey: "api-key",
    apiSecret: "api-secret",
  }),
}));

import { uploadAvatarImage } from "@/lib/cloudinary/uploads";

describe("uploadAvatarImage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("strips image metadata and signs the strip flag", async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const form = init.body as FormData;
      const timestamp = form.get("timestamp") as string;

      expect(form.get("flags")).toBe("strip_profile");
      expect(form.get("signature")).toBe(
        createHash("sha1")
          .update(
            `flags=strip_profile&folder=j2adventures/avatars&timestamp=${timestamp}api-secret`,
          )
          .digest("hex"),
      );

      return new Response(
        JSON.stringify({
          secure_url: "https://res.cloudinary.com/demo/image/upload/avatar.jpg",
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const file = new File([new Uint8Array([1, 2, 3])], "avatar.jpg", {
      type: "image/jpeg",
    });
    await expect(uploadAvatarImage(file)).resolves.toEqual({
      imageUrl: "https://res.cloudinary.com/demo/image/upload/avatar.jpg",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
