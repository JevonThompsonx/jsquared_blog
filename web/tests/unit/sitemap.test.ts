import { afterEach, describe, expect, it, vi } from "vitest";

import type { BlogPost } from "@/types/blog";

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
}));

import sitemap from "@/app/sitemap";
import { listAdminCategories } from "@/server/dal/admin-posts";
import { listAllTagsWithCounts } from "@/server/dal/admin-tags";
import { listAllSeries } from "@/server/dal/series";
import { listPublishedPosts } from "@/server/queries/posts";

function makePost(overrides: Partial<BlogPost> = {}): BlogPost {
  return {
    id: "post-1",
    slug: "pct-trail",
    title: "PCT Trail",
    description: null,
    excerpt: null,
    imageUrl: null,
    category: "Travel",
    categorySlug: "travel",
    createdAt: "2026-01-01T00:00:00.000Z",
    status: "published",
    tags: [{ id: "tag-1", name: "hiking", slug: "hiking" }],
    images: [],
    source: "turso",
    locationName: null,
    locationLat: null,
    locationLng: null,
    locationZoom: null,
    iovanderUrl: null,
    commentCount: 0,
    ...overrides,
  };
}

function mockEmpty() {
  vi.mocked(listPublishedPosts).mockResolvedValue([]);
  vi.mocked(listAdminCategories).mockResolvedValue([]);
  vi.mocked(listAllTagsWithCounts).mockResolvedValue([]);
  vi.mocked(listAllSeries).mockResolvedValue([]);
}

describe("sitemap", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("includes the homepage with highest priority", async () => {
    mockEmpty();

    const entries = await sitemap();

    expect(entries[0].priority).toBe(1);
    expect(entries[0].changeFrequency).toBe("daily");
  });

  it("includes static pages (map, about, accessibility, wishlist, tags, categories, series)", async () => {
    mockEmpty();

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    for (const page of [
      "/map",
      "/about",
      "/accessibility",
      "/wishlist",
      "/tags",
      "/categories",
      "/series",
    ]) {
      expect(urls.some((u) => u.endsWith(page))).toBe(true);
    }
  });

  it("asks for every post instead of the old 100 cap and prefers updatedAt", async () => {
    vi.mocked(listAdminCategories).mockResolvedValue([]);
    vi.mocked(listAllTagsWithCounts).mockResolvedValue([]);
    vi.mocked(listAllSeries).mockResolvedValue([]);
    vi.mocked(listPublishedPosts).mockResolvedValue([
      makePost({
        id: "p1",
        slug: "with-update",
        createdAt: "2026-01-01T00:00:00.000Z",
        publishedAt: "2026-02-01T00:00:00.000Z",
        updatedAt: "2026-05-01T00:00:00.000Z",
      }),
      makePost({
        id: "p2",
        slug: "published-only",
        createdAt: "2026-01-02T00:00:00.000Z",
        publishedAt: "2026-03-01T00:00:00.000Z",
      }),
    ]);

    const entries = await sitemap();

    expect(listPublishedPosts).toHaveBeenCalledWith(50_000);
    expect(
      entries.find((e) => e.url.includes("/posts/with-update"))?.lastModified,
    ).toEqual(new Date("2026-05-01T00:00:00.000Z"));
    expect(
      entries.find((e) => e.url.includes("/posts/published-only"))
        ?.lastModified,
    ).toEqual(new Date("2026-03-01T00:00:00.000Z"));
  });

  it("never dates a post before its publication", async () => {
    mockEmpty();
    vi.mocked(listPublishedPosts).mockResolvedValue([
      makePost({
        publishedAt: "2026-03-01T00:00:00.000Z",
        updatedAt: "2026-02-01T00:00:00.000Z",
      }),
    ]);

    const entries = await sitemap();

    expect(
      entries.find((e) => e.url.includes("/posts/pct-trail"))?.lastModified,
    ).toEqual(new Date("2026-03-01T00:00:00.000Z"));
  });

  it("includes only taxonomies that have published posts, with their real dates", async () => {
    vi.mocked(listPublishedPosts).mockResolvedValue([
      makePost({
        categorySlug: "travel",
        tags: [{ id: "tag-1", name: "hiking", slug: "hiking" }],
      }),
    ]);
    vi.mocked(listAdminCategories).mockResolvedValue([
      {
        id: "cat-1",
        name: "Travel",
        slug: "travel",
        updatedAt: new Date("2026-04-01T00:00:00.000Z"),
      },
      {
        id: "cat-2",
        name: "Empty",
        slug: "empty",
        updatedAt: new Date("2026-04-02T00:00:00.000Z"),
      },
    ]);
    vi.mocked(listAllTagsWithCounts).mockResolvedValue([
      {
        id: "tag-1",
        name: "hiking",
        slug: "hiking",
        description: null,
        postCount: 3,
        updatedAt: new Date("2026-04-03T00:00:00.000Z"),
      },
      {
        id: "tag-2",
        name: "unused",
        slug: "unused",
        description: null,
        postCount: 0,
      },
    ]);
    vi.mocked(listAllSeries).mockResolvedValue([
      {
        id: "series-1",
        title: "Pacific Crest Trail",
        slug: "pct",
        description: null,
        postCount: 2,
        updatedAt: new Date("2026-04-04T00:00:00.000Z"),
      },
      {
        id: "series-2",
        title: "Empty series",
        slug: "empty-series",
        description: null,
        postCount: 0,
      },
    ]);

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls.some((u) => u.includes("/category/travel"))).toBe(true);
    expect(urls.some((u) => u.includes("/tag/hiking"))).toBe(true);
    expect(urls.some((u) => u.includes("/series/pct"))).toBe(true);

    expect(urls.some((u) => u.includes("/category/empty"))).toBe(false);
    expect(urls.some((u) => u.includes("/tag/unused"))).toBe(false);
    expect(urls.some((u) => u.includes("/series/empty-series"))).toBe(false);

    expect(
      entries.find((e) => e.url.includes("/category/travel"))?.lastModified,
    ).toEqual(new Date("2026-04-01T00:00:00.000Z"));
    expect(
      entries.find((e) => e.url.includes("/tag/hiking"))?.lastModified,
    ).toEqual(new Date("2026-04-03T00:00:00.000Z"));
    expect(
      entries.find((e) => e.url.includes("/series/pct"))?.lastModified,
    ).toEqual(new Date("2026-04-04T00:00:00.000Z"));
  });

  it("falls back to base + static entries when database is unavailable", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      vi.mocked(listPublishedPosts).mockRejectedValue(new Error("db down"));
      vi.mocked(listAdminCategories).mockResolvedValue([]);
      vi.mocked(listAllTagsWithCounts).mockResolvedValue([]);
      vi.mocked(listAllSeries).mockResolvedValue([]);

      const entries = await sitemap();

      expect(entries.length).toBeGreaterThanOrEqual(4);
      expect(entries[0].url).toContain("jsquaredadventures.com");
    } finally {
      consoleError.mockRestore();
    }
  });
});
