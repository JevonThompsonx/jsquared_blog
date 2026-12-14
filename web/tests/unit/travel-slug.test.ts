import { describe, expect, it } from "vitest";

import { buildTripSlug, slugifyTripName } from "@/lib/travel/slug";

describe("trip slugs", () => {
  it("normalizes accents, case and punctuation", () => {
    expect(slugifyTripName("  Café & Crêpes: Day 1! ")).toBe(
      "cafe-crepes-day-1",
    );
  });

  it("falls back for a name with no usable characters", () => {
    expect(slugifyTripName("🎒🎒")).toBe("trip");
  });

  it("adds a short collection suffix to keep same-named trips apart", () => {
    const a = buildTripSlug("Big Sur", "9b49fa3e-68c9-4b99-83d5-45f71549d694");
    const b = buildTripSlug("Big Sur", "718bb1a2-8ca6-4b3a-bf2c-ae6c09724085");

    expect(a).toBe("big-sur-9b49fa3e");
    expect(b).toBe("big-sur-718bb1a2");
    expect(a).not.toBe(b);
  });
});
