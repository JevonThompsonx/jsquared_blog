import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { FeedPagination } from "@/components/blog/feed-pagination";

describe("FeedPagination", () => {
  it("renders a crawlable older-posts link on the first page", () => {
    const markup = renderToStaticMarkup(
      <FeedPagination basePath="/" hasMore page={1} />,
    );

    expect(markup).toContain('href="/?page=2"');
    expect(markup).toContain('rel="next"');
    expect(markup).not.toContain('rel="prev"');
    expect(markup).toContain("Page 1");
    expect(markup).toContain('aria-current="page"');
  });

  it("renders newer and older links on a middle page", () => {
    const markup = renderToStaticMarkup(
      <FeedPagination basePath="/series" hasMore page={3} />,
    );

    expect(markup).toContain('href="/series?page=2"');
    expect(markup).toContain('rel="prev"');
    expect(markup).toContain('href="/series?page=4"');
    expect(markup).toContain('rel="next"');
  });

  it("renders only the newer link on the last page", () => {
    const markup = renderToStaticMarkup(
      <FeedPagination basePath="/" hasMore={false} page={2} />,
    );

    expect(markup).toContain('href="/"');
    expect(markup).toContain('rel="prev"');
    expect(markup).not.toContain('rel="next"');
  });

  it("renders nothing when there is a single page", () => {
    expect(
      renderToStaticMarkup(
        <FeedPagination basePath="/" hasMore={false} page={1} />,
      ),
    ).toBe("");
  });

  it("preserves the search query across pages", () => {
    const markup = renderToStaticMarkup(
      <FeedPagination
        basePath="/"
        hasMore
        page={2}
        params={{ search: "Oregon" }}
      />,
    );

    expect(markup).toContain('href="/?search=Oregon"');
    expect(markup).toContain('href="/?search=Oregon&amp;page=3"');
  });
});
