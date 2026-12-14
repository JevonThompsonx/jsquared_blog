import { afterEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(),
  getClientIp: vi.fn(() => "127.0.0.1"),
  tooManyRequests: vi.fn(() =>
    NextResponse.json({ error: "Too many requests" }, { status: 429 }),
  ),
}));

vi.mock("@/lib/auth/csrf", () => ({
  rejectCrossSiteMutation: vi.fn(() => null),
}));

vi.mock("@/server/auth/public-users", () => ({
  getRequestPublicUser: vi.fn(),
}));

vi.mock("@/server/dal/account", () => {
  class AccountDeletionBlockedError extends Error {
    constructor(readonly reason: "admin" | "owned_content") {
      super(reason);
      this.name = "AccountDeletionBlockedError";
    }
  }
  return {
    AccountDeletionBlockedError,
    deleteAccountData: vi.fn(),
  };
});

import { DELETE } from "@/app/api/account/route";
import { rejectCrossSiteMutation } from "@/lib/auth/csrf";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRequestPublicUser } from "@/server/auth/public-users";
import {
  AccountDeletionBlockedError,
  deleteAccountData,
} from "@/server/dal/account";

const allowedLimit = {
  allowed: true,
  limit: 10,
  remaining: 9,
  resetAt: Date.now() + 60_000,
};

function makeRequest(body: unknown = { confirmation: "DELETE" }) {
  return new Request("http://localhost/api/account", {
    method: "DELETE",
    headers: { "Content-Type": "application/json", Origin: "http://localhost" },
    body: JSON.stringify(body),
  });
}

function makePublicUser(id = "reader-1") {
  return {
    id,
    email: "reader@example.com",
    displayName: "Reader",
    avatarUrl: null,
  };
}

describe("DELETE /api/account", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.mocked(rejectCrossSiteMutation).mockReturnValue(null);
  });

  it("returns the CSRF rejection when the request is cross-site", async () => {
    const forbidden = NextResponse.json(
      { error: "Forbidden" },
      { status: 403 },
    );
    vi.mocked(rejectCrossSiteMutation).mockReturnValue(forbidden);

    const response = await DELETE(makeRequest());

    expect(response).toBe(forbidden);
    expect(vi.mocked(getRequestPublicUser)).not.toHaveBeenCalled();
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue(allowedLimit);
    vi.mocked(getRequestPublicUser).mockResolvedValue(null);

    const response = await DELETE(makeRequest());

    expect(response.status).toBe(401);
    expect(vi.mocked(deleteAccountData)).not.toHaveBeenCalled();
  });

  it("rejects an invalid confirmation without touching data", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue(allowedLimit);
    vi.mocked(getRequestPublicUser).mockResolvedValue(makePublicUser());

    const response = await DELETE(makeRequest({ confirmation: "delete" }));

    expect(response.status).toBe(400);
    expect(vi.mocked(deleteAccountData)).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue(allowedLimit);
    vi.mocked(getRequestPublicUser).mockResolvedValue(makePublicUser());
    const request = new Request("http://localhost/api/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });

    const response = await DELETE(request);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid JSON" });
  });

  it("returns 409 with the reason when deletion is blocked", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue(allowedLimit);
    vi.mocked(getRequestPublicUser).mockResolvedValue(makePublicUser());
    vi.mocked(deleteAccountData).mockRejectedValue(
      new AccountDeletionBlockedError("owned_content"),
    );

    const response = await DELETE(makeRequest());

    expect(response.status).toBe(409);
    const json = (await response.json()) as { reason: string };
    expect(json.reason).toBe("owned_content");
  });

  it("deletes the account and points the client at sign-out", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue(allowedLimit);
    vi.mocked(getRequestPublicUser).mockResolvedValue(makePublicUser());
    vi.mocked(deleteAccountData).mockResolvedValue({
      commentsDeleted: 2,
      commentLikesDeleted: 1,
      bookmarksDeleted: 3,
      authAccountsDeleted: 1,
      profileDeleted: true,
    });

    const response = await DELETE(makeRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      signOutUrl: "/api/auth/logout",
      commentsDeleted: 2,
      commentLikesDeleted: 1,
      bookmarksDeleted: 3,
      authAccountsDeleted: 1,
      profileDeleted: true,
    });
    expect(vi.mocked(deleteAccountData)).toHaveBeenCalledWith({
      userId: "reader-1",
      email: "reader@example.com",
    });
  });

  it("returns 500 when the delete throws unexpectedly", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue(allowedLimit);
    vi.mocked(getRequestPublicUser).mockResolvedValue(makePublicUser());
    vi.mocked(deleteAccountData).mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await DELETE(makeRequest());

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Failed to delete account",
    });
  });
});
