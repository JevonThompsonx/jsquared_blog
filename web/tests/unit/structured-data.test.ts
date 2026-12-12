import { describe, expect, it } from "vitest";

import {
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  buildWebsiteJsonLd,
  serializeJsonLd,
} from "@/lib/structured-data";

describe("structured data builders", () => {
  it("builds a WebSite with a search action", () => {
    const website = buildWebsiteJsonLd({
      siteUrl: "https://example.com",
      name: "Example",
    });

    expect(website).toMatchObject({
      "@type": "WebSite",
      name: "Example",
      url: "https://example.com",
    });
    expect(website.potentialAction.target.urlTemplate).toBe(
      "https://example.com/search?q={search_term_string}",
    );
  });

  it("builds an Organization with its logo", () => {
    expect(
      buildOrganizationJsonLd({
        siteUrl: "https://example.com",
        name: "Example",
        logoUrl: "https://example.com/icon.svg",
      }),
    ).toMatchObject({
      "@type": "Organization",
      name: "Example",
      url: "https://example.com",
      logo: "https://example.com/icon.svg",
    });
  });

  it("numbers breadcrumb items in order", () => {
    const breadcrumb = buildBreadcrumbJsonLd([
      { name: "Home", url: "https://example.com" },
      { name: "Post", url: "https://example.com/posts/x" },
    ]);

    expect(breadcrumb.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://example.com",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Post",
        item: "https://example.com/posts/x",
      },
    ]);
  });

  it("escapes < so JSON-LD cannot close its script tag", () => {
    const serialized = serializeJsonLd({
      name: "</script><script>alert(1)</script>",
    });

    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c");
  });
});
