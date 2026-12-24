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
    posts,
    hasMore,
    nextLimit,
    seasonOverrides,
  }: {
    posts: Array<{ id: string }>;
    hasMore: boolean;
    nextLimit: number;
    seasonOverrides?: Record<string, string>;
  }) =>
    createElement(
      "div",
      {
        "data-testid": "home-feed",
        "data-has-more": String(hasMore),
        "data-next-limit": String(nextLimit),
        "data-overrides": JSON.stringify(seasonOverrides ?? {}),
      },
      `Feed posts: ${posts.length}`,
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

vi.mock("@/server/queries/wishlist", () => ({
  listPublicWishlistPlaces: vi.fn(),
}));

import HomePage, { dynamic, parseFeedLimit } from "@/app/(blog)/page";
import { listAllSeasons } from "@/server/dal/seasons";
import { listPublishedPosts } from "@/server/queries/posts";
import {
  listPublicWishlistPlaces,
  type PublicWishlistPlace,
} from "@/server/queries/wishlist";

const homePost = {
  id: "post-1",
  slug: "zion-sunrise",
  title: "Zion Sunrise",
  description: null,
  excerpt: null,
  imageUrl: null,
  category: null,
  createdAt: "2024-01-01T00:00:00.000Z",
  status: "published" as const,
  tags: [],
  images: [],
  source: "turso" as const,
  locationName: null,
  locationLat: null,
  locationLng: null,
  locationZoom: null,
  commentCount: 0,
};

const wishlistPlace: PublicWishlistPlace = {
  id: "place-1",
  name: "Olympic coast",
  locationName: "Washington",
  locationLat: 47.8,
  locationLng: -124.5,
  locationZoom: 9,
  sortOrder: 1,
  visited: false,
  externalUrl: null,
  description: null,
  visitedYear: null,
  imageUrl: null,
  detailSlug: null,
  itemType: "single",
  detailLevel: "name_location",
  isPinned: false,
  parentId: null,
};

describe("HomePage", () => {
  beforeEach(() => {
    vi.mocked(listPublicWishlistPlaces).mockResolvedValue([wishlistPlace]);
    vi.mocked(listAllSeasons).mockResolvedValue([]);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the route dynamic and renders the landing shell", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([homePost]);

    const markup = renderToStaticMarkup(await HomePage({}));

    expect(dynamic).toBe("force-dynamic");
    expect(listPublishedPosts).toHaveBeenCalledWith(20, 0);
    expect(markup).toContain("J²Adventures");
    expect(markup).toContain('data-testid="scroll-to-stories"');
    expect(markup).toContain('href="/map"');
    expect(markup).toContain('href="/feed.xml"');
    expect(markup).toContain('href="/wishlist"');
    expect(markup).toContain("A few pins are still daydreams");
    expect(markup).not.toContain('data-testid="newsletter-signup"');
    expect(markup).toContain("Feed posts: 1");
  });

  it.each([
    ["is empty", () => Promise.resolve([])],
    ["cannot be loaded", () => Promise.reject(new Error("db down"))],
  ])("hides the wishlist section when the wishlist %s", async (_, load) => {
    vi.mocked(listPublishedPosts).mockResolvedValue([homePost]);
    vi.mocked(listPublicWishlistPlaces).mockImplementation(load);

    const markup = renderToStaticMarkup(await HomePage({}));

    expect(markup).not.toContain("A few pins are still daydreams");
    expect(markup).not.toContain('href="/wishlist"');
    expect(markup).toContain("Feed posts: 1");
  });

  it("requests the next page of posts from ?limit= and exposes the sentinel", async () => {
    const fortyPosts = Array.from({ length: 40 }, (_, index) => ({
      ...homePost,
      id: `post-${index}`,
    }));
    vi.mocked(listPublishedPosts).mockResolvedValue(fortyPosts);

    const markup = renderToStaticMarkup(
      await HomePage({ searchParams: Promise.resolve({ limit: "40" }) }),
    );

    expect(listPublishedPosts).toHaveBeenCalledWith(40, 0);
    expect(markup).toContain('data-has-more="true"');
    expect(markup).toContain('data-next-limit="60"');
    expect(markup).toContain("Feed posts: 40");
  });

  it("clamps ?limit= to whole pages within the feed cap", () => {
    expect(parseFeedLimit(undefined)).toBe(20);
    expect(parseFeedLimit("abc")).toBe(20);
    expect(parseFeedLimit("7")).toBe(20);
    expect(parseFeedLimit("21")).toBe(40);
    expect(parseFeedLimit("999")).toBe(100);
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
