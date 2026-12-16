import { describe, expect, it, vi } from "vitest";

import {
  createImmichAlbumShareLink,
  fetchImmichAssetPreview,
  listImmichAlbumShareUrls,
  listImmichAlbums,
  searchImmichAssets,
} from "@/lib/immich/client";

const config = {
  baseUrl: "https://immich.example.test",
  apiKey: "test-immich-key-value",
};

const albumId = "11111111-1111-4111-8111-111111111111";
const assetId = "22222222-2222-4222-8222-222222222222";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("Immich client", () => {
  it("requires configuration", async () => {
    await expect(listImmichAlbums({ config: null })).rejects.toMatchObject({
      reason: "unconfigured",
    });
  });

  it("lists albums with the API key in a header, never in the URL", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse([
        {
          id: albumId,
          albumName: "Year 2026",
          assetCount: 3,
          hasSharedLink: true,
        },
      ]),
    );

    const albums = await listImmichAlbums({ config, fetchImpl });

    expect(albums).toEqual([
      {
        id: albumId,
        albumName: "Year 2026",
        assetCount: 3,
        hasSharedLink: true,
      },
    ]);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://immich.example.test/api/albums");
    expect(String(url)).not.toContain(config.apiKey);
    expect((init.headers as Record<string, string>)["x-api-key"]).toBe(
      config.apiKey,
    );
  });

  it("maps album share links to public URLs and skips unusable links", async () => {
    const otherAlbumId = "33333333-3333-4333-8333-333333333333";
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse([
        {
          key: "album-key",
          type: "ALBUM",
          album: { id: albumId },
          password: null,
          expiresAt: null,
        },
        {
          key: "protected",
          type: "ALBUM",
          album: { id: otherAlbumId },
          password: "hashed-password",
          expiresAt: null,
        },
        {
          key: "expired",
          type: "ALBUM",
          album: { id: otherAlbumId },
          password: null,
          expiresAt: "2020-01-01T00:00:00.000Z",
        },
        {
          key: "individual",
          type: "INDIVIDUAL",
          album: null,
          password: null,
          expiresAt: null,
        },
      ]),
    );

    const urls = await listImmichAlbumShareUrls({ config, fetchImpl });

    expect(urls.get(albumId)).toBe(
      "https://immich.example.test/share/album-key",
    );
    expect(urls.has(otherAlbumId)).toBe(false);
    expect(urls.size).toBe(1);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://immich.example.test/api/shared-links");
    expect((init.headers as Record<string, string>)["x-api-key"]).toBe(
      config.apiKey,
    );
  });

  it("creates an album share link and returns its public URL", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse({ key: "new-share-key" }));

    const shareUrl = await createImmichAlbumShareLink(albumId, {
      config,
      fetchImpl,
    });

    expect(shareUrl).toBe("https://immich.example.test/share/new-share-key");

    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://immich.example.test/api/shared-links");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      type: "ALBUM",
      albumId,
      allowUpload: false,
    });
  });

  it("searches image assets in one album with a cursor", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse({
        assets: {
          items: [{ id: assetId, type: "IMAGE" }],
          nextCursor: "cursor-2",
        },
      }),
    );

    const result = await searchImmichAssets(
      { albumId, cursor: "cursor-1" },
      { config, fetchImpl },
    );

    expect(result).toEqual({
      assets: [{ id: assetId, type: "IMAGE" }],
      nextCursor: "cursor-2",
    });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://immich.example.test/api/search/metadata");
    const body = JSON.parse(String(init.body)) as {
      filter: { albumIds: { any: string[] }; type: { eq: string } };
      cursor: string;
    };
    expect(body.filter.albumIds.any).toEqual([albumId]);
    expect(body.filter.type).toEqual({ eq: "IMAGE" });
    expect(body.cursor).toBe("cursor-1");
  });

  it("returns preview bytes and content type without following redirects", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "content-type": "image/webp" },
      }),
    );

    const preview = await fetchImmichAssetPreview(assetId, {
      config,
      fetchImpl,
    });

    expect(preview.contentType).toBe("image/webp");
    expect([...preview.bytes]).toEqual([1, 2, 3]);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      `https://immich.example.test/api/assets/${assetId}/thumbnail?size=preview`,
    );
    expect(init.redirect).toBe("manual");
  });

  it("maps HTTP failures to a safe error that carries no key", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse({ message: "nope" }, 401));

    const failure = listImmichAlbums({ config, fetchImpl });

    await expect(failure).rejects.toMatchObject({
      reason: "http",
      status: 401,
    });
    await failure.catch((error: Error) => {
      expect(error.message).not.toContain(config.apiKey);
      expect(error.message).not.toContain(config.baseUrl);
    });
  });

  it("maps timeouts", async () => {
    const timeout = new Error("timed out");
    timeout.name = "TimeoutError";
    const fetchImpl = vi.fn().mockRejectedValue(timeout);

    await expect(listImmichAlbums({ config, fetchImpl })).rejects.toMatchObject(
      { reason: "timeout" },
    );
  });

  it("rejects unsupported preview content types", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response("<svg/>", {
        status: 200,
        headers: { "content-type": "image/svg+xml" },
      }),
    );

    await expect(
      fetchImmichAssetPreview(assetId, { config, fetchImpl }),
    ).rejects.toMatchObject({ reason: "unsupported" });
  });

  it("rejects malformed payloads", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ nope: true }));

    await expect(listImmichAlbums({ config, fetchImpl })).rejects.toMatchObject(
      { reason: "invalid" },
    );
  });
});
