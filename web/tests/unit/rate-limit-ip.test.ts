import { describe, expect, it } from "vitest";

import { getClientIp } from "@/lib/rate-limit";

function request(headers: Record<string, string>): Request {
  return new Request("https://example.com/api/comments", { headers });
}

describe("getClientIp", () => {
  it("prefers x-real-ip over a spoofable x-forwarded-for", () => {
    expect(
      getClientIp(
        request({
          "x-real-ip": "198.51.100.7",
          "x-forwarded-for": "6.6.6.6, 198.51.100.7",
        }),
      ),
    ).toBe("198.51.100.7");
  });

  it("uses the last forwarded hop, not the client-supplied first one", () => {
    expect(
      getClientIp(request({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" })),
    ).toBe("203.0.113.9");
  });

  it("falls back to unknown when no proxy header is present", () => {
    expect(getClientIp(request({}))).toBe("unknown");
  });
});
