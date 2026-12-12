import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  checkRateLimitMock,
  tooManyRequestsMock,
  validatePostPreviewTokenMock,
} = vi.hoisted(() => ({
  checkRateLimitMock: vi.fn(),
  tooManyRequestsMock: vi.fn(() => new Response(null, { status: 429 })),
  validatePostPreviewTokenMock: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: checkRateLimitMock,
  getClientIp: vi.fn(() => "127.0.0.1"),
  tooManyRequests: tooManyRequestsMock,
}));

vi.mock("@/server/posts/preview", () => ({
  validatePostPreviewToken: validatePostPreviewTokenMock,
  getPreviewCookieName: (postId: string) => `j2_preview_${postId}`,
  PREVIEW_COOKIE_MAX_AGE_SECONDS: 1800,
}));

import { POST } from "@/app/api/preview/[id]/route";

function makeRequest(body: unknown): Request {
  return new Request("https://example.com/api/preview/post-123", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function allowRateLimit() {
  checkRateLimitMock.mockResolvedValue({
    allowed: true,
    limit: 20,
    remaining: 19,
    resetAt: Date.now() + 60_000,
  });
}

describe("POST /api/preview/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exchanges a valid token for a short-lived HttpOnly cookie", async () => {
    allowRateLimit();
    validatePostPreviewTokenMock.mockResolvedValue(true);

    const response = await POST(makeRequest({ token: "  preview-token  " }), {
      params: Promise.resolve({ id: "post-123" }),
    });

    expect(response.status).toBe(204);
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("j2_preview_post-123=preview-token");
    expect(cookie.toLowerCase()).toContain("httponly");
    expect(cookie).toContain("Max-Age=1800");
    expect(validatePostPreviewTokenMock).toHaveBeenCalledWith(
      "post-123",
      "preview-token",
    );
  });

  it("rejects an invalid token without setting a cookie", async () => {
    allowRateLimit();
    validatePostPreviewTokenMock.mockResolvedValue(false);

    const response = await POST(makeRequest({ token: "bad-token" }), {
      params: Promise.resolve({ id: "post-123" }),
    });

    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("rejects a malformed id or body before validating the token", async () => {
    allowRateLimit();

    const badId = await POST(makeRequest({ token: "preview-token" }), {
      params: Promise.resolve({ id: "../etc" }),
    });
    const badBody = await POST(makeRequest({ token: "" }), {
      params: Promise.resolve({ id: "post-123" }),
    });

    expect(badId.status).toBe(400);
    expect(badBody.status).toBe(400);
    expect(validatePostPreviewTokenMock).not.toHaveBeenCalled();
  });
});
