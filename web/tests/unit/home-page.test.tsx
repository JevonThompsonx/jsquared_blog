import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt: string; src: string }) =>
    createElement("img", { alt, src }),
}));

vi.mock("@/components/layout/site-header", () => ({
  SiteHeader: () =>
    createElement("div", { "data-testid": "site-header" }, "Header shell"),
}));

vi.mock("@/components/blog/home-feed", () => ({
  HomeFeed: ({
    initialPosts,
    initialSearch,
    initialOffset,
    prioritizeFirstPost,
    seasonOverrides,
  }: {
    initialPosts: Array<{ id: string }>;
    initialSearch?: string;
    initialOffset?: number;
    prioritizeFirstPost?: boolean;
    seasonOverrides?: Record<string, string>;
  }) =>
    createElement(
      "div",
      {
        "data-testid": "home-feed",
        "data-search": initialSearch ?? "",
        "data-offset": String(initialOffset ?? 0),
        "data-priority": String(Boolean(prioritizeFirstPost)),
        "data-overrides": JSON.stringify(seasonOverrides ?? {}),
      },
      `Feed posts: ${initialPosts.length}`,
    ),
}));

vi.mock("@/components/blog/newsletter-signup-form", () => ({
  NewsletterSignupForm: ({ source }: { source: string }) =>
    createElement(
      "div",
      { "data-testid": "newsletter-signup", "data-source": source },
      "Newsletter shell",
    ),
}));

vi.mock("@/components/blog/search-input", () => ({
  SearchInput: ({
    initialValue,
    showSuggestions,
  }: {
    initialValue?: string;
    showSuggestions?: boolean;
  }) =>
    createElement(
      "div",
      {
        "data-testid": "search-input",
        "data-value": initialValue ?? "",
        "data-suggestions": String(Boolean(showSuggestions)),
      },
      "Search input shell",
    ),
}));

vi.mock("@/components/blog/scroll-to-stories", () => ({
  ScrollToStories: () =>
    createElement(
      "button",
      { "data-testid": "scroll-to-stories" },
      "Scroll to stories",
    ),
}));

vi.mock("@/server/queries/posts", () => ({
  listPublishedPosts: vi.fn(),
}));

vi.mock("@/server/dal/seasons", () => ({
  listAllSeasons: vi.fn(),
}));

import HomePage, { dynamic } from "@/app/(blog)/page";
import { listAllSeasons } from "@/server/dal/seasons";
import { listPublishedPosts } from "@/server/queries/posts";

const homePost = {
  id: "post-1",
  slug: "zion-sunrise",
  title: "Zion Sunrise",
  description: null,
  excerpt: null,
  imageUrl: null,
  category: null,
  categorySlug: null,
  createdAt: "2024-01-01T00:00:00.000Z",
  status: "published" as const,
  tags: [],
  images: [],
  source: "turso" as const,
  locationName: null,
  locationLat: null,
  locationLng: null,
  locationZoom: null,
  iovanderUrl: null,
  commentCount: 0,
};

describe("HomePage", () => {
  beforeEach(() => {
    vi.mocked(listAllSeasons).mockResolvedValue([]);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the route dynamic and renders the landing shell", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([homePost]);

    const markup = renderToStaticMarkup(await HomePage({}));

    expect(dynamic).toBe("force-dynamic");
    expect(listPublishedPosts).toHaveBeenCalledWith(20, 0, "");
    expect(markup).toContain('data-testid="site-header"');
    expect(markup).toContain("J²Adventures");
    expect(markup).toContain('data-testid="scroll-to-stories"');
    expect(markup).toContain('href="/map"');
    expect(markup).toContain('href="/feed.xml"');
    expect(markup).toContain('href="/wishlist"');
    expect(markup).toContain("A few pins are still daydreams");
    expect(markup).not.toContain('data-testid="newsletter-signup"');
    expect(markup).toContain("Feed posts: 1");
    // The hero image is the LCP on the landing page, so the first card is not prioritized.
    expect(markup).toContain('data-priority="false"');
  });

  it("renders the search-results branch when a query is present", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([]);

    const markup = renderToStaticMarkup(
      await HomePage({ searchParams: Promise.resolve({ search: "Oregon" }) }),
    );

    expect(listPublishedPosts).toHaveBeenCalledWith(20, 0, "Oregon");
    expect(markup).toContain("No results for “Oregon”");
    expect(markup).toContain('data-testid="search-input"');
    expect(markup).toContain('data-value="Oregon"');
    expect(markup).toContain('data-suggestions="true"');
    expect(markup).toContain('data-search="Oregon"');
    expect(markup).toContain("Feed posts: 0");
    // No hero image on the search branch, so the first card keeps priority.
    expect(markup).toContain('data-priority="true"');
  });

  it("paginates the feed with crawlable page links", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([homePost]);

    const markup = renderToStaticMarkup(
      await HomePage({ searchParams: Promise.resolve({ page: "2" }) }),
    );

    expect(listPublishedPosts).toHaveBeenCalledWith(20, 20, "");
    expect(markup).toContain('data-offset="20"');
    expect(markup).toContain('href="/"');
    expect(markup).toContain('rel="prev"');
  });

  it("treats whitespace-only search params like the default homepage", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([homePost]);

    const markup = renderToStaticMarkup(
      await HomePage({ searchParams: Promise.resolve({ search: "   " }) }),
    );

    expect(listPublishedPosts).toHaveBeenCalledWith(20, 0, "");
    expect(markup).toContain("J²Adventures");
    expect(markup).not.toContain("Search results");
    expect(markup).not.toContain('data-testid="search-input"');
    expect(markup).toContain('data-search=""');
    expect(markup).toContain("Feed posts: 1");
  });

  it("adds bottom padding to the 'Next up' section so the footer gap is consistent", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([homePost]);

    const markup = renderToStaticMarkup(await HomePage({}));

    // The "Next up" section container must have bottom padding (pb-8) to
    // prevent the footer from feeling visually detached. Either `pb-8` or
    // `py-8` satisfies the requirement.
    expect(markup).toMatch(/<section[^>]*class="[^"]*\b(pb-8|py-8)\b[^"]*"/);
  });

  it("passes season display-name overrides through to the feed", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([homePost]);
    vi.mocked(listAllSeasons).mockResolvedValue([
      {
        id: "s1",
        seasonKey: "2026-2",
        displayName: "The Colorado Trip",
        createdByUserId: "u1",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]);

    const markup = renderToStaticMarkup(await HomePage({}));

    expect(listAllSeasons).toHaveBeenCalled();
    expect(markup).toContain("Feed posts: 1");
    expect(markup).toContain("The Colorado Trip");
  });
});
