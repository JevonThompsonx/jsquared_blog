// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/editorial-image", () => ({
  compressEditorialImage: vi.fn(
    async (file: File) =>
      new File([file], "compressed.webp", { type: "image/webp" }),
  ),
}));

import { compressEditorialImage } from "@/lib/editorial-image";
import {
  getImageFilesFromDataTransfer,
  uploadEditorialImage,
} from "@/lib/editorial-upload";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getImageFilesFromDataTransfer", () => {
  it("keeps only image files from a paste or drop transfer", () => {
    const image = new File([new Uint8Array([1])], "photo.png", {
      type: "image/png",
    });
    const text = new File(["hello"], "notes.txt", { type: "text/plain" });

    expect(
      getImageFilesFromDataTransfer({
        files: [image, text],
      } as unknown as DataTransfer),
    ).toEqual([image]);
    expect(getImageFilesFromDataTransfer(null)).toEqual([]);
    expect(
      getImageFilesFromDataTransfer({ files: [] } as unknown as DataTransfer),
    ).toEqual([]);
  });
});

describe("uploadEditorialImage", () => {
  it("compresses first, then uploads to the admin route and returns the URL with dimensions", async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe("/api/admin/uploads/images");
      expect(init.method).toBe("POST");
      expect((init.body as FormData).get("file")).toBeInstanceOf(File);
      return new Response(
        JSON.stringify({
          imageUrl: "https://res.cloudinary.com/demo/x.webp",
          width: 1200,
          height: 800,
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const file = new File([new Uint8Array([1])], "photo.png", {
      type: "image/png",
    });
    await expect(uploadEditorialImage(file)).resolves.toEqual({
      imageUrl: "https://res.cloudinary.com/demo/x.webp",
      width: 1200,
      height: 800,
    });
    expect(compressEditorialImage).toHaveBeenCalledWith(file);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns null dimensions when the upload response omits or mangles them", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              imageUrl: "https://res.cloudinary.com/demo/y.webp",
              width: "wide",
            }),
            { status: 200 },
          ),
      ),
    );

    await expect(
      uploadEditorialImage(new File(["x"], "a.png", { type: "image/png" })),
    ).resolves.toEqual({
      imageUrl: "https://res.cloudinary.com/demo/y.webp",
      width: null,
      height: null,
    });
  });

  it("throws the API error when the upload fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "File too large" }), {
            status: 413,
          }),
      ),
    );

    await expect(
      uploadEditorialImage(new File(["x"], "a.png", { type: "image/png" })),
    ).rejects.toThrow("File too large");
  });

  it("throws a generic error when the response is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("nope", { status: 500 })),
    );

    await expect(
      uploadEditorialImage(new File(["x"], "a.png", { type: "image/png" })),
    ).rejects.toThrow("Upload failed");
  });
});
