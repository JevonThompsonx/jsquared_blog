import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ResourceHints } from "@/components/seo/resource-hints";

describe("ResourceHints (T6.9)", () => {
  it("preconnects to the image CDN and the map tile origin", () => {
    const markup = renderToStaticMarkup(createElement(ResourceHints));

    expect(markup).toContain('rel="preconnect"');
    expect(markup).toContain("https://res.cloudinary.com");
    expect(markup).toContain("https://tiles.stadiamaps.com");
  });
});
