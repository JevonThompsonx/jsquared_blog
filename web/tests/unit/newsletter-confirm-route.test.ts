import { beforeEach, describe, expect, it, vi } from "vitest";

const { confirmMock } = vi.hoisted(() => ({ confirmMock: vi.fn() }));

vi.mock("@/server/services/newsletter", () => ({
  confirmNewsletterSubscription: confirmMock,
}));

import { GET } from "@/app/api/newsletter/confirm/route";

describe("GET /api/newsletter/confirm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects to the result page with the confirmation status", async () => {
    confirmMock.mockResolvedValueOnce("confirmed");

    const response = await GET(
      new Request("https://example.com/api/newsletter/confirm?token=abc"),
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(
      "https://example.com/newsletter/confirm?status=confirmed",
    );
    expect(confirmMock).toHaveBeenCalledWith("abc");
  });

  it("does not call the service without a token", async () => {
    const response = await GET(
      new Request("https://example.com/api/newsletter/confirm"),
    );

    expect(response.headers.get("location")).toBe(
      "https://example.com/newsletter/confirm?status=invalid",
    );
    expect(confirmMock).not.toHaveBeenCalled();
  });

  it("rejects an oversized token", async () => {
    const response = await GET(
      new Request(
        `https://example.com/api/newsletter/confirm?token=${"a".repeat(201)}`,
      ),
    );

    expect(response.headers.get("location")).toContain("status=invalid");
    expect(confirmMock).not.toHaveBeenCalled();
  });
});
