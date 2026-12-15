import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/layout/site-header", () => ({
  SiteHeader: () =>
    createElement("div", { "data-testid": "site-header" }, "Header"),
}));

import BlogLayout from "@/app/(blog)/layout";

describe("BlogLayout", () => {
  it("renders one shared SiteHeader above the page children", () => {
    const markup = renderToStaticMarkup(
      createElement(
        BlogLayout,
        null,
        createElement("main", { id: "main-content" }, "Page body"),
      ),
    );

    expect(markup).toContain('data-testid="site-header"');
    expect(markup).toContain("Page body");
    expect(markup.match(/data-testid="site-header"/g)).toHaveLength(1);
  });
});
