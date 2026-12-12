import { describe, expect, it } from "vitest";

import { buildMetaDescription } from "@/lib/seo";

describe("buildMetaDescription", () => {
  it("prefers the excerpt over the description", () => {
    expect(
      buildMetaDescription({
        excerpt: "A short excerpt.",
        description: "The long rendered description.",
      }),
    ).toBe("A short excerpt.");
  });

  it("falls back to the description, then to the default", () => {
    expect(
      buildMetaDescription({
        excerpt: null,
        description: "Rendered body text.",
      }),
    ).toBe("Rendered body text.");
    expect(buildMetaDescription({ fallback: "Read the story." })).toBe(
      "Read the story.",
    );
  });

  it("collapses whitespace and newlines", () => {
    expect(
      buildMetaDescription({ description: "  line one\n\n line   two  " }),
    ).toBe("line one line two");
  });

  it("keeps short text unchanged", () => {
    expect(buildMetaDescription({ description: "Short and sweet." })).toBe(
      "Short and sweet.",
    );
  });

  it("cuts long text on a word boundary within the limit", () => {
    const source = "The quick brown fox ".repeat(12).trim();

    const result = buildMetaDescription({ description: source });

    expect(result.length).toBeLessThanOrEqual(160);
    expect(result.endsWith("…")).toBe(true);
    expect(source.startsWith(result.slice(0, -1).trimEnd())).toBe(true);
    expect(["The", "quick", "brown", "fox"]).toContain(
      result.slice(0, -1).trimEnd().split(" ").at(-1),
    );
  });
});
