import { afterEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(),
  getClientIp: vi.fn(() => "127.0.0.1"),
  tooManyRequests: vi.fn(() =>
    NextResponse.json({ error: "Too many requests" }, { status: 429 }),
  ),
}));

vi.mock("@/server/auth/public-users", () => ({
  getRequestPublicUser: vi.fn(),
}));

vi.mock("@/server/dal/account", () => ({
  getAccountExport: vi.fn(),
}));

import { GET } from "@/app/api/account/export/route";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";
import { getRequestPublicUser } from "@/server/auth/public-users";
import { getAccountExport } from "@/server/dal/account";

const allowedLimit = {
  allowed: true,
  limit: 30,
  remaining: 29,
  resetAt: Date.now() + 60_000,
};

function makePublicUser(id = "reader-1") {
  return {
    id,
    email: "reader@example.com",
    displayName: "Reader",
    avatarUrl: null,
  };
}

describe("GET /api/account/export", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns 429 when the IP is rate limited", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue({
      ...allowedLimit,
      allowed: false,
      remaining: 0,
    });
    const throttled = NextResponse.json(
      { error: "Too many requests" },
      { status: 429 },
    );
    vi.mocked(tooManyRequests).mockReturnValue(throttled);

    const response = await GET(
      new Request("http://localhost/api/account/export"),
    );

    expect(response).toBe(throttled);
    expect(vi.mocked(getRequestPublicUser)).not.toHaveBeenCalled();
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue(allowedLimit);
    vi.mocked(getRequestPublicUser).mockResolvedValue(null);

    const response = await GET(
      new Request("http://localhost/api/account/export"),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect(vi.mocked(getAccountExport)).not.toHaveBeenCalled();
  });

  it("returns 404 when the account row is gone", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue(allowedLimit);
    vi.mocked(getRequestPublicUser).mockResolvedValue(makePublicUser());
    vi.mocked(getAccountExport).mockResolvedValue(null);

    const response = await GET(
      new Request("http://localhost/api/account/export"),
    );

    expect(response.status).toBe(404);
  });

  it("returns the export as a non-cached JSON attachment", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue(allowedLimit);
    vi.mocked(getRequestPublicUser).mockResolvedValue(makePublicUser());
    const exported = {
      exportedAt: "2026-12-13T00:00:00.000Z",
      account: {
        id: "reader-1",
        email: "reader@example.com",
        name: "",
        role: "reader",
        emailVerified: true,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      profile: null,
      signInMethods: [],
      comments: [],
      commentLikes: [],
      bookmarks: [],
      authoredPosts: [],
    };
    vi.mocked(getAccountExport).mockResolvedValue(exported);

    const response = await GET(
      new Request("http://localhost/api/account/export"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-disposition")).toMatch(
      /^attachment; filename="j2-account-export-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    expect(await response.json()).toMatchObject({
      account: { id: "reader-1" },
      comments: [],
    });
    expect(vi.mocked(checkRateLimit)).toHaveBeenCalledWith(
      "account-export:reader-1:127.0.0.1",
      10,
      60_000,
    );
  });

  it("returns 500 when the export fails", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue(allowedLimit);
    vi.mocked(getRequestPublicUser).mockResolvedValue(makePublicUser());
    vi.mocked(getAccountExport).mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await GET(
      new Request("http://localhost/api/account/export"),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Failed to export account data",
    });
  });
});
