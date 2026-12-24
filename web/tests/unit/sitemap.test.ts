import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/queries/posts", () => ({
  listPublishedPosts: vi.fn(),
}));

vi.mock("@/server/dal/admin-posts", () => ({
  listAdminCategories: vi.fn(),
}));

vi.mock("@/server/dal/admin-tags", () => ({
  listAllTagsWithCounts: vi.fn(),
}));

vi.mock("@/server/dal/series", () => ({
  listAllSeries: vi.fn(),
  listPublishedPostsInSeries: vi.fn(),
}));

vi.mock("@/server/dal/profiles", () => ({
  listPublishedAuthorProfileIds: vi.fn(),
}));

vi.mock("@/server/dal/travel", () => ({
  listPublishedTrips: vi.fn(),
}));

vi.mock("@/server/queries/wishlist", () => ({
  listPublicWishlistDetailSlugs: vi.fn(),
}));

import sitemap, { dynamic } from "@/app/sitemap";
import { listAdminCategories } from "@/server/dal/admin-posts";
import { listAllTagsWithCounts } from "@/server/dal/admin-tags";
import { listAllSeries, listPublishedPostsInSeries } from "@/server/dal/series";
import { listPublishedAuthorProfileIds } from "@/server/dal/profiles";
import { listPublishedTrips } from "@/server/dal/travel";
import { listPublishedPosts } from "@/server/queries/posts";
import { listPublicWishlistDetailSlugs } from "@/server/queries/wishlist";
import type { BlogPost } from "@/types/blog";

function makePost(overrides: Partial<BlogPost> = {}): BlogPost {
  return {
    id: "post-1",
    slug: "coastal-trails",
    title: "Coastal Trails",
    description: null,
    excerpt: null,
    imageUrl: null,
    category: null,
    createdAt: "2026-03-01T12:00:00.000Z",
    updatedAt: "2026-03-02T12:00:00.000Z",
    publishedAt: "2026-03-01T12:00:00.000Z",
    status: "published",
    tags: [],
    images: [],
    source: "turso",
    locationName: null,
    locationLat: null,
    locationLng: null,
    locationZoom: null,
    commentCount: 0,
    readingTimeMinutes: 3,
    ...overrides,
  };
}

function emptyTaxonomy() {
  vi.mocked(listAdminCategories).mockResolvedValue([]);
  vi.mocked(listAllTagsWithCounts).mockResolvedValue([]);
  vi.mocked(listAllSeries).mockResolvedValue([]);
  vi.mocked(listPublishedAuthorProfileIds).mockResolvedValue([]);
  vi.mocked(listPublishedTrips).mockResolvedValue([]);
  vi.mocked(listPublicWishlistDetailSlugs).mockResolvedValue([]);
}

describe("sitemap", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("is generated per request, so build-machine data cannot ship", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("includes the homepage with highest priority", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([]);
    emptyTaxonomy();

    const entries = await sitemap();

    expect(entries[0].priority).toBe(1);
    expect(entries[0].changeFrequency).toBe("daily");
  });

  it("includes static pages and merges the old taxonomy hubs into /explore", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([]);
    emptyTaxonomy();

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    for (const path of [
      "/map",
      "/about",
      "/wishlist",
      "/explore",
      "/privacy",
      "/terms",
      "/accessibility",
    ]) {
      expect(urls.some((u) => u.endsWith(path))).toBe(true);
    }
    expect(urls.some((u) => u.endsWith("/series"))).toBe(false);
    expect(urls.some((u) => u.endsWith("/tags"))).toBe(false);
    expect(urls.some((u) => u.endsWith("/categories"))).toBe(false);
  });

  it("includes author, public wishlist detail, and published trip URLs", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([]);
    emptyTaxonomy();
    vi.mocked(listPublishedAuthorProfileIds).mockResolvedValue([
      { userId: "user-1", updatedAt: new Date("2026-04-02T00:00:00.000Z") },
    ]);
    vi.mocked(listPublicWishlistDetailSlugs).mockResolvedValue([
      "banff-gondola",
    ]);
    vi.mocked(listPublishedTrips).mockResolvedValue([
      {
        id: "trip-1",
        collectionId: "collection-1",
        slug: "pacific-coast",
        publishedAt: new Date("2026-04-01T00:00:00.000Z"),
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
        updatedAt: new Date("2026-04-03T00:00:00.000Z"),
        showCosts: false,
        showReservations: false,
        showNotes: true,
        publishedByUserId: "admin-1",
      },
    ]);

    const entries = await sitemap();
    const byUrl = new Map(entries.map((entry) => [entry.url, entry]));

    expect(byUrl.get("https://jsquaredadventures.com/author/user-1")).toEqual(
      expect.objectContaining({
        lastModified: new Date("2026-04-02T00:00:00.000Z"),
      }),
    );
    expect(
      byUrl.get("https://jsquaredadventures.com/wishlist/banff-gondola"),
    ).toBeDefined();
    expect(
      byUrl.get("https://jsquaredadventures.com/trips/pacific-coast"),
    ).toEqual(
      expect.objectContaining({
        lastModified: new Date("2026-04-03T00:00:00.000Z"),
      }),
    );
    expect(
      [...byUrl.keys()].some((url) => url.includes("/wishlist/undefined")),
    ).toBe(false);
  });

  it("includes category, tag, and series pages when data is available", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([
      makePost({
        category: "Travel",
        tags: [{ id: "tag-1", name: "hiking", slug: "hiking" }],
      }),
    ]);
    vi.mocked(listAdminCategories).mockResolvedValue([
      { id: "cat-1", name: "Travel", slug: "travel" },
    ]);
    vi.mocked(listAllTagsWithCounts).mockResolvedValue([
      {
        id: "tag-1",
        name: "hiking",
        slug: "hiking",
        description: null,
        postCount: 3,
      },
    ]);
    vi.mocked(listAllSeries).mockResolvedValue([
      {
        id: "series-1",
        title: "Pacific Crest Trail",
        slug: "pct",
        description: null,
        postCount: 2,
      },
    ]);
    vi.mocked(listPublishedPostsInSeries).mockResolvedValue([]);

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls.some((u) => u.includes("/category/travel"))).toBe(true);
    expect(urls.some((u) => u.includes("/tag/hiking"))).toBe(true);
    expect(urls.some((u) => u.includes("/series/pct"))).toBe(true);
  });

  it("paginates published posts until the feed is exhausted", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) =>
      makePost({ id: `post-${index}`, slug: `post-${index}` }),
    );
    const secondPage = [makePost({ id: "post-100", slug: "post-100" })];

    vi.mocked(listPublishedPosts)
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce(secondPage);
    emptyTaxonomy();

    const entries = await sitemap();

    expect(vi.mocked(listPublishedPosts)).toHaveBeenNthCalledWith(1, 100, 0);
    expect(vi.mocked(listPublishedPosts)).toHaveBeenNthCalledWith(2, 100, 100);
    expect(
      entries.filter((entry) => entry.url.includes("/posts/")),
    ).toHaveLength(101);
  });

  it("uses real per-entity last-modified dates and omits them when unknown", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([
      makePost({
        category: "Travel",
        tags: [{ id: "tag-1", name: "hiking", slug: "hiking" }],
      }),
    ]);
    vi.mocked(listAdminCategories).mockResolvedValue([
      { id: "cat-1", name: "Travel", slug: "travel" },
      { id: "cat-2", name: "Gear", slug: "gear" },
    ]);
    vi.mocked(listAllTagsWithCounts).mockResolvedValue([
      {
        id: "tag-1",
        name: "hiking",
        slug: "hiking",
        description: null,
        postCount: 1,
      },
      {
        id: "tag-2",
        name: "empty",
        slug: "empty",
        description: null,
        postCount: 0,
      },
    ]);
    vi.mocked(listAllSeries).mockResolvedValue([
      {
        id: "series-1",
        title: "PCT",
        slug: "pct",
        description: null,
        postCount: 1,
      },
      { id: "series-2", title: "Empty", slug: "empty", description: null },
    ]);
    vi.mocked(listPublishedPostsInSeries).mockImplementation(
      async (seriesId) =>
        seriesId === "series-1"
          ? [
              {
                id: "post-1",
                title: "Coastal Trails",
                slug: "coastal-trails",
                excerpt: null,
                imageUrl: null,
                seriesOrder: 1,
                publishedAt: new Date("2026-02-01T12:00:00.000Z"),
                createdAt: new Date("2026-01-01T12:00:00.000Z"),
              },
            ]
          : [],
    );

    const entries = await sitemap();
    const byUrl = new Map(entries.map((entry) => [entry.url, entry]));

    expect(
      byUrl.get("https://jsquaredadventures.com/posts/coastal-trails")
        ?.lastModified,
    ).toEqual(new Date("2026-03-02T12:00:00.000Z"));
    expect(
      byUrl.get("https://jsquaredadventures.com/category/travel")?.lastModified,
    ).toEqual(new Date("2026-03-02T12:00:00.000Z"));
    expect(
      byUrl.get("https://jsquaredadventures.com/tag/hiking")?.lastModified,
    ).toEqual(new Date("2026-03-02T12:00:00.000Z"));
    expect(
      byUrl.get("https://jsquaredadventures.com/series/pct")?.lastModified,
    ).toEqual(new Date("2026-02-01T12:00:00.000Z"));
    // Archives without a published story are left out entirely.
    expect(byUrl.has("https://jsquaredadventures.com/category/gear")).toBe(
      false,
    );
    expect(byUrl.has("https://jsquaredadventures.com/tag/empty")).toBe(false);
    expect(byUrl.has("https://jsquaredadventures.com/series/empty")).toBe(
      false,
    );
    expect(
      byUrl.get("https://jsquaredadventures.com/about")?.lastModified,
    ).toBeUndefined();
  });

  it("falls back to base + static entries when database is unavailable", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      vi.mocked(listPublishedPosts).mockRejectedValue(new Error("db down"));
      emptyTaxonomy();

      const entries = await sitemap();

      expect(entries.length).toBeGreaterThanOrEqual(4);
      expect(entries[0].url).toContain("jsquaredadventures.com");
    } finally {
      consoleError.mockRestore();
    }
  });
});
