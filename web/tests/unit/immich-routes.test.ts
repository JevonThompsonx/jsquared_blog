import { afterEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(),
  getClientIp: vi.fn(() => "127.0.0.1"),
  tooManyRequests: vi.fn(() =>
    NextResponse.json({ error: "Too many requests" }, { status: 429 }),
  ),
}));

vi.mock("@/lib/auth/session", () => ({
  requireAdminSession: vi.fn(),
}));

vi.mock("@/lib/immich/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/immich/client")>();

  return {
    ...actual,
    listImmichAlbums: vi.fn(),
    listImmichAlbumShareUrls: vi.fn(),
    createImmichAlbumShareLink: vi.fn(),
    searchImmichAssets: vi.fn(),
    fetchImmichAssetPreview: vi.fn(),
  };
});

vi.mock("@/lib/media/local-storage", () => ({
  saveLocalImage: vi.fn(),
}));

import { GET as getAlbums } from "@/app/api/admin/immich/albums/route";
import { POST as postShareLink } from "@/app/api/admin/immich/albums/[albumId]/share-link/route";
import { GET as getAssets } from "@/app/api/admin/immich/assets/route";
import { GET as getThumbnail } from "@/app/api/admin/immich/assets/[assetId]/thumbnail/route";
import { POST as postImport } from "@/app/api/admin/immich/import/route";
import { requireAdminSession } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  createImmichAlbumShareLink,
  fetchImmichAssetPreview,
  ImmichUnavailableError,
  listImmichAlbumShareUrls,
  listImmichAlbums,
  searchImmichAssets,
} from "@/lib/immich/client";
import { saveLocalImage } from "@/lib/media/local-storage";

const albumId = "11111111-1111-4111-8111-111111111111";
const assetId = "22222222-2222-4222-8222-222222222222";

const adminSession = {
  expires: "2099-01-01T00:00:00.000Z",
  user: { id: "admin-1", role: "admin" as const },
};

const allowedRateLimit = {
  allowed: true,
  limit: 60,
  remaining: 59,
  resetAt: Date.now() + 60_000,
};

function request(path: string, init?: RequestInit): Request {
  return new Request(`http://localhost${path}`, init);
}

function thumbnailContext(id: string) {
  return { params: Promise.resolve({ assetId: id }) };
}

function shareLinkContext(id: string) {
  return { params: Promise.resolve({ albumId: id }) };
}

describe("Immich admin routes", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated requests on every route", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(null);

    for (const response of [
      await getAlbums(request("/api/admin/immich/albums")),
      await getAssets(request(`/api/admin/immich/assets?albumId=${albumId}`)),
      await getThumbnail(
        request(`/api/admin/immich/assets/${assetId}/thumbnail`),
        thumbnailContext(assetId),
      ),
      await postImport(
        request("/api/admin/immich/import", {
          method: "POST",
          body: JSON.stringify({ assetId }),
        }),
      ),
      await postShareLink(
        request(`/api/admin/immich/albums/${albumId}/share-link`, {
          method: "POST",
        }),
        shareLinkContext(albumId),
      ),
    ]) {
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "Unauthorized" });
    }

    expect(vi.mocked(listImmichAlbums)).not.toHaveBeenCalled();
    expect(vi.mocked(listImmichAlbumShareUrls)).not.toHaveBeenCalled();
    expect(vi.mocked(fetchImmichAssetPreview)).not.toHaveBeenCalled();
    expect(vi.mocked(saveLocalImage)).not.toHaveBeenCalled();
  });

  it("returns albums for admins", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);
    vi.mocked(listImmichAlbums).mockResolvedValue([
      {
        id: albumId,
        albumName: "Year 2026",
        assetCount: 2,
        hasSharedLink: true,
      },
    ]);
    vi.mocked(listImmichAlbumShareUrls).mockResolvedValue(
      new Map([[albumId, "https://immich.example.test/share/abc"]]),
    );

    const response = await getAlbums(request("/api/admin/immich/albums"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      albums: [
        {
          id: albumId,
          albumName: "Year 2026",
          assetCount: 2,
          hasSharedLink: true,
          shareUrl: "https://immich.example.test/share/abc",
        },
      ],
    });
  });

  it("returns albums when share links cannot be read", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);
    vi.mocked(listImmichAlbums).mockResolvedValue([
      {
        id: albumId,
        albumName: "Year 2026",
        assetCount: 2,
        hasSharedLink: true,
      },
    ]);
    vi.mocked(listImmichAlbumShareUrls).mockRejectedValue(
      new ImmichUnavailableError("http", "Immich returned HTTP 403", 403),
    );

    const response = await getAlbums(request("/api/admin/immich/albums"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      albums: [
        {
          id: albumId,
          albumName: "Year 2026",
          assetCount: 2,
          hasSharedLink: true,
          shareUrl: null,
        },
      ],
    });
  });

  it("creates a share link for an album", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);
    vi.mocked(createImmichAlbumShareLink).mockResolvedValue(
      "https://immich.example.test/share/new",
    );

    const response = await postShareLink(
      request(`/api/admin/immich/albums/${albumId}/share-link`, {
        method: "POST",
      }),
      shareLinkContext(albumId),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      shareUrl: "https://immich.example.test/share/new",
    });
    expect(vi.mocked(createImmichAlbumShareLink)).toHaveBeenCalledWith(albumId);
  });

  it("validates the album id before creating a share link", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);

    const response = await postShareLink(
      request("/api/admin/immich/albums/not-a-uuid/share-link", {
        method: "POST",
      }),
      shareLinkContext("not-a-uuid"),
    );

    expect(response.status).toBe(400);
    expect(vi.mocked(createImmichAlbumShareLink)).not.toHaveBeenCalled();
  });

  it("maps an Immich failure when creating a share link", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);
    vi.mocked(createImmichAlbumShareLink).mockRejectedValue(
      new ImmichUnavailableError("http", "Immich returned HTTP 403", 403),
    );

    const response = await postShareLink(
      request(`/api/admin/immich/albums/${albumId}/share-link`, {
        method: "POST",
      }),
      shareLinkContext(albumId),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "Immich is unavailable" });
  });

  it("maps an unconfigured Immich to 503", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);
    vi.mocked(listImmichAlbums).mockRejectedValue(
      new ImmichUnavailableError("unconfigured", "Immich is not configured"),
    );
    vi.mocked(listImmichAlbumShareUrls).mockRejectedValue(
      new ImmichUnavailableError("unconfigured", "Immich is not configured"),
    );

    const response = await getAlbums(request("/api/admin/immich/albums"));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "Immich is not configured",
    });
  });

  it("validates the album id before searching assets", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);

    const response = await getAssets(
      request("/api/admin/immich/assets?albumId=not-a-uuid"),
    );

    expect(response.status).toBe(400);
    expect(vi.mocked(searchImmichAssets)).not.toHaveBeenCalled();
  });

  it("returns one asset page for admins", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);
    vi.mocked(searchImmichAssets).mockResolvedValue({
      assets: [{ id: assetId, type: "IMAGE" }],
      nextCursor: null,
    });

    const response = await getAssets(
      request(`/api/admin/immich/assets?albumId=${albumId}`),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      assets: [{ id: assetId, type: "IMAGE" }],
      nextCursor: null,
    });
    expect(vi.mocked(searchImmichAssets)).toHaveBeenCalledWith({
      albumId,
    });
  });

  it("rejects an invalid thumbnail asset id", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);

    const response = await getThumbnail(
      request("/api/admin/immich/assets/nope/thumbnail"),
      thumbnailContext("nope"),
    );

    expect(response.status).toBe(400);
    expect(vi.mocked(fetchImmichAssetPreview)).not.toHaveBeenCalled();
  });

  it("streams a private thumbnail with safe headers", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);
    vi.mocked(fetchImmichAssetPreview).mockResolvedValue({
      bytes: Buffer.from([1, 2, 3]),
      contentType: "image/webp",
    });

    const response = await getThumbnail(
      request(`/api/admin/immich/assets/${assetId}/thumbnail`),
      thumbnailContext(assetId),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/webp");
    expect(response.headers.get("cache-control")).toBe("private, max-age=3600");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([
      1, 2, 3,
    ]);
  });

  it("maps thumbnail upstream failures to a safe 502", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);
    vi.mocked(fetchImmichAssetPreview).mockRejectedValue(
      new ImmichUnavailableError("http", "Immich returned HTTP 401", 401),
    );

    const response = await getThumbnail(
      request(`/api/admin/immich/assets/${assetId}/thumbnail`),
      thumbnailContext(assetId),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "Immich is unavailable" });
  });

  it("rejects an invalid import body", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);

    const response = await postImport(
      request("/api/admin/immich/import", {
        method: "POST",
        body: JSON.stringify({ assetId: "not-a-uuid" }),
      }),
    );

    expect(response.status).toBe(400);
    expect(vi.mocked(saveLocalImage)).not.toHaveBeenCalled();
  });

  it("copies a picked preview into local media", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);
    vi.mocked(fetchImmichAssetPreview).mockResolvedValue({
      bytes: Buffer.from([1, 2, 3]),
      contentType: "image/webp",
    });
    vi.mocked(saveLocalImage).mockResolvedValue({
      provider: "local",
      publicId: "editorial/2026/12/x.webp",
      imageUrl: "/media/editorial/2026/12/x.webp",
      format: "webp",
      width: 10,
      height: 10,
      bytes: 3,
      exif: {
        takenAt: null,
        lat: null,
        lng: null,
        cameraMake: null,
        cameraModel: null,
        lensModel: null,
        aperture: null,
        shutterSpeed: null,
        iso: null,
      },
    });

    const response = await postImport(
      request("/api/admin/immich/import", {
        method: "POST",
        body: JSON.stringify({ assetId }),
      }),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      imageUrl: "/media/editorial/2026/12/x.webp",
    });
    const [file, options] = vi.mocked(saveLocalImage).mock.calls[0] ?? [];
    expect(file).toBeInstanceOf(File);
    expect((file as File).type).toBe("image/webp");
    expect((file as File).name).toContain(assetId);
    expect(options).toEqual({ kind: "editorial" });
  });

  it("reports local storage exhaustion as 503", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(adminSession);
    vi.mocked(checkRateLimit).mockResolvedValue(allowedRateLimit);
    vi.mocked(fetchImmichAssetPreview).mockResolvedValue({
      bytes: Buffer.from([1, 2, 3]),
      contentType: "image/webp",
    });
    vi.mocked(saveLocalImage).mockRejectedValue(
      Object.assign(new Error("disk full"), { code: "ENOSPC" }),
    );

    const response = await postImport(
      request("/api/admin/immich/import", {
        method: "POST",
        body: JSON.stringify({ assetId }),
      }),
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "Upload service unavailable",
    });
  });
});
