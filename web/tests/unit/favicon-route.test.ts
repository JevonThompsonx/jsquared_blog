import { describe, expect, it } from "vitest";

import { GET, HEAD } from "@/app/favicon.ico/route";
import { SITE_URL } from "@/lib/utils";

describe("/favicon.ico", () => {
  it("redirects to the public site's icon, not the request origin", () => {
    // Production reaches the app through the Cloudflare Tunnel, so the
    // request URL carries an internal origin (http://localhost:3010).
    const response = GET();
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(`${SITE_URL}/icon.svg`);
    expect(response.headers.get("location")).not.toContain("localhost");
  });

  it("answers HEAD with the same redirect", () => {
    const response = HEAD();
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(`${SITE_URL}/icon.svg`);
  });
});
