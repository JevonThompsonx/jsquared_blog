import { describe, expect, it } from "vitest";

import {
  extractIOverlanderPlaceName,
  parseIOverlanderPlaceUrl,
} from "@/lib/ioverlander";

describe("parseIOverlanderPlaceUrl", () => {
  it("accepts https iOverlander hosts", () => {
    expect(parseIOverlanderPlaceUrl("https://ioverlander.com/places/123")).toBe(
      "https://ioverlander.com/places/123",
    );
    expect(
      parseIOverlanderPlaceUrl("https://www.ioverlander.com/places/abc?x=1"),
    ).toBe("https://www.ioverlander.com/places/abc?x=1");
  });

  it.each([
    ["http://ioverlander.com/places/123", "plain http"],
    ["https://ioverlander.com.evil.example/places/123", "lookalike host"],
    ["https://evil.example/?next=https://ioverlander.com", "other host"],
    ["https://user:pass@ioverlander.com/places/123", "embedded credentials"],
    ["https://ioverlander.com:8443/places/123", "unexpected port"],
    ["javascript:alert(1)", "non-http scheme"],
    ["not a url", "garbage"],
    ["", "empty"],
  ])("rejects %s (%s)", (input) => {
    expect(parseIOverlanderPlaceUrl(input)).toBeNull();
  });
});

describe("extractIOverlanderPlaceName", () => {
  it("prefers og:title over the document title", () => {
    const html = `<html><head>
      <meta property="og:title" content="Hole in the Rock" />
      <title>Some other title - iOverlander</title>
    </head></html>`;

    expect(extractIOverlanderPlaceName(html)).toBe("Hole in the Rock");
  });

  it("falls back to the title and strips the site suffix", () => {
    expect(
      extractIOverlanderPlaceName("<title>White Pocket | iOverlander</title>"),
    ).toBe("White Pocket");
    expect(
      extractIOverlanderPlaceName("<title>Alstrom Point - iOverlander</title>"),
    ).toBe("Alstrom Point");
  });

  it("decodes common entities and collapses whitespace", () => {
    const html = `<title>  Hole   in the Rock &amp; Coyote &#39;Buttes&#39;  </title>`;

    expect(extractIOverlanderPlaceName(html)).toBe(
      "Hole in the Rock & Coyote 'Buttes'",
    );
  });

  it("returns null when there is no usable name", () => {
    expect(
      extractIOverlanderPlaceName("<html><body>Nothing</body></html>"),
    ).toBeNull();
    expect(
      extractIOverlanderPlaceName("<title>  - iOverlander</title>"),
    ).toBeNull();
  });

  it("caps very long names", () => {
    const name = extractIOverlanderPlaceName(
      `<title>${"A".repeat(400)}</title>`,
    );

    expect(name).not.toBeNull();
    expect(name!.length).toBeLessThanOrEqual(160);
  });
});
