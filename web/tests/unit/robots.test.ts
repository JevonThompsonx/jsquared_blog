import { describe, expect, it } from "vitest";

import robots from "@/app/robots";

function asArray(value: string | string[] | undefined): string[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

describe("robots", () => {
  it("allows every public detail route and the merged Explore hub", () => {
    const result = robots();
    const rule = Array.isArray(result.rules) ? result.rules[0]! : result.rules;
    const allow = asArray(rule.allow);
    const disallow = asArray(rule.disallow);

    for (const path of [
      "/explore",
      "/terms",
      "/posts/*",
      "/tag/*",
      "/category/*",
      "/series/*",
      "/author/*",
      "/wishlist/*",
      "/trips/*",
    ]) {
      expect(allow).toContain(path);
      expect(disallow).not.toContain(path);
    }
  });
});
