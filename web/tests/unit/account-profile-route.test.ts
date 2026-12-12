import type { User } from "@supabase/supabase-js";

import { afterEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

vi.mock("@/lib/supabase/server", () => ({
  getRequestSupabaseUser: vi.fn(),
}));

vi.mock("@/server/auth/public-users", () => ({
  ensurePublicAppUser: vi.fn(),
  getPublicAppUserBySupabaseId: vi.fn(),
}));

vi.mock("@/server/dal/profiles", () => ({
  getProfileByUserId: vi.fn(),
  updateProfileFields: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(),
  getClientIp: vi.fn(() => "127.0.0.1"),
  tooManyRequests: vi.fn(() =>
    NextResponse.json({ error: "Too many requests" }, { status: 429 }),
  ),
}));

import { GET, PATCH } from "@/app/api/account/profile/route";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";
import { getRequestSupabaseUser } from "@/lib/supabase/server";
import {
  ensurePublicAppUser,
  getPublicAppUserBySupabaseId,
} from "@/server/auth/public-users";
import { getProfileByUserId, updateProfileFields } from "@/server/dal/profiles";

function makeSupabaseUser(id = "supabase-user-1"): User {
  return {
    id,
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: "2026-01-01T00:00:00.000Z",
  };
}

describe("GET /api/account/profile", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(null);

    const response = await GET(
      new Request("http://localhost/api/account/profile"),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns throttled response when rate limited", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(makeSupabaseUser());
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: false,
      limit: 60,
      remaining: 0,
      resetAt: Date.now() + 60_000,
    });
    const throttled = NextResponse.json(
      { error: "Too many requests" },
      { status: 429 },
    );
    vi.mocked(tooManyRequests).mockReturnValue(throttled);

    const response = await GET(
      new Request("http://localhost/api/account/profile"),
    );

    expect(response).toBe(throttled);
    expect(vi.mocked(getPublicAppUserBySupabaseId)).not.toHaveBeenCalled();
  });

  it("returns profile payload for valid requests", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(makeSupabaseUser());
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: true,
      limit: 60,
      remaining: 59,
      resetAt: Date.now() + 60_000,
    });
    vi.mocked(getPublicAppUserBySupabaseId).mockResolvedValue({
      id: "public-user-1",
      supabaseUserId: "supabase-user-1",
      email: "reader@example.com",
      displayName: "Reader",
      avatarUrl: null,
    });
    vi.mocked(getProfileByUserId).mockResolvedValue({
      userId: "public-user-1",
      displayName: "Reader",
      avatarUrl: null,
      themePreference: null,
    });

    const response = await GET(
      new Request("http://localhost/api/account/profile"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      profile: {
        userId: "public-user-1",
        displayName: "Reader",
        avatarUrl: null,
        themePreference: null,
        email: "reader@example.com",
      },
    });
  });

  it("provisions the public app user on first authenticated profile fetch", async () => {
    const supabaseUser = makeSupabaseUser();

    vi.mocked(getRequestSupabaseUser).mockResolvedValue(supabaseUser);
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: true,
      limit: 60,
      remaining: 59,
      resetAt: Date.now() + 60_000,
    });
    vi.mocked(getPublicAppUserBySupabaseId).mockResolvedValueOnce(null);
    vi.mocked(ensurePublicAppUser).mockResolvedValue({
      id: "public-user-1",
      supabaseUserId: "supabase-user-1",
      email: "reader@example.com",
      displayName: "Reader",
      avatarUrl: null,
    });
    vi.mocked(getProfileByUserId).mockResolvedValue({
      userId: "public-user-1",
      displayName: "Reader",
      avatarUrl: null,
      themePreference: null,
    });

    const response = await GET(
      new Request("http://localhost/api/account/profile"),
    );

    expect(response.status).toBe(200);
    expect(vi.mocked(ensurePublicAppUser)).toHaveBeenCalledWith(supabaseUser);
    expect(await response.json()).toEqual({
      profile: {
        userId: "public-user-1",
        displayName: "Reader",
        avatarUrl: null,
        themePreference: null,
        email: "reader@example.com",
      },
    });
  });

  it("repairs a missing profile row when the auth account already exists", async () => {
    const supabaseUser = makeSupabaseUser();

    vi.mocked(getRequestSupabaseUser).mockResolvedValue(supabaseUser);
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: true,
      limit: 60,
      remaining: 59,
      resetAt: Date.now() + 60_000,
    });
    vi.mocked(getPublicAppUserBySupabaseId)
      .mockResolvedValueOnce({
        id: "public-user-1",
        supabaseUserId: "supabase-user-1",
        email: "reader@example.com",
        displayName: "Traveler",
        avatarUrl: null,
      })
      .mockResolvedValueOnce({
        id: "public-user-1",
        supabaseUserId: "supabase-user-1",
        email: "reader@example.com",
        displayName: "Reader",
        avatarUrl: null,
      });
    vi.mocked(getProfileByUserId)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        userId: "public-user-1",
        displayName: "Reader",
        avatarUrl: null,
        themePreference: null,
      });
    vi.mocked(ensurePublicAppUser).mockResolvedValue({
      id: "public-user-1",
      supabaseUserId: "supabase-user-1",
      email: "reader@example.com",
      displayName: "Reader",
      avatarUrl: null,
    });

    const response = await GET(
      new Request("http://localhost/api/account/profile"),
    );

    expect(response.status).toBe(200);
    expect(vi.mocked(ensurePublicAppUser)).toHaveBeenCalledWith(supabaseUser);
    expect(await response.json()).toEqual({
      profile: {
        userId: "public-user-1",
        displayName: "Reader",
        avatarUrl: null,
        themePreference: null,
        email: "reader@example.com",
      },
    });
  });

  it("returns 404 when the profile is still missing after reprovisioning", async () => {
    const supabaseUser = makeSupabaseUser();

    vi.mocked(getRequestSupabaseUser).mockResolvedValue(supabaseUser);
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: true,
      limit: 60,
      remaining: 59,
      resetAt: Date.now() + 60_000,
    });
    vi.mocked(getPublicAppUserBySupabaseId).mockResolvedValue({
      id: "public-user-1",
      supabaseUserId: "supabase-user-1",
      email: "reader@example.com",
      displayName: "Traveler",
      avatarUrl: null,
    });
    vi.mocked(getProfileByUserId)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    vi.mocked(ensurePublicAppUser).mockResolvedValue({
      id: "public-user-1",
      supabaseUserId: "supabase-user-1",
      email: "reader@example.com",
      displayName: "Reader",
      avatarUrl: null,
    });

    const response = await GET(
      new Request("http://localhost/api/account/profile"),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Profile not found" });
  });

  it("returns a safe 500 when profile lookup fails unexpectedly", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(makeSupabaseUser());
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: true,
      limit: 60,
      remaining: 59,
      resetAt: Date.now() + 60_000,
    });
    vi.mocked(getPublicAppUserBySupabaseId).mockResolvedValue({
      id: "public-user-1",
      supabaseUserId: "supabase-user-1",
      email: "reader@example.com",
      displayName: "Reader",
      avatarUrl: null,
    });
    vi.mocked(getProfileByUserId).mockRejectedValue(
      new Error("database offline"),
    );

    const response = await GET(
      new Request("http://localhost/api/account/profile"),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to load profile" });
  });
});

describe("PATCH /api/account/profile", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(null);

    const response = await PATCH(
      new Request("http://localhost/api/account/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName: "Reader" }),
      }),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns throttled response when rate limited", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(makeSupabaseUser());
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: false,
      limit: 20,
      remaining: 0,
      resetAt: Date.now() + 60_000,
    });
    const throttled = NextResponse.json(
      { error: "Too many requests" },
      { status: 429 },
    );
    vi.mocked(tooManyRequests).mockReturnValue(throttled);

    const response = await PATCH(
      new Request("http://localhost/api/account/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName: "Reader" }),
      }),
    );

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "Too many requests" });
    expect(vi.mocked(ensurePublicAppUser)).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid JSON", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(makeSupabaseUser());
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: true,
      limit: 20,
      remaining: 19,
      resetAt: Date.now() + 60_000,
    });
    vi.mocked(ensurePublicAppUser).mockResolvedValue({
      id: "public-user-1",
      supabaseUserId: "supabase-user-1",
      email: "reader@example.com",
      displayName: "Reader",
      avatarUrl: null,
    });

    const response = await PATCH(
      new Request("http://localhost/api/account/profile", {
        method: "PATCH",
        body: "{",
        headers: { "content-type": "application/json" },
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid JSON" });
    expect(vi.mocked(updateProfileFields)).not.toHaveBeenCalled();
  });

  it("returns 400 for schema rejection", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(makeSupabaseUser());
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: true,
      limit: 20,
      remaining: 19,
      resetAt: Date.now() + 60_000,
    });
    vi.mocked(ensurePublicAppUser).mockResolvedValue({
      id: "public-user-1",
      supabaseUserId: "supabase-user-1",
      email: "reader@example.com",
      displayName: "Reader",
      avatarUrl: null,
    });

    const response = await PATCH(
      new Request("http://localhost/api/account/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName: "" }),
        headers: { "content-type": "application/json" },
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid profile update" });
    expect(vi.mocked(updateProfileFields)).not.toHaveBeenCalled();
  });

  it("rejects an avatar hosted outside Cloudinary or Supabase", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(makeSupabaseUser());
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: true,
      limit: 20,
      remaining: 19,
      resetAt: Date.now() + 60_000,
    });

    const response = await PATCH(
      new Request("http://localhost/api/account/profile", {
        method: "PATCH",
        body: JSON.stringify({
          avatarUrl: "https://tracker.example/pixel.gif",
        }),
        headers: { "content-type": "application/json" },
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid profile update" });
    expect(vi.mocked(updateProfileFields)).not.toHaveBeenCalled();
  });

  it("does not clear omitted optional fields", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(makeSupabaseUser());
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: true,
      limit: 20,
      remaining: 19,
      resetAt: Date.now() + 60_000,
    });
    vi.mocked(ensurePublicAppUser).mockResolvedValue({
      id: "public-user-1",
      supabaseUserId: "supabase-user-1",
      email: "reader@example.com",
      displayName: "Reader",
      avatarUrl: null,
    });
    vi.mocked(updateProfileFields).mockResolvedValue(undefined);

    const response = await PATCH(
      new Request("http://localhost/api/account/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName: "Updated Reader" }),
        headers: { "content-type": "application/json" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(vi.mocked(updateProfileFields)).toHaveBeenCalledWith(
      "public-user-1",
      {
        displayName: "Updated Reader",
      },
    );
  });

  it("passes explicit null-clearing fields through to updateProfileFields", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(makeSupabaseUser());
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: true,
      limit: 20,
      remaining: 19,
      resetAt: Date.now() + 60_000,
    });
    vi.mocked(ensurePublicAppUser).mockResolvedValue({
      id: "public-user-1",
      supabaseUserId: "supabase-user-1",
      email: "reader@example.com",
      displayName: "Reader",
      avatarUrl: null,
    });
    vi.mocked(updateProfileFields).mockResolvedValue(undefined);

    const response = await PATCH(
      new Request("http://localhost/api/account/profile", {
        method: "PATCH",
        body: JSON.stringify({ avatarUrl: null, themePreference: null }),
        headers: { "content-type": "application/json" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(vi.mocked(updateProfileFields)).toHaveBeenCalledWith(
      "public-user-1",
      {
        avatarUrl: null,
        themePreference: null,
      },
    );
  });

  it("returns 200 and forwards successful profile updates", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(makeSupabaseUser());
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: true,
      limit: 20,
      remaining: 19,
      resetAt: Date.now() + 60_000,
    });
    vi.mocked(ensurePublicAppUser).mockResolvedValue({
      id: "public-user-1",
      supabaseUserId: "supabase-user-1",
      email: "reader@example.com",
      displayName: "Reader",
      avatarUrl: null,
    });
    vi.mocked(updateProfileFields).mockResolvedValue(undefined);

    const response = await PATCH(
      new Request("http://localhost/api/account/profile", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: "Updated Reader",
          avatarUrl: "https://res.cloudinary.com/demo/image/upload/avatar.png",
          themePreference: "dark",
        }),
        headers: { "content-type": "application/json" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(vi.mocked(updateProfileFields)).toHaveBeenCalledWith(
      "public-user-1",
      {
        displayName: "Updated Reader",
        avatarUrl: "https://res.cloudinary.com/demo/image/upload/avatar.png",
        themePreference: "dark",
      },
    );
  });

  it("returns a safe 500 when profile updates fail unexpectedly", async () => {
    vi.mocked(getRequestSupabaseUser).mockResolvedValue(makeSupabaseUser());
    vi.mocked(checkRateLimit).mockResolvedValue({
      allowed: true,
      limit: 20,
      remaining: 19,
      resetAt: Date.now() + 60_000,
    });
    vi.mocked(ensurePublicAppUser).mockResolvedValue({
      id: "public-user-1",
      supabaseUserId: "supabase-user-1",
      email: "reader@example.com",
      displayName: "Reader",
      avatarUrl: null,
    });
    vi.mocked(updateProfileFields).mockRejectedValue(new Error("write failed"));

    const response = await PATCH(
      new Request("http://localhost/api/account/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName: "Updated Reader" }),
        headers: { "content-type": "application/json" },
      }),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Failed to update profile",
    });
  });
});
