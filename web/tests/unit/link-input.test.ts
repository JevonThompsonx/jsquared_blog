import { describe, expect, it } from "vitest";

import { validateLinkInput } from "@/lib/link-input";

describe("validateLinkInput", () => {
  it.each([
    ["https://example.com/trail", "https://example.com/trail"],
    ["/posts/van-life", "/posts/van-life"],
    ["#packing-list", "#packing-list"],
    ["mailto:hello@example.com", "mailto:hello@example.com"],
    ["tel:+15551234567", "tel:+15551234567"],
  ])("accepts %s", (input, expected) => {
    expect(validateLinkInput(input)).toEqual({ ok: true, href: expected });
  });

  it("trims surrounding whitespace", () => {
    expect(validateLinkInput("  /posts/x  ")).toEqual({
      ok: true,
      href: "/posts/x",
    });
  });

  it.each([
    ["", "Enter a link or pick a post."],
    ["example.com", "Use https://…, mailto:, tel:, /path or #anchor."],
    ["javascript:alert(1)", "Use https://…, mailto:, tel:, /path or #anchor."],
    ["//example.com", "Use a full https:// URL for external sites."],
    ["/posts/\u0000x", "Links cannot contain control characters."],
    ["mailto:", "Add an address after mailto: or tel:."],
    ["tel:", "Add an address after mailto: or tel:."],
  ])("rejects %s", (input, message) => {
    const result = validateLinkInput(input);
    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.message).toBe(message);
  });

  it("rejects an http URL that cannot be parsed", () => {
    expect(validateLinkInput("https://exa mple.com").ok).toBe(false);
  });
});
